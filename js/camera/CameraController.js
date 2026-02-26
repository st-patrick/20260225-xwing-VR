import * as THREE from 'three';
import { justPressed } from '../input.js';

const CHASE_DISTANCE = 20;
const CHASE_HEIGHT = 6;
const CHASE_SMOOTHING = 5;

const COCKPIT_OFFSET = new THREE.Vector3(0, 1.2, -2.5);

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'chase'; // 'chase' | 'cockpit'

    // Smooth chase cam state
    this._idealPos = new THREE.Vector3();

    this._up = new THREE.Vector3();
    this._forward = new THREE.Vector3();

    // For quaternion-based chase cam (preserves roll)
    this._idealQuat = new THREE.Quaternion();
    this._chaseOffset = new THREE.Vector3(0, CHASE_HEIGHT, CHASE_DISTANCE);
    this._lookOffset = new THREE.Vector3(0, 0, -10);
    this._mat4 = new THREE.Matrix4();
  }

  update(dt, playerShip) {
    if (justPressed('KeyC')) {
      this.mode = this.mode === 'chase' ? 'cockpit' : 'chase';
      document.getElementById('camera-mode').textContent =
        `CAM: ${this.mode === 'chase' ? 'CHASE' : 'COCKPIT'}`;
    }

    if (this.mode === 'cockpit') {
      this._updateCockpit(playerShip);
    } else {
      this._updateChase(dt, playerShip);
    }
  }

  _updateCockpit(ship) {
    const worldOffset = COCKPIT_OFFSET.clone()
      .applyQuaternion(ship.mesh.quaternion)
      .add(ship.mesh.position);
    this.camera.position.copy(worldOffset);
    this.camera.quaternion.copy(ship.mesh.quaternion);
  }

  _updateChase(dt, ship) {
    // Ideal position: offset in ship's local space (behind + above)
    this._idealPos.copy(this._chaseOffset)
      .applyQuaternion(ship.mesh.quaternion)
      .add(ship.mesh.position);

    // Ideal orientation: look from ideal pos toward a point ahead of the ship
    // Build a quaternion that matches the ship's orientation (including roll)
    // but from the chase position
    this._forward.copy(this._lookOffset)
      .applyQuaternion(ship.mesh.quaternion)
      .add(ship.mesh.position);

    // Use ship's up vector so roll is preserved
    this._up.set(0, 1, 0).applyQuaternion(ship.mesh.quaternion);
    this._mat4.lookAt(this._idealPos, this._forward, this._up);
    this._idealQuat.setFromRotationMatrix(this._mat4);

    // Smooth follow
    const t = 1 - Math.exp(-CHASE_SMOOTHING * dt);
    this.camera.position.lerp(this._idealPos, t);
    this.camera.quaternion.slerp(this._idealQuat, t);
  }

  snapTo(ship) {
    this._idealPos.copy(this._chaseOffset)
      .applyQuaternion(ship.mesh.quaternion)
      .add(ship.mesh.position);
    this.camera.position.copy(this._idealPos);

    this._forward.copy(this._lookOffset)
      .applyQuaternion(ship.mesh.quaternion)
      .add(ship.mesh.position);
    this._up.set(0, 1, 0).applyQuaternion(ship.mesh.quaternion);
    this._mat4.lookAt(this._idealPos, this._forward, this._up);
    this.camera.quaternion.setFromRotationMatrix(this._mat4);
  }
}
