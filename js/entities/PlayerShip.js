import * as THREE from 'three';
import { Ship } from './Ship.js?v=11';
import { createXWingGeometry, XWING_CANNON_OFFSETS } from '../utils/ShipGeometry.js?v=11';
import { isDown } from '../input.js?v=11';

const PITCH_RATE = 2.0;   // rad/s
const YAW_RATE = 1.5;
const ROLL_RATE = 2.5;
const SMOOTHING = 8;       // Higher = snappier response
const MIN_SPEED = 0;
const MAX_SPEED = 160;
const THROTTLE_RATE = 80;  // units/s of speed change
const BRAKE_RATE = 280;    // units/s deceleration when braking

export class PlayerShip extends Ship {
  constructor() {
    const mesh = createXWingGeometry();
    super(mesh, { maxHealth: 100, speed: 80, boundingRadius: 5 });

    this.currentSpeed = 80;
    this.targetPitch = 0;
    this.targetYaw = 0;
    this.targetRoll = 0;
    this.currentPitch = 0;
    this.currentYaw = 0;
    this.currentRoll = 0;

    // Abstract input — written by readKeyboard() or VR controller polling
    this.input = { pitch: 0, yaw: 0, roll: 0, throttle: 0, brake: 0, fire: false };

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

  /** Fill this.input from keyboard state */
  readKeyboard() {
    const inp = this.input;
    inp.pitch = 0;
    inp.yaw = 0;
    inp.roll = 0;
    inp.throttle = 0;
    inp.brake = 0;
    inp.fire = false;

    if (isDown('KeyW')) inp.pitch = -1;
    if (isDown('KeyS')) inp.pitch = 1;
    if (isDown('KeyA')) inp.yaw = 1;
    if (isDown('KeyD')) inp.yaw = -1;
    if (isDown('KeyQ')) inp.roll = 1;
    if (isDown('KeyE')) inp.roll = -1;
    if (isDown('ShiftLeft') || isDown('ShiftRight')) inp.throttle = 1;
    if (isDown('ControlLeft') || isDown('ControlRight')) inp.throttle = -1;
    if (isDown('KeyX')) inp.brake = 1;
    if (isDown('Space')) inp.fire = true;
  }

  update(dt) {
    if (!this.alive) return;

    const inp = this.input;

    // Map normalized input (-1..1) to target angular rates
    this.targetPitch = inp.pitch * PITCH_RATE;
    this.targetYaw = inp.yaw * YAW_RATE;
    this.targetRoll = inp.roll * ROLL_RATE;

    // Throttle
    if (inp.throttle > 0) {
      this.currentSpeed = Math.min(MAX_SPEED, this.currentSpeed + THROTTLE_RATE * dt);
    } else if (inp.throttle < 0) {
      this.currentSpeed = Math.max(MIN_SPEED, this.currentSpeed - THROTTLE_RATE * dt);
    }
    if (inp.brake) {
      this.currentSpeed = Math.max(MIN_SPEED, this.currentSpeed - BRAKE_RATE * dt);
    }

    // Frame-rate-independent smoothing: 1 - exp(-k * dt)
    const t = 1 - Math.exp(-SMOOTHING * dt);
    this.currentPitch += (this.targetPitch - this.currentPitch) * t;
    this.currentYaw += (this.targetYaw - this.currentYaw) * t;
    this.currentRoll += (this.targetRoll - this.currentRoll) * t;

    // Apply rotation in local space
    this._euler.set(this.currentPitch * dt, this.currentYaw * dt, this.currentRoll * dt, 'YXZ');
    this._quat.setFromEuler(this._euler);
    this.quaternion.multiply(this._quat);
    this.quaternion.normalize();

    // Move forward
    this.velocity.copy(this.getForward()).multiplyScalar(this.currentSpeed);
    this.position.addScaledVector(this.velocity, dt);

    // Fire cooldown
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
  }

  canFire() {
    return this.alive && this.input.fire && this.fireCooldown <= 0;
  }

  getNextCannonWorld() {
    const offset = XWING_CANNON_OFFSETS[this.cannonIndex];
    this.cannonIndex = (this.cannonIndex + 1) % XWING_CANNON_OFFSETS.length;
    this.fireCooldown = this.fireRate;
    const world = offset.clone().applyQuaternion(this.quaternion).add(this.position);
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
    this.input.pitch = 0;
    this.input.yaw = 0;
    this.input.roll = 0;
    this.input.throttle = 0;
    this.input.brake = 0;
    this.input.fire = false;
  }
}
