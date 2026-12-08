import type { Vec3 } from './types';
import { bField, type FieldParams } from './field';

// Boris pusher for E = 0. Mutates positions/velocities arrays in place.
// q_over_m is the (signed) charge-to-mass ratio for this particle.
const Bvec: Vec3 = [0, 0, 0];

export function borisStep(
  positions: Float32Array,
  velocities: Float32Array,
  i: number,
  q_over_m: number,
  dt: number,
  field: FieldParams,
): void {
  const ix = 3 * i;
  const x = positions[ix];
  const y = positions[ix + 1];
  const z = positions[ix + 2];
  bField(x, y, z, field, Bvec);

  // t = (q/m) * dt/2 * B
  const tx = q_over_m * 0.5 * dt * Bvec[0];
  const ty = q_over_m * 0.5 * dt * Bvec[1];
  const tz = q_over_m * 0.5 * dt * Bvec[2];
  const t2 = tx * tx + ty * ty + tz * tz;
  const sFactor = 2 / (1 + t2);
  const sx = sFactor * tx;
  const sy = sFactor * ty;
  const sz = sFactor * tz;

  const vx = velocities[ix];
  const vy = velocities[ix + 1];
  const vz = velocities[ix + 2];

  // v' = v + v × t
  const vpx = vx + (vy * tz - vz * ty);
  const vpy = vy + (vz * tx - vx * tz);
  const vpz = vz + (vx * ty - vy * tx);

  // v_new = v + v' × s
  const vnx = vx + (vpy * sz - vpz * sy);
  const vny = vy + (vpz * sx - vpx * sz);
  const vnz = vz + (vpx * sy - vpy * sx);

  velocities[ix] = vnx;
  velocities[ix + 1] = vny;
  velocities[ix + 2] = vnz;

  positions[ix] = x + vnx * dt;
  positions[ix + 1] = y + vny * dt;
  positions[ix + 2] = z + vnz * dt;
}
