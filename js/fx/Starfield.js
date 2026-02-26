import * as THREE from 'three';

export class Starfield {
  constructor(scene, count = 5000, radius = 2000) {
    this.radius = radius;

    // Star particles
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Random point in sphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = radius * (0.3 + 0.7 * Math.random());

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      // Slight color variation (white to blue-white)
      const brightness = 0.6 + Math.random() * 0.4;
      colors[i * 3] = brightness * (0.8 + Math.random() * 0.2);
      colors[i * 3 + 1] = brightness * (0.8 + Math.random() * 0.2);
      colors[i * 3 + 2] = brightness;

      sizes[i] = 1 + Math.random() * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.PointsMaterial({
      size: 2,
      vertexColors: true,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
    });

    this.points = new THREE.Points(geom, mat);
    scene.add(this.points);

    // Nebula sprites (colored fog patches)
    this._addNebulae(scene, radius);

    // Distant planet
    this.planet = this._createPlanet(scene);
  }

  _addNebulae(scene, radius) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.3)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);

    const nebulaColors = [0x4444aa, 0xaa4444, 0x44aa66, 0x8844aa, 0xaa6644];

    for (let i = 0; i < 8; i++) {
      const mat = new THREE.SpriteMaterial({
        map: texture,
        color: nebulaColors[i % nebulaColors.length],
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = radius * 0.6;
      sprite.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
      sprite.scale.setScalar(300 + Math.random() * 400);
      scene.add(sprite);
    }
  }

  _createPlanet(scene) {
    const group = new THREE.Group();

    // Planet body — procedural canvas texture for surface detail
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base color gradient (gas giant feel)
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#2a4a6b');
    grad.addColorStop(0.3, '#3b6d8f');
    grad.addColorStop(0.5, '#2e5577');
    grad.addColorStop(0.7, '#1d3f5e');
    grad.addColorStop(1, '#152e45');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Horizontal cloud bands
    for (let i = 0; i < 20; i++) {
      const y = Math.random() * size;
      const h = 2 + Math.random() * 8;
      ctx.fillStyle = `rgba(${150 + Math.random()*60}, ${180 + Math.random()*40}, ${200 + Math.random()*55}, ${0.08 + Math.random()*0.12})`;
      ctx.fillRect(0, y, size, h);
    }

    // Storm spots
    for (let i = 0; i < 3; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 8 + Math.random() * 15;
      const spotGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
      spotGrad.addColorStop(0, 'rgba(180, 200, 220, 0.2)');
      spotGrad.addColorStop(1, 'rgba(100, 140, 170, 0)');
      ctx.fillStyle = spotGrad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    const texture = new THREE.CanvasTexture(canvas);

    const planetMesh = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 32),
      new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.8,
        metalness: 0.1,
      })
    );
    group.add(planetMesh);

    // Atmosphere glow ring
    const atmosMesh = new THREE.Mesh(
      new THREE.SphereGeometry(310, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0x6699cc,
        transparent: true,
        opacity: 0.08,
        side: THREE.BackSide,
      })
    );
    group.add(atmosMesh);

    // Position far away so it's unreachable but clearly visible
    group.position.set(3000, 800, -4000);

    scene.add(group);
    return group;
  }

  // Keep starfield centered on the player so stars never run out
  // Planet stays at fixed world position (unreachable landmark)
  update(playerPosition) {
    this.points.position.copy(playerPosition);
  }
}
