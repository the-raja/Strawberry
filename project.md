# Rubelle Strawberry Slow Melt: scroll story (exact recreation brief) 
Build a single-page, scroll-driven landing page for a fictional dessert brand called **Rubelle** 
("Strawberry Slow Melt"). Four sections scroll in the normal way, while one fixed full-screen 
WebGL canvas behind the text plays two transparent videos frame by frame, driven by the scroll 
position. The first video shows a glossy strawberry melting into a stream of ruby coulis that 
pours down into a swirl of whipped cream, and then a strawberry shortcake forming. The 
second video, in a pinned last section, shows the cake being sliced, with a burst of golden 
crumbs. 
The story, in order: 
1. **Hero** (dark ruby): "LET IT POUR". The strawberry sways gently on load. 
2. **Band** (dark): "Ruby. Velvety. Absolutely unreasonably luscious." The strawberry starts to 
melt. 
3. **Cream** (light cream): "CREAM". The coulis pours into the cream, then the giant word 
"RAPTURE" fades in as the cake forms. 
4. **Cake** (dark, pinned): "Section 3 — SHORTCAKE." over the slicing clip, then the call to 
action "POUR INTO IT." and "SHOP SHORTCAKE". 
Recreate it exactly as described below: every element, colour, size, position, font, asset URL 
and motion value. --- 
## 1. Tech and structure - One `index.html` with an inline `<style>` and one inline `<script>` (a strict-mode IIFE). No 
frameworks or libraries. - `<html lang="en" class="rv-pending">`. The class is removed when the load entrance starts. - `<body>` contains, in this order: 
1. `<header class="nav">`: fixed. 
2. `<aside class="rail">`: fixed section rail on the left. 
3. `<svg class="plus">`: a fixed plus sign, bottom left. 
4. `<button class="chat">`: a fixed round chat button, bottom right. 
5. `<div class="side-ind">`: a fixed right-hand progress line with a star, visible only in the 
pinned section. 
6. `<canvas id="stage">`: the fixed WebGL video canvas, `z-index: 2`, `pointer-events: none`. 
7. `<main>` with four `<section>`s: `.s-hero`, `.s-band`, `.s-cream`, `.s-cake`. 
8. Fixed overlays for the pinned section: `.t3` (title), `img.cta-berry`, `.cta` (call to action). 
- Stacking: the canvas is `z-index: 2`, section text `z-index: 3`, so all copy sits in front of the 
video. `.s-cake` has `z-index: 1`, the pinned overlays `z-index: 4`, and the fixed chrome `z-index: 
8` (side indicator 7). - `history.scrollRestoration = 'manual'` and `scrollTo(0, 0)` on load, so the page always starts at 
the top. 
## 2. Assets (direct links, use exactly these) 
All three are generation results on flat chroma green (#0CF714 area) with no background. The 
page draws every background itself in CSS; the green is keyed out in WebGL. - **Video 1: strawberry melt → pour → cake forms.** 1920×1080, 25 fps, 154 frames, 6.16 s, no 
audio, 6.8 MB, CORS-enabled: 
`https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/
hf_20261219_024045_f0fa407b-052a-4711-8b6b-f4a0814440a9.mp4` - **Video 2: the shortcake sliced, crumbs burst.** 1920×1080, 25 fps, 106 frames, 4.24 s, no 
audio, 9.1 MB: 
`https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/
hf_20261218_120414_6b08c7e4-e655-4af2-9840-86e98377dbe0.mp4` - **Strawberry still** (the hero berry on flat green; used for the poster frame, the blurred floating 
mini-berry and the CTA berry): 
`https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/
hf_20261218_115658_f56b9fdb-2abf-43f5-bd03-04c269af288a.png` 
Always load it through the resizer: `https://images.higgs.ai/?
default=1&output=webp&url=<encodeURIComponent(still URL)>&w=<width>&q=85`, with 
`w=1440` for the poster and `w=720` for the cut-outs. 
Load videos and images with `crossOrigin = 'anonymous'` (required, the canvas reads their 
pixels). Videos are never shown as `<video>` elements. 
## 3. Fonts 
Self-hosted variable woff2 files (latin), embedded as base64 in the standalone file: - **Bodoni Moda** (Google Fonts, variable weight 400–900, upright). Used for every headline, 
the wordmark and the band copy, through the class `.serif`: `font-family: "Bodoni Moda", "Didot", 
Georgia, serif; font-weight: 500; font-optical-sizing: none; font-variation-settings: "opsz" 11`. 
Turning optical sizing off and pinning opsz 11 gives the high-contrast, hairline Didone look at 
every size. - **Inter** (Google Fonts, variable weight 100–900). Body font: `font-family: "Inter", system-ui, 
sans-serif`, `-webkit-font-smoothing: antialiased`. - Google Fonts sources: `https://fonts.google.com/specimen/Bodoni+Moda` and `https://
fonts.google.com/specimen/Inter`. - `@font-face` for each with `font-display: swap`; both are preloaded in the page version. 
## 4. Colours 
| Token | Hex | Use | 
|---|---|---| 
| `--night` | `#1e0708` | page background, dark ends of gradients, button hover text | 
| `--stage` | `#631112` | reserved stage red | 
| `--cream` | `#F7E5D9` | cream section | 
| `--fruit` | `#8A2520` | the giant word "RAPTURE" | 
| `--accent` | `#D28A6A` | chat button, rail track, the 2px line on top of the cake section | 
| `--textL` | `#F8EEE6` | light text | 
| `--textD` | `#2A0E0C` | dark text over the cream section | 
| `--creamHead` | `#4A1210` | the "CREAM" headline | 
Section backgrounds: - Hero: `radial-gradient(ellipse 62% 78% at 31% 52%, #4c0e0f 0%, #2f0a0b 46%, #1e0708 
100%)` (a soft ruby glow behind the berry). - Band: `linear-gradient(#1e0708, #1c0607)`. - Cream: `radial-gradient(ellipse 60% 55% at 40% 50%, #fbeee5 0%, #F7E5D9 70%)`. - Cake: `#170707`, with `box-shadow: 0 -2px 0 #D28A6A` as a thin accent line along its top 
edge. Its sticky inner backdrop `.cake-bg` is `radial-gradient(ellipse 62% 72% at 50% 40%, 
#5a1315 0%, #3d0c0e 44%, #170707 100%)`, and a second layer `.cake-bg2` (`radial
gradient(ellipse 70% 60% at 50% 92%, #521012 0%, #2a0809 50%, #1c0607 100%)`) fades in 
with the CTA. 
## 5. Units and layout tiers - `--H` is the viewport height in px, set from JavaScript (`innerHeight`). On phones it only 
updates when the width changes or the height jumps more than 120px, so the address bar 
showing or hiding doesn't make the layout jump. - Desktop design unit: `--u: min(calc(100vw / 1440), calc(var(--H) / 635))`. Every desktop size 
below is written as N×`--u`, from a 1440-wide frame. - **Portrait tier** (`html.pt`), when `innerWidth <= 820`, or when the screen is taller than wide 
and at most 1100 wide. Then `--u: min(calc(100vw / 390), calc(var(--H) / 700))` and the 
overrides in section 12 apply. - Minimum sizes keep small screens readable: `max(11px, …)` on labels and small text, 
`max(12px, …)` on copy and buttons, and touch targets at least 24px (chat 44px). 
## 6. Elements and exact text 
### Nav (fixed, `z-index: 8`) - Box: `left: 84u; right: 41u; top: 12u; height: 46u`, flex, space-between, align centre. Colour `--
textL`, with `transition: color .35s ease`. It turns `--textD` when the cream section is under its 
middle line (`body.light-nav`). 
- Left: brand, baseline-aligned, no wrap. Wordmark `RUBELLE` (`.serif`, 33u, letter-spacing 
.005em, line-height 1). Then the tagline `— Strawberry Slow Melt` (Inter 23.5u, margin-left 16u, 
raised by 4u, letter-spacing -.005em). - Right (gap 38u): - `SUBSCRIBE` pill: 158u × 46u, 2px solid currentColor border, radius 999px, Inter 600, 
`max(11px, 16.5u)`, letter-spacing .06em. - Burger: 35u × 24u (min 24×24), three bars each `max(2px, 2.5u)` tall, radius 2px, 
currentColor, spaced between. - Hover on SUBSCRIBE (and on both pills): background `--textL`, text `--night`, `transition: 
background .3s, color .3s`. 
### Section rail (fixed, left, `z-index: 8`) - `left: 29u; top: 0; bottom: 0; width: 16u`, colour `--textL` (`--textD` over the cream section, 
`body.light-rail`). - Label `SECTION 1` at `top: 29.1%`: vertical text (`writing-mode: vertical-rl; transform: 
rotate(180deg)`, reading bottom to top), Inter 500, `max(11px, 15u)`, letter-spacing .19em, line
height 16u, `transition: opacity .2s`. - Track at `top: 47.6%; left: 7u`: 2px × 125u, `rgba(210,138,106,.8)` (`rgba(42,14,12,.55)` over 
cream). The fill inside is 3px wide, currentColor, its height = section progress (see section 9). 
### Plus (fixed, bottom left) - 26u square SVG at `left: 35u; bottom: 38u`: path `M13 1v24M1 13h24`, stroke currentColor 
2px. `--textL`, turning `--textD` while the cream section is under it (`body.light-plus`). 
### Chat button (fixed, bottom right) - `right: 32u; bottom: 24u`, 72u circle (min 44px), background `--accent`, `box-shadow: 0 6px 
24px rgba(0,0,0,.18)`. Inside, a white speech-bubble SVG at 46%: viewBox 0 0 32 32, stroke #fff 
2.6, round joins, path `M16 5C9.4 5 4.5 9.2 4.5 14.6c0 3.1 1.6 5.8 4.1 7.6l-.9 4.6 5-2.6c1 .2 
2.1.3 3.3.3 6.6 0 11.5-4.3 11.5-9.9S22.6 5 16 5z`. 
### Side indicator (fixed, right, `z-index: 7`) - `right: 36u; top: 32%; height: 36%; width: 1px`, `rgba(248,238,230,.35)`, opacity 0 until the 
pinned section. - A 13u four-point star (`M6 0l1.3 4.7L12 6 7.3 7.3 6 12 4.7 7.3 0 6l4.7-1.3z`, fill #F8EEE6) 
centred on the line. Its `top` runs 0 → 100% with the pinned progress. 
### Section 1: hero (`.s-hero`, height `--H`) - **Floating mini-berry** `img.mini-berry`: `left: 108u; top: 12.6%; width: 107u`, `filter: blur(4.5u)`, 
opacity 0 → .82 when loaded (`transition: opacity .8s`). It loops `drift 7s ease-in-out infinite 
alternate` from `translate(0,0) rotate(0)` to `translate(26u, -20u) rotate(14deg)`. Its image is the 
strawberry cut out of the still (section 7). - **Arrows**: two 28u × 20u buttons (min 24px) at `top: 53.2%`, centred vertically, colour `--
textL`, opacity .95 (.6 on hover, `.25s`). The left one at `left: 112u` (path `M27 10H2M10 2 2 10l8 
8`), the right one at `right: 46u` (path `M1 10h25M18 2l8 8-8 8`), stroke 2. 
- **Copy block** `.hero-copy`: `left: calc(50% + 135u); top: 53.2%; translateY(-50%); width: 
480u`. - Label: `Section 1 — ` + bold `STRAWBERRY` (Inter, `max(11px, 24u)`, line-height 1.2, letter
spacing -.005em, the bold part weight 500, no wrap). - H1 (`.serif`): two lines, `LET IT` / `POUR`, each its own block `<span>`. 134u, line-height 
.925, letter-spacing -.01em, margin `13u 0 0 -8u`, colour `--textL`. - Copy: `Ripe strawberries, slowly transformed into` / `a rich, velvety coulis of pure indulgence.` 
(line break between them). Inter `max(12px, 19.8u)`, line-height 1.5, letter-spacing -.003em, 
margin-top 18u. - Pill button `Read More`: height 50u (min 32px), padding 0 31u, 2px currentColor border, 
radius 999px, Inter 500 `max(12px, 19u)`, margin-top 20u. - **Dots** `.dots`: five dots at `left: 50.3%; top: 92%`, centred, gap 19u. Each 10u circle, colour 
`#86716f`, the first `--textL`. While scrolling between 0.4 and 1.2 viewport heights they become 
dashes 20u × 3u (`transition: width .35s ease, height .35s ease`). 
### Section 2: band (`.s-band`, height `0.58 × --H`) - `.band-copy` (`.serif`, 50u, line-height 1.08, `--textL`) at `left: calc(50% + 219u); top: 0.05 × --
H`. Three lines: `Ruby. Velvety.` / `Absolutely` / `unreasonably luscious.` 
### Section 3: cream (`.s-cream`, height `1.19 × --H`, text `--textD`) - `.cream-copy` at `left: calc(50% + 219u); top: calc(0.163 × --H − 4u); width: 420u`: - Label `Section 2 — ` + bold `CREAM`. - H2 `CREAM` (`.serif`, 111.5u, line-height .92, letter-spacing -.05em, colour `--creamHead`, 
margin-top 17u). - Copy: `Silky whipped cream meets warm,` / `strawberry coulis and a tender sponge,` / 
`building the perfect harmony.` (margin-top 15u, `--textD`). - Giant word `RAPTURE` (`.serif`, 250u, line-height 1, letter-spacing .01em, colour `--fruit`, no 
wrap) centred at `left: 50%; top: 0.655 × --H`, opacity 0, driven by scroll (section 9). 
### Section 4: cake (`.s-cake`, height `2.3 × --H`) - Holds only the sticky backdrop `.cake-bg` (`position: sticky; top: 0; height: --H`) with `.cake
bg2` inside it. The section's height gives the pin its scroll length. - Fixed overlays (all opacity 0 until the pin): - `.t3` at `left: 100u; bottom: calc(10.2% − 12u)`: the label `Section 3 —` (opacity driven 
separately), then `SHORTCAKE.` (`.serif`, 89u, line-height 1, letter-spacing -.06em, margin-top 
6u). - `.cta` at `left: 103u; top: calc(15.1% − 3u)`: H2 `POUR INTO IT.` (`.serif`, 105u, line-height 1, 
letter-spacing -.014em, no wrap), then the pill `SHOP SHORTCAKE` (height 55u, padding 0 
38.5u, margin-top 23u). Pointer events only once it is shown (`.cta.on`). - `img.cta-berry` at `left: calc(50% + 205u); top: 9.7%; width: 150u`: the same strawberry cut
out, sharp. 
## 7. Video compositing (WebGL chroma-green key) 
- `#stage` is a `<canvas>`, `position: fixed; left: 0; top: 0; transform-origin: 0 0; will-change: 
transform`. It fades in (`opacity .6s ease`) the first time a frame is drawn (`.ready`). - WebGL context: `premultipliedAlpha: true, alpha: true, antialias: false`. One full-screen quad 
(two triangles as a strip); vertex shader `v = vec2(p.x*.5+.5, .5-p.y*.5)`. - Two RGB textures (LINEAR, CLAMP_TO_EDGE) hold the two video frames around the 
current scroll time; `uniform float m` cross-fades them, so the scrub stays smooth between 
whole frames. If the frame needed is already in the other texture, swap the two instead of 
uploading again. - Fragment shader, exactly: 
``` 
vec3 c = mix(texture2D(A,v).rgb, texture2D(B,v).rgb, m); 
float d = c.g - max(c.r, c.b); 
float a = 1. - smoothstep(.10, .38, d); 
// grey-green haze in the backdrop: greener than red with as much blue as red 
a *= 1. - smoothstep(0., .05, c.g - c.r) * smoothstep(-.06, 0., c.b - c.r); 
if (a < .999) c = clamp((c - (1.-a)*vec3(.05,.97,.08)) / max(a,.25), 0., 1.);   // un-mix the green 
c.g = min(c.g, max(c.r, c.b) * .96);                                             
c.g = mix(c.g, min(c.g, (c.r + c.b) * .5 + .02), ds);                            
(ds = 1) 
float red = clamp((c.r - max(c.g, c.b)) * 2.2, 0., 1.); 
// spill clamp 
// extra despill, video 2 only 
c = mix(c, c * vec3(1.08, 1.1, 1.0) + vec3(0., 0., .05) * c.r, red);            
ruby 
gl_FragColor = vec4(c * a, a); 
``` 
// lift the coulis toward - Canvas backing size: `min(cssWidth × min(devicePixelRatio, 2), 1920)` wide, 16:9. - **Poster:** until video frames exist, video 1 shows a poster built in a 1440×810 canvas: fill 
`#0CF714`, then draw the still (w=1440) at 72.02% scale, centred. This matches video 1's first 
frame exactly. - **Strawberry cut-outs** (mini-berry and CTA berry): load the still at w=720, key it once on the 
CPU with the same rule (`alpha = 1 − smoothstep(.10, .38, (g − max(r,b))/255)`, `g = min(g, 
max(r,b)·.96)`), crop the berry box (on a 1440-wide scale: x 140, y 66, w 640, h 654, scaled to 
the loaded width) and use the PNG data URL for both images. 
## 8. Frame cache and scrubbing - 1300 ms after boot (after the entrance), capture both clips in parallel. For each: create a 
muted, inline `<video>` (`crossOrigin = 'anonymous'`, `preload = 'auto'`), and on `loadeddata` 
play it at `playbackRate = 1.5`. A `requestVideoFrameCallback` grabs every presented frame: 
index `round(mediaTime × 25)`, drawn to a 1440×810 canvas and saved as a JPEG blob 
(quality .9). On `ended` (or a timeout of duration/1.5 + 4 s), pause and fill any missed frames by 
seeking to `(i + .5)/25` and grabbing on `seeked`. Without `requestVideoFrameCallback`, use 
only the seek pass. - Frames are decoded on demand with `createImageBitmap` into an LRU cache of 36 bitmaps 
per clip; the bitmap farthest from the current frame is dropped (and `close()`d). 
- Each draw decodes frames i−1 … i+3 ahead. If frame i isn't decoded yet, use the nearest 
decoded frame within 12 frames; for video 1 below frame 30, fall back to the poster. - Frame position: `f = clamp(t × 25, 0, n − 1)`. Draw frames ⌊f⌋ and ⌊f⌋+1 with mix = the fraction. 
Redraw only when the frame pair, mix or despill changes. 
## 9. Scroll timeline and motion 
All scroll values are in **viewport heights of scroll**: `s = scrollY / innerHeight`. Measured from 
the reference at 1/120 s steps and re-timed onto the two clips. 
### Smooth scroll - Wheel events are intercepted (non-passive, ignored with Ctrl or a mostly horizontal delta). The 
delta is normalised (`deltaMode` 1 → ×16, 2 → ×innerHeight) and added to a target, clamped to 
the page. Each frame the current scroll eases toward the target: `cur += (target − cur) × (1 − 
0.9^(dt/16.67))`, applied with `scrollTo`; it snaps when within 0.5px. A native scroll (touch, 
scrollbar, keys) resets both values. - The timeline itself reads a second smoothed value: `sView += (s − sView) × (1 − 0.65^(dt/
16.67))` (raw `s` under reduced motion). `dt` is capped at 64 ms. 
### Constants - `CREAM_TOP = 1.58` (cream section top), `CAKE_TOP = 2.77` (cake section top, the pin 
starts), `PIN_LEN = 1.3`, `P_MAX = 1.17`. - Pinned progress: `p = clamp((s − 2.77) / 1.3 × 1.17, 0, 1.17)`. 
### Which clip and which time (piecewise linear maps) - Before the pin (`s < 2.77`): video 1, time = map of `s` through 
`[[0, 0], [.12, 1.0], [.33, 1.85], [.98, 2.4], [1.25, 3.0], [1.6, 3.62], [1.735, 3.75], [2.77, 6.12]]` 
(seconds). 
So the berry starts melting with the first small scroll, pours through the band, hits the cream at 
about s 1.6, and the cake finishes forming by the time the cake section reaches the top. - In the pin: video 2 (despill on), time = map of `min(p, 1)` through `[[0, 0], [.32, .8], [.80, 2.6], [1, 
4.2]]`. 
### Stage placement (full screen, no fades) - **Landscape:** the canvas covers the viewport: `cw = max(vw, vh × 16/9)`, `ch = cw × 9/16`, 
centred. - **Portrait:** the same cover size (`cw = max(vw, vh × 16/9)`), centred vertically, but horizontally 
it follows the subject so it never leaves the screen. Focus `fx` (fraction of the frame width): video 
1 `.36` until 2.0 s, then linear to `.50` at 2.6 s, then `.50`; video 2 `.50`. Centre x = `clamp(vw/2 + 
(.5 − fx) × cw, vw − cw/2, cw/2)`. - **Idle sway** (hero only): while `s < .1`, the canvas rotates `8° × sin(2π × elapsed / 4400 ms)`, 
multiplied by `1 − s/.1`, about the berry centre (`cw × .370, ch × .487` from the canvas top-left). 
Applied as `translate3d(x, y, 0) scale(1) translate(ox, oy) rotate(a) translate(−ox, −oy)`. 
### UI driven by scroll - Dots become dashes while `.4 < s < 1.2`. - `RAPTURE` opacity = `ramp(s, 1.62, 1.735)`, where `ramp(x, a, b) = clamp((x − a)/(b − a), 0, 
1)`. - Pinned overlays, with `f(a, b) = ramp(p, a, b)` and `out = 1 − f(.82, .87)`: - `Section 3 —` opacity `f(.08, .18) × out`. - `SHORTCAKE.` opacity `f(.32, .41) × out` (the label and the title arrive staggered, then leave 
together). - CTA, CTA berry and `.cake-bg2` opacity `f(.92, 1.15)`; `.cta.on` (clickable) above .5. - Side indicator opacity `ramp(s, 2.62, 2.77)`; the star's `top` = `p / 1.17 × 100%`. - **Rail:** section index 1 while `s < 1.08`, 2 while `s < 2.27`, 3 while `p < .92`, otherwise 4. Fill 
height = progress clamped to 8–100%: section 1 `s/1.08`; section 2 `(s − 1.08)/1.19`; section 3 
`(s − 2.27)/(.5 + .92 × 1.3/1.17)`; section 4 `(p − .92)/(1.17 − .92)`. When the index changes, the 
label fades to 0, and 180 ms later its text becomes `SECTION n` and it fades back in. - **Chrome colour flips:** with `creamTop = (1.58 − s) × vh` and `cakeTop = (2.77 − s) × vh`, a 
line y is over the cream when `creamTop ≤ y < cakeTop`. The nav flips at `y = 36u`, the rail at `y 
= vh/2`, the plus at `y = vh − 50u` (with `u = min(vw/1440, vh/635)`, or 1 in portrait). The body 
gets the classes `light-nav`, `light-rail`, `light-plus`. 
## 10. Load entrance (runs once) - Starts on `document.fonts.ready`, or after 400 ms at the latest (guarded so it runs once). It 
removes `rv-pending` from `<html>`. - Every `[data-rv]` element, in document order (brand, nav buttons, label, `LET IT`, `POUR`, 
copy, Read More, dots), animates with the Web Animations API: opacity 0 → 1 and 
`translateY(24px)` → none, 1000 ms, delay `120 + i × 85` ms, easing `cubic-bezier(.22, 1, .36, 
1)`, `fill: backwards`. - Failsafe: while `rv-pending` is set, `[data-rv]` elements are hidden, and a 0 s CSS animation 
with a 3 s delay shows them anyway. - **Scroll reveals** for the band copy and the cream copy (`.rv`): opacity 0 and `translateY(28u)` 
→ visible, `transition: 1s cubic-bezier(.22,1,.36,1)`, with delays 0, .08 s and .16 s on the cream 
label, headline and copy. An IntersectionObserver (`rootMargin: 0px 0px -12% 0px`) adds `.in` 
once, then stops watching. 
## 11. Reduced motion (`prefers-reduced-motion: reduce`) - No smooth wheel scroll, no idle sway, no mini-berry drift, no entrance or reveal animations 
(everything visible), and no CSS transitions on the canvas, dots, nav, rail or plus. - The clips are still keyed, but they jump between still states instead of scrubbing: video 1 at 0 s 
while `s < .98`, 2.6 s while `s < 2.0`, then 6.12 s; video 2 at 0 s, then 4.2 s once `p > .9`. - RAPTURE and the pinned overlays switch on fully at their end thresholds instead of fading. 
## 12. Portrait / mobile (`html.pt`) 
- Nav: `left: 20px; right: 16px; top: 12px; height: 40px`; wordmark `clamp(22px, 6.4vw, 34px)`; 
tagline hidden; gap 14px; SUBSCRIBE `auto × 36px`, padding 0 16px, 12px; burger 28×24px. - Rail, plus and arrows hidden; side indicator hidden. Chat button `right: 16px; bottom: 16px`, 
52px. - Hero copy: `left: 24px; right: 24px; top: 86px`, no transform. Label `clamp(13px, 3.6vw, 20px)`; 
H1 `clamp(58px, 16.4vw, 124px)`, margin-top 10px; copy `clamp(14px, 3.85vw, 19px)`, margin
top 14px, max-width 34em; pills 44px tall, padding 0 22px, 15px; Read More margin-top 16px. 
The hero label and copy get `text-shadow: 0 1px 3px rgba(30,4,8,.9), 0 0 14px rgba(30,4,8,.75)` 
because they sit over the berry. - Mini-berry: `right: calc(30px + 26u); top: 66px; width: 52px; blur(3px)`. - Dots: `bottom: 30px`, gap 12px, 8px dots, 16×3px dashes. - Band copy: `left/right: 24px; top: 0.04 × --H`, `clamp(30px, 8.6vw, 56px)`. - Cream copy: `left/right: 24px; top: 0.09 × --H`; H2 `clamp(64px, 18vw, 128px)`, margin-top 8px; 
copy margin-top 12px. RAPTURE `17vw`. - Pinned title `.t3`: `left/right: 24px; top: 86px; bottom: auto`, title `clamp(50px, 14.2vw, 104px)`. - CTA: `left/right: 24px; top: 86px`; H2 `clamp(50px, 14.2vw, 104px)`, wrapping, line-height .98; 
pill margin-top 18px, 48px tall. CTA berry: `right: 22px; top: calc(86px + clamp(50px, 14.2vw, 
104px) × 1.02); width: clamp(70px, 20vw, 140px)`. - The video still covers the full screen (section 9, portrait placement). - Resizing re-runs the layout and redraws.