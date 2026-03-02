/**
 * Adaptive music system inspired by LucasArts' iMUSE.
 *
 * Crossfades between looping tracks based on game state:
 *   cruise  → calm ambient flying
 *   tension → enemies detected / approaching
 *   combat  → active dogfight
 *   intense → low health or many enemies
 *
 * Uses Web Audio API gain nodes with equal-power crossfades
 * so transitions feel musical rather than jarring.
 *
 * Music: Kevin MacLeod (incompetech.com) — Licensed under CC BY 3.0
 */

const FADE_DURATION = 2.0;    // seconds for crossfade
const STATE_HYSTERESIS = 1.5; // seconds before downgrading intensity

const TRACKS = {
  cruise:  'assets/music/cruise.mp3',   // Mesmerizing Galaxy Loop
  tension: 'assets/music/tension.mp3',  // Darkest Child
  combat:  'assets/music/combat.mp3',   // Heroic Age
  intense: 'assets/music/intense.mp3',  // Five Armies
};

export class MusicSystem {
  constructor() {
    this.ctx = null;           // AudioContext (created on first user gesture)
    this.masterGain = null;
    this.tracks = {};          // name → { buffer, source, gain }
    this.currentTrack = null;
    this.state = 'cruise';
    this._stateTimer = 0;      // hysteresis timer
    this._pendingState = null;
    this._loaded = false;
    this._started = false;
    this._volume = 0.35;
  }

  /** Call once — kicks off async loading. Music starts on first user click. */
  async init() {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this._volume;
    this.masterGain.connect(this.ctx.destination);

    // Load all tracks in parallel
    const entries = Object.entries(TRACKS);
    const results = await Promise.allSettled(
      entries.map(async ([name, url]) => {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`${url}: ${resp.status}`);
        const buf = await resp.arrayBuffer();
        const audio = await this.ctx.decodeAudioData(buf);
        return [name, audio];
      })
    );

    for (const result of results) {
      if (result.status === 'fulfilled') {
        const [name, buffer] = result.value;
        this.tracks[name] = { buffer, source: null, gain: null };
      } else {
        console.warn('Music load failed:', result.reason);
      }
    }

    this._loaded = Object.keys(this.tracks).length > 0;
    if (!this._loaded) {
      console.warn('MusicSystem: no tracks loaded');
      return;
    }

    // Resume AudioContext on user gesture (required by browsers)
    const resume = () => {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (!this._started && this._loaded) {
        this._play('cruise');
        this._started = true;
      }
      document.removeEventListener('click', resume);
      document.removeEventListener('keydown', resume);
    };
    document.addEventListener('click', resume);
    document.addEventListener('keydown', resume);

    // If context is already running (e.g., VR session), start immediately
    if (this.ctx.state === 'running') {
      this._play('cruise');
      this._started = true;
    }
  }

  /**
   * Called every frame from the renderer.
   * Determines the desired music state from game data
   * and transitions with hysteresis.
   */
  update(dt, gameData) {
    if (!this._loaded || !this._started) return;

    // Resume context if it got suspended (e.g. tab switch)
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const desired = this._computeDesiredState(gameData);

    if (desired !== this.state) {
      // Upgrade intensity immediately, downgrade with hysteresis
      const isUpgrade = this._intensity(desired) > this._intensity(this.state);
      if (isUpgrade) {
        this._transitionTo(desired);
      } else {
        // Delay downgrade
        if (this._pendingState !== desired) {
          this._pendingState = desired;
          this._stateTimer = STATE_HYSTERESIS;
        }
        this._stateTimer -= dt;
        if (this._stateTimer <= 0) {
          this._transitionTo(desired);
          this._pendingState = null;
        }
      }
    } else {
      this._pendingState = null;
    }
  }

  setVolume(v) {
    this._volume = Math.max(0, Math.min(1, v));
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.1);
    }
  }

  // --- Private ---

  _intensity(state) {
    return { cruise: 0, tension: 1, combat: 2, intense: 3 }[state] ?? 0;
  }

  _computeDesiredState(data) {
    // Game over or no enemies → cruise
    if (!data.playerAlive) return this.state; // hold current on death
    if (data.enemyCount === 0) return 'cruise';

    const healthPct = data.health / data.maxHealth;

    // Low health + enemies = intense
    if (healthPct <= 0.25 && data.nearestEnemyDist < 400) return 'intense';

    // Close enemies = combat
    if (data.nearestEnemyDist < 300) return 'combat';

    // Medium distance = tension
    if (data.nearestEnemyDist < 600) return 'tension';

    return 'cruise';
  }

  _transitionTo(newState) {
    if (newState === this.state) return;
    if (!this.tracks[newState]) return;
    this._play(newState);
    this.state = newState;
  }

  _play(name) {
    const track = this.tracks[name];
    if (!track) return;

    const now = this.ctx.currentTime;

    // Fade out current
    if (this.currentTrack && this.tracks[this.currentTrack]) {
      const old = this.tracks[this.currentTrack];
      if (old.gain) {
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(old.gain.gain.value, now);
        old.gain.gain.linearRampToValueAtTime(0, now + FADE_DURATION);
      }
      if (old.source) {
        const src = old.source;
        setTimeout(() => { try { src.stop(); } catch (e) {} }, FADE_DURATION * 1000 + 200);
        old.source = null;
      }
    }

    // Create new source + gain
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = track.buffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(this.masterGain);

    // Fade in
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + FADE_DURATION);
    source.start(now);

    track.source = source;
    track.gain = gain;
    this.currentTrack = name;
  }
}
