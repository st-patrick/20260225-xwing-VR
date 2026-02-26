import * as THREE from 'three';

const _diff = new THREE.Vector3();
const _boltDir = new THREE.Vector3();
const _toShip = new THREE.Vector3();

export class CollisionSystem {
  constructor() {
    this.hits = [];
  }

  /**
   * Check bolts against ships using swept-sphere test.
   * Prevents fast bolts from tunneling through targets.
   */
  checkBoltsVsShips(bolts, ships, dt = 0.016) {
    this.hits.length = 0;

    for (const bolt of bolts) {
      if (!bolt.active) continue;

      for (const ship of ships) {
        if (!ship.alive) continue;

        const minDist = bolt.boundingRadius + ship.boundingRadius;

        // Standard point check
        _diff.subVectors(bolt.position, ship.getPosition());
        const dist = _diff.length();

        if (dist < minDist) {
          this.hits.push({ bolt, ship });
          break;
        }

        // Swept check: was the bolt closer at any point this frame?
        // Project ship center onto bolt's travel line segment
        const speed = bolt.velocity.length();
        const travel = speed * dt;
        if (travel > minDist * 0.5) {
          _boltDir.copy(bolt.velocity).normalize();
          // Vector from bolt's previous position to ship
          // bolt moved forward by velocity*dt this frame, so prev pos = pos - velocity*dt
          _toShip.copy(ship.getPosition())
            .sub(bolt.position)
            .addScaledVector(bolt.velocity, dt); // prev = current - vel*dt, so toShip from prev = ship - (pos - vel*dt)

          const proj = _toShip.dot(_boltDir);
          if (proj > 0 && proj < travel) {
            // Closest point on segment to ship
            const perpDistSq = _toShip.lengthSq() - proj * proj;
            if (perpDistSq < minDist * minDist) {
              this.hits.push({ bolt, ship });
              break;
            }
          }
        }
      }
    }

    return this.hits;
  }
}
