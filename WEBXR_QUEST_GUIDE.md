# WebXR + Three.js on Meta Quest 2/3 — Implementation Guide

> Portable reference for adding VR to any Three.js project targeting Quest headsets.
> Compiled from MDN, W3C WebXR spec, Meta Quest developer docs, Three.js source code,
> and the WebXR Input Profiles Registry.

---

## Table of Contents

1. [Minimal Setup](#1-minimal-setup)
2. [Quest Controller Button Map](#2-quest-controller-button-map)
3. [Reading Controller Input](#3-reading-controller-input)
4. [Camera Rig Pattern](#4-camera-rig-pattern)
5. [The Animation Loop](#5-the-animation-loop)
6. [HUD in VR (No DOM Overlay)](#6-hud-in-vr-no-dom-overlay)
7. [Scale — 1 Unit = 1 Meter](#7-scale--1-unit--1-meter)
8. [Performance Budget (Quest)](#8-performance-budget-quest)
9. [Haptic Feedback](#9-haptic-feedback)
10. [Development Workflow](#10-development-workflow)
11. [Common Pitfalls](#11-common-pitfalls)
12. [Reference Links](#12-reference-links)

---

## 1. Minimal Setup

```js
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';

// --- Renderer ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.xr.enabled = true;                          // MUST be before createButton
renderer.xr.setReferenceSpaceType('local-floor');     // default; y=0 at real floor
renderer.xr.setFoveation(1.0);                       // free perf on Quest
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));  // "ENTER VR" button

// --- Controllers (do this BEFORE setAnimationLoop) ---
const controllerModelFactory = new XRControllerModelFactory();

// Per-controller: target-ray Group + grip Group
for (let i = 0; i < 2; i++) {
  const ctrl = renderer.xr.getController(i);         // target-ray space
  const grip = renderer.xr.getControllerGrip(i);     // grip space
  grip.add(controllerModelFactory.createControllerModel(grip));
  scene.add(ctrl);
  scene.add(grip);
}

// --- Loop ---
renderer.setAnimationLoop((time, frame) => {
  // `frame` is XRFrame in VR, undefined on desktop
  // `renderer.xr.isPresenting` is true when in VR
  update(dt);
  renderer.render(scene, camera);
});
```

`VRButton.createButton(renderer)`:
- Returns an HTML `<button>` styled at bottom-center
- On click: `navigator.xr.requestSession('immersive-vr', sessionInit)` → passes session to renderer
- Default `optionalFeatures`: `['local-floor', 'bounded-floor', 'hand-tracking', 'layers']`
- Shows "VR NOT SUPPORTED" if WebXR unavailable

---

## 2. Quest Controller Button Map

Quest 2/3 controllers use the **`xr-standard` gamepad mapping**. Identical indices for both Quest 2 and Quest 3.

### Buttons

| Index | Physical Input | Type | Notes |
|-------|----------------|------|-------|
| `buttons[0]` | **Trigger** (index finger) | Analog 0.0–1.0 | Has `.pressed`, `.touched`, `.value` |
| `buttons[1]` | **Grip / Squeeze** (side) | Analog 0.0–1.0 | Has `.pressed`, `.touched`, `.value` |
| `buttons[2]` | *(placeholder — no touchpad)* | — | Always 0/false |
| `buttons[3]` | **Thumbstick click** | Digital | Push stick down |
| `buttons[4]` | **A** (right) / **X** (left) | Digital | Lower face button. Has `.touched` |
| `buttons[5]` | **B** (right) / **Y** (left) | Digital | Upper face button. Has `.touched` |
| `buttons[6]` | **Thumbrest** | Touch-only | `.touched` only, no `.pressed` |

### Axes

| Index | Physical Input | Range |
|-------|----------------|-------|
| `axes[0]` | *(placeholder — no touchpad)* | Always 0 |
| `axes[1]` | *(placeholder — no touchpad)* | Always 0 |
| `axes[2]` | **Thumbstick X** | -1.0 (left) to +1.0 (right) |
| `axes[3]` | **Thumbstick Y** | -1.0 (forward/up) to +1.0 (back/down) |

**Key gotcha**: Thumbstick is `axes[2]`/`axes[3]`, NOT 0/1. The xr-standard spec reserves 0/1 for a touchpad that Quest doesn't have.

### GamepadButton Properties

| Property | Type | Use For |
|----------|------|---------|
| `.pressed` | bool | Discrete actions (fire, toggle) |
| `.touched` | bool | Finger-on-button detection, UI hints |
| `.value` | float 0–1 | Analog input (throttle via trigger squeeze) |

### Quest 2 vs Quest 3

- Quest 2 profile: `"oculus-touch-v2"`, fallback `"oculus-touch"`
- Quest 3 profile: `"meta-quest-touch-plus"`, fallback `"oculus-touch-v3"`, `"oculus-touch"`
- **Same button/axes layout for both** — only 3D model assets differ

### Three.js Events vs Gamepad Polling

Three.js dispatches these events on controller Groups (`getController(i)` and `getControllerGrip(i)`):

| Event | Physical Button |
|-------|----------------|
| `selectstart` / `selectend` / `select` | **Trigger** (`buttons[0]`) |
| `squeezestart` / `squeezeend` / `squeeze` | **Grip** (`buttons[1]`) |
| `connected` | Controller detected. `event.data` = `XRInputSource` |
| `disconnected` | Controller lost |

**No events for**: thumbstick, A/B/X/Y, thumbstick click. **You must poll the gamepad.**

---

## 3. Reading Controller Input

### Getting the Gamepad

```js
// Option A: Poll session.inputSources each frame (simplest)
const session = renderer.xr.getSession();
if (session) {
  for (const source of session.inputSources) {
    if (!source.gamepad) continue;
    const gp = source.gamepad;
    const hand = source.handedness; // 'left' | 'right' | 'none'

    const trigger    = gp.buttons[0].value;     // 0.0–1.0
    const grip       = gp.buttons[1].value;     // 0.0–1.0
    const stickClick = gp.buttons[3].pressed;   // bool
    const btnA       = gp.buttons[4].pressed;   // A or X
    const btnB       = gp.buttons[5].pressed;   // B or Y
    const stickX     = gp.axes[2];              // -1 to 1
    const stickY     = gp.axes[3];              // -1 to 1
  }
}

// Option B: Store XRInputSource from 'connected' event
controller.addEventListener('connected', (event) => {
  storedInputSource = event.data; // event.data IS the XRInputSource
});
// Then in loop: storedInputSource.gamepad.buttons[0].value ...
```

### Thumbstick Dead Zone

Recommended: 0.1–0.15. Quest sticks can drift over time.

```js
const DEADZONE = 0.15;
function deadzone(v) {
  if (Math.abs(v) < DEADZONE) return 0;
  const sign = Math.sign(v);
  return sign * (Math.abs(v) - DEADZONE) / (1.0 - DEADZONE);
}
```

### Just-Pressed Detection

The gamepad API has no built-in "just pressed" — store previous state yourself:

```js
const prev = {};
function justPressed(gp, index) {
  const key = `btn${index}`;
  const pressed = gp.buttons[index]?.pressed ?? false;
  const was = prev[key] ?? false;
  prev[key] = pressed;
  return pressed && !was;
}
```

---

## 4. Camera Rig Pattern

**In WebXR, the headset controls the camera.** Setting `camera.position` or `camera.rotation` directly gets overridden. You MUST use a rig.

```js
const cameraRig = new THREE.Group();
cameraRig.add(camera);
scene.add(cameraRig);

// To move the player through the world:
cameraRig.position.copy(shipPosition);
cameraRig.quaternion.copy(shipQuaternion);
// The headset's 6DOF tracking is applied ON TOP of the rig transform
```

For a cockpit game:
- The rig IS the cockpit/ship. Its position and rotation match the ship's state.
- The player's real-world head movements add look-around inside the cockpit.
- Do NOT fight the headset — let the player look around freely.

### Disable Desktop Camera Code in VR

```js
if (!renderer.xr.isPresenting) {
  // Desktop: CameraController drives camera
  cameraCtrl.update(dt, player);
} else {
  // VR: Headset drives camera, rig follows ship
  cameraRig.position.copy(player.position);
  cameraRig.quaternion.copy(player.quaternion);
}
```

---

## 5. The Animation Loop

Three.js auto-switches between `window.requestAnimationFrame` (desktop) and `xrSession.requestAnimationFrame` (VR) when `renderer.xr.enabled = true`. One callback handles both:

```js
renderer.setAnimationLoop((time, frame) => {
  // time: DOMHighResTimeStamp (ms) — always present
  // frame: XRFrame — present ONLY during active VR session, undefined on desktop
  const isVR = renderer.xr.isPresenting;

  const dt = Math.min((time - lastTime) / 1000, 0.05); // cap for mode transitions
  lastTime = time;

  gameState.update(dt);
  desktopRenderer.render(dt); // handles both desktop + VR rendering
});
```

### Frame Rates

| Device | Rates | Frame Budget |
|--------|-------|-------------|
| Quest 2 | 72/90/120 Hz | 13.9/11.1/8.3 ms |
| Quest 3 | 90/120 Hz | 11.1/8.3 ms |

`THREE.Clock.getDelta()` works in XR but can spike during desktop↔VR transitions. Prefer manual dt from the `time` param, or cap with `Math.min()`.

### Stereo Rendering

Three.js handles it automatically. A single `renderer.render(scene, camera)` call renders both eyes. Under the hood it uses an `ArrayCamera` with per-eye projection matrices from the WebXR API. On Quest, the `OCULUS_multiview` extension renders both eyes in one pass for ~25-50% CPU savings.

---

## 6. HUD in VR (No DOM Overlay)

**Quest does NOT support `dom-overlay` for `immersive-vr` sessions.** Your DOM HUD disappears when entering VR.

### Solution: Canvas-texture 3D HUD

```js
// Create a canvas, draw HUD on it, use as texture on a plane
const hudCanvas = document.createElement('canvas');
hudCanvas.width = 512; hudCanvas.height = 256;
const hudCtx = hudCanvas.getContext('2d');
const hudTexture = new THREE.CanvasTexture(hudCanvas);

const hudPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(0.4, 0.2),
  new THREE.MeshBasicMaterial({
    map: hudTexture,
    transparent: true,
    depthTest: false
  })
);
hudPlane.renderOrder = 999;

// Attach to camera rig so it follows the player
hudPlane.position.set(0, -0.15, -0.5); // below center of view, 50cm away
cameraRig.add(hudPlane);

// Each frame: draw to canvas, mark texture dirty
function updateVRHUD(data) {
  hudCtx.clearRect(0, 0, 512, 256);
  hudCtx.fillStyle = 'rgba(0, 255, 0, 0.8)';
  hudCtx.font = '24px monospace';
  hudCtx.fillText(`SPEED ${Math.round(data.speed)}`, 20, 40);
  hudCtx.fillText(`HULL ${Math.round(data.health)}%`, 20, 70);
  hudCtx.fillText(`KILLS ${data.totalKills}`, 20, 100);
  hudTexture.needsUpdate = true;
}
```

### Desktop vs VR HUD Switching

```js
if (renderer.xr.isPresenting) {
  domHud.style.display = 'none';
  updateVRHUD(hudData);
  hudPlane.visible = true;
} else {
  domHud.style.display = '';
  domHud.update(hudData);
  hudPlane.visible = false;
}
```

---

## 7. Scale — 1 Unit = 1 Meter

In WebXR, 1 Three.js unit = 1 real-world meter. An X-Wing fuselage that is 6 units long = 6 meters. This is roughly realistic for a starfighter.

Check your scene dimensions:
- Cockpit width: ~2m feels natural for seated VR
- Controller reach: user's arms extend ~0.7m from body
- Comfortable UI distance: 0.4–1.0m from eyes

If your scene is way off scale, apply a uniform scale to the camera rig:
```js
cameraRig.scale.setScalar(0.5); // everything appears 2x bigger
```

---

## 8. Performance Budget (Quest)

| Metric | Quest 2 | Quest 3 |
|--------|---------|---------|
| GPU | Adreno 650 (1.2 TFLOPS) | Adreno 740 (~2.4 TFLOPS) |
| RAM | 6 GB shared | 8 GB shared |
| Draw calls | 50–100/frame | 100–200/frame |
| Triangles | 50K–100K/frame | 100K–200K/frame |
| Target FPS | 90 Hz (11.1 ms) | 90 Hz (11.1 ms) |

### Key Optimizations

| Optimization | Effect |
|-------------|--------|
| `renderer.xr.setFoveation(1.0)` | Free GPU savings — lower res in periphery |
| `InstancedMesh` | 1 draw call per material for many objects |
| Merge static geometry | Fewer draw calls |
| No real-time shadows | Huge GPU savings |
| Reuse objects (no `new` in loop) | Avoid GC pauses = judder |
| Compile shaders before VR entry | Avoid mid-session frame drops |
| `renderer.xr.setFramebufferScaleFactor(0.8)` | Trade resolution for FPS if needed |

### GC Avoidance

Pre-allocate all vectors/quaternions. Never `new THREE.Vector3()` in the render loop. Reuse with `.copy()`, `.set()`, etc.

---

## 9. Haptic Feedback

Quest controllers have one haptic actuator each. Two APIs exist:

```js
function vibrate(gamepad, intensity, durationMs) {
  // Spec standard (may work)
  if (gamepad.hapticActuators?.[0]) {
    return gamepad.hapticActuators[0].pulse(intensity, durationMs);
  }
  // Chrome/Quest browser (likely to work)
  if (gamepad.vibrationActuator) {
    return gamepad.vibrationActuator.playEffect('dual-rumble', {
      startDelay: 0,
      duration: durationMs,
      weakMagnitude: intensity,
      strongMagnitude: intensity,
    });
  }
}

// Usage: vibrate on fire
vibrate(rightGamepad, 0.3, 50);   // light tap
vibrate(leftGamepad, 0.8, 150);   // strong hit feedback
```

---

## 10. Development Workflow

### Recommended: USB + adb reverse

```bash
# 1. Enable Developer Mode on Quest (Meta phone app → Settings → Developer)
# 2. Connect Quest to PC via USB-C
# 3. Verify connection
adb devices

# 4. Forward port
adb reverse tcp:3000 tcp:3000

# 5. Start dev server
npx serve .

# 6. On Quest browser: http://localhost:3000
#    (localhost exception = no HTTPS needed)
```

### Remote Debugging

1. Connect Quest via USB
2. Open `chrome://inspect` in desktop Chrome
3. Quest browser tabs appear under "Remote Target"
4. Click "inspect" → full Chrome DevTools (console, profiler, breakpoints)

### Wireless Alternative (needs HTTPS)

```bash
# Generate self-signed cert
openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem -days 365 -nodes

# Serve with HTTPS
npx serve . --ssl-cert cert.pem --ssl-key key.pem

# On Quest browser: https://YOUR_PC_IP:3000 (dismiss cert warning)
```

### Quick Test Without Quest

Chrome desktop has a WebXR emulator extension: "Immersive Web Emulator". But always verify on actual Quest hardware — the emulator misses real issues.

---

## 11. Common Pitfalls

### 1. Camera position gets overridden in VR
**Cause**: WebXR headset tracking replaces camera transform each frame.
**Fix**: Use camera rig pattern (Section 4). Move the rig, not the camera.

### 2. DOM HUD disappears in VR
**Cause**: Quest doesn't support `dom-overlay` for `immersive-vr`.
**Fix**: Canvas-texture 3D HUD attached to camera rig (Section 6).

### 3. Thumbstick reads as 0
**Cause**: Reading `axes[0]`/`axes[1]` instead of `axes[2]`/`axes[3]`.
**Fix**: Quest thumbstick is at indices 2 and 3 (Section 2).

### 4. Controllers don't appear
**Cause**: Models attached to `getController()` (target ray) instead of `getControllerGrip()` (grip space).
**Fix**: Attach `XRControllerModelFactory` models to `getControllerGrip(i)`.

### 5. Scene is enormous or tiny in VR
**Cause**: Scene units don't match meters.
**Fix**: 1 unit = 1 meter. Scale camera rig if needed (Section 7).

### 6. Frame spike when entering/exiting VR
**Cause**: `THREE.Clock.getDelta()` returns huge value after pause.
**Fix**: Cap dt: `Math.min(clock.getDelta(), 0.05)`.

### 7. No "ENTER VR" button on Quest browser
**Cause**: Page served over plain HTTP on a non-localhost URL.
**Fix**: Use `adb reverse` + localhost, or HTTPS (Section 10).

### 8. A/B/X/Y buttons "don't work"
**Cause**: Three.js events only cover trigger (`select`) and grip (`squeeze`). Face buttons require gamepad polling.
**Fix**: Poll `session.inputSources[].gamepad.buttons[4]` and `[5]` each frame (Section 3).

### 9. Left/right controller swapped
**Cause**: `getController(0)` is not guaranteed to be a specific hand. Index depends on connection order.
**Fix**: Check `inputSource.handedness` from the `connected` event or `session.inputSources`.

### 10. Objects jitter / physics explode in VR
**Cause**: dt spikes from dropped frames (11ms budget is tight on Quest).
**Fix**: Cap dt, use fixed timestep for physics if needed, profile with chrome://inspect.

---

## 12. Reference Links

**Specs & Standards**
- [MDN: WebXR Device API](https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API)
- [MDN: XRInputSource](https://developer.mozilla.org/en-US/docs/Web/API/XRInputSource)
- [MDN: WebXR Inputs and Input Sources](https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API/Inputs)
- [MDN: Geometry and Reference Spaces](https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API/Geometry)
- [W3C WebXR Gamepads Module](https://www.w3.org/TR/webxr-gamepads-module-1/)
- [W3C WebXR Hand Input Module](https://www.w3.org/TR/webxr-hand-input-1/)
- [WebXR Input Profiles Registry](https://github.com/immersive-web/webxr-input-profiles)

**Meta Quest**
- [Meta: WebXR Performance Best Practices](https://developers.meta.com/horizon/documentation/web/webxr-perf-bp/)
- [Meta: Browser Remote Debugging](https://developers.meta.com/horizon/documentation/web/browser-remote-debugging/)
- [Meta: WebXR Hands](https://developers.meta.com/horizon/documentation/web/webxr-hands/)
- [Meta: Multiview WebGL Rendering](https://developers.meta.com/horizon/documentation/web/web-multiview/)

**Three.js**
- [Three.js WebXRManager](https://threejs.org/docs/api/en/renderers/webxr/WebXRManager.html)
- [Three.js VRButton](https://threejs.org/docs/pages/VRButton.html)
- [Three.js XRControllerModelFactory](https://threejs.org/docs/pages/XRControllerModelFactory.html)
- [Three.js WebXR VR Examples](https://threejs.org/examples/?q=webxr#webxr_vr_ballshooter)

---

## Appendix: gripSpace vs targetRaySpace

| Space | Origin | Orientation | Use For |
|-------|--------|-------------|---------|
| `gripSpace` | Center of palm/grip | -Z along a rod held in hand | Rendering held objects (weapons, tools) |
| `targetRaySpace` | Near controller tip | Aiming direction (slightly angled for ergonomics) | Laser pointers, raycasting, aiming |

In Three.js:
- `renderer.xr.getController(i)` → target ray space (for aiming visuals)
- `renderer.xr.getControllerGrip(i)` → grip space (for controller models, held objects)

## Appendix: Reference Space Types

| Type | Floor-Aligned | Best For |
|------|--------------|----------|
| `"viewer"` | No | Head-locked content only |
| `"local"` | No (eye level) | Seated, origin at eye height |
| `"local-floor"` | Yes (y=0 at floor) | **Cockpit games, seated/standing** |
| `"bounded-floor"` | Yes + boundaries | Room-scale with guardian |
| `"unbounded"` | Yes | Walking around freely |

**For cockpit/space games: use `"local-floor"`.**

## Appendix: Hand Tracking (Quest 2 & 3)

Request with `optionalFeatures: ['hand-tracking']`. When active, hands appear as `XRInputSource` with `.hand` (an `XRHand` with 25 joints) and `.gamepad === null`.

```js
// Pinch detection
const indexTip = frame.getJointPose(hand.get('index-finger-tip'), refSpace);
const thumbTip = frame.getJointPose(hand.get('thumb-tip'), refSpace);
const dist = /* euclidean distance between tips */;
const isPinching = dist < 0.02; // ~2cm
```

25 joints: wrist, thumb (4), index (4), middle (4), ring (4), pinky (4) — each with metacarpal, phalanx-proximal, phalanx-intermediate (not thumb), phalanx-distal, tip.
