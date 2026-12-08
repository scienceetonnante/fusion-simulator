import type { Vec3, ToroidalCoords } from './types';

export const TWO_PI = Math.PI * 2;

export function toroidalToCartesian(c: ToroidalCoords, L: number): Vec3 {
  const Rmaj = L + c.r * Math.cos(c.theta);
  return [
    Rmaj * Math.cos(c.phi),
    Rmaj * Math.sin(c.phi),
    c.r * Math.sin(c.theta),
  ];
}

export function cartesianToToroidal(x: number, y: number, z: number, L: number): ToroidalCoords {
  const phi = Math.atan2(y, x);
  const Rmaj = Math.hypot(x, y);
  const dR = Rmaj - L;
  const r = Math.hypot(dR, z);
  const theta = Math.atan2(z, dR);
  return { r, theta, phi };
}

// Unit vectors at a poloidal/toroidal point (Cartesian components).
export function basisVectors(phi: number, theta: number): { e_phi: Vec3; e_theta: Vec3 } {
  const cphi = Math.cos(phi), sphi = Math.sin(phi);
  const cth = Math.cos(theta), sth = Math.sin(theta);
  return {
    e_phi: [-sphi, cphi, 0],
    e_theta: [-cphi * sth, -sphi * sth, cth],
  };
}
