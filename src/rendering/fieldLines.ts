import type { Geometry } from '../simulation/types';
import { toroidalToCartesian, TWO_PI } from '../simulation/geometry';

export interface FieldLineSpec {
  L: number;
  B0: number;
  q: number;
  R: number;
  geometry: Geometry;
}

// Seed points on the φ=0 cross-section, given as (minor-radius fraction, angle).
// Inner circle (r/3): cardinal directions N/S/E/W.
// Outer circle (2r/3): diagonal directions NE/NW/SE/SW.
// The angle is the in-plane angle of the cross-section disk (0 = outboard/+X
// for the torus, +x for the cylinder; π/2 = "north").
const QUARTER = Math.PI / 2;
const SEEDS: Array<{ frac: number; angle: number }> = [
  // Inner ring — cardinals.
  { frac: 1 / 3, angle: 0 },          // E
  { frac: 1 / 3, angle: QUARTER },    // N
  { frac: 1 / 3, angle: 2 * QUARTER },// W
  { frac: 1 / 3, angle: 3 * QUARTER },// S
  // Outer ring — diagonals.
  { frac: 2 / 3, angle: QUARTER / 2 },         // NE
  { frac: 2 / 3, angle: QUARTER / 2 + QUARTER },     // NW
  { frac: 2 / 3, angle: QUARTER / 2 + 2 * QUARTER }, // SW
  { frac: 2 / 3, angle: QUARTER / 2 + 3 * QUARTER }, // SE
];

export const FIELD_LINE_COUNT = SEEDS.length;

// Trace helical field lines seeded from the φ=0 cross-section by integrating
// dx/ds ∝ B/|B|. Returns an array of polylines (flat [x,y,z, x,y,z, ...]),
// one per seed in SEEDS order so callers can map a stable color to each.
export function computeFieldLines(spec: FieldLineSpec): number[][] {
  if (spec.geometry === 'cylinder') return computeCylinderFieldLines(spec);
  return computeTorusFieldLines(spec);
}

// Smallest number of toroidal turns P (≤ cap) after which the field line
// returns to its starting poloidal angle (P/q is a whole number of poloidal
// turns). Lets us trace exactly one closed loop for rational q instead of
// integrating over itself and accumulating drift.
function toroidalTurnsToClose(q: number, cap = 24): number {
  if (q <= 1e-3) return 1; // pure toroidal → flat circle, closes in one turn
  for (let P = 1; P <= cap; P++) {
    const poloidalTurns = P / q;
    if (Math.abs(poloidalTurns - Math.round(poloidalTurns)) < 1e-3) return P;
  }
  return cap;
}

// The toroidal helical field has no radial component, so a field line stays on
// a constant minor-radius surface with dθ/dφ = 1/q. We can therefore trace it
// analytically — exact, drift-free, and closing perfectly for rational q.
function computeTorusFieldLines(spec: FieldLineSpec): number[][] {
  const lines: number[][] = [];
  const pureToroidal = spec.q <= 1e-3;
  const turns = toroidalTurnsToClose(spec.q);
  const samplesPerTurn = 220;
  const nSteps = turns * samplesPerTurn;
  const phiMax = turns * TWO_PI;

  for (const seed of SEEDS) {
    const r = seed.frac * spec.R;
    const theta0 = seed.angle; // 0 = outboard (+X offset), π/2 = up (+z)
    const pts: number[] = [];
    for (let i = 0; i <= nSteps; i++) {
      const phi = (phiMax * i) / nSteps;
      const theta = pureToroidal ? theta0 : theta0 + phi / spec.q;
      const p = toroidalToCartesian({ r, theta, phi }, spec.L);
      pts.push(p[0], p[1], p[2]);
    }
    lines.push(pts);
  }
  return lines;
}

function computeCylinderFieldLines(spec: FieldLineSpec): number[][] {
  const Lz = TWO_PI * spec.L;
  const halfLz = Lz / 2;
  const lines: number[][] = [];

  for (const seed of SEEDS) {
    const rho = seed.frac * spec.R;
    const alpha0 = seed.angle; // in-plane angle of the seed point at z=0
    const sampleCount = 128;
    const pts: number[] = [];
    for (let i = 0; i <= sampleCount; i++) {
      const z = -halfLz + (Lz * i) / sampleCount;
      const dAlpha = spec.q > 1e-3 ? z / (spec.q * spec.L) : 0;
      const x = rho * Math.cos(alpha0 + dAlpha);
      const y = rho * Math.sin(alpha0 + dAlpha);
      pts.push(x, y, z);
    }
    lines.push(pts);
  }
  return lines;
}
