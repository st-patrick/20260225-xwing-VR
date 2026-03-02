import * as THREE from 'three';

export class HUD {
  constructor() {
    this.speedValue = document.getElementById('speed-value');
    this.speedBar = document.getElementById('speed-bar');
    this.healthBar = document.getElementById('health-bar');
    this.killsValue = document.getElementById('kills-value');
    this.gameOverEl = document.getElementById('game-over');
    this.finalKills = document.getElementById('final-kills');
    this.hitFlash = document.getElementById('hit-flash');
    this.speedLines = document.getElementById('speed-lines');
    this.controlsEl = document.getElementById('controls');
    this.waveBanner = document.getElementById('wave-banner');
    this.waveProgress = document.getElementById('wave-progress');
    this.crosshair = document.getElementById('crosshair');

    // Fade controls hint after 8 seconds
    setTimeout(() => {
      if (this.controlsEl) this.controlsEl.style.opacity = '0';
    }, 8000);

    // Radar
    this.radarCanvas = document.getElementById('radar-canvas');
    this.radarCtx = this.radarCanvas.getContext('2d');
    this.radarRange = 600;
    this.coordsDisplay = document.getElementById('coords-display');
    this.versionDisplay = document.getElementById('version-display');

    // Target indicator pool (DOM elements)
    this._indicators = [];
    const hud = document.getElementById('hud');
    for (let i = 0; i < 10; i++) {
      const el = document.createElement('div');
      el.className = 'target-indicator';
      el.style.display = 'none';
      hud.appendChild(el);
      this._indicators.push(el);
    }

    // Distance label pool
    this._distLabels = [];
    for (let i = 0; i < 10; i++) {
      const el = document.createElement('div');
      el.className = 'target-dist';
      el.style.display = 'none';
      hud.appendChild(el);
      this._distLabels.push(el);
    }
  }

  /**
   * @param {object} data
   * @param {number} data.speed
   * @param {number} data.maxSpeed
   * @param {number} data.health
   * @param {number} data.maxHealth
   * @param {number} data.totalKills
   * @param {number} data.wave
   * @param {number} data.waveKills
   * @param {number} data.waveTotal
   * @param {{x: number, y: number}} data.crosshairScreen
   * @param {Array<{screenX: number, screenY: number, dist: number, onScreen: boolean, edgeX: number, edgeY: number, edgeAngle: number}>} data.targets
   * @param {Array<{dx: number, dz: number, dist: number}>} data.radarBlips
   */
  update(data) {
    // Speed
    this.speedValue.textContent = Math.round(data.speed);
    this.speedBar.style.width = `${(data.speed / data.maxSpeed) * 100}%`;

    // Health
    const healthPct = (data.health / data.maxHealth) * 100;
    this.healthBar.style.width = `${healthPct}%`;
    if (healthPct > 50) this.healthBar.style.background = '#0f0';
    else if (healthPct > 25) this.healthBar.style.background = '#ff0';
    else this.healthBar.style.background = '#f00';

    // Kills
    this.killsValue.textContent = data.totalKills;

    // Wave progress
    if (this.waveProgress) {
      this.waveProgress.textContent = `WAVE ${data.wave + 1}: ${data.waveKills}/${data.waveTotal}`;
    }

    // Speed lines
    const speedNorm = data.speed / data.maxSpeed;
    this.speedLines.style.opacity = speedNorm > 0.7 ? (speedNorm - 0.7) * 3 : 0;

    // Crosshair
    this.crosshair.style.left = `${data.crosshairScreen.x}px`;
    this.crosshair.style.top = `${data.crosshairScreen.y}px`;

    // Version
    if (this.versionDisplay && data.version) {
      this.versionDisplay.textContent = data.version;
    }

    // Radar
    this._drawRadar(data.radarBlips);

    // Coordinates
    if (this.coordsDisplay && data.playerPos) {
      const p = data.playerPos;
      this.coordsDisplay.textContent =
        `X:${Math.round(p.x)}  Y:${Math.round(p.y)}  Z:${Math.round(p.z)}`;
    }

    // Target indicators
    this._updateTargetIndicators(data.targets);
  }

  _updateTargetIndicators(targets) {
    let idx = 0;
    for (const t of targets) {
      if (idx >= this._indicators.length) break;

      const indicator = this._indicators[idx];
      const distLabel = this._distLabels[idx];
      const distText = Math.round(t.dist) + 'm';

      if (t.onScreen) {
        indicator.style.display = 'block';
        indicator.style.left = `${t.screenX}px`;
        indicator.style.top = `${t.screenY}px`;
        indicator.style.borderColor = t.dist < 200 ? 'rgba(255,80,80,0.8)' : 'rgba(0,255,0,0.4)';
        indicator.className = 'target-indicator target-bracket';

        distLabel.style.display = 'block';
        distLabel.style.left = `${t.screenX + 18}px`;
        distLabel.style.top = `${t.screenY - 8}px`;
        distLabel.textContent = distText;
      } else {
        indicator.style.display = 'block';
        indicator.style.left = `${t.edgeX}px`;
        indicator.style.top = `${t.edgeY}px`;
        indicator.style.borderColor = 'rgba(255,80,80,0.6)';
        indicator.className = 'target-indicator target-arrow';
        indicator.style.transform = `translate(-50%, -50%) rotate(${-t.edgeAngle + Math.PI / 4}rad)`;

        distLabel.style.display = 'block';
        distLabel.style.left = `${t.edgeX + 14}px`;
        distLabel.style.top = `${t.edgeY + 6}px`;
        distLabel.textContent = distText;
      }

      idx++;
    }

    // Hide unused
    for (let i = idx; i < this._indicators.length; i++) {
      this._indicators[i].style.display = 'none';
      this._distLabels[i].style.display = 'none';
    }
  }

  _drawRadar(blips) {
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = w / 2 - 4;

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(0, 20, 0, 0.6)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 255, 0, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 255, 0, 0.15)';
    ctx.beginPath();
    ctx.arc(cx, cy, r / 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    ctx.fillStyle = '#0f0';
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, Math.PI * 2);
    ctx.fill();

    const scale = r / this.radarRange;
    for (const blip of blips) {
      const bx = cx + blip.dx * scale;
      const by = cy + blip.dz * scale;

      ctx.fillStyle = '#f44';
      ctx.beginPath();
      ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  showWaveBanner(text) {
    if (!this.waveBanner) return;
    this.waveBanner.textContent = text;
    this.waveBanner.style.opacity = '1';
    setTimeout(() => {
      this.waveBanner.style.opacity = '0';
    }, 3000);
  }

  triggerHitFlash() {
    this.hitFlash.style.opacity = '1';
    setTimeout(() => { this.hitFlash.style.opacity = '0'; }, 100);
  }

  showGameOver(kills) {
    this.finalKills.textContent = kills;
    this.gameOverEl.style.display = 'block';
  }

  hideGameOver() {
    this.gameOverEl.style.display = 'none';
  }
}
