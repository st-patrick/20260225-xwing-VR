import * as THREE from 'three';

const _screenPos = new THREE.Vector3();
const _aimWorld = new THREE.Vector3();
const _relPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();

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

    // Screen shake state
    this._shakeIntensity = 0;
    this._shakeDecay = 8;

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

  update(player, enemies, totalKills, wave, waveKills, waveTotal, camera) {
    // Speed
    const speed = Math.round(player.currentSpeed);
    this.speedValue.textContent = speed;
    this.speedBar.style.width = `${(player.currentSpeed / 160) * 100}%`;

    // Health
    const healthPct = (player.health / player.maxHealth) * 100;
    this.healthBar.style.width = `${healthPct}%`;
    if (healthPct > 50) this.healthBar.style.background = '#0f0';
    else if (healthPct > 25) this.healthBar.style.background = '#ff0';
    else this.healthBar.style.background = '#f00';

    // Kills
    this.killsValue.textContent = totalKills;

    // Wave progress
    if (this.waveProgress) {
      this.waveProgress.textContent = `WAVE ${wave + 1}: ${waveKills}/${waveTotal}`;
    }

    // Speed lines
    const speedNorm = player.currentSpeed / 160;
    this.speedLines.style.opacity = speedNorm > 0.7 ? (speedNorm - 0.7) * 3 : 0;

    // Crosshair: project a point far along ship's forward onto screen
    _aimWorld.set(0, 0, -1)
      .applyQuaternion(player.mesh.quaternion)
      .multiplyScalar(500)
      .add(player.getPosition())
      .project(camera);

    const cx = (1 + _aimWorld.x) * 0.5 * window.innerWidth;
    const cy = (1 - _aimWorld.y) * 0.5 * window.innerHeight;
    this.crosshair.style.left = `${cx}px`;
    this.crosshair.style.top = `${cy}px`;

    // Radar
    this._drawRadar(player, enemies);

    // Target indicators
    this._updateTargetIndicators(player, enemies, camera);
  }

  _updateTargetIndicators(player, enemies, camera) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w / 2;
    const cy = h / 2;

    let idx = 0;
    for (const enemy of enemies) {
      if (!enemy.alive || idx >= this._indicators.length) {
        continue;
      }

      const indicator = this._indicators[idx];
      const distLabel = this._distLabels[idx];

      // Project enemy to screen
      _screenPos.copy(enemy.getPosition()).project(camera);

      const dist = player.getPosition().distanceTo(enemy.getPosition());
      const distText = Math.round(dist) + 'm';

      // Check if on screen (NDC -1 to 1, z > 0 means in front)
      if (_screenPos.z > 0 && _screenPos.z < 1 &&
          Math.abs(_screenPos.x) < 0.9 && Math.abs(_screenPos.y) < 0.9) {
        // On screen — show bracket around target
        const sx = (1 + _screenPos.x) * cx;
        const sy = (1 - _screenPos.y) * cy;

        indicator.style.display = 'block';
        indicator.style.left = `${sx}px`;
        indicator.style.top = `${sy}px`;
        indicator.style.borderColor = dist < 200 ? 'rgba(255,80,80,0.8)' : 'rgba(0,255,0,0.4)';
        indicator.className = 'target-indicator target-bracket';

        distLabel.style.display = 'block';
        distLabel.style.left = `${sx + 18}px`;
        distLabel.style.top = `${sy - 8}px`;
        distLabel.textContent = distText;
      } else {
        // Off screen — show edge arrow
        // Get direction to enemy in screen space
        _relPos.subVectors(enemy.getPosition(), player.getPosition());
        _forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
        _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
        _up.set(0, 1, 0).applyQuaternion(camera.quaternion);

        const dx = _relPos.dot(_right);
        const dy = _relPos.dot(_up);
        const angle = Math.atan2(-dy, dx);

        // Place on edge of screen
        const margin = 40;
        const edgeX = cx + Math.cos(angle) * (cx - margin);
        const edgeY = cy - Math.sin(angle) * (cy - margin);

        indicator.style.display = 'block';
        indicator.style.left = `${edgeX}px`;
        indicator.style.top = `${edgeY}px`;
        indicator.style.borderColor = 'rgba(255,80,80,0.6)';
        indicator.className = 'target-indicator target-arrow';
        indicator.style.transform = `translate(-50%, -50%) rotate(${-angle + Math.PI / 4}rad)`;

        distLabel.style.display = 'block';
        distLabel.style.left = `${edgeX + 14}px`;
        distLabel.style.top = `${edgeY + 6}px`;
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

  _drawRadar(player, enemies) {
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

    _forward.set(0, 0, -1).applyQuaternion(player.mesh.quaternion);
    _right.set(1, 0, 0).applyQuaternion(player.mesh.quaternion);

    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      _relPos.subVectors(enemy.getPosition(), player.getPosition());
      const dist = _relPos.length();
      if (dist > this.radarRange) continue;

      const dx = _relPos.dot(_right);
      const dz = -_relPos.dot(_forward);
      const scale = r / this.radarRange;
      const bx = cx + dx * scale;
      const by = cy + dz * scale;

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

  triggerScreenShake(camera, intensity = 1.5) {
    this._shakeIntensity = intensity;
    this._shakeCamera = camera;
  }

  updateShake(dt) {
    if (this._shakeIntensity > 0.01 && this._shakeCamera) {
      this._shakeCamera.position.x += (Math.random() - 0.5) * this._shakeIntensity;
      this._shakeCamera.position.y += (Math.random() - 0.5) * this._shakeIntensity;
      this._shakeIntensity *= Math.exp(-this._shakeDecay * dt);
    }
  }

  showGameOver(kills) {
    this.finalKills.textContent = kills;
    this.gameOverEl.style.display = 'block';
  }

  hideGameOver() {
    this.gameOverEl.style.display = 'none';
  }
}
