import * as THREE from 'three';

export class Ship {
  constructor(mesh, { maxHealth = 100, speed = 80, boundingRadius = 5 } = {}) {
    this.mesh = mesh;
    this.maxHealth = maxHealth;
    this.health = maxHealth;
    this.speed = speed;
    this.boundingRadius = boundingRadius;
    this.alive = true;

    // Authoritative state (decoupled from mesh)
    this.position = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();

    // Velocity in world space
    this.velocity = new THREE.Vector3();

    // Reusable vectors
    this._forward = new THREE.Vector3();
  }

  getForward() {
    this._forward.set(0, 0, -1);
    this._forward.applyQuaternion(this.quaternion);
    return this._forward;
  }

  getPosition() {
    return this.position;
  }

  syncMesh() {
    if (this.mesh) {
      this.mesh.position.copy(this.position);
      this.mesh.quaternion.copy(this.quaternion);
    }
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
    this.position.set(0, 0, 0);
    this.quaternion.identity();
    this.syncMesh();
  }
}
