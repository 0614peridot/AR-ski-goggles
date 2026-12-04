/**
 * 3D slope environment — the procedural run from GoggleHUD1.html (terrain, peaks, trees, a fallen tree,
 * three patrollers and a sled), ported to three.js 0.160 and to a camera rig so it works in WebXR too.
 *
 * The rig rides down the run; the camera inside it stays free (desktop drag / headset tracking), so the
 * head-locked HUD keeps working. Only yaw follows the run in VR — pitching the rig would tilt the horizon.
 */
import * as THREE from 'three';

const EYE = 1.75;          // metres above the snow
const TOP_SPEED = 18;      // m/s (~65 km/h)
const PAUSE_AT_END = 6;    // s at the fallen tree before the run starts again

// Deterministic randomness so the slope looks the same on every load.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const px = (z) => 40 * Math.sin(z * 0.004) + 25 * Math.sin(z * 0.011 + 1);
/** Ground height: a falling slope with a groomed trough along px(z). */
const H = (x, z) => { const d = x - px(z); return 0.27 * z + 5 * Math.sin(x * 0.013) * Math.cos(z * 0.009) + 2.2 * Math.sin(x * 0.031 + z * 0.017) + Math.min(d * d * 0.0007, 70); };

export function createSlopeEnvironment({ scene, rig }) {
  seed = 7;
  const root = new THREE.Group();
  scene.add(root);
  scene.fog = new THREE.Fog(0xd6e6f3, 260, 5200);

  // Lights (0.160 uses physical light units: legacy intensity × π).
  root.add(new THREE.HemisphereLight(0xe4f0ff, 0x7f95ad, 0.9 * Math.PI));
  const sun = new THREE.DirectionalLight(0xfff6ea, 0.7 * Math.PI);
  sun.position.set(-0.6, 1, 0.35);
  root.add(sun);

  // Sky dome (vertical gradient, follows the rig so it never gets closer).
  const sky = skyDome();
  root.add(sky);

  // Terrain
  {
    const g = new THREE.PlaneGeometry(1800, 3400, 110, 220);
    g.rotateX(-Math.PI / 2); g.translate(0, 0, -1300);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    root.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xf2f6fb })));
  }

  // Distant peaks
  {
    const mat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0 });
    const peaks = [[-2600, -4200, 1500, 1350], [-1300, -4600, 1300, 1250], [0, -4900, 1700, 1500], [1500, -4500, 1300, 1150], [2700, -4000, 1400, 1300], [-3500, -2600, 1200, 1000], [3600, -2400, 1100, 1000], [-900, -5200, 1100, 1050], [900, -5300, 1200, 1300]];
    const snow = new THREE.Color(0.95, 0.97, 1).convertSRGBToLinear();
    const rock = new THREE.Color(0.42, 0.48, 0.58).convertSRGBToLinear();
    for (const [x, z, r, h] of peaks) {
      const g = new THREE.ConeGeometry(r, h, 9, 5);
      const p = g.attributes.position; const c = [];
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (y < h / 2 - 1) { p.setX(i, p.getX(i) * (0.8 + rnd() * 0.4)); p.setZ(i, p.getZ(i) * (0.8 + rnd() * 0.4)); p.setY(i, y + (rnd() - 0.5) * h * 0.08); }
        const k = (p.getY(i) + h / 2) / h;
        const col = k > 0.42 || rnd() > 0.6 ? snow : rock;
        c.push(col.r, col.g, col.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, -980 + h / 2, z);
      root.add(m);
    }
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

  // Trees
  {
    const g = new THREE.ConeGeometry(1, 1, 7); g.translate(0, 0.5, 0);
    const N = 2600;
    const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
    let k = 0;
    while (k < N) {
      const x = (rnd() - 0.5) * 1600, z = 300 - rnd() * 2900;
      if (Math.abs(x - px(z)) < 58 + rnd() * 25) continue;
      if (Math.abs(x - px(-1450)) < 40 && Math.abs(z + 1450) < 60) continue;
      const h = 7 + rnd() * 11;
      ps.set(x, H(x, z) - 0.5, z); sc.set(h * 0.27, h, h * 0.27);
      m.compose(ps, q, sc); im.setMatrixAt(k, m);
      const v = rnd(); col.setHSL(0.39 + rnd() * 0.05, 0.32, v > 0.75 ? 0.42 : 0.17 + rnd() * 0.08);
      im.setColorAt(k, col); k++;
    }
    root.add(im);
  }

  // Fallen tree at the end of the run
  const incP = routeAt(L);
  {
    const fallen = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 22, 8), new THREE.MeshLambertMaterial({ color: 0x5b3a24 }));
    trunk.rotation.z = Math.PI / 2; trunk.rotation.y = 0.35; fallen.add(trunk);
    const lm = new THREE.MeshLambertMaterial({ color: 0x24402f });
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(2.2 - i * 0.3, 4, 7), lm); c.rotation.z = -Math.PI / 2; c.position.set(4 + i * 2.2, 0.6, 0); fallen.add(c); }
    fallen.position.set(incP.x, incP.y + 0.6, incP.z);
    root.add(fallen);
  }

  // Patrollers + sled
  const figure = (color) => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.3, 8), new THREE.MeshLambertMaterial({ color })); b.position.y = 0.75; g.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshLambertMaterial({ color: 0x222222 })); h.position.y = 1.62; g.add(h);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.4, 8), new THREE.MeshLambertMaterial({ color: 0x1d2633 })); l.position.y = 0.1; g.add(l);
    root.add(g); return g;
  };
  const team = [0, 1, 2].map(() => ({ mesh: figure(0xd8261f), pos: new THREE.Vector3() }));
  const sled = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 2.6), new THREE.MeshLambertMaterial({ color: 0xffb400 }));
  root.add(sled);

  // ── Simulation ────────────────────────────────────────────────────────────
  const S = { t: 0, s: 0, v: 0, wait: 0, heading: null };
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

    team.forEach((t) => { t.pos.y = H(t.pos.x, t.pos.z); t.mesh.position.copy(t.pos); });
    sled.position.set(team[2].pos.x + 1.6, team[2].pos.y + 0.35, team[2].pos.z - 1.6);
    sled.visible = S.t > 22;

    const fx = -Math.sin(S.heading), fz = -Math.cos(S.heading);
    const tx = p.x + fx * 22, tz = p.z + fz * 22;
    return Math.atan2(Math.min(H(tx, tz), p.y) + 0.2 - (p.y + EYE), 22);
  }

  return {
    update, reset, root,
    /** Route geometry for world-locked AR (env/world-ar.js). */
    routeAt, length: L, height: H,
    incident: incP.clone(),
    /** Distance travelled along the route (m). */
    get s() { return S.s; },
  };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function skyDome() {
  const g = new THREE.SphereGeometry(6000, 32, 16);
  const top = new THREE.Color(0x2a64b4), mid = new THREE.Color(0x5f98d6), low = new THREE.Color(0xa9cdea), haze = new THREE.Color(0xd8e8f4);
  const p = g.attributes.position; const c = []; const col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = p.getY(i) / 6000; // 1 = zenith, 0 = horizon
    if (k > 0.5) col.lerpColors(mid, top, (k - 0.5) / 0.5);
    else if (k > 0.15) col.lerpColors(low, mid, (k - 0.15) / 0.35);
    else col.lerpColors(haze, low, Math.max(0, k) / 0.15);
    c.push(col.r, col.g, col.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -1;
  return m;
}
