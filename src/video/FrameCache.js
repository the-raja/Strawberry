const FPS = 25;
const ACTIVE_CACHE_MAX = 80;
const INACTIVE_CACHE_MAX = 24;
const MAX_CONCURRENT_DECODES = 6;

async function decodeBlobToBitmap(blob) {
  try {
    return await createImageBitmap(blob, {
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none'
    });
  } catch {
    return await createImageBitmap(blob);
  }
}

export class FrameCache {
  constructor(clipsConfig, onFrameReady, onProgress) {
    this.clips = clipsConfig.map((cfg) => ({
      url: cfg.url,
      n: cfg.n,
      blobs: new Array(cfg.n),
      bitmaps: new Map(),
      decoding: new Set(),
      readyCount: 0,
      started: false,
      done: false,
      progress: 0
    }));
    this.onFrameReady = onFrameReady;
    this.onProgress = onProgress || (() => {});
    this.posterBitmap = null;

    this.focusClip = 0;
    this.focusFrame = 0;
    this.scrollDir = 1;
    this.activeDecodes = 0;
    this.wantQueue = [];
    this.wantSet = new Set();
    this.clip1Triggered = false;
  }

  setPoster(bmp) {
    this.posterBitmap = bmp;
    this.onFrameReady();
  }

  setFocus(clipIdx, frameIdx, scrollDir) {
    this.focusClip = clipIdx;
    this.focusFrame = frameIdx;
    if (scrollDir !== 0) this.scrollDir = scrollDir > 0 ? 1 : -1;
  }

  startCapture() {
    this._startClip(0);
  }

  ensureClipStarted(clipIdx) {
    if (!this.clips[clipIdx].started) {
      this._startClip(clipIdx);
    }
  }

  _startClip(clipIdx) {
    const clip = this.clips[clipIdx];
    if (clip.started) return;
    clip.started = true;
    if (clipIdx === 1) this.clip1Triggered = true;

    if ('VideoDecoder' in window && typeof OffscreenCanvas !== 'undefined') {
      const worker = new Worker(new URL('./frameWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        const { type, idx, blob, progress } = e.data;
        if (type === 'frame') {
          if (!clip.blobs[idx]) clip.readyCount++;
          clip.blobs[idx] = blob;
          clip.progress = Math.max(clip.progress, Math.min(1, progress || clip.readyCount / clip.n));

          // Decode initial frames immediately and anything close to current scroll focus
          const nearFocus = clipIdx === this.focusClip && Math.abs(idx - this.focusFrame) <= 10;
          const initialWarm = clipIdx === 0 && idx < 16;
          const seamWarm = clipIdx === 1 && idx < 12 && this.focusClip === 0 && this.focusFrame > this.clips[0].n - 50;
          if (nearFocus || initialWarm || seamWarm) {
            this.requestFrame(clipIdx, idx, nearFocus ? 0 : 1);
          }

          if (clipIdx === 0 && !this.clip1Triggered && clip.progress >= 0.85) {
            this._startClip(1);
          }
          this.onProgress(this.clips[0].progress, this.clips[1].progress);
        } else if (type === 'done') {
          this._fillGaps(clipIdx);
          clip.done = true;
          clip.progress = 1;
          worker.terminate();
          if (clipIdx === 0) this._startClip(1);
          this.onProgress(this.clips[0].progress, this.clips[1].progress);
          this.onFrameReady();
        } else if (type === 'error') {
          worker.terminate();
          this._fallbackCapture(clipIdx);
        }
      };
      worker.onerror = () => {
        worker.terminate();
        this._fallbackCapture(clipIdx);
      };
      worker.postMessage({ clipIdx, url: clip.url, totalFrames: clip.n });
    } else {
      this._fallbackCapture(clipIdx);
    }
  }

  _fillGaps(clipIdx) {
    const clip = this.clips[clipIdx];
    let last = null;
    for (let i = 0; i < clip.n; i++) {
      if (clip.blobs[i]) last = clip.blobs[i];
      else if (last) {
        clip.blobs[i] = last;
        clip.readyCount++;
      }
    }
    let next = null;
    for (let i = clip.n - 1; i >= 0; i--) {
      if (clip.blobs[i]) next = clip.blobs[i];
      else if (next) {
        clip.blobs[i] = next;
        clip.readyCount++;
      }
    }
  }

  _fallbackCapture(clipIdx) {
    const clip = this.clips[clipIdx];
    const vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.src = clip.url;

    const c = document.createElement('canvas');
    c.width = 1440;
    c.height = 810;
    const ctx = c.getContext('2d', { alpha: false });
    let donePass = false;

    const grab = (idx) => new Promise((res) => {
      if (idx < 0 || idx >= clip.n || clip.blobs[idx]) return res();
      ctx.drawImage(vid, 0, 0, 1440, 810);
      c.toBlob((blob) => {
        if (blob) {
          clip.blobs[idx] = blob;
          clip.readyCount++;
          clip.progress = Math.min(1, clip.readyCount / clip.n);
          if (clipIdx === 0 && idx < 16) this.requestFrame(clipIdx, idx, 0);
          if (clipIdx === 0 && !this.clip1Triggered && clip.progress >= 0.85) {
            this._startClip(1);
          }
          this.onProgress(this.clips[0].progress, this.clips[1].progress);
        }
        res();
      }, 'image/jpeg', 0.9);
    });

    const fillMissing = async () => {
      if (donePass) return;
      donePass = true;
      vid.pause();
      for (let i = 0; i < clip.n; i++) {
        if (clip.blobs[i]) continue;
        await new Promise((res) => {
          const timeout = setTimeout(() => {
            vid.removeEventListener('seeked', onSeeked);
            res();
          }, 1500);
          const onSeeked = () => {
            clearTimeout(timeout);
            vid.removeEventListener('seeked', onSeeked);
            grab(i).then(res);
          };
          vid.addEventListener('seeked', onSeeked);
          vid.currentTime = (i + 0.5) / FPS;
        });
      }
      this._fillGaps(clipIdx);
      clip.done = true;
      clip.progress = 1;
      if (clipIdx === 0) this._startClip(1);
      this.onProgress(this.clips[0].progress, this.clips[1].progress);
      this.onFrameReady();
    };

    vid.addEventListener('loadeddata', () => {
      grab(0);
      if ('requestVideoFrameCallback' in vid) {
        vid.playbackRate = 1.5;
        const dur = (vid.duration && isFinite(vid.duration)) ? vid.duration : clip.n / FPS;
        const timer = setTimeout(fillMissing, (dur / 1.5 + 4) * 1000);
        const onFrame = (_now, meta) => {
          if (donePass) return;
          grab(Math.round(meta.mediaTime * FPS));
          if (!vid.ended && !vid.paused) vid.requestVideoFrameCallback(onFrame);
        };
        vid.addEventListener('ended', () => {
          clearTimeout(timer);
          fillMissing();
        });
        vid.requestVideoFrameCallback(onFrame);
        vid.play().catch(() => {
          clearTimeout(timer);
          fillMissing();
        });
      } else {
        fillMissing();
      }
    });
  }

  requestFrame(clipIdx, idx, bias = 0) {
    const clip = this.clips[clipIdx];
    if (!clip || idx < 0 || idx >= clip.n) return;
    if (clip.bitmaps.has(idx) || clip.decoding.has(idx) || !clip.blobs[idx]) return;
    const key = `${clipIdx}:${idx}`;
    if (this.wantSet.has(key)) return;
    this.wantSet.add(key);
    this.wantQueue.push({ clipIdx, idx, bias });
    this._pumpDecodeQueue();
  }

  prefetchWindow(clipIdx, frameIdx, scrollDir) {
    this.setFocus(clipIdx, frameIdx, scrollDir);
    const clip = this.clips[clipIdx];
    if (!clip) return;

    // Immediate pair always highest priority
    this.requestFrame(clipIdx, frameIdx, 0);
    this.requestFrame(clipIdx, frameIdx + 1, 0);

    // Directional prefetch window: further ahead in scroll direction, tight behind
    const ahead = 14;
    const behind = 6;
    for (let d = 1; d <= ahead; d++) {
      this.requestFrame(clipIdx, frameIdx + d * this.scrollDir, d * 0.5);
    }
    for (let d = 1; d <= behind; d++) {
      this.requestFrame(clipIdx, frameIdx - d * this.scrollDir, d * 0.8 + 1);
    }

    // Seam pre-warm so Clip 0 <-> Clip 1 never flashes or stalls
    if (clipIdx === 0 && frameIdx >= clip.n - 45) {
      this.ensureClipStarted(1);
      for (let i = 0; i < 12; i++) {
        this.requestFrame(1, i, 20 + i);
      }
    } else if (clipIdx === 1 && frameIdx <= 20) {
      const c0 = this.clips[0];
      for (let i = c0.n - 1; i >= c0.n - 10; i--) {
        this.requestFrame(0, i, 20 + (c0.n - i));
      }
    }

    this._pumpDecodeQueue();
  }

  _scoreTask(task) {
    if (task.clipIdx !== this.focusClip) {
      // Lower priority than current clip, except seam frames already given small bias
      return 1000 + task.bias + task.idx * 0.1;
    }
    const delta = task.idx - this.focusFrame;
    const dist = Math.abs(delta);
    // Slightly prefer frames in the direction of scroll
    const dirPenalty = delta * this.scrollDir < 0 ? 1.8 : 0;
    return dist + dirPenalty;
  }

  _pumpDecodeQueue() {
    while (this.activeDecodes < MAX_CONCURRENT_DECODES && this.wantQueue.length > 0) {
      // Prune already decoded/invalid tasks and pick highest priority relative to CURRENT focus
      let bestPos = -1;
      let bestScore = Infinity;
      for (let i = this.wantQueue.length - 1; i >= 0; i--) {
        const t = this.wantQueue[i];
        const clip = this.clips[t.clipIdx];
        if (!clip || clip.bitmaps.has(t.idx) || clip.decoding.has(t.idx) || !clip.blobs[t.idx]) {
          this.wantSet.delete(`${t.clipIdx}:${t.idx}`);
          this.wantQueue.splice(i, 1);
          continue;
        }
        // Drop stale far-away prefetch entries to keep queue crisp
        if (t.clipIdx === this.focusClip && Math.abs(t.idx - this.focusFrame) > 36) {
          this.wantSet.delete(`${t.clipIdx}:${t.idx}`);
          this.wantQueue.splice(i, 1);
          continue;
        }
        const score = this._scoreTask(t);
        if (score < bestScore) {
          bestScore = score;
          bestPos = i;
        }
      }

      if (bestPos === -1) break;
      const task = this.wantQueue.splice(bestPos, 1)[0];
      const key = `${task.clipIdx}:${task.idx}`;
      this.wantSet.delete(key);

      const clip = this.clips[task.clipIdx];
      clip.decoding.add(task.idx);
      this.activeDecodes++;

      decodeBlobToBitmap(clip.blobs[task.idx])
        .then((bmp) => {
          clip.decoding.delete(task.idx);
          clip.bitmaps.set(task.idx, bmp);
          this._evict(task.clipIdx);
          if (task.clipIdx === this.focusClip && Math.abs(task.idx - this.focusFrame) <= 2) {
            this.onFrameReady();
          }
        })
        .catch(() => {
          clip.decoding.delete(task.idx);
        })
        .finally(() => {
          this.activeDecodes--;
          this._pumpDecodeQueue();
        });
    }
  }

  _evict(clipIdx) {
    const clip = this.clips[clipIdx];
    const limit = clipIdx === this.focusClip ? ACTIVE_CACHE_MAX : INACTIVE_CACHE_MAX;
    while (clip.bitmaps.size > limit) {
      let farIdx = -1;
      let farDist = -1;
      const anchor = clipIdx === this.focusClip
        ? this.focusFrame
        : (clipIdx === 0 ? clip.n - 1 : 0);

      for (const k of clip.bitmaps.keys()) {
        const dist = Math.abs(k - anchor);
        if (dist > farDist) {
          farDist = dist;
          farIdx = k;
        }
      }
      if (farIdx === -1) break;
      const old = clip.bitmaps.get(farIdx);
      if (old && old.close) old.close();
      clip.bitmaps.delete(farIdx);
    }
  }

  getBest(clipIdx, idx) {
    const clip = this.clips[clipIdx];
    if (!clip) return null;

    if (clip.bitmaps.has(idx)) {
      return { bmp: clip.bitmaps.get(idx), key: `${clipIdx}:${idx}`, idx, exact: true };
    }

    // Search outward across the entire clip so the canvas never blanks or flashes
    for (let d = 1; d < clip.n; d++) {
      const lo = idx - d;
      if (lo >= 0 && clip.bitmaps.has(lo)) {
        return { bmp: clip.bitmaps.get(lo), key: `${clipIdx}:${lo}`, idx: lo, exact: false };
      }
      const hi = idx + d;
      if (hi < clip.n && clip.bitmaps.has(hi)) {
        return { bmp: clip.bitmaps.get(hi), key: `${clipIdx}:${hi}`, idx: hi, exact: false };
      }
    }

    if (clipIdx === 0 && idx < 30 && this.posterBitmap) {
      return { bmp: this.posterBitmap, key: 'poster', idx: 0, exact: true };
    }
    return null;
  }
}
