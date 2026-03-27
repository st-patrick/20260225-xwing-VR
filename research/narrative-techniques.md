# Narrative Techniques for a Browser-Based X-Wing Space Shooter

Research into how arcade/action space combat games handle narrative, with focus
on techniques applicable to a Three.js browser game with minimal assets (no
voice acting, no pre-rendered cutscenes).

---

## 1. Radio Chatter Systems

### What Are "Barks"?

In game design, short contextual lines of dialogue triggered by game events are
called **barks**. They are the primary tool for creating the feeling of radio
chatter in a cockpit. Each bark conveys one piece of information -- "We're
flanking," "Grenade," "I've been hit." Their purpose is to make the player feel
that their actions have consequences and to bring the game world to life.

Sources:
- https://sarah-beaulieu.com/en/writing-barks-for-video-games
- https://www.thenarrativedept.com/blog/barks
- https://indiegamewriting.com/writing-2-world-building-with-barks/
- https://howtowriteagame.substack.com/p/how-to-write-video-game-barks

### Scripted vs. Procedural Approaches

| Approach | How It Works | Pros | Cons |
|----------|-------------|------|------|
| **Fully scripted** | Each mission has a fixed sequence of radio messages tied to mission events (objective complete, boss arrives, etc.) | Tight narrative control, dramatic pacing | Repetitive on replay, labor-intensive |
| **Procedural / pool-based** | A pool of lines per category (combat start, kill confirm, taking damage, etc.) with random selection | Feels dynamic, cheaper to implement | Can feel generic, hard to tell a story |
| **Hybrid** | Key story beats are scripted; ambient chatter drawn from pools with cooldowns | Best of both worlds | Requires careful weighting and priority system |

The **hybrid** approach is standard in modern games. Wing Commander, X-Wing,
Freelancer, and Star Wars: Squadrons all use a variant of it.

### Trigger Conditions for Radio Chatter

A practical bark system needs triggers mapped to game events. Here is a
comprehensive taxonomy based on research across multiple titles:

**Combat State Changes:**
- Enemy wave spawns / new enemies enter the area
- Player fires weapons
- Player scores a kill
- Ally scores a kill
- Player takes damage / shields down
- Ally takes damage / ally destroyed
- Boss or capital ship appears
- Enemy retreats or is routed

**Mission Progress:**
- Objective complete (primary, secondary, bonus)
- Objective failed
- New objective revealed
- Timer warnings (30 seconds remaining, etc.)
- Wave transition (all enemies cleared)

**Flight State:**
- Player enters/exits boost
- Near-miss (enemy laser passes close)
- Collision proximity warning
- Player health critical

**Ambient / Flavor:**
- Idle chatter on timers (every 15-30 seconds if nothing happening)
- Reactions to environment (asteroid field, nebula)
- Personality lines that build character

### Implementation Pattern for Text-Only Radio Chatter

Since this is a browser game with no voice acting, radio chatter is displayed
as text overlays. The key design considerations:

```
RadioChatterSystem {
  pools: Map<category, string[]>    // categorized line pools
  history: string[]                 // recently shown (prevent repeats)
  queue: { text, speaker, priority, timestamp }[]
  activeMessage: { text, speaker, fadeTimer }

  onEvent(category, context) {
    line = pickRandom(pools[category], excluding history)
    speaker = context.speaker || assignSpeaker(category)
    priority = getPriority(category)
    enqueue({ text: line, speaker, priority })
  }

  update(dt) {
    // Show highest-priority queued message
    // Fade out after display duration (2-4 seconds)
    // Minimum gap between messages (1-2 seconds)
    // Max 1 message on screen at a time
  }
}
```

**Display style:** Monospaced or military-style font, slight green or amber
tint, positioned top-left or bottom-center of HUD. Optionally add a brief
"static burst" visual effect on message appear.

**Speaker format:** `RED TWO: "I've got one on my tail!"` -- using callsigns
creates the illusion of a squadron.

### Freelancer's Phonetic Splicing System

Freelancer (2003) took an innovative approach: voice actors recorded every
phonetic, every number (0-9), and some punctuation marks. The game engine
spliced these together at runtime so pilots could call out the actual callsigns
of ships they were targeting. This created dynamic, context-aware audio on a
budget. For a text-only system, the equivalent is template strings:
`"${speaker} to ${target}: I've got your six."`

Sources:
- https://forums.frontier.co.uk/threads/combat-chatter.14799/
- https://steamcommunity.com/app/887570/discussions/0/4036977784146018058/
- https://fractalsoftworks.com/forum/index.php?topic=638.0

---

## 2. Mission Briefing Patterns

### Classic Patterns Across the Genre

**Wing Commander (1990-1997):**
- Pre-mission: Colonel gives briefing in a ready room scene with
  character portraits. Map/nav points shown on a holographic display.
- Briefings include narrative context ("The Kilrathi have been spotted near
  the jump point"), objectives, and sometimes banter between pilots.
- Post-mission: Debriefing with kill tallies and story consequences.

**Star Wars: X-Wing (1993):**
- Text briefing with mission overview and objectives.
- The Collector's CD-ROM edition added voiceovers, with Erik Bauersfeld
  reprising Admiral Ackbar. Dennis Lawson voiced Wedge Antilles.
- Map view showing nav points and expected enemy positions.

**Star Wars: TIE Fighter (1994):**
- Similar structure but with Imperial briefing aesthetic -- more formal,
  authoritarian tone.
- Secret Society sub-missions revealed through hidden briefings.

**Star Wars: Squadrons (2020):**
- Full 3D briefing room with holographic tactical display.
- NPCs deliver briefing dialogue with character development.
- Pre-flight hangar scene for ship customization.

**Ace Combat series:**
- Wire-grid map with marked targets in PS2 titles.
- Briefing officer narrates over tactical display.
- Short, punchy mission descriptions.

Sources:
- https://tvtropes.org/pmwiki/pmwiki.php/Main/MissionBriefing
- https://en.training.qatestlab.com/blog/technical-articles/what-are-briefing-and-debriefing-in-games/
- https://www.gameuidatabase.com/index.php?scrn=81

### Briefing Pattern for a Browser Game (No Voice, Minimal Assets)

For a text-only browser X-Wing game, the briefing can be a styled HTML overlay:

**Structure:**
1. **Mission title** -- e.g., "MISSION 3: CONVOY DEFENSE"
2. **Briefing text** -- 2-4 paragraphs, styled as if spoken by a commander.
   Use second person: "Your squadron will escort a supply convoy..."
3. **Objectives list** -- bullet points, primary and optional
4. **Tactical map** (optional) -- simple canvas or SVG with nav points
5. **"Launch" button** -- transitions to gameplay

**Visual style options:**
- Holographic blue-tint overlay (Star Wars aesthetic)
- Terminal/console green-on-black text (retro military feel)
- Datapad / dossier with Aurebesh-style decorative elements

**Timing:** Display for as long as the player wants (don't auto-advance).
Let them read at their own pace and click to launch.

---

## 3. In-Mission Narrative Beats -- Making Wave Combat Feel Like a Story

### The Problem

Wave-based combat ("kill all enemies, next wave spawns") feels repetitive and
gamey. The player has no sense of *why* they are fighting or what is at stake.

### Techniques to Add Narrative Shape

**A. The Three-Act Wave Structure**

Instead of identical waves, structure a mission as a mini three-act story:

- **Act 1 (Setup):** Small patrol encounter. Radio chatter establishes context.
  "Red Leader: Sensors are picking up a small patrol ahead. Engage and clear."
- **Act 2 (Escalation):** Reinforcements arrive. Stakes increase. An ally
  might take damage. "Red Three: More contacts dropping out of hyperspace!
  It's a trap!" Capital ship or bomber wing appears.
- **Act 3 (Climax):** Final wave with a boss or desperate objective. "Command:
  All fighters, that Star Destroyer is powering its main cannon. You have 60
  seconds." Resolution, debrief.

**B. Inter-Wave Story Beats**

Between waves, display brief narrative text (like FTL's event system):

```
[WAVE 2 COMPLETE]

"Red Leader's voice crackles over the comm: 'Good work, but
long-range sensors show a second wave incoming -- and they're
bringing a capital ship. All fighters, form up on me.'"

[Press SPACE to continue]
```

This 3-second pause serves triple duty: narrative delivery, breather from
combat, and anticipation builder.

**C. Environmental Storytelling**

Change the environment between waves to signal narrative progression:
- Wave 1: Open space, calm starfield
- Wave 2: Debris field appears (from destroyed ships)
- Wave 3: Capital ship looms in background, lighting changes

**D. Objective Variation**

Not every wave needs to be "kill all enemies":
- Escort a transport
- Defend a capital ship for 60 seconds
- Destroy a specific target while fighters harass you
- Survive until reinforcements arrive

**E. Named Enemies**

Give boss enemies names and callsigns. "Red Leader: That's Commander Vex --
he's an ace. Watch yourselves." This transforms a damage-sponge into a
character.

Sources:
- https://www.gamedeveloper.com/design/structures-of-narrative
- https://callumlangstroth.wordpress.com/2021/01/30/how-to-misuse-story-structure-for-video-game-narrative-design/
- https://gamedesignskills.com/game-design/narrative-design/

---

## 4. Minimalist Storytelling -- Narrative With Very Limited Assets

### Lessons from FTL: Faster Than Light

FTL is the gold standard for minimalist narrative in a space game:

- **Sparse framing:** The entire story premise is delivered in one text box at
  the start. "You're carrying vital intelligence to the Federation fleet.
  The Rebel fleet is in pursuit."
- **Emergent narrative:** The player's own journey -- crew deaths, close calls,
  lucky finds -- becomes the real story.
- **Text events:** Between jumps, brief text encounters with 2-4 choices force
  decisions. These build world lore incrementally.
- **No voice acting, no cutscenes.** Pure text + pixel art + music.

Key takeaway: **You don't need to tell a story; you need to create conditions
where the player tells themselves a story.**

Sources:
- https://www.thegamer.com/ftl-faster-than-light-is-at-its-best-when-youre-telling-stories-indie-spotlight/
- https://steamcommunity.com/app/212680/discussions/0/412448158150944538/

### Everspace's Roguelike Narrative

Everspace combines fast-paced space combat with roguelike structure and
non-linear storytelling. Between runs, the player gradually uncovers their
backstory through encounters with characters. Each death feeds back into the
narrative ("you're a clone -- dying is part of the story"). This shows how
death/failure can be narratively meaningful rather than just a reset.

Source: https://store.steampowered.com/app/396750/EVERSPACE/

### Techniques for Text-Only Narrative

1. **Typewriter effect**: Display text character by character. Creates tension
   and pacing even without voice.
2. **Speaker portraits**: Even simple geometric shapes or colored rectangles
   with a callsign create the illusion of characters.
3. **Radio static overlay**: A CSS animated noise/scanline effect on the text
   container suggests radio transmission.
4. **Ellipsis and pauses**: `"Red Three: I... I don't think I'm going to make
   it."` Punctuation does emotional heavy lifting.
5. **Brevity**: Short lines feel more like radio chatter. Long paragraphs feel
   like reading a novel. Keep lines under 15 words.
6. **Show, don't tell via mechanics**: A wingman disappearing from the radar is
   more powerful than text saying "Your wingman was destroyed."

### JS13kGames: Narrative Under Extreme Constraints

The JS13kGames competition challenges developers to build complete browser games
in 13 kilobytes of JavaScript. Space-themed entries demonstrate that compelling
experiences are possible with virtually no assets -- procedural generation,
creative constraints, and tight design matter more than production values.

Sources:
- https://nicholas.carlini.com/writing/2020/javascript-space-game-13k.html
- https://js13kgames.com/
- https://github.blog/2021-10-05-13-tiny-and-terrific-entries-from-the-js13kgames-competition/

---

## 5. iMUSE and Adaptive Audio as Narrative Device

### What Was iMUSE?

iMUSE (Interactive Music Streaming Engine) was developed by LucasArts composers
Michael Land and Peter McConnell in the early 1990s. It was patented in 1994.
The system synchronizes music with on-screen action so that audio continuously
matches gameplay events, with seamless transitions between musical themes.

iMUSE processed MIDI sequences in response to engine callbacks from graphics
rendering and player input handlers. It could layer, blend, and swap
pre-composed musical segments in real time, controlling volume, pitch, and
instrumentation based on game triggers.

### How iMUSE Worked in X-Wing / TIE Fighter

The X-Wing and TIE Fighter games represent iMUSE's most celebrated use in
action games (as opposed to the adventure games where it debuted).

**Event-to-Music Mapping in X-Wing:**
- Normal flight: Ambient soundtrack loosely based on the Star Wars theme
- Rebel craft enters area: Brief "Rebellion theme" cue plays
- Imperial craft enters area: "Imperial March" cue plays
- Mission objective succeeds: Victory fanfare
- Mission objective fails: Failure motif
- Player enters hyperspace: Hyperspace theme

**TIE Fighter's Enhanced System:**
- Missions start with quiet, peaceful piano medley
- Rebel fighters jumping out of hyperspace trigger a peppy, short leitmotif
  associated with Rebel fighters
- Rebel capital ships have their own separate, more complex and rhythmic motif
- Battle tempo increases as combat intensifies
- Kill confirmations produce brief congratulatory musical tones
- Loss of allied ships produces its own mournful tones
- Accomplishment of mission goals triggers an extended achievement theme
- All cues mix seamlessly with the ongoing battle music
- Tempo adjusts dynamically based on combat intensity

The music designers (Michael Land, Clint Bajakian, Peter McConnell) adapted
John Williams' themes, notably inverting the "Imperial March" from a villainous
motif to a heroic one (since the player flies for the Empire).

Sources:
- https://en.wikipedia.org/wiki/IMUSE
- https://starwars.fandom.com/wiki/IMUSE
- https://grokipedia.com/page/IMUSE
- https://en.wikipedia.org/wiki/Star_Wars:_TIE_Fighter
- https://vgmpf.com/Wiki/index.php?title=IMUSE

### Implementing Adaptive Audio in a Browser Game

The Web Audio API provides the tools to implement an iMUSE-like system:

**Multi-Layer Approach:**
1. Compose (or source) music in separate layers: bass/drums, melody, intense
   overlay, victory sting, danger drone.
2. Load all layers as AudioBufferSourceNodes, started simultaneously.
3. Control each layer's GainNode based on game state.
4. Crossfade between intensity levels using equal-power curves (cosine-based)
   to avoid volume dips during transitions.

**State-Based Music System:**

```javascript
const MUSIC_STATES = {
  calm:    { bass: 0.3, melody: 0.6, intense: 0.0, danger: 0.0 },
  combat:  { bass: 0.7, melody: 0.4, intense: 0.8, danger: 0.0 },
  danger:  { bass: 0.8, melody: 0.2, intense: 1.0, danger: 0.6 },
  victory: { bass: 0.5, melody: 1.0, intense: 0.0, danger: 0.0 },
};

// On game event:
function setMusicState(state) {
  const targets = MUSIC_STATES[state];
  for (const [layer, targetGain] of Object.entries(targets)) {
    // Ramp gain over 2 seconds for smooth transition
    gainNodes[layer].gain.linearRampToValueAtTime(
      targetGain,
      audioCtx.currentTime + 2.0
    );
  }
}
```

**Musical Stingers (One-Shot Cues):**
For kill confirmations, wave completions, and danger alerts, play short
one-shot audio clips over the base music:

```javascript
function playStinger(buffer) {
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const gain = audioCtx.createGain();
  gain.gain.value = 0.8;
  source.connect(gain).connect(audioCtx.destination);
  source.start();
}
```

Sources:
- https://developer.mozilla.org/en-US/docs/Games/Techniques/Audio_for_Web_Games
- https://cschnack.de/blog/2020/webaudio/
- https://web.dev/articles/webaudio-games

---

## 6. Star Wars Opening Crawl -- Implementation Details

### Original Film Typography

**1977 original release:**
- Font: **Trade Gothic Bold No. 2** (designed by Dan Perri)
- Color: Yellow (#FFE81F is a commonly used hex value)

**1981 re-release (which became the standard):**
- Crawl body text: **News Gothic Bold**
- Episode title: **News Gothic Extra Condensed**

**"A long time ago..." text:**
- Also set in Trade Gothic Bold No. 2 (1977) / News Gothic Bold (1981+)
- Blue color (#4BD5EE approximate), centered, appears before crawl

**Crawl characteristics:**
- All caps for episode title ("EPISODE IV")
- Title case for subtitle ("A New Hope")
- Body text in mixed case
- Justified text alignment
- Ends with a four-dot ellipsis (three-dot for Episode VI only)
- Yellow sans-serif against a star field

Sources:
- https://fontsinuse.com/uses/49364/star-wars-opening-crawl-and-titles
- https://typographica.org/on-typography/may-the-type-be-with-you/
- https://starwars.fandom.com/wiki/Opening_crawl

### Physical Production

The original crawl was created by filming physical models laid out on the floor.
The models were approximately 60 cm (2 ft) wide and 1.80 m (6 ft) long.
The camera moved longitudinally along the model to create the scrolling effect.
This is why the text appears to recede into a vanishing point -- it is literal
perspective, not a post-production effect.

### CSS Implementation

The crawl can be recreated purely in CSS with the `perspective` property and
CSS animations/transforms.

**Key CSS Properties:**

```css
/* Container providing 3D perspective */
.crawl-container {
  perspective: 300px;         /* Distance from viewer to z=0 plane */
  overflow: hidden;
  position: relative;
  height: 100vh;
}

/* The scrolling text block */
.crawl-text {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform-origin: 50% 100%;
  transform: perspective(300px) rotateX(25deg);
  font-family: "Franklin Gothic", "News Gothic", "Arial Narrow", sans-serif;
  font-size: 350%;
  font-weight: 600;
  letter-spacing: 6px;
  line-height: 1.5;
  color: #FFE81F;
  text-align: justify;
  width: 60%;
  margin-left: -30%;
  animation: crawl 60s linear forwards;
}

@keyframes crawl {
  0%   { transform: rotateX(20deg) translateZ(0); }
  100% { transform: rotateX(25deg) translateZ(-2500px); }
}
```

**Timing notes:**
- The animation duration should be 60-80 seconds for a typical 3-paragraph
  crawl. Shorter text needs shorter duration.
- Use `linear` timing function. The perspective naturally creates an
  illusion of deceleration as text recedes, so a linear animation appears
  to have the right pacing.
- The "A long time ago..." title should appear for ~4 seconds, then fade,
  followed by the main crawl after a beat.

**Web font alternatives** (since News Gothic is not freely available):
- **Franklin Gothic** (close match, available on some systems)
- **Pathway Gothic One** (Google Fonts, free)
- **Oswald** (Google Fonts, free, reasonably close)
- **Barlow Condensed** (Google Fonts, free)

Sources:
- https://css-tricks.com/snippets/css/star-wars-crawl-text/
- https://dev.to/christopherkade/developing-the-star-wars-opening-crawl-in-htmlcss-2j9e
- https://jxmo.io/posts/star-wars-opening-crawl
- https://itsilesia.com/star-wars-opening-crawl-based-on-css-animations-and-transformations/
- https://codepen.io/christopherkade/pen/rJVPjz

### Three.js Alternative (for VR compatibility)

Since DOM overlays are not available in WebXR immersive-vr mode, the crawl
could also be rendered as a 3D texture in Three.js:

1. Render the crawl text to an offscreen canvas (2D context)
2. Use the canvas as a texture on a PlaneGeometry
3. Animate the plane's position (moving away from camera) and rotation
   (tilted ~20-25 degrees on X axis)
4. Place it in world space so it works in both flat and VR modes

---

## 7. How Indie/Browser Games Handle Narrative in Space Shooters

### Case Studies

**Nicholas Carlini's 13KB Space Shooter (JS13K 2020):**
- Built on a custom game engine in under 13KB of JavaScript
- Demonstrates that tight constraints force creative solutions
- No room for dialogue systems; narrative is purely mechanical
- Source: https://nicholas.carlini.com/writing/2020/javascript-space-game-13k.html

**Three.js Space Shooter Tutorial (Priyanshu, JavaScript in Plain English):**
- Step-by-step browser space shooter in Three.js
- Focus on mechanics, no narrative layer -- this is the gap our project fills
- Source: https://javascript.plainenglish.io/three-js-tutorial-to-build-your-first-browser-game-ae34bb0d351d

**Itch.io Three.js Shooters:**
- Games like Narrow One, Star Defenders 3D, and JAMIR show the range of
  browser shooters built with Three.js
- Most lack narrative; the ones that stand out tend to have at least a
  framing story or mission structure
- Source: https://itch.io/games/genre-shooter/made-with-threejs

**FTL: Faster Than Light:**
- Not browser-based, but its minimalist text-event system is the most
  directly applicable model for a browser game
- Hundreds of text encounters, 2-4 choices each
- All narrative delivered through text boxes with pixel art backgrounds
- Source: https://en.wikipedia.org/wiki/FTL:_Faster_Than_Light

**Starsector:**
- Indie space combat game with deep narrative delivered through text
- World-building through faction interactions, mission briefings, and
  procedural events -- all in text
- Source: https://fractalsoftworks.com/

### Common Patterns in Indie Space Game Narrative

1. **Text boxes between action segments** -- almost universal
2. **Procedural events with choice** -- FTL model
3. **Terminal/log aesthetic** -- green-on-black or amber-on-black text
4. **Brief, punchy writing** -- lines rarely exceed 2 sentences
5. **Player-as-protagonist** -- second person ("You detect a signal...")
6. **Consequences visible in gameplay** -- choices affect next encounter
7. **Death as narrative** -- roguelike structure turns failure into story

---

## 8. Iconic Radio Chatter Lines from Star Wars Games

### Star Wars: Battlefront II (2005) -- Pilot Voice Lines

These lines were recorded with intentional radio static/scratchy quality to
simulate in-cockpit comms. They represent the canonical patterns for Star Wars
game radio chatter:

**Distress / Damage:**
- "I can't shake them!"
- "Main engine's out!"
- "I've lost control!"
- "I can't see!"
- "My secondary engine is overheating."
- "Targeting systems malfunctioning, switching to override."

**Aggression / Engagement:**
- "Incoming bomber, he's mine!"
- "Fighter on my tail, not a problem!"
- "I got a blaster with your name on it!"
- "...Bring 'em on!"

**Kills / Acknowledgment:**
- "Fancy shooting -- hey, save some for the rest of us."
- "That was mine."

**Flavor / Personality:**
- "Where's the fire?" (entering battlefield)
- "No reward is worth this."
- "I have a bad feeling about this."
- "Oh, wait... never mind."

Source: https://battlefront.fandom.com/wiki/Sayings_Heard_on_the_Battlefield_(Battlefront_2)

### Patterns from the Original Films (Used in Games)

These film lines established the template that all Star Wars games follow:

- "Stay on target... stay on target!" (Gold Five, Death Star trench)
- "Cut the chatter, Red Two." (Red Leader)
- "I've got a bad feeling about this." (universal)
- "Watch your back! Fighter above you!" (Wedge, Battle of Yavin)
- "Almost there... almost there..." (Gold Leader)
- "Great shot, kid! That was one in a million!" (Han Solo)
- "Red Five standing by." (Luke, check-in pattern)
- "Lock S-foils in attack position." (Red Leader)

Sources:
- https://community.fantasyflightgames.com/topic/102498-star-wars-quotes-you-should-always-use-while-playing-x-wing/
- https://slate.com/culture/2015/12/star-wars-quotes-and-references-a-practical-guide.html

### Radio Chatter Line Templates for Our Game

Based on the patterns above, here are categories of lines suitable for a
text-based radio chatter system:

**Squadron Check-In (mission start):**
```
"Red Two, standing by."
"Red Three, standing by."
"All wings, report in."
"Copy, Red Leader. Sensors clear."
```

**Enemy Contact:**
```
"Heads up -- we've got incoming!"
"Hostile contacts, bearing two-seven-zero."
"TIE fighters, coming in fast!"
"Multiple bogeys on scope!"
```

**Combat:**
```
"I'm on him!"
"Watch your six!"
"Break left, break left!"
"He's on your tail!"
"I can't shake him!"
"Taking fire!"
"Shields are failing!"
```

**Kill Confirmations:**
```
"Splash one!"
"Good hit! He's going down!"
"That's another one!"
"Nice shooting!"
```

**Damage / Distress:**
```
"I'm hit! I'm hit!"
"Engine two is gone!"
"Controls are sluggish -- took a bad hit."
"I'm not going to make it..."
```

**Wave Transitions:**
```
"Area clear. Good work, everyone."
"Sensors are picking up another wave."
"Don't celebrate yet -- more incoming!"
"Form up on me. We've got a brief window."
```

**Mission Critical:**
```
"That's the last of them. Mission complete."
"All craft, return to base."
"Outstanding work out there, pilots."
```

---

## Summary: Recommended Implementation Priority

For a browser-based X-Wing shooter with minimal assets, the highest-impact
narrative features in priority order:

1. **Text radio chatter system** (Section 1) -- Immediate immersion boost with
   near-zero asset cost. Pool-based with scripted story beats.

2. **Three-act wave structure** (Section 3) -- Reshapes existing wave combat
   into a narrative arc. Requires only design, not new tech.

3. **Inter-wave story beats** (Section 3) -- Brief text overlays between waves.
   Simple DOM overlay, huge narrative payoff.

4. **Opening crawl** (Section 6) -- Pure CSS, iconic Star Wars feel, sets up
   the story in seconds. Can be skipped by the player.

5. **Mission briefing screen** (Section 2) -- HTML overlay before launch.
   Establishes objectives and stakes.

6. **Adaptive music layers** (Section 5) -- Web Audio API multi-track system.
   Higher implementation cost but transforms the feel.

7. **Named enemies and callsigns** (Section 3E) -- Almost free to implement,
   adds character to boss encounters.
