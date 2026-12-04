/**
 * Camera Viewfinder — Figma 270:1576
 * 960×540 capture frame: four 48px corner brackets (4px, centred on the frame edge) and a 46px centre focus ring (2px).
 * Purely decorative overlay; pair with Capture Panel.
 * @param {object} [p]
 * @param {number} [p.width=960] @param {number} [p.height=540]
 */
export function CameraViewfinder({ width, height } = {}) {
  const el = document.createElement('div');
  el.className = 'ds-camera-viewfinder';
  el.setAttribute('aria-hidden', 'true');
  if (width) el.style.width = `${width}px`;
  if (height) el.style.height = `${height}px`;
  for (const pos of ['tl', 'tr', 'bl', 'br']) {
    const c = document.createElement('span');
    c.className = `ds-camera-viewfinder__corner ds-camera-viewfinder__corner--${pos}`;
    el.append(c);
  }
  const ring = document.createElement('span');
  ring.className = 'ds-camera-viewfinder__reticle';
  el.append(ring);
  return el;
}
