// Shared colour, drawing and animation helpers.
export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];
export const add = ([x, y]: Pt, dx: number, dy: number): Pt => [x + dx, y + dy];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

export function seeded(seed: number) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}

export function tint(hex: string, delta: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (c: number) => clamp(((n >>> c) & 255) + delta, 0, 255).toString(16).padStart(2, '0');
  return '#' + ch(16) + ch(8) + ch(0);
}

export function path(c: Ctx, points: Pt[]) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
}

export function poly(c: Ctx, colour: string | CanvasGradient, ...points: Pt[]) {
  path(c, points);
  c.closePath();
  c.fillStyle = colour;
  c.fill();
}

export function line(c: Ctx, colour: string, width: number, ...points: Pt[]) {
  path(c, points);
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

export function oval(c: Ctx, colour: string, p: Pt, rx: number, ry: number, a = 0) {
  c.fillStyle = colour;
  c.beginPath();
  c.ellipse(...p, rx, ry, a, 0, Math.PI * 2);
  c.fill();
}
