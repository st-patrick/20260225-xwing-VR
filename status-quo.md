# X-Wing Space Shooter — Status Quo

**As of: 2026-03-16 | Version: v12**

## Tech Stack

| Item | Detail |
|------|--------|
| Renderer | Three.js r172 via CDN importmap |
| Language | Vanilla ES modules (no build tools, no TypeScript) |
| Entry | `index.html` + `js/main.js` |
| Audio | Web Audio API |
| VR | WebXR (`immersive-vr`), Three.js VRButton addon |
| Server | `npx serve .` |
| Cache busting | Manual `?v=12` query strings on all module imports |

## File Inventory (~2,200 lines JS + 253 lines HTML)

| File | Lines | Role |
|------|-------|------|
| `js/DesktopRenderer.js` | ~928 | All presentation: scene, camera, lighting, mesh sync, VR, 3D HUD |
| `js/hud/HUD.js` | ~229 | Desktop DOM HUD (speed, health, radar, targets, wave banner) |
| `js/GameState.js` | ~211 | Pure game logic: player, enemies, lasers, collisions, waves, events |
| `js/narrative/RadioChatter.js` | ~165 | Squadron radio chatter with priority queue and anti-repeat |
| `js/audio/MusicSystem.js` | ~206 | iMUSE-style adaptive music with crossfades |
| `js/utils/ShipGeometry.js` | ~181 | Procedural X-Wing and TIE Fighter meshes |
| `js/fx/Starfield.js` | ~166 | 5,000-star particle field + 8 nebula sprites + gas giant planet |
| `js/entities/PlayerShip.js` | ~134 | Player flight model (arcade, smoothed angular rates) |
| `js/fx/ExplosionPool.js` | ~119 | Particle burst explosions (pool of 20, 40 particles each) |
| `js/ai/AIController.js` | ~106 | 3-state FSM: patrol / pursue / attack |
| `js/camera/CameraController.js` | ~85 | Chase cam + cockpit cam, C-key toggle |
| `js/weapons/LaserRenderer.js` | ~82 | InstancedMesh renderer (2 draw calls for all bolts) |
| `js/weapons/LaserManager.js` | ~63 | Laser bolt data pool (400 bolts, speed 400, 3s lifetime) |
| `js/physics/CollisionSystem.js` | ~63 | Swept-sphere bolt vs ship collision |
| `js/entities/EnemyShip.js` | ~60 | TIE Fighter: AI-driven, randomized fire cadence |
| `js/entities/Ship.js` | ~57 | Base class: position/quaternion, syncMesh, takeDamage |
| `js/input.js` | ~36 | Keyboard state tracker |
| `js/main.js` | ~26 | Game loop: pollInput → update → render |
| `js/utils/ObjectPool.js` | ~35 | Generic pool (currently unused) |

### Assets

| File | Size | Source |
|------|------|--------|
| `assets/music/cruise.mp3` | 2.8 MB | Kevin MacLeod — Mesmerizing Galaxy Loop |
| `assets/music/tension.mp3` | 9.1 MB | Kevin MacLeod — Darkest Child |
| `assets/music/combat.mp3` | 3.7 MB | Kevin MacLeod — Heroic Age |
| `assets/music/intense.mp3` | 5.9 MB | Kevin MacLeod — Five Armies |

All music CC BY 3.0. Attribution in DOM footer.

### Docs

- `WEBXR_QUEST_GUIDE.md` — Portable WebXR/Quest dev guide
- `research/` — Narrative research notes (rogue squadron, x-wing series, narrative techniques, plan)

## Features Implemented

### Flight Model
- WASD pitch/yaw, QE roll, Shift/Ctrl throttle, X brake, Space fire
- Frame-rate-independent angular smoothing via `1 - exp(-k * dt)`
- Speed 0–160 u/s, delta capped at 50ms

### Combat
- 4-cannon cycling fire (X-Wing), 2-cannon (TIE)
- 400-bolt pool, InstancedMesh (2 draw calls total)
- Swept-sphere collision (anti-tunneling)
- 10 HP per laser hit

### Wave System (4 waves, then loops)

| Wave | Enemies | AI |
|------|---------|----|
| 1 — TARGET PRACTICE | 3 TIEs | patrol only |
| 2 — INCOMING | 3 TIEs | pursue, no attack |
| 3 — FIGHT BACK | 4 TIEs | full FSM |
| 4 — ACES | 5 TIEs | full, fast, aggressive |

1.5s inter-wave delay. Spherical random spawn around player.

### AI
- 3-state FSM: patrol → pursue → attack
- Per-wave configurable speeds, ranges, behavior

### HUD (Desktop — DOM)
- Speed bar, hull integrity bar (color-coded), kill counter, wave progress
- Circular radar (600-unit range), crosshair (projected from ship forward)
- Target brackets (on-screen) + directional arrows (off-screen) with distances
- Hit flash, speed lines, wave banner, game over overlay, controls hint

### Camera (Desktop)
- Chase cam + cockpit cam, C-key toggle
- Screen shake on hit

### VR (Quest / immersive-vr)
- Camera rig pattern, chase cam with smooth follow
- Quest thumbstick controls (left: pitch/yaw, right: unused)
- Triggers: left=brake, right=fire. Grips: roll. A=restart. X=brake, Y=throttle
- Haptic feedback on fire, enemy hit, player hit
- 3D canvas-texture HUD panel (512x256, attached to camera)
- 3D crosshair sprite, target bracket sprites, distance label sprites
- All HUD elements replicated on VR canvas (radar, health, speed, wave, radio, game over)

### Visual FX
- 5,000-point starfield, 8 nebula sprites, procedural gas giant planet
- Explosion particles (up to 20 simultaneous, 40 particles each)
- FogExp2, ACES Filmic tone mapping
- 3-light setup: ambient + sun + fill

### Ship Models (all procedural geometry)
- X-Wing: fuselage, nose cone, engine, 4 S-foils, 4 cannons, cockpit dome, red accents
- TIE Fighter: sphere cockpit, hex panel wings, struts, torus rings, emissive

### Music System (4-state adaptive)
- `cruise` → no enemies nearby (>600 units)
- `tension` → enemies 300–600 units
- `combat` → nearest enemy <300 units
- `intense` → health ≤25% + enemies close
- Instant upgrades, 1.5s hysteresis downgrades, 2s crossfades

### Radio Chatter (v12)
- 6 categories: squadron_checkin, kill_confirm, player_damage, combat_flavor, wave_clear, wave_incoming
- 4 speakers: RED TWO, RED THREE, RED FIVE, COMMAND
- Priority system: CRITICAL > HIGH > NORMAL > LOW
- 3s display, 0.5s fade, 3s cooldown, 5-line no-repeat history
- Works in both desktop (DOM) and VR (canvas HUD)

## Architecture

```
main.js
  ├─ GameState (pure logic, zero rendering)
  │    ├─ PlayerShip → keyboard or VR controller input
  │    ├─ EnemyShip[] → AIController per enemy
  │    ├─ LaserManager (bolt pool)
  │    ├─ CollisionSystem
  │    └─ events[] → pushed each frame, consumed by renderer
  │
  └─ DesktopRenderer (all presentation)
       ├─ THREE.WebGLRenderer (XR enabled)
       ├─ Scene, Camera, CameraRig
       ├─ LaserRenderer (InstancedMesh)
       ├─ ExplosionPool, Starfield
       ├─ CameraController (desktop)
       ├─ HUD (DOM, desktop only)
       ├─ VR HUD (canvas texture plane)
       ├─ VR 3D sprites (crosshair, brackets, labels)
       ├─ MusicSystem (Web Audio)
       └─ RadioChatter (data → renderer displays)
```

## Desktop vs VR Feature Parity

| Feature | Desktop | VR |
|---------|---------|-----|
| Flight controls | Keyboard | Quest thumbsticks + buttons |
| Camera modes | Chase + cockpit (C key) | Chase only |
| HUD | Full DOM overlay | Canvas texture panel |
| Crosshair | CSS projected div | 3D sprite |
| Target indicators | DOM divs | 3D sprites |
| Hit flash | CSS overlay | Red border on HUD canvas |
| Screen shake | Camera offset jitter | Not applied |
| Speed lines | CSS radial gradient | Not replicated |
| Radio chatter | DOM text | Canvas HUD text |
| Music | Web Audio | Same |
| Explosions/starfield | 3D | Same |
| Restart | R key | A button |

## Known Limitations

1. **VR HUD timers use hardcoded 0.014s** (assumes 72Hz) instead of actual dt
2. **No cockpit cam in VR** — always chase cam
3. **No VR speed lines** — CSS effect doesn't translate
4. **Waves loop from wave 1 after wave 4** — sudden AI regression
5. **No spatial partitioning** — O(bolts × ships) collision, fine at current scale
6. **No world boundaries** — player can fly infinitely
7. **Music attribution not visible in VR** — DOM footer hidden
8. **ObjectPool.js unused** — exists but nothing references it
9. **No audio SFX for radio chatter** — text only, no beeps or voice
