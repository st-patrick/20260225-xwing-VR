import * as THREE from 'three';
import { Ship } from './Ship.js';
import { createTIEFighterGeometry, TIE_CANNON_OFFSETS } from '../utils/ShipGeometry.js';

export class EnemyShip extends Ship {
  constructor(scene) {
    const mesh = createTIEFighterGeometry();
    super(mesh, { maxHealth: 40, speed: 60, boundingRadius: 7 });

    scene.add(this.mesh);

    this.fireCooldown = 0;
    this.fireRate = 0.8 + Math.random() * 0.6; // randomized cadence
    this.cannonIndex = 0;

    // AI reference (set externally)
    this.ai = null;
  }

  get cannonOffsets() {
    return TIE_CANNON_OFFSETS;
  }

  update(dt) {
    if (!this.alive) return;

    // AI drives the ship's movement
    if (this.ai) {
      this.ai.update(dt);
    }

    // Move forward at current speed
    this.velocity.copy(this.getForward()).multiplyScalar(this.speed);
    this.mesh.position.addScaledVector(this.velocity, dt);

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
  }

  canFire() {
    return this.alive && this.fireCooldown <= 0 && this.ai && this.ai.state === 'attack';
  }

  getNextCannonWorld() {
    const offset = TIE_CANNON_OFFSETS[this.cannonIndex];
    this.cannonIndex = (this.cannonIndex + 1) % TIE_CANNON_OFFSETS.length;
    this.fireCooldown = this.fireRate;
    const world = offset.clone().applyQuaternion(this.mesh.quaternion).add(this.mesh.position);
    return world;
  }

  spawnAt(position) {
    this.mesh.position.copy(position);
    this.mesh.quaternion.identity();
    this.health = this.maxHealth;
    this.alive = true;
    this.mesh.visible = true;
    this.fireCooldown = Math.random() * 2;
  }

  kill() {
    this.alive = false;
    this.mesh.visible = false;
  }
}
