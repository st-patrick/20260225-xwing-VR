import * as THREE from 'three';

const MAX_EXPLOSIONS = 20;
const PARTICLES_PER = 40;
const EXPLOSION_DURATION = 0.8;

export class ExplosionPool {
  constructor(scene) {
    this.scene = scene;
    this.explosions = [];

    // Shared geometry and material
    this._positions = new Float32Array(PARTICLES_PER * 3);
    this._colors = new Float32Array(PARTICLES_PER * 3);
    this._sizes = new Float32Array(PARTICLES_PER);
  }

  spawn(position) {
    if (this.explosions.length >= MAX_EXPLOSIONS) {
      // Remove oldest
      const old = this.explosions.shift();
      this.scene.remove(old.points);
      old.points.geometry.dispose();
    }

    const positions = new Float32Array(PARTICLES_PER * 3);
    const velocities = [];
    const colors = new Float32Array(PARTICLES_PER * 3);
    const sizes = new Float32Array(PARTICLES_PER);

    for (let i = 0; i < PARTICLES_PER; i++) {
      positions[i * 3] = position.x;
      positions[i * 3 + 1] = position.y;
      positions[i * 3 + 2] = position.z;

      // Random velocity (sphere burst)
      const speed = 20 + Math.random() * 60;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      velocities.push(new THREE.Vector3(
        speed * Math.sin(phi) * Math.cos(theta),
        speed * Math.sin(phi) * Math.sin(theta),
        speed * Math.cos(phi)
      ));

      // Orange/yellow/red colors
      const r = 0.8 + Math.random() * 0.2;
      const g = 0.2 + Math.random() * 0.5;
      const b = Math.random() * 0.1;
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;

      sizes[i] = 1 + Math.random() * 3;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 3,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geom, mat);
    this.scene.add(points);

    this.explosions.push({
      points,
      velocities,
      age: 0,
      duration: EXPLOSION_DURATION,
    });
  }

  update(dt) {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const exp = this.explosions[i];
      exp.age += dt;

      if (exp.age >= exp.duration) {
        this.scene.remove(exp.points);
        exp.points.geometry.dispose();
        this.explosions.splice(i, 1);
        continue;
      }

      // Update particle positions
      const posAttr = exp.points.geometry.getAttribute('position');
      const arr = posAttr.array;

      for (let p = 0; p < PARTICLES_PER; p++) {
        arr[p * 3] += exp.velocities[p].x * dt;
        arr[p * 3 + 1] += exp.velocities[p].y * dt;
        arr[p * 3 + 2] += exp.velocities[p].z * dt;
      }
      posAttr.needsUpdate = true;

      // Fade out
      const t = exp.age / exp.duration;
      exp.points.material.opacity = 1 - t;
      exp.points.material.size = 3 * (1 - t * 0.5);
    }
  }

  reset() {
    for (const exp of this.explosions) {
      this.scene.remove(exp.points);
      exp.points.geometry.dispose();
    }
    this.explosions.length = 0;
  }
}
