# Narrative Implementation Plan — X-Wing Space Shooter

Based on research from Rogue Squadron, X-Wing/TIE Fighter series, and
narrative technique analysis (see `research/` folder for full sources).

## Design Constraint
**ALL features must work in both Desktop and VR.** No DOM/CSS-only implementations.
Use 3D scene objects (sprites, canvas-texture planes) for everything visual.

---

## Priority 1: Radio Chatter System

**Goal:** Text-based "barks" triggered by game events, displayed with pilot callsigns.

**Implementation:**
- New module `js/narrative/RadioChatter.js`
- Pool-based line selection with categories:
  - `squadron_checkin` — mission start ("Red Two, standing by.")
  - `enemy_contact` — enemy wave spawns ("Heads up — incoming!")
  - `combat` — during fighting ("Watch your six!", "I'm on him!")
  - `kill_confirm` — player kills enemy ("Splash one!", "Good hit!")
  - `player_damage` — player takes hit ("You're taking fire, Lead!")
  - `wingman_distress` — flavor ("I can't shake him!")
  - `wave_clear` — all enemies dead ("Area clear. Good work.")
  - `wave_incoming` — between waves ("Sensors picking up another wave...")
  - `mission_critical` — low health, boss, etc.
- Priority queue: critical messages override ambient chatter
- Cooldown: minimum 3-4 seconds between messages, no repeats within last 5 shown
- Speaker format: `RED TWO: "I've got one on my tail!"`

**Display (Desktop):** DOM overlay, top-left, monospace green text, fades after 3s
**Display (VR):** Rendered onto the existing VR HUD canvas panel (bottom or top area)

**Trigger integration:** GameState already pushes events — RadioChatter listens to:
- `wave_start` → squadron_checkin or enemy_contact lines
- `enemy_killed` → kill_confirm lines
- `player_hit` → player_damage lines
- `enemy_hit` → occasional combat lines
- Periodic timer during combat → combat flavor lines

---

## Priority 2: Opening Crawl (3D, VR-Compatible)

**Goal:** Star Wars-style scrolling text crawl before gameplay starts.

**Implementation (3D, works in both Desktop and VR):**
- Render crawl text to a large offscreen canvas (e.g., 1024x2048)
- Map canvas as CanvasTexture onto a Three.js PlaneGeometry
- Tilt plane ~20-25 degrees on X axis (perspective recede effect)
- Animate plane position: moves slowly away from camera (z-axis)
- Yellow text (#FFE81F) on transparent/dark background
- Franklin Gothic / Pathway Gothic One / system sans-serif condensed font
- "A long time ago in a galaxy far, far away...." blue text first (separate sprite)
- Skip on any input (keyboard press, VR trigger)

**Crawl text content (example):**
```
EPISODE I
ROGUE PATROL

The Rebel Alliance has won a
great victory at the Battle of
Yavin, but the Empire's forces
remain vast and relentless.

Luke Skywalker has formed ROGUE
SQUADRON from the Alliance's
most skilled pilots. Their
mission: to protect the fledgling
Rebellion from Imperial assault.

As Rogue Squadron patrols the
Outer Rim, long-range sensors
detect an Imperial strike force
moving to intercept....
```

**Game flow:** Crawl plays → fades → brief black → gameplay starts (wave 1)

---

## Priority 3: Inter-Wave Narrative Beats

**Goal:** Brief story text between waves, creating a three-act structure.

**Implementation:**
- Extend wave definitions in GameState.js with narrative text per wave
- Between waves, display 2-3 lines of radio chatter / commander briefing
- Short pause (2-3 seconds) before next wave spawns
- Overlay text on screen (Desktop: DOM, VR: canvas HUD or 3D sprite)

**Wave narrative structure:**
- Wave 1 (TARGET PRACTICE): "Red Leader: Patrol contacts ahead. Easy targets — warm up your cannons."
- Wave 2 (INCOMING): "Red Three: They're moving to intercept! These ones aren't just patrolling."
- Wave 3 (FIGHT BACK): "Command: Be advised — hostiles are weapons-hot. Watch yourselves out there."
- Wave 4 (ACES): "Red Two: These pilots are elite. Stay sharp — this is the real thing."
- Wave 5+ (cycling): Escalating chatter, new contexts

---

## Priority 4: Mission Objectives on HUD

**Goal:** Display current objective text on HUD (primary + optional bonus).

**Implementation:**
- Primary objective: "DESTROY ALL HOSTILES" displayed persistently
- Bonus objectives per wave (optional): "Take no damage", "Clear in under 60s"
- Completion flash when objective met
- Desktop: DOM text element in HUD
- VR: Line on canvas HUD panel

---

## Priority 5: Named Enemies / Ace Pilots

**Goal:** Give Wave 4+ enemies names and callsigns for dramatic stakes.

**Implementation:**
- Wave 4 definition includes `ace: { name: 'Commander Vex', callsign: 'SHADOW ONE' }`
- Radio chatter on spawn: "Red Leader: That's Commander Vex — he's an ace. Watch yourselves."
- Bracket label shows name instead of just distance for aces
- Kill confirmation chatter: "Red Two: Vex is down! Outstanding!"

---

## Implementation Order

1. RadioChatter.js module + integration with events
2. Opening crawl (3D plane approach)
3. Inter-wave narrative text
4. HUD objectives
5. Named aces

Each step gets its own version bump per release checklist.

---

## What Does NOT Change
- GameState.js architecture (events array pattern stays)
- Desktop HUD (DOM overlay stays for desktop, 3D for VR)
- VR controls, camera rig, chase cam
- Music system (already adaptive, complements chatter nicely)
- Ship models, lasers, explosions, starfield
