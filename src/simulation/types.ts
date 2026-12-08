export type Vec3 = [number, number, number];

export interface ToroidalCoords {
  r: number;     // minor radius (distance from magnetic axis), [0, R]
  theta: number; // poloidal angle, [0, 2π)
  phi: number;   // toroidal angle, [0, 2π)
}

export type Geometry = 'torus' | 'cylinder';

export interface SimParams {
  L: number;        // torus major radius; for cylinder, sets length Lz = 2π·L
  R: number;        // minor (cross-section) radius
  B0: number;       // field strength scale
  q: number;        // uniform safety factor; 0 = no poloidal twist
  N: number;        // target number of particles
  dt: number;       // integrator timestep
  substeps: number; // base substeps per animation frame at 1× speed
  vThermal: number; // characteristic particle speed
  geometry: Geometry;
}

export interface SimState {
  N: number;                // slot capacity
  aliveCount: number;       // current number of alive particles
  positions: Float32Array;  // length 3N
  velocities: Float32Array; // length 3N
  charges: Int8Array;       // length N, +1 or -1
  alive: Uint8Array;        // length N, 1 = alive, 0 = dead
  // Trails laid out as: for particle i, slot k (k=0 oldest .. trailLength-1 newest):
  //   trailPositions[(i * trailLength + k) * 3 + axis]
  trailPositions: Float32Array;
  trailLength: number;
}
