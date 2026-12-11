/**
 * World-locked AR on the 3D slope — the parts of the HUD that belong to places, not to the head.
 *
 *  - Accident pin: the design-system AR Marker (incident type, Figma 226:1309), rasterised to a texture and
 *    pinned on the fallen tree. Its beam foot is the anchor; the badge + label always stay in the upper half of
 *    the view — when the spot is lower, the beam stretches down to it. It faces the viewer, keeps a constant
 *    apparent size (readable from far up the run), shows through trees, and its caption is the live distance.
 *  - Wayfinding: real 3D chevrons (hud/blue) lying on the snow along the route ahead, flowing downhill.
 *    They replace the flat AR Path image of scenario 2 and are shown while navigating (2-1 … 2-5).
 */
import * as THREE from 'three';
import { ArMarker } from '../ui/components/ar-marker.js';
import { rasteriseElement } from '../hud/xr-hud.js';

const HUD_BLUE = 0x006bef;           // --hud-blue (blue-600)
const BEAM_PX = 96;                 // design beam length (Figma 226:1309)
const MID = Math.tan(2 * Math.PI / 180); // badge bottom at least 2° above the view's midline
const XR_PX_ANGLE = 70 * Math.PI / 180 / 1920; // rad per HUD px in the headset (xr-hud spans 70° over 1920 px)
const PIN_ANGULAR_SCALE = 0.65;     // world pins should read smaller than head-locked HUD cards
const PIN_NEAR_START = 30;          // metres: begin shrinking further as the skier approaches
const PIN_NEAR_END = 6;             // metres: closest-size target is reached
const PIN_NEAR_SCALE = 0.55;        // 55% of the reduced size at very close range
const ARROWS = 12, SPACING = 6, AHEAD = 7, FLOW = 3.5; // chevrons, m apart, first one m ahead, m/s drift
const NAV_STEPS = ['2-1', '2-2', '2-3', '2-4', '2-5'];
const PIN_STEPS = ['2-4', '2-5', '2-6', '2-7'];

export function createWorldAr({ scene, slope }) {
  const group = new THREE.Group();
  scene.add(group);

  // ── Accident pin ─────────────────────────────────────────────────────────
  const anchor = slope.incident.clone().add(new THREE.Vector3(0, 0.9, 0)); // on the trunk
  const pinCanvas = document.createElement('canvas');
  const pinTex = new THREE.CanvasTexture(pinCanvas);
  pinTex.colorSpace = THREE.SRGBColorSpace;
  const pinMat = new THREE.MeshBasicMaterial({ map: pinTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const pin = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pinMat);
  pin.renderOrder = 900; // above the world, below the head-locked HUD (1000)
  pin.visible = false;
  group.add(pin);
  // The beam is drawn separately so it can stretch: from the anchor on the snow up to the badge.
  const beamGeo = new THREE.PlaneGeometry(1, 1); beamGeo.translate(0, 0.5, 0); // origin at the foot
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  beam.renderOrder = 899;
  beam.visible = false;
  group.add(beam);
  let caption = '';
  let drawing = false;
  let drawnAt = -1e9;
  let pinReady = false;
  let showPin = false;

  async function drawPin(text) {
    drawing = true;
    try {
      const el = ArMarker({ type: 'incident', eyebrow: 'Accident · Fallen tree', title: 'Eagle Run · Tower 7', caption: text });
      el.querySelector('.ds-ar-marker__beam')?.remove(); // drawn as its own stretchable mesh
      const { width, height } = await rasteriseElement(el, { canvas: pinCanvas });
      // Plane origin = the badge's bottom centre (24px, 48px in the marker), where the beam starts.
      const g = new THREE.PlaneGeometry(width, height);
      g.translate(width / 2 - 24, 48 - height / 2, 0);
      pin.geometry.dispose();
      pin.geometry = g;
      pinTex.needsUpdate = true;
      pinReady = true;
      pin.visible = showPin;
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
  const viewQ = new THREE.Quaternion(), invQ = new THREE.Quaternion();
  const a = new THREE.Vector3(), u = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  return {
    group,
    /** Storyboard step → which world AR is shown. */
    setStep(s) {
      navigating = NAV_STEPS.includes(s);
      showPin = PIN_STEPS.includes(s);
      pin.visible = showPin && pinReady;
      beam.visible = pin.visible;
    },
    /** @param {THREE.Camera} viewer  the camera actually rendering (XR camera in a session) */
    update(dt, viewer) {
      viewer.getWorldPosition(head);

      // Pin: distance caption, constant apparent size, faces the viewer (stays upright).
      const dist = head.distanceTo(anchor);
      const text = formatDistance(dist);
      const now = performance.now();
      if (text !== caption && !drawing && now - drawnAt > 700) { caption = text; drawnAt = now; drawPin(text); }
      // Derive the angular scale from the head-locked HUD, then reduce it for world-space readability.
      const pxAngle = viewer.isArrayCamera ? XR_PX_ANGLE
        : (viewer.fov * Math.PI / 180 / window.innerHeight) * Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
      // Start at 65% of the HUD marker's angular size. Inside 30 m, taper down again so the marker
      // does not turn into a dominant screen-space card as the skier reaches the incident.
      const nearT = THREE.MathUtils.smoothstep(dist, PIN_NEAR_END, PIN_NEAR_START);
      const nearScale = THREE.MathUtils.lerp(PIN_NEAR_SCALE, 1, nearT);
      const k = Math.max(dist, 1) * pxAngle * PIN_ANGULAR_SCALE * nearScale;

      // Badge + label always sit in the upper half of the view. The design beam is 96px; when the real
      // spot is lower in the view, the head rises straight up above it until its bottom reaches the
      // midline, and the beam stretches down to point at the spot.
      viewer.getWorldQuaternion(viewQ);
      invQ.copy(viewQ).invert();
      a.copy(anchor).sub(head).applyQuaternion(invQ);     // anchor in view space (−z = forward)
      u.set(0, 1, 0).applyQuaternion(invQ);               // world up in view space
      let lift = BEAM_PX * k;
      if (a.z < 0) {
        // Solve (a + t·u).y = MID · −(a + t·u).z for t: the point above the anchor that sits on the midline.
        const den = u.y + MID * u.z;
        if (den > 1e-3) lift = Math.max(lift, (-MID * a.z - a.y) / den);
      }
      pin.position.copy(anchor).y += lift;
      pin.scale.set(k, k, k);
      pin.quaternion.copy(viewQ); // faces the eye squarely, like the glass
      beam.visible = pin.visible;
      beam.position.copy(anchor);
      beam.scale.set(2 * k, lift, 1);
      beam.rotation.set(0, Math.atan2(head.x - anchor.x, head.z - anchor.z), 0);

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
