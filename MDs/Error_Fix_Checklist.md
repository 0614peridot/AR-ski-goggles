# Prototype Error Fix Checklist

Source: [`Error.md`](./Error.md)

## VR / Meta Quest 2

- [x] Keep the head-locked XR HUD visible after every controller input and during rapid interactions.
- [x] Map the right-controller trigger/select action to universal confirm/select.
- [x] Map the right-controller joystick left/right to previous/next option with stable edge/debounce behavior.
- [x] Map the left-controller X button to menu open/close.
- [x] Map the left-controller trigger/select action to push-to-talk (start on press, stop on release).
- [x] Remove conflicting duplicate WebXR `select` handling that can advance two states from one physical press.
- [x] Keep microphone recognition alive/resumable when entering VR and surface live recognized text in the XR HUD.

## PC

- [x] Keep Space and Enter as universal confirm/select controls.
- [x] Keep Arrow Left/Right as previous/next option controls.
- [x] Add E as menu open/close.
- [x] Add hold-Q push-to-talk behavior (start on keydown, stop on keyup).
- [x] Restrict voice actions to the explicit command vocabulary and ignore unrelated speech.
- [x] Make `confirm` the universal voice confirm/select command (`select` is an exact alias).
- [x] Document the supported voice command vocabulary in code/UI copy.

## Verification

- [x] Run static syntax/import checks for all changed JavaScript modules.
- [ ] Exercise desktop controls in the browser (Space/Enter, arrows, E, hold Q).
  - Browser automation verified panel selection and transitions, but its background key injection did not reach the WebGL page reliably. Complete this short physical-key pass manually.
- [x] Exercise recognized, unrelated, and Vosk `[unk]` phrases with deterministic command-matching checks (15 cases).
- [x] Inspect the XR mappings for Quest 2 handedness and standard WebXR button indices.
- [x] Confirm the prototype loads without visible runtime errors and that the XR HUD preview remains visible across a selection transition.

## Hardware follow-up

- [ ] On a Meta Quest 2, confirm the right trigger/stick, left X/trigger, live transcript, and system-menu resume behavior over HTTPS. Controller mappings and the XR preview are verified in code/browser; immersive hardware input still requires the headset.

## Additional voice shortcuts

- [x] `next` moves focus to the next menu item or option.
- [x] `before` / `previous` moves focus to the previous menu item or option.
- [x] `confirm` / `select` executes the currently focused action.
- [x] `take picture` / `take photo` opens the camera and captures a photo automatically.
- [x] `message` / `send message` opens the message contact list.
- [x] `message Sam` (also Chloe, Bennett, Ashley) sends the preset rescue message directly.
- [x] `call Sam` (also Chloe, Bennett, Ashley) selects the colleague and begins the call directly.
- [x] Verify the expanded exact-match vocabulary and Quest empty-final fallback with deterministic matcher tests (15 cases).

## XR HUD stability follow-up

- [x] Keep the last valid XR HUD texture visible while a panel is fading in or out.
- [x] Redraw the XR texture after panel animations finish instead of capturing a transparent transition frame.
- [x] Ignore continuously animated world markers when deciding whether a HUD panel transition is still running.
- [x] Track Quest controller state by handedness so a recreated `XRInputSource` cannot repeat the same held input.
- [x] Require a stable 120 ms release before left X, right trigger, or stick direction can fire again.
- [x] Add a 250 ms input-source grace period so one dropped frame cannot close/reopen the menu or interrupt push-to-talk.
- [x] Verify held X, transient release, duplicated input source, stick hysteresis, and push-to-talk source-loss cases deterministically.
- [ ] On Meta Quest 2, confirm one left-X press opens the menu, holding it leaves the menu open, and the next distinct press closes it.
- [ ] On Meta Quest 2, confirm Camera, Message, and Call panels remain visible after selecting them.

## XR photo interaction follow-up

- [x] Ignore infinite listening/pulse animations when deciding whether the XR HUD can redraw.
- [x] Add a deduplicated WebXR `selectstart` fallback when Quest omits or delays the Gamepad trigger state.
- [x] Exclude the desktop shutter flash from the rasterized XR texture.
- [x] Add a timeout fallback so the shutter flash is removed even if Quest stalls the animation promise.
- [ ] On Meta Quest 2, confirm trigger selection updates the Photo screen while `Listening` is pulsing.
- [ ] On Meta Quest 2, take several photos and confirm no white rectangle remains in the HUD.

