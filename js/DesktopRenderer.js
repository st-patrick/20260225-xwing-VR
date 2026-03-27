import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { LaserRenderer } from './weapons/LaserRenderer.js?v=12';
import { ExplosionPool } from './fx/ExplosionPool.js?v=12';
import { Starfield } from './fx/Starfield.js?v=12';
import { CameraController } from './camera/CameraController.js?v=12';
import { HUD } from './hud/HUD.js?v=12';
import { MusicSystem } from './audio/MusicSystem.js?v=12';
import { RadioChatter } from './narrative/RadioChatter.js?v=12';

const VERSION = 'v12';
const MAX_SPEED = 160;

const _screenPos = new THREE.Vector3();
const _aimWorld = new THREE.Vector3();
const _relPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();

export class DesktopRenderer {
  constructor(gameState) {
    this.gameState = gameState;

    // WebGL renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    document.body.prepend(this.renderer.domElement);

    // Scene
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x000011, 0.00005);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      75, window.innerWidth / window.innerHeight, 0.1, 5000
    );

    // Lighting
    const ambient = new THREE.AmbientLight(0x667788, 1.0);
    this.scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.0);
    sun.position.set(500, 300, -200);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0x445566, 0.4);
    fill.position.set(-100, -200, 100);
    this.scene.add(fill);

    // Player mesh
    this.scene.add(gameState.player.mesh);

    // Presentation systems
    this.laserRenderer = new LaserRenderer(this.scene);
    this.explosions = new ExplosionPool(this.scene);
    this.starfield = new Starfield(this.scene);
    this.cameraCtrl = new CameraController(this.camera);
    this.hud = new HUD();
    this.music = new MusicSystem();
    this.music.init().catch(e => console.warn('Music init failed:', e));
    this.radio = new RadioChatter();

    // Radio chatter DOM element (desktop only, hidden in VR)
    this._radioEl = document.createElement('div');
    this._radioEl.id = 'radio-chatter';
    this._radioEl.style.cssText =
      'position:absolute;top:80px;left:40px;font:14px monospace;' +
      'color:#64ff64;text-shadow:0 0 8px #0f0;opacity:0;' +
      'pointer-events:none;z-index:10;max-width:400px;';
    document.getElementById('hud').appendChild(this._radioEl);

    this.cameraCtrl.snapTo(gameState.player);

    // Screen shake
    this._shakeIntensity = 0;
    this._shakeDecay = 8;

    // Resize
    window.addEventListener('resize', () => this._onResize());

    // --- WebXR / VR ---
    this.isPresenting = false;
    this._vrPrevFire = false;   // for trigger edge detection
    this._vrPrevA = false;      // for A-button edge detection
    this._vrGameOver = false;
    this._vrGameOverKills = 0;
    this._vrWaveBanner = '';
    this._vrWaveBannerTimer = 0;
    this._vrHitFlashTimer = 0;

    // VR chase cam state
    this._vrChasePos = new THREE.Vector3();
    this._vrChaseQuat = new THREE.Quaternion();
    this._vrChaseOffset = new THREE.Vector3(0, 6, 20);
    this._vrLookOffset = new THREE.Vector3(0, 0, -10);
    this._vrChaseMat4 = new THREE.Matrix4();

    // Enable XR
    this.renderer.xr.enabled = true;
    this.renderer.xr.setFoveation(1.0);
    this.renderer.xr.setReferenceSpaceType('local-floor');

    // VR button (only show if WebXR immersive-vr is supported)
    if (navigator.xr) {
      navigator.xr.isSessionSupported('immersive-vr').then((supported) => {
        if (supported) document.body.appendChild(VRButton.createButton(this.renderer));
      });
    }

    // Camera rig (WebXR moves camera inside this group)
    this.cameraRig = new THREE.Group();
    this.cameraRig.add(this.camera);
    this.scene.add(this.cameraRig);

    // Controller grips for haptic access
    this._grip0 = this.renderer.xr.getControllerGrip(0);
    this._grip1 = this.renderer.xr.getControllerGrip(1);
    this.cameraRig.add(this._grip0);
    this.cameraRig.add(this._grip1);

    // 3D HUD (canvas texture on a plane, child of camera so it follows the head)
    this._vrHudCanvas = document.createElement('canvas');
    this._vrHudCanvas.width = 512;
    this._vrHudCanvas.height = 256;
    this._vrHudCtx = this._vrHudCanvas.getContext('2d');
    this._vrHudTexture = new THREE.CanvasTexture(this._vrHudCanvas);
    this._vrHudTexture.minFilter = THREE.LinearFilter;
    const hudMat = new THREE.MeshBasicMaterial({
      map: this._vrHudTexture, transparent: true, depthTest: false,
    });
    const hudGeo = new THREE.PlaneGeometry(0.5, 0.25);
    this._vrHudMesh = new THREE.Mesh(hudGeo, hudMat);
    this._vrHudMesh.position.set(0, -0.25, -0.6); // below center of view
    this._vrHudMesh.renderOrder = 9999;
    this._vrHudMesh.visible = false;
    this.camera.add(this._vrHudMesh);

    // VR 3D world HUD: crosshair, target brackets, distance labels
    this._vrCrosshair = this._createCrosshairSprite();
    this._vrBracketPool = this._createBracketPool();
    this._vrLabelPool = this._createDistLabelPool();

    // Session events
    this.renderer.xr.addEventListener('sessionstart', () => {
      this.isPresenting = true;
      this.gameState.useKeyboard = false;
      document.getElementById('hud').style.display = 'none';
      this._vrHudMesh.visible = true;
      this._vrCrosshair.visible = true;
      // Snap chase cam to current ship position
      this._snapVRChaseCam(this.gameState.player);
    });
    this.renderer.xr.addEventListener('sessionend', () => {
      this.isPresenting = false;
      this.gameState.useKeyboard = true;
      document.getElementById('hud').style.display = '';
      this._vrHudMesh.visible = false;
      this._vrCrosshair.visible = false;
      for (const s of this._vrBracketPool.brackets) s.visible = false;
      for (const l of this._vrLabelPool) l.sprite.visible = false;
      this.gameState.player.mesh.visible = this.gameState.player.alive;
    });

    console.log(`X-Wing ${VERSION}`);
  }

  /** Call before gameState.update() each frame */
  pollInput() {
    if (!this.isPresenting) return;
    this._pollVRInput();
  }

  _pollVRInput() {
    const session = this.renderer.xr.getSession();
    if (!session) return;

    const player = this.gameState.player;
    const inp = player.input;

    // Reset
    inp.pitch = 0;
    inp.yaw = 0;
    inp.roll = 0;
    inp.throttle = 0;
    inp.brake = 0;
    inp.fire = false;

    for (const source of session.inputSources) {
      const gp = source.gamepad;
      if (!gp) continue;

      // Quest controllers: axes[2]=X, axes[3]=Y on thumbstick
      const stickX = Math.abs(gp.axes[2]) > 0.12 ? gp.axes[2] : 0;
      const stickY = Math.abs(gp.axes[3]) > 0.12 ? gp.axes[3] : 0;

      if (source.handedness === 'left') {
        // Left stick: pitch (Y) / yaw (X)
        inp.pitch = stickY;  // push forward = pitch down (inverted)
        inp.yaw = -stickX;
        // Left trigger (index 0): brake
        if (gp.buttons[0] && gp.buttons[0].value > 0.2) {
          inp.brake = gp.buttons[0].value;
        }
        // Left grip (buttons[1]): roll left
        if (gp.buttons[1] && gp.buttons[1].pressed) {
          inp.roll += 1;
        }
        // X button (buttons[4]): brake
        if (gp.buttons[4] && gp.buttons[4].pressed) {
          inp.brake = 1;
        }
        // Y button (buttons[5]): throttle
        if (gp.buttons[5] && gp.buttons[5].pressed) {
          inp.throttle = 1;
        }
      } else if (source.handedness === 'right') {
        // Right grip (buttons[1]): roll right
        if (gp.buttons[1] && gp.buttons[1].pressed) {
          inp.roll -= 1;
        }
        // Right trigger (index 0): fire
        const triggerVal = gp.buttons[0] ? gp.buttons[0].value : 0;
        const triggerDown = triggerVal > 0.5;
        inp.fire = triggerDown;

        // Haptic on fire (edge)
        if (triggerDown && !this._vrPrevFire) {
          this._pulseHaptic(source, 0.3, 40);
        }
        this._vrPrevFire = triggerDown;

        // A button (buttons[4]): restart when game over
        const aDown = gp.buttons[4] && gp.buttons[4].pressed;
        if (aDown && !this._vrPrevA && this.gameState.state === 'GAME_OVER') {
          this.gameState.restart();
        }
        this._vrPrevA = aDown;
      }
    }
  }

  _pulseHaptic(source, intensity, duration) {
    const actuator = source.gamepad && source.gamepad.hapticActuators &&
      source.gamepad.hapticActuators[0];
    if (actuator) actuator.pulse(intensity, duration);
  }

  render(dt) {
    const gs = this.gameState;

    this._processEvents(gs.events);
    gs.events.length = 0;

    // Sync meshes
    gs.player.syncMesh();
    for (const enemy of gs.enemies) enemy.syncMesh();

    this.laserRenderer.sync(gs.lasers.bolts);
    this.explosions.update(dt);
    this.starfield.update(gs.player.getPosition());
    this.music.update(dt, this._computeMusicData(gs));
    this.radio.update(dt, { enemyCount: gs.enemies.filter(e => e.alive).length });

    if (this.isPresenting) {
      // VR: chase cam via camera rig (headset adds look-around on top)
      this._updateVRChaseCam(dt, gs.player);

      // Update 3D world HUD (crosshair, brackets, labels)
      this._updateVRWorldHud(gs);
      // Update 3D HUD panel
      this._updateVRHud(this._computeVRHudData());
    } else {
      // Desktop camera + HUD
      this.cameraCtrl.update(dt, gs.player);
      this._updateShake(dt);
      this.hud.update(this._computeHUDData());
      this._updateRadioDOM();
    }

    this.renderer.render(this.scene, this.camera);
  }

  _computeHUDData() {
    const gs = this.gameState;
    const player = gs.player;
    const camera = this.camera;
    const w = window.innerWidth;
    const h = window.innerHeight;

    _aimWorld.set(0, 0, -1)
      .applyQuaternion(player.quaternion)
      .multiplyScalar(500)
      .add(player.getPosition())
      .project(camera);

    const crosshairScreen = {
      x: (1 + _aimWorld.x) * 0.5 * w,
      y: (1 - _aimWorld.y) * 0.5 * h,
    };

    const cx = w / 2;
    const cy = h / 2;
    const targets = [];
    for (const enemy of gs.enemies) {
      if (!enemy.alive) continue;
      const dist = player.getPosition().distanceTo(enemy.getPosition());

      _relPos.subVectors(enemy.getPosition(), camera.position);
      _forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      const inFront = _relPos.dot(_forward) > 0;

      _screenPos.copy(enemy.getPosition()).project(camera);

      if (inFront &&
          Math.abs(_screenPos.x) < 0.9 && Math.abs(_screenPos.y) < 0.9) {
        targets.push({
          onScreen: true,
          screenX: (1 + _screenPos.x) * cx,
          screenY: (1 - _screenPos.y) * cy,
          dist,
          edgeX: 0, edgeY: 0, edgeAngle: 0,
        });
      } else {
        _relPos.subVectors(enemy.getPosition(), player.getPosition());
        _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
        _up.set(0, 1, 0).applyQuaternion(camera.quaternion);

        const dx = _relPos.dot(_right);
        const dy = _relPos.dot(_up);
        const angle = Math.atan2(-dy, dx);

        const margin = 40;
        targets.push({
          onScreen: false,
          screenX: 0, screenY: 0,
          dist,
          edgeX: cx + Math.cos(angle) * (cx - margin),
          edgeY: cy - Math.sin(angle) * (cy - margin),
          edgeAngle: angle,
        });
      }
    }

    _forward.set(0, 0, -1).applyQuaternion(player.quaternion);
    _right.set(1, 0, 0).applyQuaternion(player.quaternion);

    const radarBlips = [];
    for (const enemy of gs.enemies) {
      if (!enemy.alive) continue;
      _relPos.subVectors(enemy.getPosition(), player.getPosition());
      const dist = _relPos.length();
      if (dist > 600) continue;
      radarBlips.push({
        dx: _relPos.dot(_right),
        dz: -_relPos.dot(_forward),
        dist,
      });
    }

    const pos = player.getPosition();

    return {
      speed: player.currentSpeed,
      maxSpeed: MAX_SPEED,
      health: player.health,
      maxHealth: player.maxHealth,
      totalKills: gs.totalKills,
      wave: gs.wave,
      waveKills: gs.kills,
      waveTotal: gs.waveTotal,
      crosshairScreen,
      targets,
      radarBlips,
      playerPos: { x: pos.x, y: pos.y, z: pos.z },
      version: VERSION,
    };
  }

  _processEvents(events) {
    for (const evt of events) {
      switch (evt.type) {
        case 'enemy_spawned':
          this.scene.add(evt.enemy.mesh);
          evt.enemy.mesh.visible = true;
          evt.enemy.syncMesh();
          break;
        case 'enemy_removed':
          this.scene.remove(evt.enemy.mesh);
          break;
        case 'enemy_hit':
          if (this.isPresenting) {
            this._vrHapticPulse(0.4, 50);
          }
          break;
        case 'enemy_killed':
          this.explosions.spawn(evt.position);
          evt.enemy.mesh.visible = false;
          this.radio.onEvent('enemy_killed', evt);
          break;
        case 'player_hit':
          if (this.isPresenting) {
            this._vrHapticHit();
            this._vrHitFlashTimer = 0.15;
          } else {
            this.hud.triggerHitFlash();
            this._shakeIntensity = 1.5;
          }
          this.radio.onEvent('player_hit', evt);
          break;
        case 'player_killed':
          this.explosions.spawn(evt.position);
          this.gameState.player.mesh.visible = false;
          break;
        case 'game_over':
          if (this.isPresenting) {
            this._vrGameOver = true;
            this._vrGameOverKills = evt.kills;
          } else {
            this.hud.showGameOver(evt.kills);
          }
          this.radio.onEvent('game_over', evt);
          break;
        case 'wave_start':
          if (this.isPresenting) {
            this._vrWaveBanner = evt.name;
            this._vrWaveBannerTimer = 3.0;
          } else {
            this.hud.showWaveBanner(evt.name);
          }
          this.radio.onEvent('wave_start', evt);
          break;
        case 'wave_clear':
          this.radio.onEvent('wave_clear', evt);
          break;
        case 'restart':
          this.gameState.player.mesh.visible = true;
          this.gameState.player.syncMesh();
          this.explosions.reset();
          if (this.isPresenting) {
            this._vrGameOver = false;
            this._snapVRChaseCam(this.gameState.player);
          } else {
            this.hud.hideGameOver();
          }
          this.cameraCtrl.snapTo(this.gameState.player);
          this.radio.onEvent('restart', evt);
          break;
      }
    }
  }

  _computeMusicData(gs) {
    const player = gs.player;
    let nearestDist = Infinity;
    let enemyCount = 0;
    for (const enemy of gs.enemies) {
      if (!enemy.alive) continue;
      enemyCount++;
      const d = player.getPosition().distanceTo(enemy.getPosition());
      if (d < nearestDist) nearestDist = d;
    }
    return {
      playerAlive: player.alive,
      health: player.health,
      maxHealth: player.maxHealth,
      enemyCount,
      nearestEnemyDist: nearestDist,
    };
  }

  _updateRadioDOM() {
    const msg = this.radio.getCurrentMessage();
    if (msg) {
      this._radioEl.textContent = `${msg.speaker}: "${msg.text}"`;
      this._radioEl.style.opacity = String(msg.alpha);
    } else {
      this._radioEl.style.opacity = '0';
    }
  }

  _vrHapticPulse(intensity, duration) {
    const session = this.renderer.xr.getSession();
    if (!session) return;
    for (const source of session.inputSources) {
      if (source.handedness === 'right') {
        this._pulseHaptic(source, intensity, duration);
      }
    }
  }

  _snapVRChaseCam(ship) {
    this._vrChasePos.copy(this._vrChaseOffset)
      .applyQuaternion(ship.quaternion)
      .add(ship.position);
    this.cameraRig.position.copy(this._vrChasePos);

    _forward.copy(this._vrLookOffset)
      .applyQuaternion(ship.quaternion)
      .add(ship.position);
    _up.set(0, 1, 0).applyQuaternion(ship.quaternion);
    this._vrChaseMat4.lookAt(this._vrChasePos, _forward, _up);
    this.cameraRig.quaternion.setFromRotationMatrix(this._vrChaseMat4);
  }

  _updateVRChaseCam(dt, ship) {
    // Ideal position: offset behind+above ship in ship's local space
    this._vrChasePos.copy(this._vrChaseOffset)
      .applyQuaternion(ship.quaternion)
      .add(ship.position);

    // Look target: point ahead of ship
    _forward.copy(this._vrLookOffset)
      .applyQuaternion(ship.quaternion)
      .add(ship.position);

    // Ship's up for roll preservation
    _up.set(0, 1, 0).applyQuaternion(ship.quaternion);
    this._vrChaseMat4.lookAt(this._vrChasePos, _forward, _up);
    this._vrChaseQuat.setFromRotationMatrix(this._vrChaseMat4);

    // Smooth follow
    const t = 1 - Math.exp(-5 * dt);
    this.cameraRig.position.lerp(this._vrChasePos, t);
    this.cameraRig.quaternion.slerp(this._vrChaseQuat, t);
  }

  _vrHapticHit() {
    const session = this.renderer.xr.getSession();
    if (!session) return;
    for (const source of session.inputSources) {
      this._pulseHaptic(source, 0.8, 100);
    }
  }

  _updateShake(dt) {
    if (this._shakeIntensity > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this._shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this._shakeIntensity;
      this._shakeIntensity *= Math.exp(-this._shakeDecay * dt);
    }
  }

  _computeVRHudData() {
    const gs = this.gameState;
    const player = gs.player;
    const pos = player.getPosition();

    _forward.set(0, 0, -1).applyQuaternion(player.quaternion);
    _right.set(1, 0, 0).applyQuaternion(player.quaternion);

    const radarBlips = [];
    for (const enemy of gs.enemies) {
      if (!enemy.alive) continue;
      _relPos.subVectors(enemy.getPosition(), player.getPosition());
      const dist = _relPos.length();
      if (dist > 600) continue;
      radarBlips.push({
        dx: _relPos.dot(_right),
        dz: -_relPos.dot(_forward),
        dist,
      });
    }

    // Off-screen enemies (for HUD arrows)
    _up.set(0, 1, 0).applyQuaternion(player.quaternion);
    const offscreenEnemies = [];
    for (const enemy of gs.enemies) {
      if (!enemy.alive) continue;
      _relPos.subVectors(enemy.getPosition(), player.getPosition());
      const dist = _relPos.length();
      if (dist < 1) continue;
      _relPos.divideScalar(dist);
      const dot = _relPos.dot(_forward);
      if (dot < 0.5) {
        const dx = _relPos.dot(_right);
        const dy = _relPos.dot(_up);
        offscreenEnemies.push({ angle: Math.atan2(-dy, dx), dist: dist });
      }
    }

    return {
      speed: player.currentSpeed,
      maxSpeed: MAX_SPEED,
      health: player.health,
      maxHealth: player.maxHealth,
      totalKills: gs.totalKills,
      wave: gs.wave,
      waveKills: gs.kills,
      waveTotal: gs.waveTotal,
      radarBlips,
      offscreenEnemies,
      playerPos: { x: pos.x, y: pos.y, z: pos.z },
    };
  }

  _updateVRHud(data) {
    const ctx = this._vrHudCtx;
    const W = 512, H = 256;

    ctx.clearRect(0, 0, W, H);

    // Semi-transparent background
    ctx.fillStyle = 'rgba(0, 10, 0, 0.5)';
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 255, 0, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '14px monospace';

    // --- Left column: Speed ---
    ctx.fillStyle = '#0f0';
    ctx.fillText('THROTTLE', 16, 24);
    ctx.fillText(`SPEED ${Math.round(data.speed)}`, 16, 42);

    // Speed bar
    const barW = 100, barH = 8, barX = 16, barY = 48;
    ctx.strokeStyle = 'rgba(0,255,0,0.4)';
    ctx.strokeRect(barX, barY, barW, barH);
    const speedPct = data.speed / data.maxSpeed;
    ctx.fillStyle = '#0f0';
    ctx.fillRect(barX, barY, barW * speedPct, barH);

    // --- Right column: Health ---
    ctx.fillStyle = '#0f0';
    ctx.textAlign = 'right';
    ctx.fillText('HULL INTEGRITY', W - 16, 24);

    const healthPct = data.health / data.maxHealth;
    const hBarX = W - 16 - barW, hBarY = 32;
    ctx.strokeStyle = 'rgba(0,255,0,0.4)';
    ctx.strokeRect(hBarX, hBarY, barW, barH);
    ctx.fillStyle = healthPct > 0.5 ? '#0f0' : healthPct > 0.25 ? '#ff0' : '#f00';
    ctx.fillRect(hBarX, hBarY, barW * healthPct, barH);

    // --- Top center: Kills + wave ---
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f0';
    ctx.fillText(`KILLS: ${data.totalKills}`, W / 2, 24);
    ctx.font = '12px monospace';
    ctx.fillStyle = 'rgba(0,255,0,0.7)';
    ctx.fillText(`WAVE ${data.wave + 1}: ${data.waveKills}/${data.waveTotal}`, W / 2, 42);

    // --- Wave banner ---
    if (this._vrWaveBannerTimer > 0) {
      ctx.font = '20px monospace';
      ctx.fillStyle = `rgba(255, 255, 0, ${Math.min(1, this._vrWaveBannerTimer)})`;
      ctx.fillText(this._vrWaveBanner || '', W / 2, 70);
      // Use a fixed dt approximation (VR runs at ~72Hz)
      this._vrWaveBannerTimer -= 0.014;
    }

    // --- Radio chatter ---
    const radioMsg = this.radio.getCurrentMessage();
    if (radioMsg) {
      ctx.font = '12px monospace';
      ctx.fillStyle = `rgba(100, 255, 100, ${radioMsg.alpha})`;
      ctx.textAlign = 'center';
      const fullText = `${radioMsg.speaker}: "${radioMsg.text}"`;
      const maxChars = 50;
      const display = fullText.length > maxChars
        ? fullText.substring(0, maxChars - 3) + '...' : fullText;
      ctx.fillText(display, W / 2, 90);
    }

    // --- Game over ---
    if (this._vrGameOver) {
      ctx.font = 'bold 28px monospace';
      ctx.fillStyle = '#f00';
      ctx.fillText('DESTROYED', W / 2, 100);
      ctx.font = '16px monospace';
      ctx.fillStyle = '#0f0';
      ctx.fillText(`KILLS: ${this._vrGameOverKills || 0}`, W / 2, 124);
      ctx.font = '14px monospace';
      ctx.fillText('PRESS A TO RESTART', W / 2, 146);
    }

    // --- Radar (bottom center) ---
    const radarR = 40;
    const rCx = W / 2, rCy = H - radarR - 24;

    ctx.fillStyle = 'rgba(0, 20, 0, 0.6)';
    ctx.beginPath();
    ctx.arc(rCx, rCy, radarR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,255,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Radar rings + crosshairs
    ctx.strokeStyle = 'rgba(0,255,0,0.15)';
    ctx.beginPath();
    ctx.arc(rCx, rCy, radarR / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rCx - radarR, rCy);
    ctx.lineTo(rCx + radarR, rCy);
    ctx.moveTo(rCx, rCy - radarR);
    ctx.lineTo(rCx, rCy + radarR);
    ctx.stroke();

    // Player dot
    ctx.fillStyle = '#0f0';
    ctx.beginPath();
    ctx.arc(rCx, rCy, 2, 0, Math.PI * 2);
    ctx.fill();

    // Enemy blips
    const radarScale = radarR / 600;
    for (const blip of data.radarBlips) {
      const bx = rCx + blip.dx * radarScale;
      const by = rCy + blip.dz * radarScale;
      ctx.fillStyle = '#f44';
      ctx.beginPath();
      ctx.arc(bx, by, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- Coordinates (bottom) ---
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,255,0,0.6)';
    const p = data.playerPos;
    ctx.fillText(
      `X:${Math.round(p.x)}  Y:${Math.round(p.y)}  Z:${Math.round(p.z)}`,
      W / 2, H - 8
    );

    // --- Off-screen arrows ---
    for (const oe of data.offscreenEnemies) {
      const ax = Math.cos(oe.angle);
      const ay = -Math.sin(oe.angle);
      const maxX = W / 2 - 14;
      const maxY = H / 2 - 14;
      const scale = Math.min(
        maxX / (Math.abs(ax) || 0.001),
        maxY / (Math.abs(ay) || 0.001)
      );
      const px = W / 2 + ax * scale;
      const py = H / 2 + ay * scale;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-oe.angle);
      ctx.fillStyle = '#f44';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.font = '9px monospace';
      ctx.fillStyle = '#f44';
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(oe.dist) + 'm', px, py + 12);
    }

    // --- Hit flash ---
    if (this._vrHitFlashTimer > 0) {
      const alpha = Math.min(1, this._vrHitFlashTimer / 0.15) * 0.6;
      ctx.strokeStyle = `rgba(255, 0, 0, ${alpha})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(3, 3, W - 6, H - 6, 6);
      ctx.stroke();
      this._vrHitFlashTimer -= 0.014;
    }

    // Reset text align
    ctx.textAlign = 'left';

    this._vrHudTexture.needsUpdate = true;
  }

  _createCrosshairSprite() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const cx = size / 2, cy = size / 2;

    ctx.strokeStyle = '#00ff44';
    ctx.shadowColor = '#00ff44';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 4;
    const gap = 16, arm = 40;
    ctx.beginPath();
    ctx.moveTo(cx - gap - arm, cy); ctx.lineTo(cx - gap, cy);
    ctx.moveTo(cx + gap, cy);       ctx.lineTo(cx + gap + arm, cy);
    ctx.moveTo(cx, cy - gap - arm); ctx.lineTo(cx, cy - gap);
    ctx.moveTo(cx, cy + gap);       ctx.lineTo(cx, cy + gap + arm);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(40, 40, 1);
    sprite.renderOrder = 9998;
    sprite.visible = false;
    this.scene.add(sprite);
    return sprite;
  }

  _createBracketPool() {
    const makeTex = (color) => {
      const size = 64;
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const x = c.getContext('2d');
      const mid = size / 2, r = 22;
      x.strokeStyle = color;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(mid, mid - r);
      x.lineTo(mid + r, mid);
      x.lineTo(mid, mid + r);
      x.lineTo(mid - r, mid);
      x.closePath();
      x.stroke();
      return new THREE.CanvasTexture(c);
    };

    const greenMat = new THREE.SpriteMaterial({
      map: makeTex('#00ff00'), transparent: true, depthTest: false,
    });
    const redMat = new THREE.SpriteMaterial({
      map: makeTex('#ff4444'), transparent: true, depthTest: false,
    });

    const brackets = [];
    for (let i = 0; i < 10; i++) {
      const sprite = new THREE.Sprite(greenMat);
      sprite.scale.set(4, 4, 1);
      sprite.renderOrder = 9997;
      sprite.visible = false;
      this.scene.add(sprite);
      brackets.push(sprite);
    }
    return { brackets, greenMat, redMat };
  }

  _createDistLabelPool() {
    const labels = [];
    for (let i = 0; i < 10; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas);
      tex.minFilter = THREE.LinearFilter;
      const mat = new THREE.SpriteMaterial({
        map: tex, transparent: true, depthTest: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(1.5, 0.75, 1);
      sprite.renderOrder = 9997;
      sprite.visible = false;
      this.scene.add(sprite);
      labels.push({ sprite, canvas, ctx, tex, lastText: '' });
    }
    return labels;
  }

  _updateVRWorldHud(gs) {
    if (!this.isPresenting) return;
    const player = gs.player;

    // Crosshair: 80 units ahead of player
    _forward.set(0, 0, -1).applyQuaternion(player.quaternion);
    this._vrCrosshair.position.copy(player.position).addScaledVector(_forward, 500);

    // Target brackets + distance labels
    let idx = 0;
    for (const enemy of gs.enemies) {
      if (!enemy.alive || idx >= 10) continue;
      const dist = player.getPosition().distanceTo(enemy.getPosition());

      const bracket = this._vrBracketPool.brackets[idx];
      bracket.position.copy(enemy.getPosition());
      bracket.material = dist < 200
        ? this._vrBracketPool.redMat
        : this._vrBracketPool.greenMat;
      bracket.visible = true;

      const label = this._vrLabelPool[idx];
      const text = Math.round(dist) + 'm';
      if (label.lastText !== text) {
        const lc = label.ctx;
        lc.clearRect(0, 0, 64, 32);
        lc.font = '16px monospace';
        lc.fillStyle = dist < 200 ? '#ff4444' : '#00ff00';
        lc.textAlign = 'center';
        lc.fillText(text, 32, 22);
        label.tex.needsUpdate = true;
        label.lastText = text;
      }
      label.sprite.position.copy(enemy.getPosition());
      label.sprite.position.y -= 3;
      label.sprite.visible = true;
      idx++;
    }

    // Hide unused pool entries
    for (let i = idx; i < 10; i++) {
      this._vrBracketPool.brackets[i].visible = false;
      this._vrLabelPool[i].sprite.visible = false;
    }
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
