import type { SimParams, SimState } from './types';
import { TWO_PI, toroidalToCartesian, cartesianToToroidal } from './geometry';
import { borisStep } from './pusher';
import type { FieldParams } from './field';

const DEFAULT_TRAIL_LENGTH = 80;

export class Simulation {
  params: SimParams;
  state: SimState;
  private trailSubstepCounter = 0;

  constructor(params: SimParams) {
    this.params = { ...params };
    this.state = this.allocate(this.params.N);
    this.seedAll();
  }

  private allocate(N: number): SimState {
    const trailLength = DEFAULT_TRAIL_LENGTH;
    return {
      N,
      aliveCount: N,
      positions: new Float32Array(3 * N),
      velocities: new Float32Array(3 * N),
      charges: new Int8Array(N),
      alive: new Uint8Array(N),
      trailPositions: new Float32Array(3 * N * trailLength),
      trailLength,
    };
  }

  // Sample a fresh position+velocity for slot i, mark it alive.
  private seedSlot(i: number): void {
    const { L, R, vThermal, geometry } = this.params;
    const { positions, velocities, charges, alive, trailPositions, trailLength } = this.state;
    const ix = 3 * i;

    let px: number, py: number, pz: number;
    if (geometry === 'cylinder') {
      const Lz = TWO_PI * L;
      const alpha = Math.random() * TWO_PI;
      const rho = R * Math.sqrt(Math.random());
      px = rho * Math.cos(alpha);
      py = rho * Math.sin(alpha);
      pz = (Math.random() - 0.5) * Lz;
    } else {
      const phi = Math.random() * TWO_PI;
      const theta = Math.random() * TWO_PI;
      const r = R * Math.sqrt(Math.random());
      const p = toroidalToCartesian({ r, theta, phi }, L);
      px = p[0]; py = p[1]; pz = p[2];
    }
    positions[ix] = px;
    positions[ix + 1] = py;
    positions[ix + 2] = pz;

    const dir = randomUnitVector();
    velocities[ix] = vThermal * dir[0];
    velocities[ix + 1] = vThermal * dir[1];
    velocities[ix + 2] = vThermal * dir[2];

    charges[i] = i % 2 === 0 ? 1 : -1;
    alive[i] = 1;

    for (let k = 0; k < trailLength; k++) {
      const tIdx = (i * trailLength + k) * 3;
      trailPositions[tIdx] = px;
      trailPositions[tIdx + 1] = py;
      trailPositions[tIdx + 2] = pz;
    }
  }

  private seedAll(): void {
    for (let i = 0; i < this.params.N; i++) this.seedSlot(i);
    this.state.aliveCount = this.params.N;
  }

  // Replace all particles with fresh ones.
  reset(): void {
    if (this.state.N !== this.params.N) {
      this.state = this.allocate(this.params.N);
    }
    this.seedAll();
  }

  // Re-seed only the dead slots so alive count returns to N (without disturbing alive particles).
  respawnDead(): void {
    if (this.state.N !== this.params.N) {
      this.state = this.allocate(this.params.N);
      this.seedAll();
      return;
    }
    const { alive, N } = this.state;
    for (let i = 0; i < N; i++) {
      if (!alive[i]) this.seedSlot(i);
    }
    this.state.aliveCount = N;
  }

  // Re-seed all alive particles inside the new geometry while keeping count.
  onGeometryChanged(): void {
    // Cleanest: full reset (positions sampled from the new domain).
    this.reset();
  }

  // Step n substeps. Trail samples are recorded every `params.substeps` substeps
  // so trail resolution stays constant in simulation-time regardless of speed.
  step(n: number): void {
    if (n <= 0) return;
    const { dt, L, R, B0, q, geometry, substeps } = this.params;
    const field: FieldParams = { L, B0, q, geometry };
    const { N, positions, velocities, charges, alive } = this.state;
    const Rsq = R * R;
    const Lz = TWO_PI * L;
    const halfLz = Lz / 2;
    const trailEvery = Math.max(1, substeps);

    for (let s = 0; s < n; s++) {
      for (let i = 0; i < N; i++) {
        if (!alive[i]) continue;
        borisStep(positions, velocities, i, charges[i], dt, field);

        const ix = 3 * i;
        const x = positions[ix];
        const y = positions[ix + 1];
        const z = positions[ix + 2];

        if (geometry === 'cylinder') {
          if (x * x + y * y > Rsq * 1.02 || z > halfLz || z < -halfLz) {
            alive[i] = 0;
          }
        } else {
          const tc = cartesianToToroidal(x, y, z, L);
          if (tc.r * tc.r > Rsq * 1.02) {
            alive[i] = 0;
          }
        }
      }

      this.trailSubstepCounter++;
      if (this.trailSubstepCounter >= trailEvery) {
        this.trailSubstepCounter = 0;
        this.recordTrails();
      }
    }

    let count = 0;
    for (let i = 0; i < N; i++) if (alive[i]) count++;
    this.state.aliveCount = count;
  }

  private recordTrails(): void {
    const { N, positions, alive, trailPositions, trailLength } = this.state;
    for (let i = 0; i < N; i++) {
      if (!alive[i]) continue;
      const base = i * trailLength * 3;
      trailPositions.copyWithin(base, base + 3, base + trailLength * 3);
      const newest = base + (trailLength - 1) * 3;
      const ix = 3 * i;
      trailPositions[newest] = positions[ix];
      trailPositions[newest + 1] = positions[ix + 1];
      trailPositions[newest + 2] = positions[ix + 2];
    }
  }
}

function randomUnitVector(): [number, number, number] {
  let x1: number, x2: number, s: number;
  do {
    x1 = 2 * Math.random() - 1;
    x2 = 2 * Math.random() - 1;
    s = x1 * x1 + x2 * x2;
  } while (s >= 1 || s === 0);
  const f = 2 * Math.sqrt(1 - s);
  return [x1 * f, x2 * f, 1 - 2 * s];
}
