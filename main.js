import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { createHud } from './hud/hud.js';
import { createStory, VOICE_PHRASES } from './hud/story.js';
import { createVoice } from './hud/voice.js';
import { createXrHud, bindXrInput } from './hud/xr-hud.js';
import { createSlopeEnvironment } from './env/slope.js';
import { createWorldAr } from './env/world-ar.js';

// ---------- HUD (head-locked UI · scenario 1 Call from HQ → scenario 2 Find the spot) ----------
const params = new URLSearchParams(location.search);
const startStep = params.get('step'); // e.g. ?step=1-5 or ?step=2-3 shows that frame
// ?autoplay — hands-free demo: picks up, rotates to "Skip" and back, "Add & Go", rides the route, broadcasts, then loops.
let rotatedOnce = false;
let helpNext = false; // second time through the menu → rotate on to "Call"
const after = (ms, expectStep, fn) => setTimeout(() => { if (scenario.step === expectStep) fn(); }, ms);
const autoplay = params.has('autoplay') ? (s) => {
  if (s === '1-1') { rotatedOnce = false; after(2500, '1-1', scenario.press); }
  if (s === '1-6') { if (rotatedOnce) after(1200, '1-6', scenario.press); else { rotatedOnce = true; after(1500, '1-6', scenario.rotate); } }
  if (s === '1-7') after(1200, '1-7', scenario.rotate);
  if (s === '2-5') after(3800, '2-5', scenario.holdStart);
  if (s === '2-6') after(2200, '2-6', scenario.holdEnd);
  if (s === '3-1') after(1200, '3-1', () => scenario.rotate(1));
  if (s === '3-2') after(1200, '3-2', scenario.press);
  if (s === '3-3') after(1800, '3-3', () => scenario.command('capture'));
  if (s === '3-5') after(1800, '3-5', () => scenario.command('record'));
  if (s === '3-6') after(9000, '3-6', () => scenario.command('done'));
  if (s === '3-7') after(2200, '3-7', () => scenario.command('set severity'));
  if (s === '3-8') { after(1000, '3-8', () => scenario.rotate(1)); }
  if (s === '3-9') after(900, '3-9', () => { if (document.querySelector('.ds-severity-selector[data-level="high"]')) scenario.press(); else scenario.rotate(1); });
  if (s === '3-10') after(2000, '3-10', () => scenario.command('send report'));
  if (s === '4-1') after(1000, '4-1', () => scenario.rotate(1));
  if (s === '3-2' && helpNext) after(900, '3-2', () => scenario.rotate(1));
  if (s === '4-2') after(1200, '4-2', scenario.press);
  if (s === '4-3') after(2000, '4-3', () => scenario.command('make a call'));
  if (s === '3-11') helpNext = true;
  if (s === '4-10') helpNext = false;
  // 'done' → press = the next section (menu / back to scenario 1); a skipped task loops straight away.
  if (s === 'done') after(2500, 'done', () => { if (scenario.step === 'done') scenario.press(); });
} : undefined;
const hud = createHud();
let worldAr = null; // 3D slope only: world-locked accident pin + wayfinding arrows
const scenario = createStory(hud, { onStep: (s) => { worldAr?.setStep(s); autoplay?.(s); }, auto: params.has('autoplay') });
let hudStarted = false;
const startHud = () => {
  if (hudStarted) return;
  hudStarted = true;
  if (startStep) scenario.show(startStep);
  else setTimeout(scenario.start, 1200);
};

// ---------- Renderer / scene / camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.xr.enabled = true;
// 'local' = the viewer's eyes start at the origin, so the panorama stays centred on them.
renderer.xr.setReferenceSpaceType('local');
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

// Environment: arski3d.vercel.app (or ?env=3d) = the 3D slope from GoggleHUD1.html (env/slope.js, scene only);
// everywhere else (arski.vercel.app, or ?env=360) = the 360° photo/video sphere.
const use360 = params.get('env') === '360' || (params.get('env') !== '3d' && !/arski3d/.test(location.hostname));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, use360 ? 1000 : 7000);
// rig = where the skier is; the camera inside it turns freely (drag / headset) and carries the head-locked HUD plane.
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);

// ---------- HUD inside the headset ----------
// DOM overlays are invisible in immersive VR, so the same HUD is rasterised onto a head-locked plane.
// ?hud=xr shows that plane on desktop too (DOM HUD hidden) to check what the headset will display.
const xrHud = createXrHud({ renderer, camera, hud });
const pollXrInput = bindXrInput(renderer, {
  press: () => scenario.press(), rotate: (dir) => scenario.rotate(dir), restart: () => scenario.restart(),
  menu: () => scenario.toggleMenu(),
  holdStart: () => scenario.holdStart(), holdEnd: () => scenario.holdEnd(),
});
const previewXrHud = params.get('hud') === 'xr';
if (previewXrHud) { hud.root.style.opacity = '0'; xrHud.setEnabled(true, 'screen'); }
renderer.xr.addEventListener('sessionstart', () => {
  xrHud.setEnabled(true, 'xr');
  // Returning from the Meta menu / taking the headset off and on: redraw the HUD.
  renderer.xr.getSession()?.addEventListener('visibilitychange', () => xrHud.setEnabled(true, 'xr'));
});
renderer.xr.addEventListener('sessionend', () => {
  // Leaving VR (or a session that failed to start): give the desktop camera and the DOM HUD back.
  camera.position.set(0, 0, 0);
  camera.fov = 75;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  hud.root.style.opacity = previewXrHud ? '0' : '';
  xrHud.setEnabled(previewXrHud, 'screen');
});

// ---------- Voice: saying a button label presses it ----------
// The mic opens on the first click / key press (browsers want a gesture). The permission prompt can't be
// answered inside VR, so ENTER VR first opens the mic and only enters once the microphone is allowed.
// The mic state is mirrored on the HUD itself (#hud-mic), so it is visible in the headset too.
const voiceStatus = document.getElementById('voice-status');
const hudMic = document.createElement('div');
hudMic.className = 'hud-mic';
hud.stage.append(hudMic);
const VOICE_LABEL = {
  unsupported: 'Voice: not supported in this browser — press C instead',
  off: 'Voice off — V to turn on',
  loading: 'Loading speech model… (first time ~40 MB)',
  listening: 'Listening — “next”/“before” moves · “confirm” selects · try “take picture”, “message”, or “call Sam”',
  denied: 'Microphone blocked — allow it in the address bar',
  error: 'Voice error',
};
const HUD_MIC_LABEL = {
  unsupported: 'Voice not supported', off: 'Mic off', loading: 'Loading voice…',
  listening: 'Listening', denied: 'Mic blocked', error: 'Voice error',
};
let voiceState = 'off';
let micAllowed = false;
let heardTimer = null;
const setMic = (state, text) => {
  voiceStatus.dataset.state = state; hudMic.dataset.state = state;
  voiceStatus.textContent = text ?? VOICE_LABEL[state];
  hudMic.textContent = text ?? HUD_MIC_LABEL[state];
};
const voice = createVoice({
  // ?voice=web uses the browser's built-in recogniser instead of the on-device Vosk model.
  engine: params.get('voice') === 'web' ? 'web' : 'vosk',
  phrases: VOICE_PHRASES,
  onCommand: (cmd) => scenario.command(cmd),
  onState: (state, detail) => {
    voiceState = state;
    if (detail === 'model' || state === 'listening') micAllowed = true;
    if (state === 'loading' && detail === 'mic') { setMic(state, 'Allow the microphone…'); return; }
    setMic(state, VOICE_LABEL[state] + (state === 'error' && detail ? ` (${detail})` : ''));
    hudMic.textContent = HUD_MIC_LABEL[state];
  },
  // Show what the recogniser heard, so it's clear the mic works even when no command matched.
  onHeard: (text) => {
    voiceStatus.textContent = `Heard: “${text}”`;
    hudMic.textContent = `“${text}”`;
    clearTimeout(heardTimer);
    heardTimer = setTimeout(() => { if (voiceState === 'listening') setMic('listening'); }, 2500);
  },
});
if (voice.supported) voiceStatus.textContent = 'Click or press any key to turn on the mic (say “confirm” or an exact button label)';
const voiceWanted = voice.supported && !params.has('novoice');
const armVoice = () => { if (voiceWanted) voice.start(); };
window.addEventListener('pointerdown', armVoice, { once: true });
window.addEventListener('keydown', (e) => { if (e.key !== 'v' && e.key !== 'V') armVoice(); }, { once: true });
window.addEventListener('keydown', (e) => { if ((e.key === 'v' || e.key === 'V') && !e.repeat) voice.toggle(); });
// ENTER VR: hold the click until the microphone has been allowed (the prompt is invisible inside VR).
window.addEventListener('click', (e) => {
  if (!e.target.closest?.('#VRButton') || !voiceWanted || micAllowed || ['denied', 'unsupported', 'error'].includes(voiceState)) return;
  e.stopPropagation(); e.preventDefault();
  armVoice();
  voiceStatus.textContent = 'Allow the microphone, then press ENTER VR again';
}, true);
renderer.xr.addEventListener('sessionstart', () => {
  voice.resume();
  // Quest suspends Web Audio when the system menu covers the immersive session.
  // Resume again when the session becomes visible instead of leaving the headset mic silent.
  renderer.xr.getSession()?.addEventListener('visibilitychange', () => voice.resume());
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) voice.resume(); });

// ---------- Environment ----------
const hideLoading = () => {
  const loading = document.getElementById('loading');
  if (!loading) return;
  loading.style.opacity = '0';
  startHud();
  setTimeout(() => loading.remove(), 400);
};
let environment = null; // 360 sphere (use360)
let slope = null;       // 3D slope (default)
if (use360) setup360();
else {
  slope = createSlopeEnvironment({ renderer, scene, rig });
  worldAr = createWorldAr({ scene, slope });
  hud.stage.dataset.env = '3d'; // the flat AR path / route markers give way to the 3D ones
  slope.ready.then(hideLoading);
}

function setup360() {
  const geometry = new THREE.SphereGeometry(500, 96, 48);
  geometry.scale(-1, 1, 1); // look at the inside of the sphere
  const material = new THREE.MeshBasicMaterial();
  const useTexture = (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    material.map = texture;
    material.needsUpdate = true;
    hideLoading();
  };

  // Still photo first (instant), then swap to the 10-second looping video once it can play.
  new THREE.TextureLoader().load('./ski-360.png', (tex) => { if (!material.map) useTexture(tex); });

  const video = document.createElement('video');
  video.src = './ski-360-loop.mp4';
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.addEventListener('canplay', () => video.play().catch(() => {}), { once: true });
  video.addEventListener('playing', () => {
    if (!(material.map instanceof THREE.VideoTexture)) useTexture(new THREE.VideoTexture(video));
  });
  // Some browsers block autoplay until the first interaction (e.g. entering VR).
  const resume = () => { if (video.paused && video.readyState >= 2) video.play().catch(() => {}); };
  window.addEventListener('pointerdown', resume);
  renderer.xr.addEventListener('sessionstart', resume);

  environment = new THREE.Mesh(geometry, material);
  environment.rotation.y = -Math.PI / 2; // centre of the image (down the slope) faces forward
  scene.add(environment);
}

// ---------- Desktop / mobile look controls (drag + wheel zoom) ----------
let yaw = 0;
let pitch = 0;
let dragging = false;
let lastX = 0;
let lastY = 0;
const hint = document.getElementById('hint');

renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
  hint.style.opacity = '0';
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const speed = (camera.fov / window.innerHeight) * (Math.PI / 180);
  yaw += (e.clientX - lastX) * speed;
  pitch += (e.clientY - lastY) * speed;
  pitch = THREE.MathUtils.clamp(pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
  lastX = e.clientX;
  lastY = e.clientY;
});
const endDrag = () => { dragging = false; };
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);

renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.05, 30, 100);
  camera.updateProjectionMatrix();
}, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Loop ----------
const headPosition = new THREE.Vector3();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  // The slope moves the rig down the run and suggests a downhill gaze for the flat screen.
  const lookDown = slope ? slope.update(dt) : 0;
  if (!renderer.xr.isPresenting) {
    camera.rotation.set(pitch + lookDown, yaw, 0, 'YXZ');
  } else {
    // Keep the panorama centred on the head so walking around doesn't break the illusion.
    if (environment) { renderer.xr.getCamera().getWorldPosition(headPosition); environment.position.copy(headPosition); }
    pollXrInput();
  }
  worldAr?.update(dt, renderer.xr.isPresenting ? renderer.xr.getCamera() : camera);
  xrHud.update();
  renderer.render(scene, camera);
});
