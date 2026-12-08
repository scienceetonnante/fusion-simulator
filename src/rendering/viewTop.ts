import type { SimState, SimParams } from '../simulation/types';
import { TWO_PI } from '../simulation/geometry';
import { drawArrow2D, VELOCITY_ARROW_SCALE } from './arrow';

const POSITIVE_COLOR = '#ff5577';
const NEGATIVE_COLOR = '#5aa9ff';

export class ViewTop {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private params: SimParams;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement, params: SimParams) {
    this.canvas = canvas;
    this.params = params;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
  }

  onParamsChanged(): void {
    // No precomputation depends on params for this view.
  }

  render(state: SimState, paused = false): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#0f1422';
    ctx.fillRect(0, 0, w, h);
    if (this.params.geometry === 'cylinder') this.renderCylinder(state, w, h, paused);
    else this.renderTorus(state, w, h, paused);
  }

  private renderTorus(state: SimState, w: number, h: number, paused: boolean): void {
    const ctx = this.ctx;
    const { L, R } = this.params;
    const margin = 12 * this.dpr;
    const scale = Math.min(w, h) * 0.5 / (L + R) - margin / (L + R);
    const cx = w / 2;
    const cy = h / 2;

    ctx.lineWidth = 1.5 * this.dpr;
    ctx.strokeStyle = '#6b86b8';
    ctx.fillStyle = 'rgba(74, 111, 165, 0.10)';
    ctx.beginPath();
    ctx.arc(cx, cy, (L + R) * scale, 0, Math.PI * 2);
    ctx.arc(cx, cy, (L - R) * scale, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.beginPath();
    ctx.arc(cx, cy, (L + R) * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, (L - R) * scale, 0, Math.PI * 2);
    ctx.stroke();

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
      for (let k = 0; k < trailLen; k++) {
        const idx = base + k * 3;
        const px = cx + state.trailPositions[idx] * scale;
        const py = cy - state.trailPositions[idx + 1] * scale;
        if (k === 0) ctx.moveTo(px, py);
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
      const px = cx + x * scale;
      const py = cy - y * scale;
      ctx.fillStyle = state.charges[i] > 0 ? POSITIVE_COLOR : NEGATIVE_COLOR;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 * this.dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Velocity arrows (paused only): top view shows the (x, y) projection.
    if (paused) {
      const k = VELOCITY_ARROW_SCALE * scale;
      for (let i = 0; i < state.N; i++) {
        if (!state.alive[i]) continue;
        const ix = 3 * i;
        const px = cx + state.positions[ix] * scale;
        const py = cy - state.positions[ix + 1] * scale;
        const dx = state.velocities[ix] * k;
        const dy = -state.velocities[ix + 1] * k;
        drawArrow2D(ctx, px, py, dx, dy, this.dpr);
      }
    }
  }

  // Side view of the cylinder: horizontal = z (axis), vertical = x.
  private renderCylinder(state: SimState, w: number, h: number, paused: boolean): void {
    const ctx = this.ctx;
    const { L, R } = this.params;
    const Lz = TWO_PI * L;
    const halfLz = Lz / 2;
    const margin = 12 * this.dpr;

    const usableW = w - 2 * margin;
    const usableH = h - 2 * margin;
    // Single isotropic scale: equal pixels-per-unit on both axes so the tube
    // keeps its true proportions and velocity arrows show the real direction.
    const scale = Math.min(usableW / Lz, usableH / (2 * R));
    const cx = w / 2;
    const cy = h / 2;
    const zToPx = (z: number) => cx + z * scale;
    const xToPy = (x: number) => cy - x * scale;

    // Cylinder wall outline (rectangle).
    ctx.lineWidth = 1.5 * this.dpr;
    ctx.strokeStyle = '#6b86b8';
    ctx.fillStyle = 'rgba(74, 111, 165, 0.10)';
    const rectX = zToPx(-halfLz);
    const rectY = xToPy(R);
    const rectW = Lz * scale;
    const rectH = 2 * R * scale;
    ctx.beginPath();
    ctx.rect(rectX, rectY, rectW, rectH);
    ctx.fill();
    ctx.stroke();

    // Axis line.
    ctx.strokeStyle = 'rgba(107, 134, 184, 0.35)';
    ctx.lineWidth = 1 * this.dpr;
    ctx.beginPath();
    ctx.moveTo(zToPx(-halfLz), cy);
    ctx.lineTo(zToPx(halfLz), cy);
    ctx.stroke();

    // Trails with periodic-z break detection.
    const trailLen = state.trailLength;
    for (let i = 0; i < state.N; i++) {
      if (!state.alive[i]) continue;
      const charge = state.charges[i];
      ctx.strokeStyle = charge > 0 ? POSITIVE_COLOR : NEGATIVE_COLOR;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.0 * this.dpr;
      const base = i * trailLen * 3;
      ctx.beginPath();
      let prevZ = NaN;
      let started = false;
      for (let k = 0; k < trailLen; k++) {
        const idx = base + k * 3;
        const xCoord = state.trailPositions[idx];
        const zCoord = state.trailPositions[idx + 2];
        if (started && Math.abs(zCoord - prevZ) > halfLz) {
          ctx.stroke();
          ctx.beginPath();
          started = false;
        }
        const px = zToPx(zCoord);
        const py = xToPy(xCoord);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
        prevZ = zCoord;
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Particles.
    for (let i = 0; i < state.N; i++) {
      if (!state.alive[i]) continue;
      const ix = 3 * i;
      const xCoord = state.positions[ix];
      const zCoord = state.positions[ix + 2];
      const px = zToPx(zCoord);
      const py = xToPy(xCoord);
      ctx.fillStyle = state.charges[i] > 0 ? POSITIVE_COLOR : NEGATIVE_COLOR;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 * this.dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Velocity arrows (paused only): horizontal = vz, vertical = vx.
    if (paused) {
      for (let i = 0; i < state.N; i++) {
        if (!state.alive[i]) continue;
        const ix = 3 * i;
        const px = zToPx(state.positions[ix + 2]);
        const py = xToPy(state.positions[ix]);
        const dx = state.velocities[ix + 2] * VELOCITY_ARROW_SCALE * scale;
        const dy = -state.velocities[ix] * VELOCITY_ARROW_SCALE * scale;
        drawArrow2D(ctx, px, py, dx, dy, this.dpr);
      }
    }

    // Axis labels.
    ctx.fillStyle = '#b8bfd3';
    ctx.font = `${11 * this.dpr}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillText('z (cylinder axis, periodic)', cx, rectY + rectH + 4 * this.dpr);
  }
}
