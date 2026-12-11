/**
 * Stable Quest controller mapper.
 *
 * WebXR runtimes can briefly drop/recreate input-source objects or report a
 * button as released for a frame. State is therefore kept by handedness, input
 * sources are merged per hand, and a button is only re-armed after a stable
 * release. Holding X can never repeatedly toggle the menu.
 */

export const XR_RELEASE_DEBOUNCE_MS = 120;
export const XR_SOURCE_GRACE_MS = 250;

const buttonState = () => ({ down: false, releaseSince: null });
const handState = () => ({
  seenAt: -Infinity,
  stickLatched: false,
  trigger: buttonState(),
  face: buttonState(),
  upper: buttonState(),
});

export function createQuestInputMapper(
  { press, rotate, restart, menu = () => {}, holdStart = () => {}, holdEnd = () => {} },
  { releaseDebounceMs = XR_RELEASE_DEBOUNCE_MS, sourceGraceMs = XR_SOURCE_GRACE_MS } = {},
) {
  const states = { left: handState(), right: handState() };
  let talking = false;

  function reset() {
    if (talking) holdEnd();
    talking = false;
    states.left = handState();
    states.right = handState();
  }

  function poll(inputSources, now = performance.now()) {
    const samples = collectByHand(inputSources);
    for (const hand of ['left', 'right']) {
      const sample = samples[hand];
      const state = states[hand];
      if (!sample) {
        if (now - state.seenAt > sourceGraceMs && hand === 'left' && talking) {
          talking = false;
          holdEnd();
        }
        continue;
      }
      state.seenAt = now;

      const magnitude = Math.abs(sample.x);
      if (hand === 'right' && !state.stickLatched && magnitude >= 0.65) {
        rotate(Math.sign(sample.x));
        state.stickLatched = true;
      } else if (state.stickLatched && magnitude <= 0.35) {
        state.stickLatched = false;
      }

      const trigger = updateButton(state.trigger, sample.trigger, now, releaseDebounceMs);
      const face = updateButton(state.face, sample.face, now, releaseDebounceMs);
      const upper = updateButton(state.upper, sample.upper, now, releaseDebounceMs);

      if (hand === 'right' && trigger.pressed) press();
      if (hand === 'left' && face.pressed) menu();
      if (upper.pressed) restart();

      if (hand === 'left' && trigger.pressed && !talking) {
        talking = true;
        holdStart();
      }
      if (hand === 'left' && trigger.released && talking) {
        talking = false;
        holdEnd();
      }
    }
  }

  return { poll, reset };
}

function collectByHand(inputSources) {
  const out = { left: null, right: null };
  for (const src of inputSources || []) {
    const hand = src.handedness;
    const gp = src.gamepad;
    if ((hand !== 'left' && hand !== 'right') || !gp) continue;
    const x = gp.axes.length >= 4 ? (gp.axes[2] ?? 0) : (gp.axes[0] ?? 0);
    const current = out[hand] || { x: 0, trigger: false, face: false, upper: false };
    if (Math.abs(x) > Math.abs(current.x)) current.x = x;
    current.trigger ||= !!gp.buttons[0]?.pressed;
    current.face ||= !!gp.buttons[4]?.pressed; // X on left, A on right
    current.upper ||= !!gp.buttons[5]?.pressed; // Y on left, B on right
    out[hand] = current;
  }
  return out;
}

function updateButton(state, pressed, now, debounceMs) {
  if (pressed) {
    state.releaseSince = null;
    if (!state.down) {
      state.down = true;
      return { pressed: true, released: false };
    }
    return { pressed: false, released: false };
  }
  if (!state.down) return { pressed: false, released: false };
  if (state.releaseSince == null) state.releaseSince = now;
  if (now - state.releaseSince < debounceMs) return { pressed: false, released: false };
  state.down = false;
  state.releaseSince = null;
  return { pressed: false, released: true };
}
