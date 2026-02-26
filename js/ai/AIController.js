import * as THREE from 'three';

const _toTarget = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _cross = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _axis = new THREE.Vector3();

/**
 * @param {object} opts
 * @param {number} opts.turnSpeed    - rad/s steering rate (default 2.0)
 * @param {number} opts.patrolSpeed  - speed while patrolling
 * @param {number} opts.pursueSpeed  - speed while pursuing
 * @param {number} opts.attackSpeed  - speed while attacking
 * @param {number} opts.pursueRange  - distance to start chasing
 * @param {number} opts.attackRange  - distance to start shooting
 * @param {number} opts.patrolRadius - how far patrol points spawn from player
 * @param {string} opts.behavior     - 'patrol_only' | 'no_attack' | 'full'
 */
export class AIController {
  constructor(enemyShip, playerShip, opts = {}) {
    this.ship = enemyShip;
    this.player = playerShip;
    this.state = 'patrol';

    this.turnSpeed = opts.turnSpeed ?? 2.0;
    this.patrolSpeed = opts.patrolSpeed ?? 50;
    this.pursueSpeed = opts.pursueSpeed ?? 70;
    this.attackSpeed = opts.attackSpeed ?? 55;
    this.pursueRange = opts.pursueRange ?? 500;
    this.attackRange = opts.attackRange ?? 200;
    this.patrolRadius = opts.patrolRadius ?? 400;
    this.behavior = opts.behavior ?? 'full'; // 'patrol_only' | 'no_attack' | 'full'

    this.patrolTarget = new THREE.Vector3();
    this._pickPatrolTarget();
  }

  _pickPatrolTarget() {
    const angle = Math.random() * Math.PI * 2;
    const angle2 = Math.acos(2 * Math.random() - 1);
    const r = 50 + Math.random() * this.patrolRadius;
    this.patrolTarget.set(
      this.player.getPosition().x + r * Math.sin(angle2) * Math.cos(angle),
      this.player.getPosition().y + r * Math.sin(angle2) * Math.sin(angle),
      this.player.getPosition().z + r * Math.cos(angle2)
    );
  }

  update(dt) {
    if (!this.ship.alive || !this.player.alive) return;

    const dist = this.ship.getPosition().distanceTo(this.player.getPosition());

    // State transitions based on behavior mode
    if (this.behavior === 'patrol_only') {
      this.state = 'patrol';
    } else if (this.behavior === 'no_attack') {
      this.state = dist < this.pursueRange ? 'pursue' : 'patrol';
    } else {
      if (dist < this.attackRange) {
        this.state = 'attack';
      } else if (dist < this.pursueRange) {
        this.state = 'pursue';
      } else {
        this.state = 'patrol';
      }
    }

    let target;
    switch (this.state) {
      case 'patrol':
        target = this.patrolTarget;
        this.ship.speed = this.patrolSpeed;
        if (this.ship.getPosition().distanceTo(this.patrolTarget) < 30) {
          this._pickPatrolTarget();
        }
        break;
      case 'pursue':
        target = this.player.getPosition();
        this.ship.speed = this.pursueSpeed;
        break;
      case 'attack':
        target = this.player.getPosition();
        this.ship.speed = this.attackSpeed;
        break;
    }

    this._steerToward(target, dt);
  }

  _steerToward(target, dt) {
    _toTarget.subVectors(target, this.ship.getPosition()).normalize();
    _forward.set(0, 0, -1).applyQuaternion(this.ship.mesh.quaternion);
    _cross.crossVectors(_forward, _toTarget);
    const sinAngle = _cross.length();

    if (sinAngle > 0.001) {
      _axis.copy(_cross).normalize();
      const angle = Math.min(this.turnSpeed * dt, Math.asin(Math.min(sinAngle, 1)));
      _quat.setFromAxisAngle(_axis, angle);
      this.ship.mesh.quaternion.premultiply(_quat);
      this.ship.mesh.quaternion.normalize();
    }
  }
}
