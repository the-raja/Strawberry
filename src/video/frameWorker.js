import MP4Box from 'mp4box';

const FPS = 25;
const TARGET_W = 1440;
const TARGET_H = 810;
const JPEG_QUALITY = 0.9;
const MAX_DECODE_QUEUE = 10;

async function pickConfig(baseConfig) {
  const modes = ['prefer-hardware', 'no-preference', 'prefer-software'];
  for (const hardwareAcceleration of modes) {
    try {
      const candidate = { ...baseConfig, hardwareAcceleration };
      const support = await VideoDecoder.isConfigSupported(candidate);
      if (support && support.supported) {
        return support.config || candidate;
      }
    } catch {
      // Try next acceleration mode
    }
  }
  return null;
}

function getBoxDescription(trak) {
  for (const entry of trak.mdia.minf.stbl.stsd.entries) {
    const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
    if (box) {
      const stream = new MP4Box.DataStream(undefined, 0, MP4Box.DataStream.BIG_ENDIAN);
      box.write(stream);
      const len = Math.max(0, stream.position - 8);
      return len > 0 ? new Uint8Array(stream.buffer, 8, len) : new Uint8Array(stream.buffer, 8);
    }
  }
  return undefined;
}

function findNearestIndex(sortedPts, targetPts) {
  let lo = 0;
  let hi = sortedPts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sortedPts[mid] < targetPts) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(sortedPts[lo - 1] - targetPts) <= Math.abs(sortedPts[lo] - targetPts)) {
    return lo - 1;
  }
  return lo;
}

function waitForQueue(decoder, getOpenFrames) {
  return new Promise((resolve) => {
    const check = () => {
      if (decoder.state === 'closed' || (decoder.decodeQueueSize <= MAX_DECODE_QUEUE && getOpenFrames() < 4)) {
        resolve();
      } else {
        setTimeout(check, 4);
      }
    };
    check();
  });
}

async function decodeClip(clipIdx, url, totalFrames) {
  const res = await fetch(url, { mode: 'cors', cache: 'force-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  buf.fileStart = 0;

  const mp4 = MP4Box.createFile();
  let track = null;
  let description = undefined;
  const allSamples = [];

  await new Promise((resolve, reject) => {
    let settled = false;
    const done = (err) => {
      if (settled) return;
      settled = true;
      err ? reject(err) : resolve();
    };

    mp4.onError = (e) => done(e instanceof Error ? e : new Error(String(e)));

    mp4.onReady = (info) => {
      track = info.videoTracks[0];
      if (!track) return done(new Error('No video track'));
      const trak = mp4.getTrackById(track.id);
      description = getBoxDescription(trak);
      const expected = track.nb_samples || totalFrames;
      mp4.setExtractionOptions(track.id, null, { nbSamples: Math.max(1000, expected) });
      mp4.start();
    };

    mp4.onSamples = (_id, _user, samples) => {
      for (let i = 0; i < samples.length; i++) {
        allSamples.push(samples[i]);
      }
    };

    mp4.appendBuffer(buf);
    mp4.flush();
    // Allow microtask/sync extraction callbacks to settle
    setTimeout(() => done(), 0);
  });

  if (!track || allSamples.length === 0) {
    throw new Error('No video samples extracted');
  }

  const baseConfig = {
    codec: track.codec,
    codedWidth: track.video.width,
    codedHeight: track.video.height,
    description
  };

  const config = await pickConfig(baseConfig);
  if (!config) {
    throw new Error(`Unsupported codec config: ${track.codec}`);
  }

  // Build exact presentation timestamp map so B-frames / edit lists never skip or shift indices
  const sortedPts = allSamples
    .map((s) => Math.round((s.cts * 1e6) / s.timescale))
    .sort((a, b) => a - b);

  // Two small canvases avoid any overwrite race while keeping JPEG encode overlapped
  const canvases = [
    new OffscreenCanvas(TARGET_W, TARGET_H),
    new OffscreenCanvas(TARGET_W, TARGET_H)
  ];
  const ctxs = canvases.map((c) => c.getContext('2d', { alpha: false }));
  const canvasBusy = [Promise.resolve(), Promise.resolve()];
  let rr = 0;

  const seen = new Set();
  const pendingBlobs = [];
  let decoderError = null;
  let encodedCount = 0;
  let openFrames = 0;
  const maxOut = Math.min(totalFrames, Math.max(allSamples.length, totalFrames));

  const decoder = new VideoDecoder({
    output: (frame) => {
      const pts = Math.round(frame.timestamp);
      let idx = -1;
      if (sortedPts.length === totalFrames) {
        idx = findNearestIndex(sortedPts, pts);
      } else {
        const minPts = sortedPts[0];
        idx = Math.round(((pts - minPts) / 1e6) * FPS);
      }
      idx = Math.min(totalFrames - 1, Math.max(0, idx));

      if (seen.has(idx)) {
        frame.close();
        return;
      }
      seen.add(idx);
      openFrames++;

      const slot = rr;
      rr = (rr + 1) & 1;
      const canvas = canvases[slot];
      const ctx = ctxs[slot];

      const task = canvasBusy[slot]
        .then(() => {
          ctx.drawImage(frame, 0, 0, TARGET_W, TARGET_H);
          frame.close();
          openFrames = Math.max(0, openFrames - 1);
          return canvas.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY });
        })
        .then((blob) => {
          encodedCount++;
          self.postMessage({
            type: 'frame',
            clipIdx,
            idx,
            blob,
            progress: encodedCount / maxOut
          });
        })
        .catch(() => {
          try { frame.close(); } catch { /* already closed */ }
          openFrames = Math.max(0, openFrames - 1);
        });

      canvasBusy[slot] = task;
      pendingBlobs.push(task);
    },
    error: (err) => {
      decoderError = err;
    }
  });

  decoder.configure(config);

  for (let i = 0; i < allSamples.length; i++) {
    if (decoderError) break;
    if (decoder.decodeQueueSize > MAX_DECODE_QUEUE || openFrames >= 4) {
      await waitForQueue(decoder, () => openFrames);
    }
    const s = allSamples[i];
    decoder.decode(
      new EncodedVideoChunk({
        type: s.is_sync ? 'key' : 'delta',
        timestamp: Math.round((s.cts * 1e6) / s.timescale),
        duration: Math.round((s.duration * 1e6) / s.timescale),
        data: s.data
      })
    );
  }

  if (decoderError) {
    try { decoder.close(); } catch { /* ignore */ }
    throw decoderError;
  }

  if (decoder.state !== 'closed') {
    await decoder.flush();
    decoder.close();
  }

  await Promise.all(pendingBlobs);

  if (seen.size === 0) {
    throw new Error('No frames decoded');
  }

  self.postMessage({ type: 'done', clipIdx, decoded: seen.size });
}

self.onmessage = async (e) => {
  const { clipIdx, url, totalFrames } = e.data;
  try {
    await decodeClip(clipIdx, url, totalFrames);
  } catch (err) {
    self.postMessage({ type: 'error', clipIdx, message: err?.message || String(err) });
  }
};
