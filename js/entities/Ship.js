import * as THREE from 'three';

export class Ship {
  constructor(mesh, { maxHealth = 100, speed = 80, boundingRadius = 5 } = {}) {
    this.mesh = mesh;
    this.maxHealth = maxHealth;
    this.health = maxHealth;
    this.speed = speed;
    this.boundingRadius = boundingRadius;
    this.alive = true;

    // Velocity in world space
    this.velocity = new THREE.Vector3();

    // Reusable vectors
    this._forward = new THREE.Vector3();
  }

  getForward() {
    this._forward.set(0, 0, -1);
    this._forward.applyQuaternion(this.mesh.quaternion);
    return this._forward;
  }

  getPosition() {
    return this.mesh.position;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.health -= amount;
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
  }

  reset() {
    this.health = this.maxHealth;
    this.alive = true;
    this.velocity.set(0, 0, 0);
    this.mesh.position.set(0, 0, 0);
    this.mesh.quaternion.identity();
  }
}
