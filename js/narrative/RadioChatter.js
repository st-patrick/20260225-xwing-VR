// RadioChatter.js — Pure data module for squadron radio chatter
// No scene/renderer/camera references. Renderer reads getCurrentMessage() each frame.

const PRIORITY = { LOW: 0, NORMAL: 1, HIGH: 2, CRITICAL: 3 };

const LINES = {
  squadron_checkin: {
    priority: PRIORITY.NORMAL,
    lines: [
      { speaker: 'RED TWO', text: 'Red Two, standing by.' },
      { speaker: 'RED THREE', text: 'Red Three, standing by.' },
      { speaker: 'RED FIVE', text: 'Red Five, standing by. Lock S-foils in attack position.' },
      { speaker: 'COMMAND', text: 'All wings report in. Good hunting, Red Leader.' },
    ],
  },
  kill_confirm: {
    priority: PRIORITY.HIGH,
    lines: [
      { speaker: 'RED TWO', text: 'Splash one! Good shooting, Lead!' },
      { speaker: 'RED THREE', text: 'Got him! One less to worry about.' },
      { speaker: 'RED TWO', text: "That's a kill! Keep it up!" },
      { speaker: 'RED FIVE', text: "He's gone. Nice shot, Lead." },
      { speaker: 'RED THREE', text: "Scratch one fighter!" },
    ],
  },
  player_damage: {
    priority: PRIORITY.CRITICAL,
    lines: [
      { speaker: 'RED TWO', text: "You're hit, Lead! Watch yourself!" },
      { speaker: 'RED THREE', text: "Lead, you've taken a hit! Tighten up!" },
      { speaker: 'RED TWO', text: 'Stay with us, Lead! Evasive action!' },
      { speaker: 'RED FIVE', text: "They tagged you, Lead! Shake 'em!" },
    ],
  },
  combat_flavor: {
    priority: PRIORITY.LOW,
    lines: [
      { speaker: 'RED TWO', text: 'Watch your six, Lead!' },
      { speaker: 'RED THREE', text: "I've got one on my tail!" },
      { speaker: 'RED TWO', text: 'Stay sharp, they are all over the place!' },
      { speaker: 'RED FIVE', text: 'Cut to the left, I will cover you!' },
      { speaker: 'RED THREE', text: 'There are too many of them!' },
    ],
  },
  wave_clear: {
    priority: PRIORITY.HIGH,
    lines: [
      { speaker: 'RED TWO', text: 'Area clear. Nice work, Lead.' },
      { speaker: 'RED THREE', text: 'All hostiles eliminated. Regroup.' },
      { speaker: 'COMMAND', text: 'Sector clear. Well done, Red Squadron.' },
      { speaker: 'RED FIVE', text: "That's the last of them. For now." },
    ],
  },
  wave_incoming: {
    priority: PRIORITY.HIGH,
    force: true,
    lines: [
      { speaker: 'RED TWO', text: 'More contacts incoming! Here they come!' },
      { speaker: 'COMMAND', text: 'New hostiles on scope. Engage at will.' },
      { speaker: 'RED THREE', text: 'I have new contacts! Stay alert!' },
      { speaker: 'RED FIVE', text: 'More fighters inbound! Heads up!' },
    ],
  },
};

const DISPLAY_DURATION = 3.0;
const FADE_START = 2.5; // fade during last 0.5s
const COOLDOWN = 3.0;
const HISTORY_SIZE = 5;
const COMBAT_FLAVOR_MIN = 8.0;
const COMBAT_FLAVOR_MAX = 12.0;

export class RadioChatter {
  constructor() {
    this._current = null;       // { speaker, text, priority, timer }
    this._cooldown = 0;
    this._history = [];         // last N line texts, for no-repeat
    this._flavorTimer = this._nextFlavorDelay();
  }

  onEvent(type, context) {
    switch (type) {
      case 'enemy_killed':
        this._queue('kill_confirm');
        break;
      case 'player_hit':
        this._queue('player_damage');
        break;
      case 'wave_start':
        if (context && context.wave === 0) {
          // First wave — squadron check-in
          this._queue('squadron_checkin');
        } else {
          this._queue('wave_incoming');
        }
        break;
      case 'wave_clear':
        this._queue('wave_clear');
        break;
      case 'game_over':
        // Silence after death
        this._current = null;
        this._cooldown = 0;
        break;
      case 'restart':
        this._current = null;
        this._cooldown = 0;
        this._history.length = 0;
        this._flavorTimer = this._nextFlavorDelay();
        // Will get squadron_checkin from the wave_start(0) event that follows
        break;
    }
  }

  update(dt, { enemyCount }) {
    // Advance current message timer
    if (this._current) {
      this._current.timer += dt;
      if (this._current.timer >= DISPLAY_DURATION) {
        this._current = null;
        this._cooldown = COOLDOWN;
      }
    }

    // Advance cooldown
    if (this._cooldown > 0) {
      this._cooldown -= dt;
    }

    // Combat flavor timer
    if (enemyCount > 0) {
      this._flavorTimer -= dt;
      if (this._flavorTimer <= 0) {
        this._queue('combat_flavor');
        this._flavorTimer = this._nextFlavorDelay();
      }
    } else {
      // Reset flavor timer when no enemies
      this._flavorTimer = this._nextFlavorDelay();
    }
  }

  getCurrentMessage() {
    if (!this._current) return null;
    const t = this._current.timer;
    const alpha = t >= FADE_START
      ? 1 - (t - FADE_START) / (DISPLAY_DURATION - FADE_START)
      : 1;
    return {
      speaker: this._current.speaker,
      text: this._current.text,
      alpha: Math.max(0, Math.min(1, alpha)),
    };
  }

  _queue(category) {
    const cat = LINES[category];
    if (!cat) return;

    const priority = cat.priority;
    const force = cat.force || false;

    // Check if current message should be kept
    if (this._current) {
      if (force) {
        // Force flag: interrupt anything
      } else if (priority > this._current.priority) {
        // Higher priority: interrupt
      } else if (priority === this._current.priority) {
        // Same priority: replace (handles rapid kills — only last one shows)
      } else {
        // Lower priority: skip
        return;
      }
    } else if (this._cooldown > 0 && priority < PRIORITY.CRITICAL && !force) {
      // In cooldown, only CRITICAL or force messages break through
      return;
    }

    // Pick a line, avoiding recent history
    const line = this._pickLine(cat.lines);
    if (!line) return;

    this._current = {
      speaker: line.speaker,
      text: line.text,
      priority,
      timer: 0,
    };

    // Track in history
    this._history.push(line.text);
    if (this._history.length > HISTORY_SIZE) {
      this._history.shift();
    }
  }

  _pickLine(lines) {
    // Filter out recently used lines
    const available = lines.filter(l => !this._history.includes(l.text));
    const pool = available.length > 0 ? available : lines;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  _nextFlavorDelay() {
    return COMBAT_FLAVOR_MIN + Math.random() * (COMBAT_FLAVOR_MAX - COMBAT_FLAVOR_MIN);
  }
}
