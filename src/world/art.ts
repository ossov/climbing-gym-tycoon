// Projection units and all drawn primitives are independent of the simulation.
export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];
export const X = 40, Y = 17, H = 41;
export const iso = (x: number, z: number, h = 0): Pt => [(x - z) * X, (x + z) * Y - h * H];
export const add = ([x, y]: Pt, dx: number, dy: number): Pt => [x + dx, y + dy];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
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

export function rect(c: Ctx, colour: string, x: number, y: number, w: number, h: number, r = 0) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = colour;
  c.fill();
}

export function box(c: Ctx, x: number, z: number, w: number, d: number, h: number, colour: string,
  base = 0, shadow?: string, face?: string) {
  const a = iso(x, z, base + h), b = iso(x + w, z, base + h);
  const e = iso(x, z + d, base + h), f = iso(x + w, z + d, base + h);
  const below = (p: Pt) => add(p, 0, H * h);
  poly(c, face || tint(colour, -25), e, f, below(f), below(e));
  poly(c, shadow || tint(colour, -48), b, f, below(f), below(b));
  poly(c, colour, a, b, f, e);
}

export function floor(c: Ctx, fill: string, x: number, z: number, w: number, d: number, base = 0) {
  poly(c, fill, iso(x,z,base),iso(x+w,z,base),iso(x+w,z+d,base),iso(x,z+d,base));
}

export function gradient(c: Ctx, a: Pt, b: Pt, ...colours: string[]) {
  const g = c.createLinearGradient(...a, ...b);
  colours.forEach((colour, i) => g.addColorStop(i / (colours.length - 1), colour));
  return g;
}

export function sign(c: Ctx, p: Pt, side: number, word: string, size: number, colour: string, width?: number) {
  c.save();
  c.translate(...p);
  c.transform(1, side * Y / X, 0, 1, 0, 0);
  c.fillStyle = colour;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '1000 ' + size + 'px "Arial Black", "Segoe UI", sans-serif';
  c.fillText(word, 0, 0, width ?? 500);
  c.restore();
}

export function summit(c: Ctx, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  poly(c, color, [-53, 22], [-17,-31], [-4,-10], [13,-39], [54,22], [32,22],
    [13,-7], [6,4], [17,22], [-4,22], [-18,0], [-32,22]);
  c.restore();
}
