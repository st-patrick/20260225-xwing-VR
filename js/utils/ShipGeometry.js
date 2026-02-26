import * as THREE from 'three';

export function createXWingGeometry() {
  const group = new THREE.Group();

  // Fuselage - long narrow body
  const fuselage = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.0, 6),
    new THREE.MeshStandardMaterial({ color: 0xcccccc })
  );
  group.add(fuselage);

  // Nose cone
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 2.5, 4),
    new THREE.MeshStandardMaterial({ color: 0xdddddd })
  );
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -4.2;
  group.add(nose);

  // Engine block (rear)
  const engine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.7, 2, 8),
    new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  engine.rotation.x = Math.PI / 2;
  engine.position.z = 3.5;
  group.add(engine);

  // Engine glow
  const engineGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 8),
    new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.8 })
  );
  engineGlow.position.z = 4.5;
  group.add(engineGlow);

  // S-foils (4 wings in X configuration)
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xbbbbbb });
  const wingGeom = new THREE.BoxGeometry(8, 0.15, 2.5);

  // Top-right wing
  const wingTR = new THREE.Mesh(wingGeom, wingMat);
  wingTR.position.set(4.2, 0.6, 0);
  wingTR.rotation.z = 0.12;
  group.add(wingTR);

  // Top-left wing
  const wingTL = new THREE.Mesh(wingGeom, wingMat);
  wingTL.position.set(-4.2, 0.6, 0);
  wingTL.rotation.z = -0.12;
  group.add(wingTL);

  // Bottom-right wing
  const wingBR = new THREE.Mesh(wingGeom, wingMat);
  wingBR.position.set(4.2, -0.6, 0);
  wingBR.rotation.z = -0.12;
  group.add(wingBR);

  // Bottom-left wing
  const wingBL = new THREE.Mesh(wingGeom, wingMat);
  wingBL.position.set(-4.2, -0.6, 0);
  wingBL.rotation.z = 0.12;
  group.add(wingBL);

  // Laser cannons on wing tips (4)
  const cannonMat = new THREE.MeshStandardMaterial({ color: 0x666666 });
  const cannonGeom = new THREE.CylinderGeometry(0.1, 0.1, 3, 6);
  const cannonPositions = [
    [8.2, 0.75, -0.5],
    [-8.2, 0.75, -0.5],
    [8.2, -0.75, -0.5],
    [-8.2, -0.75, -0.5],
  ];
  for (const [x, y, z] of cannonPositions) {
    const cannon = new THREE.Mesh(cannonGeom, cannonMat);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(x, y, z);
    group.add(cannon);
  }

  // Red accent stripes on wings
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xcc3333 });
  const stripeGeom = new THREE.BoxGeometry(7, 0.2, 0.3);
  for (const yOff of [0.6, -0.6]) {
    for (const xSign of [1, -1]) {
      const stripe = new THREE.Mesh(stripeGeom, stripeMat);
      stripe.position.set(xSign * 4.2, yOff + (yOff > 0 ? 0.1 : -0.1), -0.8);
      group.add(stripe);
    }
  }

  // Cockpit window
  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x334466, transparent: true, opacity: 0.6 })
  );
  cockpit.position.set(0, 0.55, -2);
  group.add(cockpit);

  return group;
}

// Laser cannon offsets in local space (for spawning bolts)
export const XWING_CANNON_OFFSETS = [
  new THREE.Vector3(8.2, 0.75, -2),
  new THREE.Vector3(-8.2, 0.75, -2),
  new THREE.Vector3(8.2, -0.75, -2),
  new THREE.Vector3(-8.2, -0.75, -2),
];

export function createTIEFighterGeometry() {
  const group = new THREE.Group();

  // Central ball cockpit — bright gray with emissive so it pops in darkness
  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x999999, emissive: 0x222222 })
  );
  group.add(cockpit);

  // Cockpit window — blueish glow
  const window_ = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6),
    new THREE.MeshStandardMaterial({ color: 0x446688, emissive: 0x112233, transparent: true, opacity: 0.7 })
  );
  window_.rotation.x = Math.PI / 2;
  window_.position.z = -0.5;
  group.add(window_);

  // Hex wing panels — lighter gray with emissive edge
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x888888, emissive: 0x1a1a1a, side: THREE.DoubleSide });
  const panelGeom = new THREE.CylinderGeometry(5, 5, 0.15, 6);

  // Left panel
  const panelL = new THREE.Mesh(panelGeom, panelMat);
  panelL.rotation.z = Math.PI / 2;
  panelL.position.x = -4;
  group.add(panelL);

  // Right panel
  const panelR = new THREE.Mesh(panelGeom, panelMat);
  panelR.rotation.z = Math.PI / 2;
  panelR.position.x = 4;
  group.add(panelR);

  // Panel struts (connecting cockpit to panels)
  const strutMat = new THREE.MeshStandardMaterial({ color: 0x999999, emissive: 0x111111 });
  const strutGeom = new THREE.CylinderGeometry(0.2, 0.2, 2.5, 6);

  const strutL = new THREE.Mesh(strutGeom, strutMat);
  strutL.rotation.z = Math.PI / 2;
  strutL.position.x = -2.7;
  group.add(strutL);

  const strutR = new THREE.Mesh(strutGeom, strutMat);
  strutR.rotation.z = Math.PI / 2;
  strutR.position.x = 2.7;
  group.add(strutR);

  // Panel frame lines (decorative rings on panels)
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x666666, emissive: 0x111111 });
  for (const xSign of [-1, 1]) {
    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(3.5, 0.1, 4, 6),
      frameMat
    );
    frame.rotation.y = Math.PI / 2;
    frame.position.x = xSign * 4;
    group.add(frame);
  }

  return group;
}

// TIE cannon offsets (below cockpit)
export const TIE_CANNON_OFFSETS = [
  new THREE.Vector3(0.5, -0.8, -1.5),
  new THREE.Vector3(-0.5, -0.8, -1.5),
];
