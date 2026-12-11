/**
 * XR HUD — shows the DOM HUD inside an immersive WebXR session, where DOM overlays are not visible.
 *
 * The HUD stage (1920×1080 design space, built from the design-system components) is cloned into a
 * self-contained SVG <foreignObject> — every same-origin stylesheet rule, the icon SVGs and the Inter
 * font files are inlined — rasterised to a canvas and uploaded as a texture on a head-locked plane.
 * It re-renders only when the HUD DOM changes (or while an enter/leave animation is running).
 */
import * as THREE from 'three';

const FONT_BASE = 'https://cdn.jsdelivr.net/npm/@fontsource/inter@4.5.15/files/inter-latin-';
const FONT_WEIGHTS = [400, 600, 700];

/** Placement of the 1920×1080 frame in front of the eyes while in VR. */
const XR_DISTANCE = 1.5; // metres
const XR_HFOV = 70; // degrees the full frame spans horizontally

export function createXrHud({ renderer, camera, hud }) {
  const { width: W, height: H } = hud.size;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  mesh.renderOrder = 1000;
  mesh.frustumCulled = false;
  mesh.visible = false;
  camera.add(mesh);

  let styleText = null; // self-contained CSS, built once
  let dirty = true;
  let busy = false;
  let busySince = 0, lastDraw = 0;
  let enabled = false;
  let placement = 'xr';
  let wasAnimating = false;

  new MutationObserver(() => { dirty = true; }).observe(hud.stage, { subtree: true, childList: true, characterData: true, attributes: true });

  const ready = sharedStyles().then((css) => { styleText = css; dirty = true; }).catch((e) => console.warn('[xr-hud] styles', e));

  /** 'xr' = fixed angular size in the headset; 'screen' = fills the desktop view exactly (for checking). */
  function place(mode) {
    placement = mode;
    let w, h, d;
    if (mode === 'screen') {
      d = 1;
      h = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      w = h * camera.aspect;
      const frameAspect = W / H;
      // Same fit as the DOM stage: scale = min(vw/W, vh/H), anchored to the top centre.
      if (w / h > frameAspect) { const fw = h * frameAspect; mesh.scale.set(fw, h, 1); mesh.position.set(0, 0, -d); }
      else { const fh = w / frameAspect; mesh.scale.set(w, fh, 1); mesh.position.set(0, h / 2 - fh / 2, -d); }
      return;
    }
    d = XR_DISTANCE;
    w = 2 * d * Math.tan(THREE.MathUtils.degToRad(XR_HFOV / 2));
    h = w * (H / W);
    mesh.scale.set(w, h, 1);
    mesh.position.set(0, 0, -d);
  }

  function setEnabled(on, mode = 'xr') {
    enabled = on;
    mesh.visible = on;
    if (on) { place(mode); dirty = true; }
  }

  /** Call once per frame. */
  function update() {
    if (!enabled || !styleText) return;
    if (placement === 'screen') place('screen');
    const animating = hud.stage.getAnimations({ subtree: true }).length > 0;
    // A texture captured near the transparent end of a leave animation can look
    // like the whole HUD vanished. Always capture the settled DOM on the first
    // frame after all enter/leave animations finish.
    if (wasAnimating && !animating) dirty = true;
    wasAnimating = animating;
    const now = performance.now();
    if (busy && now - busySince > 2000) busy = false; // a render that never finished must not freeze the HUD
    if (now - lastDraw > 1000) dirty = true;          // and redraw at least once a second, whatever happened
    if ((dirty || animating) && !busy) {
      dirty = false;
      busy = true; busySince = now; lastDraw = now;
      rasterise().catch((e) => console.warn('[xr-hud]', e)).finally(() => { busy = false; });
    }
  }

  async function rasterise() {
    // Photos added after start-up (capture panel, voice note) must be inlined before cloning.
    await Promise.all([...hud.stage.querySelectorAll('img')].filter((i) => i.src && !i.src.startsWith('data:') && !inlineCache.has(i.src)).map((i) => toDataUrl(i.src).catch(() => null)));
    const clone = cloneWithLiveStyles(hud.stage);
    clone.style.transform = 'none';
    clone.style.left = '0';
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
      `<foreignObject x="0" y="0" width="${W}" height="${H}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;">` +
      `<style>${styleText}</style>${new XMLSerializer().serializeToString(clone)}</div></foreignObject></svg>`;
    // A data: URL (not a blob: URL) keeps the canvas origin-clean in Chromium, so it can be uploaded to WebGL.
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    texture.needsUpdate = true;
  }

  return { mesh, ready, setEnabled, update, get enabled() { return enabled; } };
}

let stylesPromise = null;
/** The self-contained stylesheet (rules + icons + Inter), built once and shared. */
export function sharedStyles() { return (stylesPromise ||= buildStyles()); }

/**
 * Rasterise a design-system element (e.g. an AR Marker) onto a canvas, for use as a texture in the 3D scene.
 * The element is laid out off-screen with the page's styles, then drawn at `pixelRatio`.
 * @returns {Promise<{canvas: HTMLCanvasElement, width: number, height: number}>} width/height in CSS px
 */
export async function rasteriseElement(el, { pixelRatio = 2, canvas = document.createElement('canvas') } = {}) {
  const css = await sharedStyles();
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;display:inline-block;';
  host.append(el);
  document.body.append(host);
  const { width: w, height: h } = el.getBoundingClientRect();
  const width = Math.ceil(w), height = Math.ceil(h);
  const clone = el.cloneNode(true);
  host.remove();
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width * pixelRatio}" height="${height * pixelRatio}">` +
    `<foreignObject x="0" y="0" width="${width * pixelRatio}" height="${height * pixelRatio}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;transform:scale(${pixelRatio});transform-origin:0 0;">` +
    `<style>${css}</style>${new XMLSerializer().serializeToString(clone)}</div></foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  return { canvas, width, height };
}

/** Clone a subtree, freezing the current value of running animations (opacity/translate) as inline style. */
function cloneWithLiveStyles(src) {
  const dst = src.cloneNode(true);
  const a = [src, ...src.querySelectorAll('*')];
  const b = [dst, ...dst.querySelectorAll('*')];
  a.forEach((el, i) => {
    if (!el.getAnimations().length) return;
    const cs = getComputedStyle(el);
    b[i].style.opacity = cs.opacity;
    b[i].style.translate = cs.translate;
    b[i].style.scale = cs.scale;
    b[i].style.left = cs.left;
    b[i].style.top = cs.top;
    b[i].style.transition = 'none';
  });
  // <img> sources must be inlined too (photos in later scenarios).
  b.forEach((el) => { if (el.tagName === 'IMG' && el.src && !el.src.startsWith('data:')) el.setAttribute('src', inlineCache.get(el.src) || el.src); });
  return dst;
}

const inlineCache = new Map(); // absolute URL → data: URL

async function toDataUrl(url) {
  if (inlineCache.has(url)) return inlineCache.get(url);
  const blob = await (await fetch(url)).blob();
  const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
  inlineCache.set(url, data);
  return data;
}

/** Collect every readable stylesheet rule, inline url(...) references, and embed the Inter fonts. */
async function buildStyles() {
  const chunks = [];
  const visit = (sheet) => {
    let rules;
    try { rules = sheet.cssRules; } catch { return; } // cross-origin (font CDN) — fonts are embedded below
    for (const rule of rules) {
      if (rule instanceof CSSImportRule) { if (rule.styleSheet) visit(rule.styleSheet); continue; }
      if (rule instanceof CSSFontFaceRule) continue;
      chunks.push({ text: rule.cssText, base: sheet.href || location.href });
    }
  };
  for (const sheet of document.styleSheets) visit(sheet);

  // Inline url(...) references (icon masks) as data URLs.
  const urlRe = /url\((['"]?)([^'")]+)\1\)/g;
  const urls = new Set();
  for (const c of chunks) for (const m of c.text.matchAll(urlRe)) if (!m[2].startsWith('data:')) urls.add(new URL(m[2], c.base).href);
  await Promise.all([...urls].map((u) => toDataUrl(u).catch(() => null)));
  const css = chunks.map((c) => c.text.replace(urlRe, (all, q, u) => {
    if (u.startsWith('data:')) return all;
    const data = inlineCache.get(new URL(u, c.base).href);
    return data ? `url("${data}")` : all;
  }));

  // Pre-inline any <img> currently in the HUD document (later scenarios add photos).
  await Promise.all([...document.querySelectorAll('#hud img')].map((img) => toDataUrl(img.src).catch(() => null)));

  const fonts = await Promise.all(FONT_WEIGHTS.map(async (w) => {
    const data = await toDataUrl(`${FONT_BASE}${w}-normal.woff2`);
    return `@font-face{font-family:'Inter';font-style:normal;font-weight:${w};src:url("${data}") format("woff2");}`;
  }));
  return fonts.join('') + css.join('\n');
}

/**
 * Quest-style controllers:
 *   right trigger = press/confirm · right thumbstick ← → = rotate (menu carousel, focus)
 *   left X = menu open/close · left trigger (hold) = walkie push-to-talk · B / Y = restart
 *
 * WebXR's `select` event is deliberately not used here. Quest emits it for the
 * trigger, and handling both that event and the gamepad edge can advance two
 * states for one physical press. Polling also gives us the trigger release that
 * push-to-talk requires.
 */
export function bindXrInput(renderer, { press, rotate, restart, menu = () => {}, holdStart = () => {}, holdEnd = () => {} }) {
  const prev = new Map();
  const releaseAll = () => {
    if ([...prev.values()].some((state) => state.talking)) holdEnd();
    prev.clear();
  };
  renderer.xr.addEventListener('sessionstart', releaseAll);
  renderer.xr.addEventListener('sessionend', releaseAll);

  return function poll() {
    const session = renderer.xr.getSession();
    if (!session) return;
    const seen = new Set();
    for (const src of session.inputSources) {
      const gp = src.gamepad;
      if (!gp) continue;
      seen.add(src);
      const left = src.handedness === 'left';
      const right = src.handedness === 'right';
      const p = prev.get(src) || { stickLatched: false, trigger: false, xButton: false, upper: false, talking: false };

      // The WebXR standard mapping reserves axes 0/1 for a touchpad and 2/3
      // for the thumbstick. Some runtimes omit the unused touchpad pair.
      const x = gp.axes.length >= 4 ? (gp.axes[2] ?? 0) : (gp.axes[0] ?? 0);
      const magnitude = Math.abs(x);
      let stickLatched = p.stickLatched;
      if (!stickLatched && right && magnitude >= 0.65) {
        rotate(Math.sign(x));
        stickLatched = true;
      } else if (stickLatched && magnitude <= 0.35) {
        stickLatched = false;
      }

      const trigger = !!gp.buttons[0]?.pressed;
      if (right && trigger && !p.trigger) press();

      const xButton = left && !!gp.buttons[4]?.pressed;
      if (xButton && !p.xButton) menu();

      const talking = left && trigger;
      if (talking && !p.talking) holdStart();
      if (!talking && p.talking) holdEnd();

      const upper = !!gp.buttons[5]?.pressed; // right B / left Y
      if (upper && !p.upper) restart();

      prev.set(src, { stickLatched, trigger, xButton, upper, talking });
    }

    // A controller can disappear while its trigger is held (sleep, tracking
    // loss, Meta menu). Always close the walkie gate instead of leaving it on.
    for (const [src, state] of prev) {
      if (seen.has(src)) continue;
      if (state.talking) holdEnd();
      prev.delete(src);
    }
  };
}
