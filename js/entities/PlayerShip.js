import * as THREE from 'three';
import { Ship } from './Ship.js';
import { createXWingGeometry, XWING_CANNON_OFFSETS } from '../utils/ShipGeometry.js';
import { isDown } from '../input.js';

const PITCH_RATE = 2.0;   // rad/s
const YAW_RATE = 1.5;
const ROLL_RATE = 2.5;
const SMOOTHING = 8;       // Higher = snappier response
const MIN_SPEED = 0;
const MAX_SPEED = 160;
const THROTTLE_RATE = 80;  // units/s of speed change

export class PlayerShip extends Ship {
  constructor(scene) {
    const mesh = createXWingGeometry();
    super(mesh, { maxHealth: 100, speed: 80, boundingRadius: 5 });

    scene.add(this.mesh);

    this.currentSpeed = 80;
    this.targetPitch = 0;
    this.targetYaw = 0;
    this.targetRoll = 0;
    this.currentPitch = 0;
    this.currentYaw = 0;
    this.currentRoll = 0;

    // Fire state
    this.fireCooldown = 0;
    this.fireRate = 0.15; // seconds between shots
    this.cannonIndex = 0; // cycles through 4 cannons

    // Reusable objects
    this._euler = new THREE.Euler();
    this._quat = new THREE.Quaternion();
  }

  get cannonOffsets() {
    return XWING_CANNON_OFFSETS;
  }

  update(dt) {
    if (!this.alive) return;

    // Read inputs
    this.targetPitch = 0;
    this.targetYaw = 0;
    this.targetRoll = 0;

    if (isDown('KeyW')) this.targetPitch = -PITCH_RATE;
    if (isDown('KeyS')) this.targetPitch = PITCH_RATE;
    if (isDown('KeyA')) this.targetYaw = YAW_RATE;
    if (isDown('KeyD')) this.targetYaw = -YAW_RATE;
    if (isDown('KeyQ')) this.targetRoll = ROLL_RATE;
    if (isDown('KeyE')) this.targetRoll = -ROLL_RATE;

    // Throttle
    if (isDown('ShiftLeft') || isDown('ShiftRight')) {
      this.currentSpeed = Math.min(MAX_SPEED, this.currentSpeed + THROTTLE_RATE * dt);
    }
    if (isDown('ControlLeft') || isDown('ControlRight')) {
      this.currentSpeed = Math.max(MIN_SPEED, this.currentSpeed - THROTTLE_RATE * dt);
    }

    // Frame-rate-independent smoothing: 1 - exp(-k * dt)
    const t = 1 - Math.exp(-SMOOTHING * dt);
    this.currentPitch += (this.targetPitch - this.currentPitch) * t;
    this.currentYaw += (this.targetYaw - this.currentYaw) * t;
    this.currentRoll += (this.targetRoll - this.currentRoll) * t;

    // Apply rotation in local space
    this._euler.set(this.currentPitch * dt, this.currentYaw * dt, this.currentRoll * dt, 'YXZ');
    this._quat.setFromEuler(this._euler);
    this.mesh.quaternion.multiply(this._quat);
    this.mesh.quaternion.normalize();

    // Move forward
    this.velocity.copy(this.getForward()).multiplyScalar(this.currentSpeed);
    this.mesh.position.addScaledVector(this.velocity, dt);

    // Fire cooldown
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
  }

  canFire() {
    return this.alive && isDown('Space') && this.fireCooldown <= 0;
  }

  getNextCannonWorld() {
    const offset = XWING_CANNON_OFFSETS[this.cannonIndex];
    this.cannonIndex = (this.cannonIndex + 1) % XWING_CANNON_OFFSETS.length;
    this.fireCooldown = this.fireRate;
    // Transform local offset to world
    const world = offset.clone().applyQuaternion(this.mesh.quaternion).add(this.mesh.position);
    return world;
  }

  reset() {
    super.reset();
    this.currentSpeed = 80;
    this.currentPitch = 0;
    this.currentYaw = 0;
    this.currentRoll = 0;
    this.fireCooldown = 0;
    this.cannonIndex = 0;
  }
}
