import type { Vec3, Geometry } from './types';
import { basisVectors, cartesianToToroidal } from './geometry';

export interface FieldParams {
  L: number;
  B0: number;
  q: number;
  geometry: Geometry;
}

// q = r * B_phi / (R * B_theta). Slider value q = 0 is a UI sentinel for "no
// poloidal twist" (B_theta = 0, pure toroidal), which is the q→∞ limit in
// standard convention.
function poloidalComponent(r: number, Rmaj: number, Bphi: number, q: number): number {
  if (q <= 1e-3) return 0;
  return (r * Bphi) / (q * Rmaj);
}

function bFieldTorus(x: number, y: number, z: number, p: FieldParams, out: Vec3): Vec3 {
  const tc = cartesianToToroidal(x, y, z, p.L);
  const Rmaj = p.L + tc.r * Math.cos(tc.theta);
  const Bphi = (p.B0 * p.L) / Rmaj;
  const Btheta = poloidalComponent(tc.r, Rmaj, Bphi, p.q);
  const { e_phi, e_theta } = basisVectors(tc.phi, tc.theta);
  out[0] = Bphi * e_phi[0] + Btheta * e_theta[0];
  out[1] = Bphi * e_phi[1] + Btheta * e_theta[1];
  out[2] = Bphi * e_phi[2] + Btheta * e_theta[2];
  return out;
}

// Straight cylinder along z. B_z = B0 (uniform — no curvature, no ∇B drift).
// Optional azimuthal component B_alpha = ρ·B0/(q·L) reproduces a screw-pinch twist.
function bFieldCylinder(x: number, y: number, _z: number, p: FieldParams, out: Vec3): Vec3 {
  const rho = Math.hypot(x, y);
  const Bz = p.B0;
  let Balpha = 0;
  if (p.q > 1e-3 && rho > 1e-9) {
    Balpha = (rho * p.B0) / (p.q * p.L);
  }
  if (rho < 1e-9) {
    out[0] = 0;
    out[1] = 0;
    out[2] = Bz;
    return out;
  }
  const invRho = 1 / rho;
  // ê_alpha = (-y/rho, x/rho, 0)
  out[0] = -Balpha * y * invRho;
  out[1] = Balpha * x * invRho;
  out[2] = Bz;
  return out;
}

export function bField(x: number, y: number, z: number, p: FieldParams, out: Vec3): Vec3 {
  return p.geometry === 'cylinder'
    ? bFieldCylinder(x, y, z, p, out)
    : bFieldTorus(x, y, z, p, out);
}

export function bMagnitude(x: number, y: number, z: number, p: FieldParams): number {
  if (p.geometry === 'cylinder') {
    const rho = Math.hypot(x, y);
    const Balpha = p.q > 1e-3 ? (rho * p.B0) / (p.q * p.L) : 0;
    return Math.hypot(p.B0, Balpha);
  }
  const tc = cartesianToToroidal(x, y, z, p.L);
  const Rmaj = p.L + tc.r * Math.cos(tc.theta);
  const Bphi = (p.B0 * p.L) / Rmaj;
  const Btheta = poloidalComponent(tc.r, Rmaj, Bphi, p.q);
  return Math.hypot(Bphi, Btheta);
}
