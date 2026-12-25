import './styles/main.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { StageRenderer } from './webgl/StageRenderer.js';
import { FrameCache } from './video/FrameCache.js';

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

const VID1_URL = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261219_024045_f0fa407b-052a-4711-8b6b-f4a0814440a9.mp4';
const VID2_URL = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261218_120414_6b08c7e4-e655-4af2-9840-86e98377dbe0.mp4';
const STILL_URL = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261218_115658_f56b9fdb-2abf-43f5-bd03-04c269af288a.png';
const resizer = (w) => `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(STILL_URL)}&w=${w}&q=85`;

const CREAM_TOP = 1.58;
const CAKE_TOP = 2.77;
const PIN_LEN = 1.3;
const P_MAX = 1.17;
const FPS = 25;

// Balanced, silky-smooth keyframes (no abrupt 10x speed jumps!)
// Video 1: melt -> pour -> cream hit (~1.60) -> RAPTURE (~1.75) -> cake formed (2.77)
const MAP1 = [
  [0.00, 0.00],
  [0.35, 0.90],
  [0.85, 1.95],
  [1.30, 2.95],
  [1.60, 3.62],
  [1.80, 4.08],
  [2.30, 5.15],
  [2.77, 6.12]
];

// Video 2: shortcake sliced -> golden crumb burst
const MAP2 = [
  [0.00, 0.00],
  [0.30, 1.15],
  [0.72, 2.95],
  [1.00, 4.20]
];

// Chapter stops for interactive arrows & dots (in viewport heights of scroll)
const CHAPTER_STOPS = [0, 0.85, CREAM_TOP, CAKE_TOP + 0.36, CAKE_TOP + PIN_LEN];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Fritsch-Carlson monotone cubic Hermite spline (C1 smooth, strictly monotonic, zero overshoot)
function buildMonotoneSpline(pts) {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const dx = new Array(n - 1);
  const dy = new Array(n - 1);
  const m = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xs[i + 1] - xs[i];
    dy[i] = ys[i + 1] - ys[i];
    m[i] = dy[i] / dx[i];
  }
  const tangents = new Array(n);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (m[i - 1] + m[i]) * 0.5;
    }
  }
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-6) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m[i];
      const b = tangents[i + 1] / m[i];
      const sum = a * a + b * b;
      if (sum > 9) {
        const t = 3 / Math.sqrt(sum);
        tangents[i] = t * a * m[i];
        tangents[i + 1] = t * b * m[i];
      }
    }
  }

  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = dx[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * ys[i] + h10 * h * tangents[i] + h01 * ys[i + 1] + h11 * h * tangents[i + 1];
  };
}

const mapClip1 = buildMonotoneSpline(MAP1);
const mapClip2 = buildMonotoneSpline(MAP2);

const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = rmQuery.matches;

const root = document.documentElement;
const body = document.body;
const stage = document.getElementById('stage');
const miniBerry = document.querySelector('.mini-berry');
const ctaBerry = document.querySelector('.cta-berry');
const heroCopy = document.querySelector('.hero-copy');
const arrowPrev = document.querySelector('.arrow.prev');
const arrowNext = document.querySelector('.arrow.next');
const bandCopy = document.querySelector('.band-copy');
const creamCopy = document.querySelector('.cream-copy');
const dotsEl = document.querySelector('.dots');
const dotButtons = Array.from(document.querySelectorAll('.dot'));
const raptureEl = document.querySelector('.rapture');
const cakeBg2 = document.querySelector('.cake-bg2');
const t3Lbl = document.querySelector('.t3-lbl');
const t3Title = document.querySelector('.t3-title');
const ctaEl = document.querySelector('.cta');
const sideInd = document.querySelector('.side-ind');
const sideStar = document.querySelector('.side-star');
const railLbl = document.querySelector('.rail-lbl');
const railFill = document.querySelector('.rail-fill');
const plusEl = document.querySelector('.plus');
const loadBar = document.querySelector('.load-bar');
const loadBarFill = document.querySelector('.load-bar-fill');

const renderer = new StageRenderer(stage);
const cache = new FrameCache(
  [
    { url: VID1_URL, n: 154 },
    { url: VID2_URL, n: 106 }
  ],
  () => renderer.invalidate(),
  (p0) => {
    if (!loadBar || !loadBarFill) return;
    loadBarFill.style.transform = `scaleX(${clamp(p0, 0, 1)})`;
    if (p0 >= 0.995) {
      loadBar.classList.add('done');
    }
  }
);

// Single-source-of-truth smooth inertia scroll via Lenis
let lenis = null;
function initLenis() {
  if (lenis) {
    lenis.destroy();
    lenis = null;
  }
  if (reducedMotion) return;
  lenis = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
    wheelMultiplier: 0.82,
    touchMultiplier: 1.0,
    syncTouch: false
  });
}

function scrollToChapter(sTarget, duration = 1.35) {
  const targetPx = sTarget * vh;
  if (lenis) {
    lenis.scrollTo(targetPx, {
      duration,
      easing: (t) => 1 - Math.pow(1 - t, 4)
    });
  } else {
    window.scrollTo({ top: targetPx, behavior: reducedMotion ? 'auto' : 'smooth' });
  }
}

rmQuery.addEventListener('change', (e) => {
  reducedMotion = e.matches;
  initLenis();
});

// Viewport & portrait tier
let vw = window.innerWidth;
let vh = window.innerHeight;
let isPortrait = false;
let lastW = 0;
let lastH = 0;
let sideTrackPx = 0;

function updateViewport(force) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pt = w <= 820 || (h > w && w <= 1100);
  root.classList.toggle('pt', pt);
  isPortrait = pt;
  vw = w;

  if (force || !pt || w !== lastW || Math.abs(h - lastH) > 120) {
    vh = h;
    lastW = w;
    lastH = h;
    root.style.setProperty('--H', `${h}px`);
  }
  sideTrackPx = vh * 0.36;
  renderer.resize(vw, vh);
}

// Poster & cut-outs
function loadPoster() {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 1440;
    c.height = 810;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0CF714';
    ctx.fillRect(0, 0, 1440, 810);
    const sw = img.naturalWidth * 0.7202;
    const sh = img.naturalHeight * 0.7202;
    ctx.drawImage(img, (1440 - sw) / 2, (810 - sh) / 2, sw, sh);
    createImageBitmap(c).then((bmp) => cache.setPoster(bmp));
  };
  img.src = resizer(1440);
}

function loadCutout() {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const scale = img.naturalWidth / 1440;
    const sx = Math.round(140 * scale);
    const sy = Math.round(66 * scale);
    const sw = Math.round(640 * scale);
    const sh = Math.round(654 * scale);

    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const id = ctx.getImageData(0, 0, sw, sh);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const mx = Math.max(r, b);
      const a = 1 - smoothstep(0.10, 0.38, (g - mx) / 255);
      d[i + 1] = Math.min(g, mx * 0.96);
      d[i + 3] = Math.round(a * 255);
    }
    ctx.putImageData(id, 0, 0);
    const url = c.toDataURL('image/png');
    miniBerry.onload = () => miniBerry.classList.add('loaded');
    miniBerry.src = url;
    ctaBerry.src = url;
  };
  img.src = resizer(720);
}

// Rail state
let railIdx = 1;
let railTimer = null;
function setRailSection(idx) {
  if (idx === railIdx) return;
  railIdx = idx;
  railLbl.style.opacity = '0';
  clearTimeout(railTimer);
  railTimer = setTimeout(() => {
    railLbl.textContent = `SECTION ${idx}`;
    railLbl.style.opacity = '1';
  }, 180);
}

// Active dot indicator
let activeDotIdx = 0;
function setActiveDot(idx) {
  if (idx === activeDotIdx) return;
  activeDotIdx = idx;
  dotButtons.forEach((btn, i) => {
    const isAct = i === idx;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });
}

// Interactive navigation helpers
arrowNext?.addEventListener('click', () => {
  const s = (lenis ? lenis.scroll : window.scrollY) / Math.max(vh, 1);
  const next = CHAPTER_STOPS.find((stop) => stop > s + 0.08) ?? CHAPTER_STOPS[CHAPTER_STOPS.length - 1];
  scrollToChapter(next, 1.35);
});

arrowPrev?.addEventListener('click', () => {
  const s = (lenis ? lenis.scroll : window.scrollY) / Math.max(vh, 1);
  const prev = [...CHAPTER_STOPS].reverse().find((stop) => stop < s - 0.08) ?? 0;
  scrollToChapter(prev, 1.25);
});

document.querySelector('.read-more')?.addEventListener('click', () => {
  scrollToChapter(0.88, 1.25);
});

dotButtons.forEach((btn, i) => {
  btn.addEventListener('click', () => scrollToChapter(CHAPTER_STOPS[i], 1.3));
});

// Unified frame-locked GSAP ticker loop
let prevS = 0;
let scrollDir = 1;
const bootTime = performance.now();

gsap.ticker.lagSmoothing(0);
gsap.ticker.add(() => {
  const now = performance.now();

  // Step Lenis first so lenis.scroll is 100% phase-locked with the DOM and WebGL this frame
  if (lenis) lenis.raf(now);

  const rawScroll = lenis ? lenis.scroll : window.scrollY;
  const s = rawScroll / Math.max(vh, 1);
  const deltaS = s - prevS;
  if (Math.abs(deltaS) > 0.0002) {
    scrollDir = deltaS > 0 ? 1 : -1;
  }
  prevS = s;

  const p = clamp(((s - CAKE_TOP) / PIN_LEN) * P_MAX, 0, P_MAX);

  // Start clip 1 proactively if user scrolls past halfway before clip 0 finishes
  if (s > 1.7) cache.ensureClipStarted(1);

  let clipIdx = 0;
  let t = 0;
  let ds = 0;

  if (reducedMotion) {
    if (s < CAKE_TOP) {
      clipIdx = 0;
      t = s < 0.98 ? 0 : (s < 2.0 ? 2.6 : 6.12);
    } else {
      clipIdx = 1;
      ds = 1;
      t = p > 0.9 ? 4.2 : 0;
    }
  } else {
    if (s < CAKE_TOP) {
      clipIdx = 0;
      t = mapClip1(s);
    } else {
      clipIdx = 1;
      // Smoothly ramp despill across the first moments of clip 1 instead of hard-snapping
      ds = smoothstep(0, 0.06, p);
      t = mapClip2(Math.min(p, 1));
    }
  }

  // Prefetch directional window & draw WebGL frame
  const clip = cache.clips[clipIdx];
  const f = clamp(t * FPS, 0, clip.n - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(i0 + 1, clip.n - 1);
  const m = f - i0;

  cache.prefetchWindow(clipIdx, i0, scrollDir);

  let r0 = cache.getBest(clipIdx, i0);
  let r1 = cache.getBest(clipIdx, i1);
  let drawDs = ds;

  // Seamless boundary safeguard: if Clip 1 hasn't decoded a single frame yet, hold Clip 0's end frame
  if (clipIdx === 1 && !r0) {
    const c0 = cache.clips[0];
    r0 = cache.getBest(0, c0.n - 1);
    r1 = r0;
    drawDs = 0;
  }

  renderer.draw(r0, r1, m, drawDs);

  // Stage placement & hero idle sway
  const cw = renderer.cw;
  const ch = renderer.ch;
  let cx = vw / 2;
  if (isPortrait) {
    let fx = 0.50;
    if (clipIdx === 0) {
      fx = t <= 2.0 ? 0.36 : (t >= 2.6 ? 0.50 : 0.36 + smoothstep(2.0, 2.6, t) * 0.14);
    }
    cx = clamp(vw / 2 + (0.5 - fx) * cw, vw - cw / 2, cw / 2);
  }
  const x = cx - cw / 2;
  const y = (vh - ch) / 2;

  if (!reducedMotion && s < 0.14) {
    const swayFade = 1 - smoothstep(0, 0.14, s);
    const angle = 8 * Math.sin((2 * Math.PI * (now - bootTime)) / 4400) * swayFade;
    const ox = cw * 0.370;
    const oy = ch * 0.487;
    stage.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1) translate(${ox}px, ${oy}px) rotate(${angle}deg) translate(${-ox}px, ${-oy}px)`;
  } else {
    stage.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1)`;
  }

  // Connected scroll choreography (GPU transform/translate + opacity only)
  if (!reducedMotion) {
    // Hero copy gentle exit lift & fade
    if (heroCopy) {
      const heroOut = ramp(s, 0.04, 0.58);
      heroCopy.style.translate = `0 ${(-heroOut * 42).toFixed(2)}px`;
      heroCopy.style.opacity = `${(1 - smoothstep(0.08, 0.52, s)).toFixed(4)}`;
    }

    // Mini berry depth parallax (composes cleanly with CSS transform @keyframes drift)
    if (miniBerry) {
      const mbLift = clamp(s, 0, 1.1) * -65;
      miniBerry.style.translate = `0 ${mbLift.toFixed(2)}px`;
    }

    // Side arrows ease out cleanly as hero leaves
    const arrowAlpha = (1 - smoothstep(0.04, 0.32, s)) * 0.95;
    if (arrowPrev) {
      arrowPrev.style.opacity = `${arrowAlpha.toFixed(4)}`;
      arrowPrev.style.pointerEvents = arrowAlpha > 0.1 ? 'auto' : 'none';
    }
    if (arrowNext) {
      arrowNext.style.opacity = `${arrowAlpha.toFixed(4)}`;
      arrowNext.style.pointerEvents = arrowAlpha > 0.1 ? 'auto' : 'none';
    }

    // Band copy subtle depth drift
    if (bandCopy) {
      const bProg = ramp(s, 0.55, 1.65);
      bandCopy.style.translate = `0 ${((0.5 - bProg) * 34).toFixed(2)}px`;
    }

    // Cream copy subtle depth drift
    if (creamCopy) {
      const cProg = ramp(s, 1.0, 2.3);
      creamCopy.style.translate = `0 ${((0.5 - cProg) * 26).toFixed(2)}px`;
    }

    // Plus subtle rotation synced to scroll
    if (plusEl) {
      plusEl.style.transform = `rotate(${(s * 45).toFixed(2)}deg)`;
    }
  }

  // Dots dash morph + active chapter sync
  dotsEl.classList.toggle('dashes', s > 0.38 && s < 1.2);
  if (s < 0.45) setActiveDot(0);
  else if (s < 1.32) setActiveDot(1);
  else if (s < 2.52) setActiveDot(2);
  else if (p < 0.92) setActiveDot(3);
  else setActiveDot(4);

  if (reducedMotion) {
    raptureEl.style.opacity = s >= 1.735 ? 1 : 0;
    raptureEl.style.transform = 'translate(-50%, -50%)';
    const showTitle = p >= 0.32 && p < 0.87;
    t3Lbl.style.opacity = p >= 0.18 && p < 0.87 ? 1 : 0;
    t3Lbl.style.transform = 'translate3d(0, 0, 0)';
    t3Title.style.opacity = showTitle ? 1 : 0;
    t3Title.style.transform = 'translate3d(0, 0, 0)';
    const showCta = p >= 1.15;
    ctaEl.style.opacity = showCta ? 1 : 0;
    ctaEl.style.transform = 'translate3d(0, 0, 0)';
    ctaBerry.style.opacity = showCta ? 1 : 0;
    ctaBerry.style.translate = '0 0';
    cakeBg2.style.opacity = showCta ? 1 : 0;
    ctaEl.classList.toggle('on', p > 0.5);
    sideInd.style.opacity = s >= 2.77 ? 1 : 0;
    sideStar.style.transform = `translate(-50%, -50%) translate3d(0, ${((p / P_MAX) * sideTrackPx).toFixed(2)}px, 0)`;
  } else {
    // RAPTURE: editorial scale settle + vertical drift + opacity
    const rapIn = easeOutCubic(ramp(s, 1.56, 1.78));
    const rapDrift = ramp(s, 1.56, 2.72);
    const rapY = (1 - rapIn) * 28 - rapDrift * 18;
    const rapScale = 1.07 - rapIn * 0.07;
    raptureEl.style.opacity = `${rapIn.toFixed(4)}`;
    raptureEl.style.transform = `translate(-50%, -50%) translate3d(0, ${rapY.toFixed(2)}px, 0) scale(${rapScale.toFixed(4)})`;

    // Pinned Section 3: staggered upward glide in, unified soft drift out
    const out = easeInOutSine(ramp(p, 0.80, 0.88));
    const outAlpha = 1 - out;

    const lblIn = easeOutCubic(ramp(p, 0.06, 0.18));
    t3Lbl.style.opacity = `${(lblIn * outAlpha).toFixed(4)}`;
    t3Lbl.style.transform = `translate3d(0, ${(((1 - lblIn) * 18) - out * 14).toFixed(2)}px, 0)`;

    const titleIn = easeOutCubic(ramp(p, 0.28, 0.42));
    t3Title.style.opacity = `${(titleIn * outAlpha).toFixed(4)}`;
    t3Title.style.transform = `translate3d(0, ${(((1 - titleIn) * 28) - out * 18).toFixed(2)}px, 0)`;

    // CTA & berry finale reveal
    const ctaIn = easeOutCubic(ramp(p, 0.90, 1.15));
    ctaEl.style.opacity = `${ctaIn.toFixed(4)}`;
    ctaEl.style.transform = `translate3d(0, ${((1 - ctaIn) * 26).toFixed(2)}px, 0)`;
    ctaEl.classList.toggle('on', ctaIn > 0.5);

    ctaBerry.style.opacity = `${ctaIn.toFixed(4)}`;
    ctaBerry.style.translate = `0 ${((1 - ctaIn) * 22).toFixed(2)}px`;
    ctaBerry.style.scale = `${(0.92 + ctaIn * 0.08).toFixed(4)}`;

    cakeBg2.style.opacity = `${ctaIn.toFixed(4)}`;

    // Side indicator & GPU-composited star glide + subtle spin
    sideInd.style.opacity = `${smoothstep(2.60, 2.77, s).toFixed(4)}`;
    const starY = (p / P_MAX) * sideTrackPx;
    const starRot = (p / P_MAX) * 180;
    sideStar.style.transform = `translate(-50%, -50%) translate3d(0, ${starY.toFixed(2)}px, 0) rotate(${starRot.toFixed(2)}deg)`;
  }

  // Rail (GPU scaleY, zero layout thrash)
  let sec = 4;
  let prog = 0;
  if (s < 1.08) {
    sec = 1;
    prog = s / 1.08;
  } else if (s < 2.27) {
    sec = 2;
    prog = (s - 1.08) / 1.19;
  } else if (p < 0.92) {
    sec = 3;
    prog = (s - 2.27) / (0.5 + (0.92 * PIN_LEN) / P_MAX);
  } else {
    sec = 4;
    prog = (p - 0.92) / (P_MAX - 0.92);
  }
  setRailSection(sec);
  railFill.style.transform = `scaleY(${clamp(prog, 0.08, 1).toFixed(4)})`;

  // Chrome colour flips (exact match with DOM positions)
  const creamTop = (CREAM_TOP - s) * vh;
  const cakeTop = (CAKE_TOP - s) * vh;
  const uPx = isPortrait ? 1 : Math.min(vw / 1440, vh / 635);
  const overCream = (lineY) => creamTop <= lineY && lineY < cakeTop;
  body.classList.toggle('light-nav', overCream(36 * uPx));
  body.classList.toggle('light-rail', overCream(vh / 2));
  body.classList.toggle('light-plus', overCream(vh - 50 * uPx));
});

// Load entrance (GSAP)
let entranceRan = false;
function runEntrance() {
  if (entranceRan) return;
  entranceRan = true;
  root.classList.remove('rv-pending');
  if (reducedMotion) return;
  const els = document.querySelectorAll('[data-rv]');
  gsap.fromTo(
    els,
    { opacity: 0, y: 24 },
    {
      opacity: 1,
      y: 0,
      duration: 1,
      stagger: 0.085,
      delay: 0.12,
      ease: 'power3.out',
      clearProps: 'transform'
    }
  );
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(runEntrance);
}
setTimeout(runEntrance, 400);

// Scroll reveals (.rv)
const rvEls = document.querySelectorAll('.rv');
if (!reducedMotion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -12% 0px' }
  );
  rvEls.forEach((el) => io.observe(el));
} else {
  rvEls.forEach((el) => el.classList.add('in'));
}

// Boot
updateViewport(true);
window.addEventListener('resize', () => updateViewport(false));
initLenis();
loadPoster();
loadCutout();

setTimeout(() => cache.startCapture(), 150);
