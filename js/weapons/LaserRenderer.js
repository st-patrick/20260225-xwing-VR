import * as THREE from 'three';
import { MAX_BOLTS } from './LaserManager.js?v=11';

export class LaserRenderer {
  constructor(scene) {
    const geom = new THREE.BoxGeometry(0.2, 0.2, 2.5);

    // Player bolts (red)
    const playerMat = new THREE.MeshBasicMaterial({
      color: 0xff2200,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    this.playerMesh = new THREE.InstancedMesh(geom, playerMat, MAX_BOLTS);
    this.playerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.playerMesh.frustumCulled = false;
    scene.add(this.playerMesh);

    // Enemy bolts (green)
    const enemyMat = new THREE.MeshBasicMaterial({
      color: 0x00ff44,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    this.enemyMesh = new THREE.InstancedMesh(geom, enemyMat, MAX_BOLTS);
    this.enemyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.enemyMesh.frustumCulled = false;
    scene.add(this.enemyMesh);

    this._mat4 = new THREE.Matrix4();
    this._dummyQuat = new THREE.Quaternion();
    this._scale = new THREE.Vector3(1, 1, 1);
    this._zeroScale = new THREE.Vector3(0, 0, 0);
  }

  sync(bolts) {
    let playerIdx = 0;
    let enemyIdx = 0;

    for (const bolt of bolts) {
      if (!bolt.active) continue;

      this._dummyQuat.setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        bolt.velocity.clone().normalize()
      );
      this._mat4.compose(bolt.position, this._dummyQuat, this._scale);

      if (bolt.owner === 'player') {
        if (playerIdx < MAX_BOLTS) {
          this.playerMesh.setMatrixAt(playerIdx, this._mat4);
          playerIdx++;
        }
      } else {
        if (enemyIdx < MAX_BOLTS) {
          this.enemyMesh.setMatrixAt(enemyIdx, this._mat4);
          enemyIdx++;
        }
      }
    }

    // Hide unused instances
    const zeroMat = this._mat4.compose(
      new THREE.Vector3(0, -9999, 0),
      this._dummyQuat,
      this._zeroScale
    );
    for (let i = playerIdx; i < MAX_BOLTS; i++) {
      this.playerMesh.setMatrixAt(i, zeroMat);
    }
    for (let i = enemyIdx; i < MAX_BOLTS; i++) {
      this.enemyMesh.setMatrixAt(i, zeroMat);
    }

    this.playerMesh.instanceMatrix.needsUpdate = true;
    this.enemyMesh.instanceMatrix.needsUpdate = true;
    this.playerMesh.count = MAX_BOLTS;
    this.enemyMesh.count = MAX_BOLTS;
  }
}
