/**
 * Photo-matched look for the 3D slope: the same blue-hour-gold scene as ski-360.png, built so it can move.
 *
 *  - Sky: graded deep blue with a low warm sun; the distant ranges are cut from the photo (assets/horizon.png).
 *  - Snow: groomed corduroy that follows the run, wind texture off-piste, glints, long blue tree shadows.
 *  - Trees: snow-laden spruces (painted atlas on instanced cards).
 *  - Skier: arms, poles and ski tips cut from the photo (assets/skier.png).
 *  - Falling snow.
 */
import * as THREE from 'three';

/** Towards the sun: front-left and low, as in the photo. */
export const SUN_DIR = (() => {
  const az = THREE.MathUtils.degToRad(-58), el = THREE.MathUtils.degToRad(17);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
})();
export const HAZE = 0x86abd9;

const asset = (name) => new URL(`./assets/${name}`, import.meta.url).href;

// ── Sky + distant mountains ────────────────────────────────────────────────
export function createSky(loader) {
  const horizon = loader.load(asset('horizon.png'));
  horizon.wrapS = THREE.MirroredRepeatWrapping;
  horizon.generateMipmaps = false;
  horizon.minFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { map: { value: horizon }, sunDir: { value: SUN_DIR }, haze: { value: new THREE.Vector3(0x86 / 255, 0xab / 255, 0xd9 / 255) } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // Colours here are sRGB, sampled from the photo, and written straight out.
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform vec3 sunDir, haze;
      varying vec3 vDir;
      const float TOP = 5.5, BOTTOM = -19.0; // elevation (deg) covered by the mountain band
      void main() {
        vec3 d = normalize(vDir);
        float el = degrees(asin(clamp(d.y, -1.0, 1.0)));
        float h = max(el, 0.0);
        vec3 col = mix(vec3(0.66, 0.81, 0.95), vec3(0.28, 0.57, 0.90), smoothstep(0.0, 7.0, h));
        col = mix(col, vec3(0.05, 0.36, 0.77), smoothstep(5.0, 17.0, h));
        col = mix(col, vec3(0.01, 0.22, 0.60), smoothstep(14.0, 36.0, h));
        col = mix(col, vec3(0.01, 0.12, 0.40), smoothstep(34.0, 90.0, h));

        // Sunlight is blended towards warm white (never added to the blue, which would turn it teal).
        float s = max(dot(d, sunDir), 0.0);
        float low = 1.0 - smoothstep(0.0, 14.0, h);
        col = mix(col, vec3(1.0, 0.82, 0.60), pow(s, 5.0) * low * 0.8);
        col = mix(col, vec3(1.0, 0.82, 0.55), pow(s, 90.0) * 0.7);
        col = mix(col, vec3(1.0, 0.94, 0.78), pow(s, 600.0));
        col = mix(col, vec3(1.0, 0.99, 0.94), smoothstep(0.99985, 0.99995, s));

        float az = degrees(atan(d.x, -d.z));
        vec2 uv = vec2((az + 38.0) / 90.0, (el - BOTTOM) / (TOP - BOTTOM));
        if (el < TOP) {
          vec4 m = texture2D(map, vec2(uv.x, clamp(uv.y, 0.002, 0.998)));
          vec3 mc = mix(m.rgb, haze, 0.08);
          mc += vec3(0.35, 0.18, 0.04) * pow(s, 8.0);
          col = mix(col, mc, m.a);
          col = mix(col, haze * 0.82, smoothstep(BOTTOM + 7.0, BOTTOM, el));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 24), material);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}

// ── Light ──────────────────────────────────────────────────────────────────
export function createLights(root) {
  root.add(new THREE.HemisphereLight(0x78a2e4, 0x3a5890, 2.3));
  const sun = new THREE.DirectionalLight(0xffeacc, 4.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -100, right: 100, top: 100, bottom: -100, near: 10, far: 700 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.25;
  sun.shadow.radius = 2;
  root.add(sun, sun.target);
  const texel = 200 / 2048;
  return {
    /** Keep the shadow map centred a little ahead of the skier (snapped, so edges don't crawl). */
    follow(p, heading) {
      const t = sun.target.position;
      t.set(p.x - Math.sin(heading) * 55, p.y - 14, p.z - Math.cos(heading) * 55);
      t.x = Math.round(t.x / texel) * texel; t.z = Math.round(t.z / texel) * texel;
      sun.position.copy(t).addScaledVector(SUN_DIR, 350);
    },
  };
}

// ── Snow ───────────────────────────────────────────────────────────────────
export function snowMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0xd6e2f6 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnowPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vSnowPos;
        float hash21(vec2 p) { p = mod(p, 289.0); p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        float z = vSnowPos.z;
        // Same centre line as px() in slope.js, so the grooming follows the run.
        float centre = 40.0 * sin(z * 0.004) + 25.0 * sin(z * 0.011 + 1.0);
        float lat = vSnowPos.x - centre;
        float groomed = 1.0 - smoothstep(20.0, 26.0, abs(lat));
        float dist = length(vViewPosition);
        float phase = (lat + vnoise(vSnowPos.xz * 0.35) * 0.05) * 6.28318 / 0.15;
        float aa = 1.0 - smoothstep(0.9, 2.6, fwidth(phase));
        float ridge = sin(phase);
        float bend = cos(phase) * 0.24 * aa * groomed * (1.0 - 0.5 * smoothstep(10.0, 60.0, dist));
        vec2 q = vSnowPos.xz;
        vec2 grain = vec2(vnoise(q * 5.0) - 0.5, vnoise(q * 5.0 + 17.0) - 0.5) * (0.35 * (1.0 - smoothstep(8.0, 45.0, dist)));
        vec2 drift = vec2(vnoise(q * 0.16) - 0.5, vnoise(q * 0.16 + 31.0) - 0.5) * mix(0.55, 0.14, groomed);
        vec3 bump = vec3(bend + grain.x + drift.x, 0.0, grain.y + drift.y);
        normal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz);
        diffuseColor.rgb *= 1.0 + ridge * 0.035 * aa * groomed;
        diffuseColor.rgb *= 0.95 + 0.08 * vnoise(vec2(lat * 1.3, z * 0.05));`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        vec2 g = vSnowPos.xz * 45.0;
        vec2 cell = floor(g);
        float spark = step(0.994, hash21(cell)) * (1.0 - smoothstep(0.12, 0.45, length(fract(g) - 0.5)));
        spark *= step(0.6, fract(hash21(cell + 7.0) + dot(normalize(vViewPosition), vec3(7.0, 11.0, 5.0))));
        totalEmissiveRadiance += vec3(1.0, 0.93, 0.8) * spark * 0.8 * (1.0 - smoothstep(5.0, 28.0, length(vViewPosition)));`);
  };
  return m;
}

// ── Spruces ────────────────────────────────────────────────────────────────
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + rnd() * (b - a);
const NEEDLES = ['#0b1a17', '#12261f', '#193027', '#223a2c', '#3a4630'];

/** One drooping bough from (x0,y0) to (x1,y1): needle strokes, then snow lying on top. */
function bough(c, x0, y0, x1, y1, thick, snow = 1) {
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * thick * 0.45];
  const len = Math.hypot(x1 - x0, y1 - y0);
  c.lineCap = 'round';
  for (let i = 0; i < len * 1.5; i++) {
    const t = rnd(), [x, y] = at(t), w = thick * (1.05 - t * 0.7);
    c.strokeStyle = NEEDLES[(rnd() * NEEDLES.length) | 0];
    c.lineWidth = between(1.4, 3);
    c.beginPath(); c.moveTo(x, y);
    c.lineTo(x + Math.sign(x1 - x0) * between(-2, 9), y + between(-0.5, 1) * w); c.stroke();
  }
  for (let i = 0; i < len / 9; i++) {
    if (rnd() > 0.92 * snow) continue;
    const t = between(0.15, 1), [x, y] = at(t), r = thick * between(0.28, 0.62) * (1.15 - t * 0.5);
    const tilt = Math.atan2(y1 - y0, x1 - x0) + (x1 < x0 ? Math.PI : 0);
    c.fillStyle = '#93abd0';
    c.beginPath(); c.ellipse(x, y - 1, r * 1.5, r * 0.55, tilt, 0, 7); c.fill();
    c.fillStyle = rnd() > 0.5 ? '#f4f8ff' : '#dde8fa';
    c.beginPath(); c.ellipse(x, y - r * 0.28 - 1, r * 1.25, r * 0.38, tilt, 0, 7); c.fill();
  }
}

/** Atlas: left half = a whole spruce, top right = one bough seen from above (trunk end on the left). */
function treeAtlas() {
  seed = 11;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.fillStyle = '#3a281c';
  c.beginPath(); c.moveTo(244, 1024); c.lineTo(254, 80); c.lineTo(258, 80); c.lineTo(270, 1024); c.fill();
  const LEVELS = 46;
  for (let i = LEVELS - 1; i >= 0; i--) { // bottom first, so upper boughs overlap lower ones
    const t = i / (LEVELS - 1), y = 40 + t * 880;
    const half = 14 + Math.pow(t, 0.85) * 225;
    for (const side of [-1, 1]) bough(c, 256, y - 8, 256 + side * half * between(0.65, 1.04), y + between(8, 26) + t * 20, 10 + t * 24);
    bough(c, 256 + between(-30, 30), y, 256 + between(-60, 60) * t, y + between(14, 34), 8 + t * 20, 0.8);
  }
  bough(c, 256, 70, 258, 14, 8);
  // Single bough: a spine with side twigs.
  for (let i = 0; i < 11; i++) {
    const t = i / 11, x = 520 + t * 440;
    for (const side of [-1, 1]) bough(c, x, 128, x + between(40, 80), 128 + side * (1 - t * 0.75) * between(65, 105), 22);
  }
  bough(c, 516, 128, 1014, 130, 30);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function cards() {
  const pos = [], nor = [], uv = [], idx = [];
  const quad = (corners, normals, uvs) => {
    const k = pos.length / 3;
    corners.forEach((p, i) => { pos.push(...p); nor.push(...normals[i]); uv.push(...uvs[i]); });
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const geometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  };
  return { quad, geometry };
}

/** Unit-height spruce, base at the origin. `boughs` adds real depth for the trees beside the run. */
function spruceGeometry(planes, boughs) {
  seed = 23;
  const { quad, geometry } = cards();
  const R = 0.23;
  const out = (x, y, z) => { const v = new THREE.Vector3(x, y, z).normalize(); return [v.x, v.y, v.z]; };
  for (let i = 0; i < planes; i++) {
    const a = (i / planes) * Math.PI, x = Math.cos(a) * R, z = Math.sin(a) * R;
    const l = out(-x, 0.12, -z), r = out(x, 0.12, z);
    quad([[-x, 0, -z], [x, 0, z], [x, 1, z], [-x, 1, -z]], [l, r, r, l], [[0, 0], [0.5, 0], [0.5, 1], [0, 1]]);
  }
  for (let i = 0; i < boughs; i++) {
    const t = i / boughs, y = 0.16 + t * 0.76, a = i * 2.39996 + between(-0.3, 0.3);
    const len = (R * 1.08) * (1 - t) + 0.045, w = len * 0.42;
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w;
    const tipY = y - len * between(0.25, 0.55);
    const root = out(dx * 0.4, 1, dz * 0.4), tip = out(dx, 0.55, dz);
    quad(
      [[-sx * 0.35, y, -sz * 0.35], [dx * len - sx, tipY, dz * len - sz], [dx * len + sx, tipY, dz * len + sz], [sx * 0.35, y, sz * 0.35]],
      [root, tip, tip, root],
      [[0.5, 0.75], [1, 0.75], [1, 1], [0.5, 1]]);
  }
  return geometry();
}

export function createSpruceKit() {
  const map = treeAtlas();
  const material = new THREE.MeshLambertMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide });
  // The card normals point out of the crown; don't flip them on back faces.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal = normalize(vNormal);\nnonPerturbedNormal = normal;');
  };
  return { material, near: spruceGeometry(3, 44), far: spruceGeometry(2, 0) };
}

/** Instanced forest, split into bands along the run so off-screen bands are culled. */
export function plantForest(root, kit, trees, { geometry, shadows }) {
  const BAND = 260;
  const bands = new Map();
  for (const t of trees) {
    const k = Math.floor(t.z / BAND);
    if (!bands.has(k)) bands.set(k, []);
    bands.get(k).push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  for (const list of bands.values()) {
    const im = new THREE.InstancedMesh(geometry, kit.material, list.length);
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, t.spin);
      m.compose(p.set(t.x, t.y, t.z), q, s.set(t.h * t.girth, t.h, t.h * t.girth));
      im.setMatrixAt(i, m);
      im.setColorAt(i, col.setRGB(t.tint, t.tint * 0.98, t.tint * 0.95));
    });
    im.castShadow = shadows;
    im.computeBoundingSphere();
    root.add(im);
  }
}

// ── Skier (from the photo) ─────────────────────────────────────────────────
export function createSkier(loader) {
  const map = loader.load(asset('skier.png'));
  map.colorSpace = THREE.SRGBColorSpace;
  // The bottom 287 px of the 887 px equirectangular photo, wrapped back onto its part of the sphere.
  const start = (600 / 887) * Math.PI;
  const g = new THREE.SphereGeometry(1.5, 128, 40, 0, Math.PI * 2, start, Math.PI - start);
  g.scale(-1, 1, 1);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  mesh.rotation.y = -Math.PI / 2;
  mesh.renderOrder = 800; // over the world, under the accident pin and HUD
  return mesh;
}

// ── Falling snow ───────────────────────────────────────────────────────────
export function createSnowfall(count = 2400) {
  seed = 31;
  const a = new Float32Array(count * 3), r = new Float32Array(count);
  for (let i = 0; i < count; i++) { a.set([rnd(), rnd(), rnd()], i * 3); r[i] = rnd(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.setAttribute('rand', new THREE.BufferAttribute(r, 1));
  const uniforms = { time: { value: 0 }, centre: { value: new THREE.Vector3() }, viewHeight: { value: 900 } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    // Flakes live in world space inside a box that wraps around the skier, so riding through them gives parallax.
    vertexShader: /* glsl */`
      uniform float time, viewHeight; uniform vec3 centre; attribute float rand; varying float vA;
      void main() {
        vec3 box = vec3(36.0, 18.0, 36.0);
        vec3 drift = vec3(sin(time * 0.7 + rand * 40.0) * 0.5 + time * 0.35, -time * (0.7 + rand * 0.8), cos(time * 0.5 + rand * 60.0) * 0.4);
        vec3 p = mod(position * box + drift - centre, box) - box * 0.5 + centre;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = (0.022 + rand * rand * 0.055) * viewHeight * projectionMatrix[1][1] * 0.5 / -mv.z;
        gl_PointSize = min(size, 22.0);
        vA = smoothstep(0.6, 2.5, -mv.z) * (1.0 - smoothstep(12.0, 18.0, -mv.z)) * (0.45 + rand * 0.5);
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(0.95, 0.97, 1.0, (1.0 - smoothstep(0.18, 0.5, d)) * vA);
      }`,
  }));
  points.frustumCulled = false;
  return { points, uniforms };
}

// ── Props ──────────────────────────────────────────────────────────────────
const lambert = (color) => new THREE.MeshLambertMaterial({ color });
const part = (g, geo, mat, x, y, z, rx = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true;
  g.add(m);
  return m;
};

export function patroller() {
  const g = new THREE.Group();
  const jacket = lambert(0xc62a1c), dark = lambert(0x161c27), black = lambert(0x0c0c0e), white = lambert(0xf4f4f4), metal = lambert(0x777f8a);
  for (const s of [-1, 1]) {
    part(g, new THREE.BoxGeometry(0.11, 0.04, 1.75), black, s * 0.17, 0.03, -0.1);
    part(g, new THREE.CapsuleGeometry(0.11, 0.62, 4, 8), dark, s * 0.15, 0.52, 0, -0.12);
    part(g, new THREE.CapsuleGeometry(0.085, 0.56, 4, 8), jacket, s * 0.3, 1.14, -0.05, -0.35, s * 0.2);
    part(g, new THREE.SphereGeometry(0.095, 8, 6), black, s * 0.37, 0.84, -0.17);
    part(g, new THREE.CylinderGeometry(0.012, 0.012, 1.1, 5), metal, s * 0.41, 0.5, -0.05, 0.25);
  }
  part(g, new THREE.CapsuleGeometry(0.25, 0.42, 6, 12), jacket, 0, 1.17, 0);
  part(g, new THREE.BoxGeometry(0.06, 0.24, 0.02), white, 0, 1.24, 0.255);
  part(g, new THREE.BoxGeometry(0.24, 0.06, 0.02), white, 0, 1.24, 0.256);
  part(g, new THREE.SphereGeometry(0.15, 14, 10), lambert(0xd9a585), 0, 1.68, 0);
  part(g, new THREE.SphereGeometry(0.175, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), jacket, 0, 1.72, 0);
  part(g, new THREE.BoxGeometry(0.25, 0.08, 0.06), black, 0, 1.69, -0.14);
  return g;
}

export function rescueSled() {
  const g = new THREE.Group();
  const shell = lambert(0xe9940c), black = lambert(0x1a1a1c), red = lambert(0xb52318);
  for (const s of [-1, 1]) part(g, new THREE.BoxGeometry(0.1, 0.1, 2.5), black, s * 0.42, -0.28, 0);
  const tub = part(g, new THREE.CapsuleGeometry(0.46, 1.6, 6, 14), shell, 0, 0, 0, Math.PI / 2);
  tub.scale.set(1.2, 1, 0.6);
  part(g, new THREE.CapsuleGeometry(0.25, 1.1, 6, 10), red, 0, 0.2, 0.1, Math.PI / 2);
  for (const z of [-0.45, 0.15, 0.7]) part(g, new THREE.BoxGeometry(0.62, 0.52, 0.09), black, 0, 0.2, z).scale.y = 0.6;
  return g;
}

export function fallenTree(kit) {
  seed = 41;
  const g = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = '#3d2b20'; c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 1400; i++) {
    c.fillStyle = ['#22160f', '#58402e', '#6e5440', '#2e2019'][(rnd() * 4) | 0];
    c.fillRect(rnd() * 256, rnd() * 512, between(2, 7), between(10, 46));
  }
  const bark = new THREE.CanvasTexture(canvas);
  bark.colorSpace = THREE.SRGBColorSpace;
  const trunk = new THREE.Group();
  part(trunk, new THREE.CylinderGeometry(0.3, 0.6, 22, 14), new THREE.MeshLambertMaterial({ map: bark, emissive: 0xffffff, emissiveMap: bark, emissiveIntensity: 0.12 }), 0, 0, 0, 0, -Math.PI / 2);
  const snow = part(trunk, new THREE.CylinderGeometry(0.3, 0.55, 21, 12), lambert(0xe6eefb), -0.4, 0.45, 0, 0, -Math.PI / 2);
  snow.scale.set(0.45, 1, 1);
  const bough = (x, y, z, size, tilt, lean) => {
    const m = new THREE.Mesh(kit.near, kit.material);
    m.scale.set(size * 0.8, size, size * 0.8);
    m.rotation.set(tilt, 0, -Math.PI / 2 + lean); // lying down, tip towards +x
    m.position.set(x, y, z);
    m.castShadow = true;
    trunk.add(m);
  };
  bough(2, 0.5, 0, 13, 0, 0);                              // the crown
  for (let i = 0; i < 6; i++) bough(-9 + i * 2.2, 0.2, 0, between(3.5, 5.5), between(-0.6, 0.6), (i % 2 ? 1 : -1) * between(0.8, 1.4)); // limbs
  trunk.rotation.y = 0.35;
  g.add(trunk);
  return g;
}
