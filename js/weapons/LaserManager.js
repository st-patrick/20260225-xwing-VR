import * as THREE from 'three';

const MAX_BOLTS = 200;
const BOLT_SPEED = 400;
const BOLT_LIFETIME = 3;

function createBoltData() {
  return {
    active: false,
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    age: 0,
    owner: null, // 'player' or 'enemy'
    boundingRadius: 1.5,
  };
}

export { MAX_BOLTS, BOLT_SPEED, BOLT_LIFETIME };

export class LaserManager {
  constructor() {
    this.bolts = [];
    for (let i = 0; i < MAX_BOLTS * 2; i++) {
      this.bolts.push(createBoltData());
    }
  }

  fire(position, direction, owner) {
    for (const bolt of this.bolts) {
      if (!bolt.active) {
        bolt.active = true;
        bolt.position.copy(position);
        bolt.velocity.copy(direction).normalize().multiplyScalar(BOLT_SPEED);
        bolt.age = 0;
        bolt.owner = owner;
        return bolt;
      }
    }
    return null;
  }

  update(dt) {
    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.age += dt;
      if (bolt.age >= BOLT_LIFETIME) {
        bolt.active = false;
        continue;
      }
      bolt.position.addScaledVector(bolt.velocity, dt);
    }
  }

  deactivate(bolt) {
    bolt.active = false;
  }

  reset() {
    for (const bolt of this.bolts) {
      bolt.active = false;
    }
  }
}
