/**
 * 3D slope environment — the procedural run from GoggleHUD1.html (terrain, trees, a fallen tree,
 * three patrollers and a sled), ported to three.js 0.160 and to a camera rig so it works in WebXR too.
 * Its look is matched to the 360° photo (ski-360.png); see env/realism.js.
 *
 * The rig rides down the run; the camera inside it stays free (desktop drag / headset tracking), so the
 * head-locked HUD keeps working. Only yaw follows the run in VR — pitching the rig would tilt the horizon.
 */
import * as THREE from 'three';
import {
  HAZE, createSky, createLights, snowMaterial, createSpruceKit, plantForest,
  createSkier, createSnowfall, patroller, rescueSled, fallenTree,
} from './realism.js';

const EYE = 1.75;          // metres above the snow
const TOP_SPEED = 18;      // m/s (~65 km/h)
const PAUSE_AT_END = 6;    // s at the fallen tree before the run starts again

// Deterministic randomness so the slope looks the same on every load.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const px = (z) => 40 * Math.sin(z * 0.004) + 25 * Math.sin(z * 0.011 + 1);
/** Ground height: a falling slope with a groomed trough along px(z). */
const H = (x, z) => { const d = x - px(z); return 0.27 * z + 5 * Math.sin(x * 0.013) * Math.cos(z * 0.009) + 2.2 * Math.sin(x * 0.031 + z * 0.017) + Math.min(d * d * 0.0007, 70); };

export function createSlopeEnvironment({ renderer, scene, rig }) {
  seed = 7;
  const root = new THREE.Group();
  scene.add(root);
  scene.fog = new THREE.Fog(HAZE, 220, 3600);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  let loaded;
  const ready = new Promise((resolve) => { loaded = resolve; });
  const manager = new THREE.LoadingManager(() => loaded());
  const loader = new THREE.TextureLoader(manager);

  const lights = createLights(root);

  // Sky + mountains (follows the rig so it never gets closer).
  const sky = createSky(loader);
  root.add(sky);

  const skier = createSkier(loader);
  rig.add(skier);
  const snowfall = createSnowfall();
  root.add(snowfall.points);

  // Terrain
  {
    const g = new THREE.PlaneGeometry(1800, 3400, 180, 340);
    g.rotateX(-Math.PI / 2); g.translate(0, 0, -1300);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, snowMaterial());
    ground.receiveShadow = true;
    root.add(ground);
  }

  // The line the skier follows (camera path only, not drawn).
  const pts = [];
  for (let z = 0; z >= -1150; z -= 25) { const x = px(z) + 14 * Math.sin(z * 0.018); pts.push(new THREE.Vector3(x, H(x, z), z)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const L = curve.getLength();
  const routeAt = (s, lat = 0) => {
    const u = THREE.MathUtils.clamp(s / L, 0, 1);
    const p = curve.getPointAt(u); const t = curve.getTangentAt(u); const n = Math.hypot(t.x, t.z) || 1;
    const x = p.x + (-t.z / n) * lat, z = p.z + (t.x / n) * lat;
    return new THREE.Vector3(x, H(x, z), z);
  };

  // Trees: a dense, detailed treeline along the piste, lighter ones further out.
  const kit = createSpruceKit();
  {
    const forest = (count, minD, maxD, farZ, bias) => {
      const list = [];
      while (list.length < count) {
        const z = 300 - rnd() * (300 - farZ);
        const d = (rnd() > 0.5 ? 1 : -1) * (minD + Math.pow(rnd(), bias) * (maxD - minD));
        const x = px(z) + d;
        if (z < -380 && z > -990 && Math.abs(d - 125) < 12) continue; // the neighbouring patroller's lane
        if (Math.sin(x * 0.031) * Math.sin(z * 0.023) > 0.55 && Math.abs(d) > 40) continue; // glades
        const h = 8 + rnd() * rnd() * 18;
        list.push({ x, z, y: H(x, z) - 0.4, h, girth: 0.8 + rnd() * 0.45, spin: rnd() * Math.PI * 2, tint: 0.75 + rnd() * 0.35 });
      }
      return list;
    };
    plantForest(root, kit, forest(2600, 23, 95, -1900, 1.9), { geometry: kit.near, shadows: true });
    plantForest(root, kit, forest(5200, 92, 800, -2950, 1.3), { geometry: kit.far, shadows: false });
  }

  // Fallen tree at the end of the run
  const incP = routeAt(L);
  {
    const fallen = fallenTree(kit);
    fallen.position.set(incP.x, incP.y + 0.6, incP.z);
    root.add(fallen);
  }

  // Patrollers + sled
  const team = [0, 1, 2].map(() => {
    const mesh = patroller();
    root.add(mesh);
    return { mesh, pos: new THREE.Vector3() };
  });
  const sled = rescueSled();
  root.add(sled);

  // ── Simulation ────────────────────────────────────────────────────────────
  const S = { t: 0, s: 0, v: 0, wait: 0, heading: null };
  let clockT = 0; // never reset: keeps the falling snow continuous when the run restarts
  const reset = () => Object.assign(S, { t: 0, s: 0, v: 0, wait: 0, heading: null });

  function step(dt) {
    S.t += dt;
    const end = L - 14;
    if (S.s < end) {
      let vt = TOP_SPEED; const rem = end - S.s;
      if (rem < 120) vt = Math.min(vt, 2.5 + rem * 0.13);
      S.v += (vt - S.v) * Math.min(1, dt * 1.1);
      S.s = Math.min(end, S.s + S.v * dt);
    } else {
      S.v = 0; S.wait += dt;
      if (S.wait > PAUSE_AT_END) reset();
    }
    const g = routeAt(0, 22); team[0].pos.set(g.x, 0, g.z + 30);
    const zs = Math.max(-380 - 4.2 * S.t, -980); team[1].pos.set(px(zs) + 125, 0, zs);
    const bz = -1450, tz = S.t < 22 ? bz : Math.min(bz + (S.t - 22) * 5.2, incP.z - 18); team[2].pos.set(px(tz) + 6, 0, tz);
  }

  /**
   * @param {number} dt seconds
   * @returns {number} suggested camera pitch (rad) for a non-XR view: look down the slope like a skier
   */
  function update(dt) {
    step(Math.min(dt, 0.05));
    const p = routeAt(S.s), a = routeAt(S.s + 18);
    // Bearing b: forward = (sin b, -cos b). three.js rotation.y = θ looks along (-sin θ, -cos θ) → θ = -b.
    const target = -Math.atan2(a.x - p.x, -(a.z - p.z));
    S.heading = S.heading == null ? target : S.heading + wrap(target - S.heading) * Math.min(1, dt * 4);
    rig.position.set(p.x, p.y + EYE, p.z);
    rig.rotation.set(0, S.heading, 0);
    sky.position.copy(rig.position);
    lights.follow(rig.position, S.heading);

    // Motion cues: snow in the air, and the skis / hands chattering with speed.
    clockT += dt;
    snowfall.uniforms.time.value = clockT;
    snowfall.uniforms.centre.value.copy(rig.position);
    snowfall.uniforms.viewHeight.value = renderer.getContext().drawingBufferHeight;
    const k = S.v / TOP_SPEED;
    skier.position.set(Math.sin(clockT * 3.1) * 0.006 * k, (Math.sin(clockT * 11) * 0.004 + Math.sin(clockT * 6.3) * 0.005) * k, 0);

    team.forEach((t) => { t.pos.y = H(t.pos.x, t.pos.z); t.mesh.position.copy(t.pos); });
    sled.position.set(team[2].pos.x + 1.6, team[2].pos.y + 0.35, team[2].pos.z - 1.6);
    sled.visible = S.t > 22;

    const fx = -Math.sin(S.heading), fz = -Math.cos(S.heading);
    const tx = p.x + fx * 22, tz = p.z + fz * 22;
    return Math.atan2(Math.min(H(tx, tz), p.y) + 0.2 - (p.y + EYE), 22);
  }

  return {
    update, reset, root,
    /** Resolves once the photo cut-outs have loaded. */
    ready,
    /** Route geometry for world-locked AR (env/world-ar.js). */
    routeAt, length: L, height: H,
    incident: incP.clone(),
    /** Distance travelled along the route (m). */
    get s() { return S.s; },
  };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
