// Points on a unit globe, small maths helpers, and the camera. The film is laid out on a sheet of 1080 x 1920.
export const W = 1080, H = 1920, KM = 6371.0088, RAD = Math.PI / 180;

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, u) => a + (b - a) * u;
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const soft = t => 0.35 * clamp(t) + 0.65 * ease(t);
export const smooth5 = t => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
export const pop = t => { t = clamp(t); return Math.max(0, 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); };
// value of a broken line through (xs, ys)
export const interp = (x, xs, ys) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return lerp(ys[i - 1], ys[i], (x - xs[i - 1]) / (xs[i] - xs[i - 1]));
  return ys[ys.length - 1];
};

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => mul(a, 1 / (len(a) || 1));
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export const vec = (lat, lon) => {
  const a = lat * RAD, o = lon * RAD, c = Math.cos(a);
  return [c * Math.cos(o), c * Math.sin(o), Math.sin(a)];
};
export const latlon = v => { const n = unit(v); return [Math.asin(clamp(n[2], -1, 1)) / RAD, Math.atan2(n[1], n[0]) / RAD]; };
export const frame = U => { const E = unit(cross([0, 0, 1], U)); return [E, cross(U, E)]; };        // east, north
export const kmBetween = (A, B) => 2 * KM * Math.asin(clamp(dist(A, B) / 2, 0, 1));
export const samePlace = (a, b) => !!a && !!b && a.cc === b.cc && Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * RAD)) < .018;      // one city under two names: Bombay and Mumbai, Delhi and New Delhi
export const wrap = d => ((d + 180) % 360 + 360) % 360 - 180;

export class Cam {
  // width: km of ground seen across the sheet at the point looked at
  constructor(lat, lon, width, pitch, bearing, cy = 0.5) {
    this.foc = H / 2 / Math.tan(22.5 * RAD); this.px = W / 2; this.py = H * cy; this.w = width; this.lat = lat; this.lon = lon;
    const T = vec(lat, lon), [E, N] = frame(T), b = bearing * RAD, p = pitch * RAD;
    const F = add(mul(N, Math.cos(b)), E, Math.sin(b)), d = width / KM * this.foc / W;
    this.T = T; this.C = add(add(T, T, d * Math.cos(p)), F, -d * Math.sin(p));
    this.f = add(mul(T, -Math.cos(p)), F, Math.sin(p)); this.r = cross(F, T); this.u = cross(this.r, this.f);
    this.cc = dot(this.C, this.C) - 1;
  }
  proj(P) {                                                                       // x, y on the sheet, depth
    const a = P[0] - this.C[0], b = P[1] - this.C[1], c = P[2] - this.C[2];
    const z = a * this.f[0] + b * this.f[1] + c * this.f[2], k = this.foc / (z > 1e-6 ? z : 1e-6);
    return [this.px + k * (a * this.r[0] + b * this.r[1] + c * this.r[2]), this.py - k * (a * this.u[0] + b * this.u[1] + c * this.u[2]), z];
  }
  sees(P) {                                                                       // false behind the globe
    const q = [P[0] - this.C[0], P[1] - this.C[1], P[2] - this.C[2]], a = dot(q, q), b = dot(q, this.C), d = b * b - a * this.cc;
    if (d <= 0) return true;
    const t = (-b - Math.sqrt(d)) / a; return t > 1 - 2e-3 || t < 0;
  }
  ground(x, y) {                                                                  // the place under a point of the sheet
    const d = add(add(this.f, this.r, (x - this.px) / this.foc), this.u, -(y - this.py) / this.foc);
    const a = dot(d, d), b = dot(d, this.C), q = Math.max(b * b - a * this.cc, 0);
    return unit(add(this.C, d, (-b - Math.sqrt(q)) / a));
  }
}
