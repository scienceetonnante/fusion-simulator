import type { SimState, SimParams } from '../simulation/types';
import { bMagnitude } from '../simulation/field';
import { cartesianToToroidal } from '../simulation/geometry';
import { viridis } from './colormap';
import { drawArrow2D, VELOCITY_ARROW_SCALE } from './arrow';

const POSITIVE_COLOR = '#ff5577';
const NEGATIVE_COLOR = '#5aa9ff';

export class ViewPoloidal {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private params: SimParams;
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private bgResolution = 200;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement, params: SimParams) {
    this.canvas = canvas;
    this.params = params;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = this.bgResolution;
    this.bgCanvas.height = this.bgResolution;
    const bgCtx = this.bgCanvas.getContext('2d');
    if (!bgCtx) throw new Error('2D context unavailable');
    this.bgCtx = bgCtx;
    this.resize();
    this.renderBackground();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
  }

  onParamsChanged(): void {
    this.renderBackground();
  }

  private renderBackground(): void {
    const N = this.bgResolution;
    const { L, R, B0, q, geometry } = this.params;
    const img = this.bgCtx.createImageData(N, N);

    // Sample range for normalization.
    let bmin = Infinity, bmax = -Infinity;
    const probe = 32;
    for (let py = 0; py < probe; py++) {
      for (let px = 0; px < probe; px++) {
        const u = (px + 0.5) / probe;
        const v = (py + 0.5) / probe;
        const X = (2 * u - 1) * R;
        const Z = (2 * v - 1) * R;
        if (X * X + Z * Z > R * R) continue;
        const m = geometry === 'cylinder'
          ? bMagnitude(X, Z, 0, { L, B0, q, geometry })
          : bMagnitude(L + X, 0, Z, { L, B0, q, geometry });
        if (m < bmin) bmin = m;
        if (m > bmax) bmax = m;
      }
    }
    if (!isFinite(bmin) || !isFinite(bmax) || bmax - bmin < 1e-9) {
      // Uniform field — render a flat midtone.
      bmin = 0;
      bmax = Math.max(bmin + 1e-9, isFinite(bmax) ? bmax : 1);
    }

    let idx = 0;
    for (let py = 0; py < N; py++) {
      for (let px = 0; px < N; px++) {
        const u = (px + 0.5) / N;
        const v = (py + 0.5) / N;
        const X = (2 * u - 1) * R;
        const Z = (1 - 2 * v) * R;
        if (X * X + Z * Z > R * R) {
          img.data[idx + 0] = 15;
          img.data[idx + 1] = 20;
          img.data[idx + 2] = 34;
          img.data[idx + 3] = 0;
        } else {
          const m = geometry === 'cylinder'
            ? bMagnitude(X, Z, 0, { L, B0, q, geometry })
            : bMagnitude(L + X, 0, Z, { L, B0, q, geometry });
          const t = (m - bmin) / (bmax - bmin);
          const [r, g, b] = viridis(t);
          img.data[idx + 0] = r;
          img.data[idx + 1] = g;
          img.data[idx + 2] = b;
          img.data[idx + 3] = 255;
        }
        idx += 4;
      }
    }
    this.bgCtx.putImageData(img, 0, 0);
  }

  render(state: SimState, paused = false): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#0f1422';
    ctx.fillRect(0, 0, w, h);

    const { L, R, geometry } = this.params;
    const margin = 16 * this.dpr;
    const radiusPx = Math.min(w, h) * 0.5 - margin;
    const cx = w / 2;
    const cy = h / 2;
    const scale = radiusPx / R;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      this.bgCanvas,
      cx - radiusPx,
      cy - radiusPx,
      2 * radiusPx,
      2 * radiusPx,
    );
    ctx.restore();

    ctx.lineWidth = 1.5 * this.dpr;
    ctx.strokeStyle = '#6b86b8';
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.stroke();

    // Side labels (only meaningful for torus).
    if (geometry === 'torus') {
      ctx.fillStyle = '#b8bfd3';
      ctx.font = `${11 * this.dpr}px Inter, system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillText('inboard', cx - radiusPx - 6 * this.dpr, cy);
      ctx.textAlign = 'left';
      ctx.fillText('outboard', cx + radiusPx + 6 * this.dpr, cy);
    }

    const trailLen = state.trailLength;
    for (let i = 0; i < state.N; i++) {
      if (!state.alive[i]) continue;
      const charge = state.charges[i];
      const baseColor = charge > 0 ? POSITIVE_COLOR : NEGATIVE_COLOR;
      const base = i * trailLen * 3;
      ctx.lineWidth = 1.0 * this.dpr;
      ctx.strokeStyle = baseColor;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k < trailLen; k++) {
        const idx = base + k * 3;
        const tx = state.trailPositions[idx];
        const ty = state.trailPositions[idx + 1];
        const tz = state.trailPositions[idx + 2];
        let X: number, Z: number;
        if (geometry === 'cylinder') {
          X = tx;
          Z = ty;
        } else {
          const tc = cartesianToToroidal(tx, ty, tz, L);
          X = tc.r * Math.cos(tc.theta);
          Z = tc.r * Math.sin(tc.theta);
        }
        const px = cx + X * scale;
        const py = cy - Z * scale;
        if (!started) { ctx.moveTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < state.N; i++) {
      if (!state.alive[i]) continue;
      const ix = 3 * i;
      const x = state.positions[ix];
      const y = state.positions[ix + 1];
      const z = state.positions[ix + 2];
      let X: number, Z: number;
      if (geometry === 'cylinder') {
        X = x;
        Z = y;
      } else {
        const tc = cartesianToToroidal(x, y, z, L);
        X = tc.r * Math.cos(tc.theta);
        Z = tc.r * Math.sin(tc.theta);
      }
      const px = cx + X * scale;
      const py = cy - Z * scale;
      ctx.fillStyle = state.charges[i] > 0 ? POSITIVE_COLOR : NEGATIVE_COLOR;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 * this.dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Velocity arrows (paused only): project velocity onto the cross-section plane.
    // Cylinder → (vx, vy). Torus → (radial component along e_R, vertical vz).
    if (paused) {
      const k = (VELOCITY_ARROW_SCALE / 3) * scale;
      for (let i = 0; i < state.N; i++) {
        if (!state.alive[i]) continue;
        const ix = 3 * i;
        const x = state.positions[ix];
        const y = state.positions[ix + 1];
        const z = state.positions[ix + 2];
        const vx = state.velocities[ix];
        const vy = state.velocities[ix + 1];
        const vz = state.velocities[ix + 2];

        let X: number, Z: number, vH: number, vV: number;
        if (geometry === 'cylinder') {
          X = x; Z = y;
          vH = vx; vV = vy;
        } else {
          const phi = Math.atan2(y, x);
          const tc = cartesianToToroidal(x, y, z, L);
          X = tc.r * Math.cos(tc.theta);
          Z = tc.r * Math.sin(tc.theta);
          vH = vx * Math.cos(phi) + vy * Math.sin(phi); // radial (major-R) component
          vV = vz;
        }
        const px = cx + X * scale;
        const py = cy - Z * scale;
        drawArrow2D(ctx, px, py, vH * k, -vV * k, this.dpr);
      }
    }
  }
}
