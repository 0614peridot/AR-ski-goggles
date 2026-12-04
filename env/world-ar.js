/**
 * World-locked AR on the 3D slope — the parts of the HUD that belong to places, not to the head.
 *
 *  - Accident pin: the design-system AR Marker (incident type, Figma 226:1309), rasterised to a texture and
 *    pinned above the fallen tree. Its beam foot is the anchor; it turns to face the viewer, keeps a constant
 *    apparent size (readable from far up the run), shows through trees, and its caption is the live distance.
 *  - Wayfinding: real 3D chevrons (hud/blue) lying on the snow along the route ahead, flowing downhill.
 *    They replace the flat AR Path image of scenario 2 and are shown while navigating (2-1 … 2-5).
 */
import * as THREE from 'three';
import { ArMarker } from '../ui/components/ar-marker.js';
import { rasteriseElement } from '../hud/xr-hud.js';

const HUD_BLUE = 0x006bef;           // --hud-blue (blue-600)
const XR_PX_ANGLE = 70 * Math.PI / 180 / 1920; // rad per HUD px in the headset (xr-hud spans 70° over 1920 px)
const ARROWS = 12, SPACING = 6, AHEAD = 7, FLOW = 3.5; // chevrons, m apart, first one m ahead, m/s drift
const NAV_STEPS = ['2-1', '2-2', '2-3', '2-4', '2-5'];

export function createWorldAr({ scene, slope }) {
  const group = new THREE.Group();
  scene.add(group);

  // ── Accident pin ─────────────────────────────────────────────────────────
  const anchor = slope.incident.clone().add(new THREE.Vector3(0, 1.2, 0)); // on top of the trunk
  const pinCanvas = document.createElement('canvas');
  const pinTex = new THREE.CanvasTexture(pinCanvas);
  pinTex.colorSpace = THREE.SRGBColorSpace;
  const pinMat = new THREE.MeshBasicMaterial({ map: pinTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const pin = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pinMat);
  pin.renderOrder = 900; // above the world, below the head-locked HUD (1000)
  pin.visible = false;
  group.add(pin);
  let pinPx = { w: 1, h: 1 }; // marker size in CSS px
  let caption = '';
  let drawing = false;
  let drawnAt = -1e9;

  async function drawPin(text) {
    drawing = true;
    try {
      const el = ArMarker({ type: 'incident', eyebrow: 'Accident · Fallen tree', title: 'Eagle Run · Tower 7', caption: text });
      const { width, height } = await rasteriseElement(el, { canvas: pinCanvas });
      pinPx = { w: width, h: height };
      // Plane anchored at the beam foot: badge centre x = 24px, beam foot y = 48 + 96 = 144px (Figma 226:1309).
      const g = new THREE.PlaneGeometry(width, height);
      g.translate(width / 2 - 24, height / 2 - 144, 0);
      pin.geometry.dispose();
      pin.geometry = g;
      pinTex.needsUpdate = true;
      pin.visible = true;
    } catch (e) { console.warn('[world-ar] pin', e); }
    drawing = false;
  }

  // ── Wayfinding chevrons ──────────────────────────────────────────────────
  const chevron = new THREE.Shape();
  // Pointing +y (forward): a 3.2 m wide, 2.35 m deep chevron with 0.75 m arms.
  chevron.moveTo(0, 1.1); chevron.lineTo(1.6, -0.5); chevron.lineTo(1.6, -1.25); chevron.lineTo(0, 0.35);
  chevron.lineTo(-1.6, -1.25); chevron.lineTo(-1.6, -0.5); chevron.closePath();
  const arrowGeo = new THREE.ExtrudeGeometry(chevron, { depth: 0.12, bevelEnabled: false });
  arrowGeo.rotateX(Math.PI / 2); // shape +y → world +z (forward), extrusion goes down
  arrowGeo.translate(0, 0.12, 0);
  const arrows = [];
  for (let i = 0; i < ARROWS; i++) {
    const m = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: HUD_BLUE, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    m.renderOrder = 5;
    m.visible = false;
    group.add(m);
    arrows.push(m);
  }
  let navigating = false;
  let flow = 0;

  const head = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  return {
    group,
    /** Storyboard step → which world AR is shown. */
    setStep(s) { navigating = NAV_STEPS.includes(s); },
    /** @param {THREE.Camera} viewer  the camera actually rendering (XR camera in a session) */
    update(dt, viewer) {
      viewer.getWorldPosition(head);

      // Pin: distance caption, constant apparent size, faces the viewer (stays upright).
      const dist = head.distanceTo(anchor);
      const text = formatDistance(dist);
      const now = performance.now();
      if (text !== caption && !drawing && now - drawnAt > 700) { caption = text; drawnAt = now; drawPin(text); }
      // Same apparent size as the head-locked HUD markers: rad per HUD px, in the headset or on the screen.
      const pxAngle = viewer.isArrayCamera ? XR_PX_ANGLE
        : (viewer.fov * Math.PI / 180 / window.innerHeight) * Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      const k = Math.max(dist, 6) * pxAngle;
      pin.position.copy(anchor);
      pin.scale.set(k, k, k);
      viewer.getWorldQuaternion(pin.quaternion); // faces the eye squarely, like the glass

      // Chevrons along the route ahead of the skier, drifting downhill and fading out with distance.
      const show = navigating && slope.s < slope.length - 20;
      flow = (flow + dt * FLOW) % SPACING;
      for (let i = 0; i < ARROWS; i++) {
        const m = arrows[i];
        const d = AHEAD + i * SPACING + flow;
        const s = slope.s + d;
        m.visible = show && s < slope.length - 6;
        if (!m.visible) continue;
        const p = slope.routeAt(s), q = slope.routeAt(s + 1.5);
        m.position.set(p.x, p.y + 0.08, p.z);
        tmp.set(q.x, q.y + 0.08, q.z);
        m.lookAt(tmp);
        m.rotateX(-0.35); // tip lifted towards the skier, so the chevron reads from eye height
        const fadeIn = THREE.MathUtils.clamp((d - AHEAD) / 3, 0, 1);
        const fadeOut = 1 - (i + flow / SPACING) / ARROWS;
        m.material.opacity = 0.9 * fadeIn * fadeOut;
      }
    },
  };
}

/** Same units as the storyboard: feet up close, miles further out. */
function formatDistance(m) {
  const ft = m * 3.281;
  if (ft < 1000) return `${Math.max(10, Math.round(ft / 10) * 10)} ft`;
  return `${(m / 1609.34).toFixed(1)} mi`;
}
