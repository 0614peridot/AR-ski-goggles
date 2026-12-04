# Patrol Incident Flow — Unified Storyboard

One incident, start to finish. The three features are no longer separate demos: they are three acts of one scenario,
and each act hands its context (location, incident type, photos, notes) to the next.

| Act | Feature | Question it answers |
|---|---|---|
| 1 | Direction + Tracking | Where do I need to go? |
| 2 | Terrain Monitoring | What is happening here, and has base been told? |
| 3 | Communication | Who can help me, and are they coming? |

## Environment
Stationary first-person POV on a ski slope (existing `ski-360` panorama + 10s seamless loop).
Needed environment states:
- **A. On the slope / en route** — current panorama works.
- **B. At the scene** — same slope with the incident visible (fallen skier or terrain hazard), patroller standing still (no ski poles in hands).

## Persona
On-shift ski patroller. Gloves on, often moving, loud wind, strong snow glare. Hands are frequently busy at the scene.

---

## Act 1 — Direction + Tracking

### 1. Idle HUD
Patroller is on shift. Only a minimal status bar is visible at the edge of view: time, temperature, battery, radio channel, on-duty status.

### 2. Incident Assigned
Base dispatches an incident. An alert slides in from the periphery: incident type, run name, distance, priority.
The patroller accepts by voice ("Accept") or gaze + side tap.

### 3. Wayfinding
A world-locked marker appears over the incident location, with a path guide on the snow, distance/ETA and a compass.
While moving, the UI reduces to essentials only (motion-aware mode).

### 4. Arrival
On arrival the marker resolves into the incident card and the system prompts: "Arrived — start report?"

## Act 2 — Terrain Monitoring

### 5. Capture the Scene
Patroller says "Capture" or gaze-taps the shutter. A framing guide appears; photos are auto-tagged with GPS, time and run name.

### 6. Report
A report is pre-filled from Act 1 (location, incident type). The patroller picks a category
(Injury / Terrain hazard: ice, rocks, slide risk / Equipment) and severity, and adds a voice note shown as a live transcript.

### 7. Send to Base
Patroller confirms. A status chip shows "Sent" → "Base acknowledged".

## Act 3 — Communication

### 8. See Who's Out
A team panel/minimap shows patrollers on shift, their distance and status (Available / Busy / En route).
The nearest available patroller is highlighted.

### 9. Request Help
Patroller selects a colleague and sends a request — a preset quick message ("Need toboggan at [location]") or a voice memo.
The Act 2 report is attached automatically, so the colleague already knows the situation.

### 10. Response
The colleague calls back. The patroller answers by voice or gaze + tap.
Both sides are live-transcribed, so the call works in wind and noise.

### 11. Help En Route
The colleague's position appears using the same tracking component as Act 1. The incident card updates to "Help en route".

---

## Shared Building Blocks (owned by the design system, used by all three acts)
- **Status bar** — always-on minimal HUD
- **Alert / notification** — incoming incident, incoming call, base acknowledgement
- **Incident card** — persists across all three acts; each act adds to it
- **World-locked marker** — incident location (Act 1) and teammate location (Act 3)
- **Panel** — report form, team list
- **Action button + confirm** — the same gaze + tap / voice confirm everywhere
- **Live transcript** — voice note (Act 2) and call (Act 3)
- **Status chip** — Sent / Acknowledged / En route / Busy

## Demo Cuts (if time is short)
- Drop the voice-memo path in step 9; show quick message only.
- Merge steps 3 and 4 into one shot.
- Skip step 11; end on the call transcript.
