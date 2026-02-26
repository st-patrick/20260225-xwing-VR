import * as THREE from 'three';
import { initInput, endFrame, justPressed } from './input.js';
import { PlayerShip } from './entities/PlayerShip.js';
import { EnemyShip } from './entities/EnemyShip.js';
import { LaserPool } from './weapons/LaserPool.js';
import { ExplosionPool } from './fx/ExplosionPool.js';
import { Starfield } from './fx/Starfield.js';
import { CameraController } from './camera/CameraController.js';
import { CollisionSystem } from './physics/CollisionSystem.js';
import { AIController } from './ai/AIController.js';
import { HUD } from './hud/HUD.js';

const LASER_DAMAGE = 10;

/*
 * Wave definitions.
 * Each wave lists enemies with spawn distance ranges, AI options, and health.
 */
const WAVES = [
  {
    name: 'WAVE 1 — TARGET PRACTICE',
    enemies: [
      // 3 slow drifters close by — basically sitting ducks
      { dist: [60, 100], health: 20, ai: { behavior: 'patrol_only', turnSpeed: 0.5, patrolSpeed: 10, patrolRadius: 60 } },
      { dist: [70, 120], health: 20, ai: { behavior: 'patrol_only', turnSpeed: 0.5, patrolSpeed: 10, patrolRadius: 60 } },
      { dist: [80, 130], health: 20, ai: { behavior: 'patrol_only', turnSpeed: 0.5, patrolSpeed: 10, patrolRadius: 60 } },
    ],
  },
  {
    name: 'WAVE 2 — INCOMING',
    enemies: [
      // 3 slow ones that fly toward you but don't shoot
      { dist: [120, 200], health: 30, ai: { behavior: 'no_attack', turnSpeed: 1.0, patrolSpeed: 20, pursueSpeed: 35, pursueRange: 400, patrolRadius: 100 } },
      { dist: [130, 220], health: 30, ai: { behavior: 'no_attack', turnSpeed: 1.0, patrolSpeed: 20, pursueSpeed: 35, pursueRange: 400, patrolRadius: 100 } },
      { dist: [150, 250], health: 30, ai: { behavior: 'no_attack', turnSpeed: 1.0, patrolSpeed: 20, pursueSpeed: 35, pursueRange: 400, patrolRadius: 100 } },
    ],
  },
  {
    name: 'WAVE 3 — FIGHT BACK',
    enemies: [
      // 4 enemies that pursue and attack, but slow and inaccurate
      { dist: [150, 250], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
      { dist: [150, 280], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
      { dist: [180, 300], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
      { dist: [200, 320], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
    ],
  },
  {
    name: 'WAVE 4 — ACES',
    enemies: [
      // 5 proper fighters
      { dist: [200, 400], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [200, 400], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [250, 450], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [250, 450], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [300, 500], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
    ],
  },
];

export class Game {
  constructor() {
    // Renderer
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

    // Input
    initInput();

    // Systems
    this.lasers = new LaserPool(this.scene);
    this.explosions = new ExplosionPool(this.scene);
    this.collisions = new CollisionSystem();
    this.hud = new HUD();

    // Starfield
    this.starfield = new Starfield(this.scene);

    // Player
    this.player = new PlayerShip(this.scene);

    // Camera controller
    this.cameraCtrl = new CameraController(this.camera);
    this.cameraCtrl.snapTo(this.player);

    // Reusable vectors
    this._forward = new THREE.Vector3();
    this._spawnPos = new THREE.Vector3();
    this._aimPoint = new THREE.Vector3();
    this._aimDir = new THREE.Vector3();

    // Enemies & waves
    this.enemies = [];
    this.wave = 0;
    this.kills = 0;
    this.totalKills = 0;
    this._spawnWave(0);

    // Game state
    this.state = 'PLAYING';

    // Clock
    this.clock = new THREE.Clock();

    // Resize handler
    window.addEventListener('resize', () => this._onResize());
  }

  _spawnWave(index) {
    // Clean up old enemies
    for (const e of this.enemies) {
      this.scene.remove(e.mesh);
    }
    this.enemies.length = 0;

    const wave = WAVES[index % WAVES.length];
    this.wave = index;
    this.kills = 0;
    this.waveTotal = wave.enemies.length;

    // Show wave name
    this.hud.showWaveBanner(wave.name);

    for (const def of wave.enemies) {
      const enemy = new EnemyShip(this.scene);
      enemy.maxHealth = def.health;
      enemy.health = def.health;
      if (def.fireRate) enemy.fireRate = def.fireRate;

      // Spawn at distance range
      const [minD, maxD] = def.dist;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = minD + Math.random() * (maxD - minD);
      this._spawnPos.set(
        this.player.getPosition().x + r * Math.sin(phi) * Math.cos(theta),
        this.player.getPosition().y + r * Math.sin(phi) * Math.sin(theta),
        this.player.getPosition().z + r * Math.cos(phi)
      );
      enemy.spawnAt(this._spawnPos);
      enemy.ai = new AIController(enemy, this.player, def.ai);
      this.enemies.push(enemy);
    }
  }

  start() {
    this.clock.start();
    this.renderer.setAnimationLoop(() => this._loop());
  }

  _loop() {
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.state === 'PLAYING') {
      this._updatePlaying(dt);
    } else if (this.state === 'GAME_OVER') {
      this._updateGameOver(dt);
    }

    this.renderer.render(this.scene, this.camera);
    endFrame();
  }

  _updatePlaying(dt) {
    // Player
    this.player.update(dt);

    // Player fire — lasers go straight along ship's forward
    if (this.player.canFire()) {
      const pos = this.player.getNextCannonWorld();
      this._forward.set(0, 0, -1).applyQuaternion(this.player.mesh.quaternion);
      this.lasers.fire(pos, this._forward, 'player');
    }

    // Enemies
    for (const enemy of this.enemies) {
      enemy.update(dt);
      if (enemy.canFire()) {
        const pos = enemy.getNextCannonWorld();
        this._forward.set(0, 0, -1).applyQuaternion(enemy.mesh.quaternion);
        this.lasers.fire(pos, this._forward, 'enemy');
      }
    }

    // Lasers
    this.lasers.update(dt);

    // Collisions: player bolts vs enemies (with dt for swept check)
    const playerBolts = this.lasers.bolts.filter(b => b.active && b.owner === 'player');
    const enemyHits = this.collisions.checkBoltsVsShips(playerBolts, this.enemies, dt);
    for (const { bolt, ship } of enemyHits) {
      this.lasers.deactivate(bolt);
      ship.takeDamage(LASER_DAMAGE);
      if (!ship.alive) {
        this.explosions.spawn(ship.getPosition());
        ship.kill();
        this.kills++;
        this.totalKills++;
      }
    }

    // Check wave clear
    if (this.kills >= this.waveTotal) {
      const nextWave = this.wave + 1;
      // Small delay before next wave
      if (!this._waveTimer) {
        this._waveTimer = setTimeout(() => {
          this._spawnWave(nextWave);
          this._waveTimer = null;
        }, 1500);
      }
    }

    // Collisions: enemy bolts vs player
    const enemyBolts = this.lasers.bolts.filter(b => b.active && b.owner === 'enemy');
    const playerHits = this.collisions.checkBoltsVsShips(enemyBolts, [this.player], dt);
    for (const { bolt } of playerHits) {
      this.lasers.deactivate(bolt);
      this.player.takeDamage(LASER_DAMAGE);
      this.hud.triggerHitFlash();
      this.hud.triggerScreenShake(this.camera, 1.5);
    }

    // Check player death
    if (!this.player.alive) {
      this.explosions.spawn(this.player.getPosition());
      this.player.mesh.visible = false;
      this.state = 'GAME_OVER';
      this.hud.showGameOver(this.totalKills);
    }

    // Explosions
    this.explosions.update(dt);

    // Starfield follows player
    this.starfield.update(this.player.getPosition());

    // Camera
    this.cameraCtrl.update(dt, this.player);
    this.hud.updateShake(dt);

    // HUD
    this.hud.update(this.player, this.enemies, this.totalKills, this.wave, this.kills, this.waveTotal, this.camera);
  }

  _updateGameOver(dt) {
    this.explosions.update(dt);
    this.lasers.update(dt);
    for (const enemy of this.enemies) enemy.update(dt);

    if (justPressed('KeyR')) {
      this._restart();
    }
  }

  _restart() {
    this.player.reset();
    this.player.mesh.visible = true;
    this.lasers.reset();
    this.explosions.reset();
    this.totalKills = 0;
    this.state = 'PLAYING';
    this.hud.hideGameOver();
    this.cameraCtrl.snapTo(this.player);
    if (this._waveTimer) { clearTimeout(this._waveTimer); this._waveTimer = null; }
    this._spawnWave(0);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
