// Shared helpers for the "velocity arrow" overlay shown while the simulation
// is paused. The arrow length is proportional to speed: think of it as the
// displacement the particle would cover over a fixed slice of time.

export const VELOCITY_ARROW_SCALE = 2.2;
export const ARROW_COLOR = '#ffffff';

// Draw a 2D arrow on a canvas from (x0, y0) along the pixel offset (dx, dy).
export function drawArrow2D(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  dx: number,
  dy: number,
  dpr: number,
  color: string = ARROW_COLOR,
): void {
  const len = Math.hypot(dx, dy);
  if (len < 0.75 * dpr) return; // skip near-zero projections
  const x1 = x0 + dx;
  const y1 = y0 + dy;

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4 * dpr;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  const head = Math.min(6 * dpr, len * 0.5);
  const ang = Math.atan2(dy, dx);
  const spread = 0.45;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(ang - spread), y1 - head * Math.sin(ang - spread));
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(ang + spread), y1 - head * Math.sin(ang + spread));
  ctx.stroke();
  ctx.globalAlpha = 1;
}
