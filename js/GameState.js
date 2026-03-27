import * as THREE from 'three';
import { PlayerShip } from './entities/PlayerShip.js?v=12';
import { EnemyShip } from './entities/EnemyShip.js?v=12';
import { LaserManager } from './weapons/LaserManager.js?v=12';
import { CollisionSystem } from './physics/CollisionSystem.js?v=12';
import { AIController } from './ai/AIController.js?v=12';

const LASER_DAMAGE = 10;

const WAVES = [
  {
    name: 'WAVE 1 — TARGET PRACTICE',
    enemies: [
      { dist: [60, 100], health: 20, ai: { behavior: 'patrol_only', turnSpeed: 0.5, patrolSpeed: 10, patrolRadius: 60 } },
      { dist: [70, 120], health: 20, ai: { behavior: 'patrol_only', turnSpeed: 0.5, patrolSpeed: 10, patrolRadius: 60 } },
      { dist: [80, 130], health: 20, ai: { behavior: 'patrol_only', turnSpeed: 0.5, patrolSpeed: 10, patrolRadius: 60 } },
    ],
  },
  {
    name: 'WAVE 2 — INCOMING',
    enemies: [
      { dist: [120, 200], health: 30, ai: { behavior: 'no_attack', turnSpeed: 1.0, patrolSpeed: 20, pursueSpeed: 35, pursueRange: 400, patrolRadius: 100 } },
      { dist: [130, 220], health: 30, ai: { behavior: 'no_attack', turnSpeed: 1.0, patrolSpeed: 20, pursueSpeed: 35, pursueRange: 400, patrolRadius: 100 } },
      { dist: [150, 250], health: 30, ai: { behavior: 'no_attack', turnSpeed: 1.0, patrolSpeed: 20, pursueSpeed: 35, pursueRange: 400, patrolRadius: 100 } },
    ],
  },
  {
    name: 'WAVE 3 — FIGHT BACK',
    enemies: [
      { dist: [150, 250], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
      { dist: [150, 280], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
      { dist: [180, 300], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
      { dist: [200, 320], health: 40, fireRate: 1.5, ai: { behavior: 'full', turnSpeed: 1.2, patrolSpeed: 25, pursueSpeed: 40, attackSpeed: 30, pursueRange: 400, attackRange: 180, patrolRadius: 150 } },
    ],
  },
  {
    name: 'WAVE 4 — ACES',
    enemies: [
      { dist: [200, 400], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [200, 400], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [250, 450], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [250, 450], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
      { dist: [300, 500], health: 50, fireRate: 0.9, ai: { behavior: 'full', turnSpeed: 1.8, patrolSpeed: 45, pursueSpeed: 65, attackSpeed: 50, pursueRange: 500, attackRange: 200, patrolRadius: 250 } },
    ],
  },
];

export class GameState {
  constructor() {
    this.player = new PlayerShip();
    this.enemies = [];
    this.lasers = new LaserManager();
    this.collisions = new CollisionSystem();

    this.state = 'PLAYING'; // 'PLAYING' | 'GAME_OVER'
    this.wave = 0;
    this.kills = 0;
    this.totalKills = 0;
    this.waveTotal = 0;

    // When false, VR controller fills player.input instead of keyboard
    this.useKeyboard = true;

    // Events array — renderer reads then clears each frame
    this.events = [];

    // Reusable vectors
    this._forward = new THREE.Vector3();
    this._spawnPos = new THREE.Vector3();

    this._waveTimer = null;

    this._spawnWave(0);
  }

  update(dt) {
    if (this.state === 'PLAYING') {
      this._updatePlaying(dt);
    } else if (this.state === 'GAME_OVER') {
      this._updateGameOver(dt);
    }
  }

  _updatePlaying(dt) {
    if (this.useKeyboard) this.player.readKeyboard();

    // Player
    this.player.update(dt);

    // Player fire
    if (this.player.canFire()) {
      const pos = this.player.getNextCannonWorld();
      this._forward.set(0, 0, -1).applyQuaternion(this.player.quaternion);
      this.lasers.fire(pos, this._forward, 'player');
    }

    // Enemies
    for (const enemy of this.enemies) {
      enemy.update(dt);
      if (enemy.canFire()) {
        const pos = enemy.getNextCannonWorld();
        this._forward.set(0, 0, -1).applyQuaternion(enemy.quaternion);
        this.lasers.fire(pos, this._forward, 'enemy');
      }
    }

    // Lasers
    this.lasers.update(dt);

    // Collisions: player bolts vs enemies
    const playerBolts = this.lasers.bolts.filter(b => b.active && b.owner === 'player');
    const enemyHits = this.collisions.checkBoltsVsShips(playerBolts, this.enemies, dt);
    for (const { bolt, ship } of enemyHits) {
      this.lasers.deactivate(bolt);
      ship.takeDamage(LASER_DAMAGE);
      this.events.push({ type: 'enemy_hit', position: ship.getPosition().clone() });
      if (!ship.alive) {
        this.events.push({ type: 'enemy_killed', position: ship.getPosition().clone(), enemy: ship });
        ship.kill();
        this.kills++;
        this.totalKills++;
      }
    }

    // Check wave clear
    if (this.kills >= this.waveTotal) {
      const nextWave = this.wave + 1;
      if (!this._waveTimer) {
        this.events.push({ type: 'wave_clear', wave: this.wave });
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
      this.events.push({ type: 'player_hit' });
    }

    // Check player death
    if (!this.player.alive) {
      this.events.push({ type: 'player_killed', position: this.player.getPosition().clone() });
      this.state = 'GAME_OVER';
      this.events.push({ type: 'game_over', kills: this.totalKills });
    }
  }

  _updateGameOver(dt) {
    this.lasers.update(dt);
    for (const enemy of this.enemies) enemy.update(dt);
  }

  _spawnWave(index) {
    // Push removal events for old enemies
    for (const e of this.enemies) {
      this.events.push({ type: 'enemy_removed', enemy: e });
    }
    this.enemies.length = 0;

    const wave = WAVES[index % WAVES.length];
    this.wave = index;
    this.kills = 0;
    this.waveTotal = wave.enemies.length;

    this.events.push({ type: 'wave_start', name: wave.name, wave: index });

    for (const def of wave.enemies) {
      const enemy = new EnemyShip();
      enemy.maxHealth = def.health;
      enemy.health = def.health;
      if (def.fireRate) enemy.fireRate = def.fireRate;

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
      this.events.push({ type: 'enemy_spawned', enemy });
    }
  }

  restart() {
    this.player.reset();
    this.lasers.reset();
    this.totalKills = 0;
    this.state = 'PLAYING';
    if (this._waveTimer) { clearTimeout(this._waveTimer); this._waveTimer = null; }

    // Push removal events for old enemies
    for (const e of this.enemies) {
      this.events.push({ type: 'enemy_removed', enemy: e });
    }
    this.enemies.length = 0;

    this.events.push({ type: 'restart' });
    this._spawnWave(0);
  }
}
