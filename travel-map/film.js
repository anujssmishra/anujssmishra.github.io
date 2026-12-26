// Turns a list of trips into a film: groups the trips into scenes, moves the camera, times everything, and draws any moment of it.
import { W, H, KM, Cam, vec, latlon, frame, unit, add, mul, dot, cross, dist, kmBetween, samePlace, wrap, clamp, lerp, ease, soft, smooth5, pop, interp } from "./geo.js?v=4f7ebd4d";
import { model, drawModel, drawShadow } from "./models.js?v=4f7ebd4d";

export const FPS = 30;
export const PAL = [[1, .43, .36], [1, .77, .27], [.24, .86, .80], [.70, .90, .36], [.98, .48, .78], [.38, .72, 1], [.73, .58, 1], [1, .60, .27]];
export const LONGER = { flight: 1, train: 1.2, bus: 1.25, car: 1.25, ferry: 1.1 };       // tracks and roads wind; flights follow the globe
const BOX = [140, 565, 940, 1490], T0 = 2.75, GOLD = PAL[1], MINW = 58;
const above = (lat, km) => { const m = l => Math.asinh(Math.tan(l * Math.PI / 180)), s = m(clamp(lat, -76, 76)); let c = lat; for (let i = 0; i < 6; i++) c = Math.atan(Math.sinh(s + .41 * km / 6371 / Math.cos(clamp(c, -76, 76) * Math.PI / 180))) * 180 / Math.PI; return clamp(c, -76, 76); };      // centre of a square of map whose sharp part starts at this latitude
const tilt = w => interp(w, [430, 900, 1500, 3500, 8000], [48, 45, 41, 30, 10]);
const rgba = (c, a) => `rgba(${c.map(v => Math.round(v * 255)).join()},${a})`;
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const whole = v => Math.round(v).toLocaleString("en-US");

// ---- lettering ----
const FONT = '"Inter Display", Inter, "Helvetica Neue", Arial, sans-serif', ruler = document.createElement("canvas").getContext("2d"), widths = new Map();
const font = (c, size, wt) => { c.font = `${wt} ${size}px ${FONT}`; };
export const forgetWidths = () => widths.clear();
const wide = (t, size, wt = 600) => { const k = wt + "|" + t; if (!widths.has(k)) { font(ruler, 100, wt); widths.set(k, ruler.measureText(t).width / 100); } return widths.get(k) * size; };
function text(c, t, x, y, size, { wt = 700, col = [1, 1, 1], a = 1, al = "c", tr = 0, sh = .55, tab = false } = {}) {
  if (a <= 0) return 0; font(c, size, wt); c.textAlign = "left"; c.textBaseline = "alphabetic";
  const dw = tab ? Math.max(...[..."0123456789"].map(d => wide(d, size, wt))) : 0, each = tr || tab ? [...t].map(ch => (tab && ch >= "0" && ch <= "9" ? dw : wide(ch, size, wt)) + tr) : null;
  const w = each ? each.reduce((p, q) => p + q, 0) - tr : wide(t, size, wt), x0 = x - (al === "c" ? w / 2 : al === "r" ? w : 0);
  const run = (dx, dy) => { if (!each) return c.fillText(t, x0 + dx, y + dy); let q = x0 + dx; [...t].forEach((ch, i) => { c.fillText(ch, q + (tab && ch >= "0" && ch <= "9" ? (dw - wide(ch, size, wt)) / 2 : 0), y + dy); q += each[i]; }); };
  if (sh) for (const [dx, dy, k] of [[0, 2, .5], [0, 4, .28], [-2, 3, .16], [2, 3, .16]]) { c.fillStyle = `rgba(0,0,0,${sh * k * a})`; run(dx, dy); }
  c.fillStyle = rgba(col, a); run(0, 0); return w;
}
const round = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const short = n => { if (wide(n, 38) <= 560) return n; while (n && wide(n + "…", 38) > 560) n = n.slice(0, -1); return n.replace(/[\s,(/-]+$/, "") + "…"; };      // a very long name is cut so its label stays in the picture
const pillW = (name, small) => { const s = small ? 29 : 38; return s + s * .68 * 4 / 3 + s * .36 + wide(name, s); }, pillH = small => (small ? 29 : 38) * 1.62;
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

// ---- flags ----
let sheet = null; const CODES = "ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cp cr cu cv cw cx cy cz de dg dj dk dm do dz ec ee eg eh er es et eu fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu ic id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pc pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um un us uy uz va vc ve vg vi vn vu wf ws xk xx ye yt za zm zw".split(" ");
export const useFlags = img => { sheet = img; };
export const flagAt = cc => { const i = Math.max(0, CODES.indexOf((cc || "xx").toLowerCase()) < 0 ? CODES.indexOf("xx") : CODES.indexOf(cc.toLowerCase())); return [i % 16, Math.floor(i / 16)]; };

const stars = (() => { const r = seeded(5), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); return [...Array(1100)].map(() => ({ v: unit([g(), g(), g()]), m: (.15 + .85 * r()) ** 2.2 })); })();

export class Film {
  // trip: { title: [line, line], unit: "km" | "mi", pace, start: place, stops: [{ place, by, when, km }] }   place: { name, cc, lat, lon }
  constructor(trip) {
    this.title = trip.title; this.unit = trip.unit === "mi" ? "mi" : "km"; this.u = this.unit === "mi" ? .621371 : 1; this.pace = trip.pace || 1;
    this.places = new Map(); const reg = p => { for (const q of this.places.values()) if (samePlace(p, q)) return q; const id = "p" + this.places.size, q = { ...p, name: short(p.name), id, V: vec(+p.lat, +p.lon), n: 0, i: this.places.size }; this.places.set(id, q); return q; };
    let cur = this.home = reg(trip.start); this.legs = []; const used = {}, seen = new Set([cur.id]);
    for (const [stop, q] of trip.stops.entries()) {
      const to = reg(q.place), by = LONGER[q.by] ? q.by : "flight"; if (to.id === cur.id || dist(to.V, cur.V) < 2e-5) continue;
      const i = this.legs.length, uk = cur.id + to.id + by, k = used[uk] = (used[uk] ?? -1) + 1, seg = this.track(cur.V, to.V, by, k, i * 7);
      const l = { i, stop, a: cur, b: to, by, when: q.when || "", km: +q.km > 0 ? +q.km : Math.max(1, kmBetween(cur.V, to.V) * LONGER[by]), D: Math.acos(clamp(dot(cur.V, to.V), -1, 1)), col: PAL[i % PAL.length], first: !seen.has(to.id), ...seg };
      seen.add(to.id); to.n++; this.legs.push(l); cur = to;
    }
    this.home.n += 1e6; this.direct(); this.time(); this.move(); this.place();
  }

  // the line a trip draws: G on the ground, Q in the air (the same for everything but flights)
  track(A, B, by, k, seed) {
    const n = 161, D = Math.max(1e-7, Math.acos(clamp(dot(A, B), -1, 1))), sD = Math.sin(D) || 1e-9, left = unit(cross(A, B)), r = seeded(seed + 1), ph = [2, 3, 5, 8].map(m => [m, r() * 6.28]);
    const bow = (D > .5 ? .02 : D > .35 ? .04 : by === "flight" ? .075 : .055) * (1 + .55 * Math.min(k, 5)), alt = by === "flight" ? (D < .35 ? .095 * D : .033 + .03 * (Math.min(D, 2.2) - .35)) : 0, G = [], Q = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1); let off = -bow * Math.sin(Math.PI * t); if (by !== "flight") for (const [m, p] of ph) off += Math.sin(Math.PI * t) ** .6 * .018 / m ** .75 * Math.sin(Math.PI * m * t + p);
      const g = unit(add(add(mul(A, Math.sin((1 - t) * D) / sD), B, Math.sin(t * D) / sD), left, off * D)); G.push(g); Q.push(alt ? mul(g, 1 + alt * Math.sin(Math.PI * t)) : g);
    }
    const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + dist(Q[i], Q[i - 1])); return { G, Q, L, len: L[n - 1] };
  }
  at(l, d, k = "Q") {
    const L = l.L, A = l[k]; d = clamp(d, 0, l.len); let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; L[m] <= d ? lo = m : hi = m; }
    return [add(mul(A[lo], 1 - (d - L[lo]) / (L[hi] - L[lo] || 1)), A[hi], (d - L[lo]) / (L[hi] - L[lo] || 1)), unit(add(A[Math.min(lo + 3, L.length - 1)], A[Math.max(lo - 2, 0)], -1))];
  }

  // ---- directing: which trips share a scene, and what each scene looks at ----
  span(P) {                                                                       // rough width of a view that holds these points
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of P) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
    const [E, N] = frame(unit(add(lo, hi))); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { const x = dot(p, E), y = dot(p, N); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = (x1 - x0) * KM * 1.4, h = (y1 - y0) * KM * 1.24; return Math.max(w, h * interp(h, [900, 3500, 8000], [.74, .9, 1]), MINW);
  }
  fit(P, box, wmin, pit = null, cy = .5) {
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of P) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
    let [la, ln] = latlon(add(lo, hi)), w = clamp(this.span(P), wmin, 9000), p = 0;
    for (let k = 0; k < 40; k++) {
      p = pit ?? tilt(w); const cam = new Cam(la, ln, w, p, 0, cy); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of P) { const [x, y] = cam.proj(q); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const w2 = Math.max(w * Math.max((x1 - x0) / (box[2] - box[0]), (y1 - y0) / (box[3] - box[1])), wmin), g = latlon(cam.ground(W / 2 + (x0 + x1 - box[0] - box[2]) / 2, H * cy + (y0 + y1 - box[1] - box[3]) / 2));
      la += .7 * (g[0] - la); ln += .7 * wrap(g[1] - ln); w = clamp(w * (w2 / w) ** .7, wmin, 11500);
    }
    return { la, lo: ln, w, pit: p };
  }
  direct() {
    const n = this.legs.length, M = 16, spin = l => l.D > 1.15, few = l => [0, 40, 80, 120, 160].map(i => l.Q[i]), best = [], INF = 1e9;
    for (let j = 0; j < n; j++) {                                                 // best way to split the first j + 1 trips, for each start i of the last scene
      best[j] = []; const P = [];
      for (let i = j; i >= Math.max(0, j - M + 1); i--) {
        if (i < j && (spin(this.legs[i]) || spin(this.legs[j]))) break; P.push(...few(this.legs[i]));
        const w = spin(this.legs[i]) ? 12300 : this.span(P); let c = .9;
        for (let k = i; k <= j; k++) { const px = this.legs[k].D * KM / w * 1080; c += px >= 200 ? 0 : ((200 - px) / 200) ** 2 * 1.6 + (px < 70 ? (70 - px) / 70 * 1.6 : 0); }
        if (i === 0) best[j].push({ i, w, c, from: null }); else { let b = null, bc = INF; for (const q of best[i - 1]) { const v = q.c + .5 * Math.abs(Math.log(w / q.w)); if (v < bc) { bc = v; b = q; } } best[j].push({ i, w, c: c + bc, from: b }); }
      }
    }
    const cut = []; if (n) { let q = best[n - 1].reduce((a, b) => b.c < a.c ? b : a), j = n; while (q) { cut.unshift([q.i, j]); j = q.i; q = q.from; } }
    this.sc = cut.map(([a, b]) => {
      const legs = this.legs.slice(a, b), names = new Set(legs.flatMap(l => [l.a.id, l.b.id])), S = { kind: "trips", legs, names };
      if (spin(legs[0])) {
        const l = legs[0], path = [...Array(41)].map((_, i) => latlon(l.G[i * 4])); let turn = 0; for (let i = 1; i < 41; i++) turn += wrap(path[i][1] - path[i - 1][1]);
        const mid = path.reduce((m, p) => Math.abs(p[0]) > Math.abs(m) ? p[0] : m, 0), la = clamp(.25 * path[0][0] + .25 * path[40][0] + .5 * mid, -50, 50) * .88;
        Object.assign(S, { spin: true, la, lo: path[0][1] + .09 * turn, lo2: path[0][1] + .91 * turn, w: 12300, pit: 0 });
      } else Object.assign(S, this.fit(legs.flatMap(l => l.Q.filter((_, i) => i % 8 === 0)), BOX, MINW));
      S.far = S.w > 5000; S.hold = names.size <= 3 && legs.length > 1 && legs.length <= 4 && S.w < 420; for (const l of legs) l.sc = S; return S;
    });
    // closing views: the home region if the trips reach across the world, then everything
    const all = [...this.places.values()], near = all.filter(p => kmBetween(p.V, this.home.V) < 2600), wide = this.span(all.map(p => p.V)); this.globe = wide > 5600;
    if (this.globe && near.length >= 4 && this.legs.length > 6) this.sc.push({ kind: "region", ...this.fit(near.map(p => p.V), [170, 430, 910, 1560], 500, 26), list: near });
    const E = { kind: "end", list: all };
    if (this.globe) {
      let top = -1e9; for (let la = -30; la <= 65; la += 5) for (let lo = -180; lo < 180; lo += 10) { const v = vec(la, lo); let s = -.0035 * Math.abs(la - 15); for (const p of all) { const d = dot(v, p.V); s += (clamp((d - .10) / .30) + .55 * d) * (p === this.home ? 3 : 1) * 4 / all.length; } for (const l of this.legs) if (l.D > .5) for (let i = 20; i < 160; i += 40) s += clamp((dot(v, l.G[i]) - .02) / .3) * .5 / this.legs.length; if (s > top) { top = s; E.la = la; E.lo = lo; } }
      Object.assign(E, { w: 12900, pit: 0, cy: .385, sway: 17 });
    } else Object.assign(E, this.fit(all.map(p => p.V), [170, 330, 910, 1090], 170, 26), { cy: .5 });
    this.sc.push(E);
    let turn = null; for (const S of this.sc) { if (turn !== null) { const d = 360 * Math.round((turn - S.lo) / 360); S.lo += d; if (S.spin) S.lo2 += d; } turn = S.spin ? S.lo2 : S.lo; }
  }

  // ---- timing ----
  time() {
    const n = this.legs.length, few = clamp(13 / Math.max(n, 1), 1, 1.9), P = this.pace, trips = this.sc.filter(S => S.kind === "trips"); let t = T0 + .42, last = 0; this.cuts = [];
    trips.forEach((S, i) => {
      const cam = new Cam(S.la, S.lo, S.w, S.pit, 0); S.ts = t;
      for (const l of S.legs) {
        let px = 0, q = null; for (let k = 0; k < l.G.length; k += 4) { const v = cam.proj(l.G[k]); if (q) px += Math.hypot(v[0] - q[0], v[1] - q[1]); q = v; } l.px = px;
        let d = clamp(.30 + px / 1650, .50, .80) * (l.first ? 1.1 : 1); if (S.w > 1800) d = Math.max(d, interp(S.w, [1800, 6500], [.85, 1.65])); if (S.spin) d = 2.9;
        d *= P * (1 + .55 * (few - 1)); l.t0 = t; l.t1 = t + d; t = l.t1 + (l === S.legs[S.legs.length - 1] ? .30 * (few - 1) : (l.first ? .17 : .06) + .34 * (few - 1)) * P;
      }
      S.te = t; const N = trips[i + 1]; if (!N) { t += .55 * P; return; }
      const r = Math.log(N.w / S.w), gap = (.27 + .17 * Math.min(Math.abs(r), 4.6)) * (N.spin ? .75 : 1); t += gap;
      const a = Math.max(S.te - (r < -1.2 ? .60 : r < -.6 ? .30 : .12), last), over = N.spin ? 1.1 : r > 1.2 ? .62 : r < -1.2 ? .50 : .36, need = .40 + .20 * Math.min(Math.abs(r), 4); t += Math.max(0, a + need - (t + over)); this.cuts.push([a, last = t + over]);
    });
    this.tend = t + .10; const region = this.sc.some(S => S.kind === "region");
    if (region) { this.tglobe = this.tend + 2.35; this.cuts.push([Math.max(t + .05, last), this.tend + .75], [this.tglobe, this.tglobe + 1.5]); } else { this.tglobe = t + .25; this.cuts.push([Math.max(this.tglobe, last), this.tglobe + 1.35]); }
    this.tcard = this.tglobe + 1.1; this.dur = this.tcard + 4.2;
  }

  // ---- camera ----
  look(k, t) {                                                                    // lat, lon, ln width, pitch, bearing, height of the centre
    const S = this.sc[k];
    if (S.kind === "region") { const u = (t - this.tend) / (this.tglobe - this.tend); return [S.la, S.lo, Math.log(S.w * (1.05 - .05 * u)), S.pit, -2 + 3 * u, .5]; }
    if (S.kind === "end") { const u = (t - this.tglobe) / (this.dur - this.tglobe); return this.globe ? [S.la, S.lo + 8 - S.sway * u, Math.log(S.w), 0, 0, S.cy] : [S.la, S.lo, Math.log(S.w * (1.04 - .05 * u)), S.pit, -2 + 3 * u, S.cy]; }
    if (S.spin) { const l = S.legs[0], p = smooth5((t - l.t0 - .35) / (l.t1 - l.t0 - .55)); return [S.la, lerp(S.lo, S.lo2, p), Math.log(S.w), 0, 0, .5]; }
    const u = clamp((t - S.ts) / (S.te - S.ts + 1e-6), -.3, 1.3); return [S.la, S.lo, Math.log(S.w * (1.025 - .05 * u)), S.pit, (k % 2 ? 1 : -1) * lerp(-2.5, 2.5, u), .5];
  }
  move() {
    this.N = Math.round(this.dur * FPS); const M = [], n0 = Math.round(T0 * FPS) + 10;
    for (let f = 0; f < this.N; f++) {
      const t = f / FPS; let k = 0; while (k < this.cuts.length && t >= this.cuts[k][1]) k++; let A = this.look(k, t);
      if (k < this.cuts.length && t > this.cuts[k][0]) {
        const [a, b] = this.cuts[k], B = this.look(k + 1, t), e = smooth5((t - a) / (b - a)), C = A.map((v, i) => lerp(v, B[i], e)), r = Math.abs(B[2] - A[2]); let sp = e;
        if (r > 1e-3) sp = lerp(e, (Math.exp(C[2]) - Math.exp(A[2])) / (Math.exp(B[2]) - Math.exp(A[2])), Math.min(1, r / .9)); C[0] = lerp(A[0], B[0], sp); C[1] = lerp(A[1], B[1], sp); A = C;
      }
      M.push(A);
    }
    const s = M[Math.min(n0, M.length - 1)].slice(), top = clamp(s[0] * .45, -25, 30);
    for (let f = 0; f < Math.min(n0, M.length); f++) { const u = f / n0, e = smooth5((u - .36) / .64), w = Math.exp(lerp(Math.log(11600), s[2], e)), q = (w - 11600) / (Math.exp(s[2]) - 11600 || 1); M[f] = [lerp(top + 2 * u, s[0], q), lerp(s[1] - 30 + 16 * u, s[1], q), Math.log(w), s[3] * e, s[4] * e, lerp(.53, s[5], e)]; }
    const g = [...Array(19)].map((_, i) => Math.exp(-((i - 9) ** 2) / (2 * 2.2 ** 2))), sum = g.reduce((a, b) => a + b); this.path = M.map((_, f) => [0, 1, 2, 3, 4, 5].map(i => g.reduce((a, v, j) => a + v * M[clamp(f + j - 9, 0, M.length - 1)][i], 0) / sum));
  }
  camera(t) { const f = clamp(t * FPS, 0, this.N - 1), i = Math.floor(f), A = this.path[i], B = this.path[Math.min(i + 1, this.N - 1)], v = A.map((x, k) => lerp(x, B[k], f - i)); return new Cam(v[0], v[1], Math.exp(v[2]), v[3], v[4], v[5]); }
  scene(t) { for (let k = 0; k < this.cuts.length; k++) if (t < (this.cuts[k][0] + this.cuts[k][1]) / 2) return k; return this.cuts.length; }

  // ---- imagery each scene needs ----
  imagery(globe, big = 2048) {
    this.sheets = this.sc.map(S => {
      if (S.spin || S.w > 9000) return []; const w = S.w, foot = latlon(new Cam(S.la, S.lo, w * 1.05, S.pit, 0, S.cy ?? .5).ground(W / 2, H))[0], km = Math.min(2.3 * w, 9500);
      const near = above(foot, km), out = [globe.patch(near, S.lo, km, big, w < 900)];   // sharp from the bottom of the picture upwards
      if (w < 3500) out.push(globe.patch(above(near + .30 * km / 111.2, 5 * w), S.lo, 5 * w, Math.round(big * .75), w < 400)); return out;      // and a softer one reaching for the horizon
    });
    return this.sheets;
  }
  shown(t, w) {                                                                   // imagery to lay over the globe at this moment
    const k = this.scene(t), out = []; for (const j of [k - 1, k, k + 1]) for (const p of this.sheets?.[j] || []) { const q = p.km / w, a = clamp((q - .18) / .37); if (a > 0) out.push({ p, a: a * a * (3 - 2 * a) }); } return out;
  }

  // ---- where names go ----
  place() {
    const trips = this.sc.filter(S => S.kind === "trips"); this.hubs = [];
    for (const S of trips) {
      const cam = new Cam(S.la, S.lo, S.w, S.pit, 0), pts = S.spin ? [] : S.legs.flatMap(l => l.Q.filter((_, i) => i % 3 === 0).map(q => cam.proj(q))), dots = [...S.names].map(id => [id, ...cam.proj(this.places.get(id).V)]), ends = {};
      for (const l of S.legs) { ends[l.a.id] = (ends[l.a.id] || 0) + 1; ends[l.b.id] = (ends[l.b.id] || 0) + 1; } S.small = new Map();
      for (const id of S.names) {
        const p = this.places.get(id); if (p !== this.home && (S.hold || S.spin || ends[id] < 3)) continue; const [x, y] = cam.proj(p.V), w = pillW(p.name, true), h = pillH(true); let best = null;
        for (const [dx, dy, e] of [[0, -26, 0], [w / 2 + 22, h / 2, 3], [-w / 2 - 22, h / 2, 3], [0, 26 + h, 4]]) { const b = [x + dx - w / 2, y + dy - h, x + dx + w / 2, y + dy]; let q = e + this.cost(b, pts, dots, id); for (const [oid, o] of S.small) { const c2 = dots.find(d => d[0] === oid); q += overlap(b, [c2[1] + o[0] - o[2] / 2, c2[2] + o[1] - h, c2[1] + o[0] + o[2] / 2, c2[2] + o[1]]) ? 400 : 0; } if (!best || q < best[0]) best = [q, dx, dy]; }
        S.small.set(id, [best[1], best[2], w]);
      }
      for (const id of S.small.keys()) if (id !== this.home.id) { const f = S.legs.find(l => l.b.id === id), from = S.legs[0].a.id === id ? S.legs[0].t0 : (this.legs[f.i + 1]?.t0 ?? f.t1), L = S.legs[S.legs.length - 1]; this.hubs.push({ id, S, a: from + .10, b: L.b.id === id ? (this.legs[L.i + 1] ? this.legs[L.i + 1].t0 + .40 : this.tend) : S.te + .10 }); }
    }
    this.legs.forEach((l, k) => {
      const S = l.sc, nx = this.legs[k + 1], id = l.b.id, inNext = nx && nx.sc !== S && nx.sc.w < .6 * S.w, cam = this.camera(inNext ? nx.t0 + .16 : l.t1 + .12), [x, y] = cam.proj(l.b.V), pts = [];
      for (const m of this.legs.slice(0, k + (nx ? 2 : 1))) { const wt = m === nx ? 3 : m === l ? 2 : .5; for (let i = 0; i < m.Q.length * (m === nx ? .5 : 1); i += 3) { const q = cam.proj(m.Q[i]); if (Math.hypot(q[0] - x, q[1] - y) < 420 && cam.sees(m.Q[i])) pts.push([q[0], q[1], wt]); } }
      const dots = [...S.names].map(i => [i, ...cam.proj(this.places.get(i).V)]), fixed = [], T = "+" + whole(l.km * this.u), tw = wide(T, 44, 700) + 9 + wide(this.unit, 26), small = S.small.get(id), h2 = pillH(true);
      for (const [i, o] of S.small) { const d = dots.find(q => q[0] === i); fixed.push([d[1] + o[0] - o[2] / 2 - 6, d[2] + o[1] - h2 - 5, d[1] + o[0] + o[2] / 2 + 6, d[2] + o[1] + 5]); }
      if (S.hold) for (const m of S.legs) if (m.i < k && m.pill && m.b.id !== id) { const d = dots.find(q => q[0] === m.b.id); fixed.push([d[1] + m.pill[0] - m.pw / 2, d[2] + m.pill[1] - 62, d[1] + m.pill[0] + m.pw / 2, d[2] + m.pill[1] + (m.tag[1] > 0 ? 60 : 0)]); }
      if (S.hold && S.legs[0].a.id !== id && k > 0 && this.legs[k - 1].pill) { const m = this.legs[S.legs[0].i - 1]; if (m?.pill) { const d = dots.find(q => q[0] === m.b.id); if (d) fixed.push([d[1] + m.pill[0] - m.pw / 2, d[2] + m.pill[1] - 62, d[1] + m.pill[0] + m.pw / 2, d[2] + m.pill[1]]); } }
      l.back = !!small && (l.b === this.home || S.legs.find(q => q.b.id === id) !== l || S.legs[0].a.id === id); const pw = l.pw = small && l.back ? small[2] : pillW(l.b.name, false), ph = small && l.back ? h2 : pillH(false); let best = null;
      const spots = l.back ? [[small[0], small[1], 0]] : [[0, -34, 0], [0, 34 + ph, 5], [22 + pw / 2, ph / 2, 7], [-22 - pw / 2, ph / 2, 7]];
      for (const [dx, dy, e] of spots) {
        const px = clamp(x + dx, pw / 2 + 22, W - pw / 2 - 22), pb = [px - pw / 2, y + dy - ph, px + pw / 2, y + dy], cp = l.back ? 0 : e + this.cost(pb, pts, dots, id, fixed);
        const tags = dx ? [[dx, dy + 44, 0], [0, 80, 3], [0, -30, 4], [-Math.sign(dx) * (tw / 2 + 34), 16, 4]] : dy < 0 ? [[0, 80, 0], [tw / 2 + 34, 16, 4], [-tw / 2 - 34, 16, 4], [0, dy - ph - 18, 3]] : [[0, dy + 46, 0], [0, -30, 3], [tw / 2 + 34, 16, 4], [-tw / 2 - 34, 16, 4]];
        for (const [tx, ty, te] of tags) { const b = [x + tx - tw / 2, y + ty - 34, x + tx + tw / 2, y + ty + 6], q = cp + te + this.cost(b, pts, dots, id, [...fixed, pb]); if (!best || q < best[0]) best = [q, dx, dy, tx, ty]; }
      }
      l.pill = [best[1], best[2]]; l.tag = [best[3], best[4]];
    });
  }
  cost(b, pts, dots, self, fixed = []) {
    let q = 0; for (const p of pts) if (p[0] > b[0] - 6 && p[0] < b[2] + 6 && p[1] > b[1] - 6 && p[1] < b[3] + 6) q += p[2] || 1;
    if (b[0] < 20 || b[2] > W - 20 || b[3] > H - 20) q += 400; if (b[1] < 430) q += 300;
    for (const [id, x, y] of dots) if (id !== self && x > b[0] - 14 && x < b[2] + 14 && y > b[1] - 14 && y < b[3] + 14) q += 26; for (const o of fixed) if (overlap(b, o)) q += 500; return q;
  }
  spread(cam, list, avoid, most) {                                                // names for a wide view, leaving out those that find no room
    const R = this.legs.filter(l => l.D < 1.2).flatMap(l => l.Q.filter((_, i) => i % 5 === 0 && cam.sees(l.Q[i])).map(q => cam.proj(q))), pos = list.filter(p => cam.sees(p.V)).map(p => ({ p, x: cam.proj(p.V)[0], y: cam.proj(p.V)[1], w: pillW(p.name, true) })), h = pillH(true), done = [], out = [];
    const rank = pos.slice().sort((a, b) => b.p.n - a.p.n || a.p.i - b.p.i).slice(0, most), near = a => Math.min(9e9, ...pos.filter(b => b !== a).map(b => Math.hypot(a.x - b.x, a.y - b.y)));
    for (const a of rank.sort((q, r) => (r.p === this.home) - (q.p === this.home) || near(q) - near(r))) {
      let best = null; [[0, -22], [a.w / 2 + 22, h / 2], [-a.w / 2 - 22, h / 2], [0, 22 + h], [-a.w * .42, -22], [a.w * .42, -22], [a.w * .42, 22 + h], [-a.w * .42, 22 + h], [a.w / 2 + 22, -14], [-a.w / 2 - 22, -14], [a.w / 2 + 22, h + 14], [-a.w / 2 - 22, h + 14], [0, -62], [0, 62 + h]].forEach(([dx, dy], i) => {
        const b = [a.x + dx - a.w / 2, a.y + dy - h, a.x + dx + a.w / 2, a.y + dy], e = [b[0] - 7, b[1] - 6, b[2] + 7, b[3] + 6]; let q = i * 14, hit = 0; for (const d of done) hit += overlap(e, d); for (const v of avoid) hit += overlap(b, v); q += hit * 5;
        for (const o of pos) if (o !== a) q += overlap(b, [o.x - 14, o.y - 14, o.x + 14, o.y + 14]) * 4; for (const r of R) if (r[0] > b[0] && r[0] < b[2] && r[1] > b[1] && r[1] < b[3]) q += 6; if (b[0] < 22 || b[2] > W - 22) { q += 1e5; hit += 1e5; } if (!best || q < best[0]) best = [q, dx, dy, b, hit];
      });
      if (best[4] > 60 && a.p !== this.home) continue; done.push(best[3]); out.push([a.p, best[1], best[2]]);
    }
    return out;
  }

  stats() {
    const by = (...k) => this.legs.filter(l => k.includes(l.by)).length, road = by("bus", "car"), only = road === this.legs.length, all = [...this.places.values()], s = (n, one, many) => n ? [`${n} ${n === 1 ? one : many}`] : [];
    return { km: this.legs.reduce((a, l) => a + l.km, 0), places: all.length, countries: new Set(all.map(p => p.cc)).size, line: [...s(by("flight"), "flight", "flights"), ...s(by("train"), "train", "trains"), ...s(road, only ? "trip by road" : "by road", only ? "trips by road" : "by road"), ...s(by("ferry"), "ferry", "ferries")] };
  }
  prog(l, t) { return clamp(soft((t - l.t0) / (l.t1 - l.t0))); }
  trainLen(l, cam) { return Math.min(216 * dist(l.G[80], cam.C) / cam.foc, .40 * l.len); }

  // ---- drawing one moment ----
  draw(c, globe, t, w, h) {
    const cam = this.camera(t), wd = cam.w, first = 1 - ease((t - 1.3) / 1), night = interp(wd, [2600, 9500], [0, .92]) * first + interp(wd, [5000, 11000], [0, .34]) * (1 - first);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.drawImage(globe.draw(cam, w, h, night, this.shown(t, wd)), 0, 0, w, h); c.setTransform(w / W, 0, 0, h / H, 0, 0);
    this.sky(c, cam); const legs = this.legs, K = this.scene(t), S = this.sc[K], region = S.kind === "region", end = S.kind === "end", live = legs.filter(l => t >= l.t0), act = live.length && t <= live[live.length - 1].t1 ? live[live.length - 1] : null, on = ease((t - T0 + .55) / .35), fw = interp(wd, [2600, 9000], [1, .72]), far = end && this.globe;
    // routes
    for (const pass of [0, 1]) for (const l of live) {
      const p = this.prog(l, t), tl = l.by === "train" ? this.trainLen(l, cam) : 0, d = Math.min(p * (l.len + tl), l.len), now = l.sc === S, old = now ? 1 : 1 - ease((t - l.t1 - .9) / .8); if (d <= 0 || l.D * KM / wd * 1080 < 5) continue;
      if (pass === 0) { if (l.by === "flight" && now) this.line(c, cam, l, "G", d, 6 * fw, "rgba(0,0,0,.2)", 3); continue; }
      const wl = (region ? 4.4 : far ? (l.D > .62 ? 4 : 2.6) : end ? 4.4 : lerp(3.6, 6, old)) * fw, al = region || end ? .92 : lerp(.62, 1, old), st = now || end ? 2 : 4;
      if (t < l.t1 + .5) this.line(c, cam, l, "Q", d, 19 * fw, rgba(l.col, .20 * (1 - ease((t - l.t1) / .5))), st, .67);
      this.line(c, cam, l, "Q", d, wl + 3.2, `rgba(5,10,20,${.42 * al})`, st); this.line(c, cam, l, "Q", d, wl, rgba(l.col, al), st);
    }
    // stops
    const seen = new Set(on > 0 ? [this.home.id] : []); for (const l of live) if (t >= l.t1 - .05) seen.add(l.b.id);
    const pos = new Map(); for (const id of seen) { const p = this.places.get(id); if (cam.sees(p.V)) { const q = cam.proj(p.V); pos.set(id, q); } } const dk = end ? (this.globe ? .6 : .85) : (region ? .82 : 1) * interp(wd, [2600, 7500], [1, .56]);
    for (const [id, q] of pos) { const p = this.places.get(id); let room = 1; for (const [o, r] of pos) { const m = this.places.get(o); if (o !== id && (m.n > p.n || m.n === p.n && m.i < p.i)) room = Math.min(room, clamp((Math.hypot(q[0] - r[0], q[1] - r[1]) - 7) / 20)); } if (room > .03) this.dot(c, q, dk * room * (live.length ? 1 : pop(on))); }
    for (const l of live) { const u = (t - l.t1 + .05) / .7, q = pos.get(l.b.id); if (u > 0 && u < 1 && q) { c.beginPath(); c.arc(q[0], q[1], 16 + 54 * ease(u), 0, 7); c.strokeStyle = rgba(l.col, .85 * (1 - u)); c.lineWidth = 5 * (1 - u) + 1; c.stroke(); } }
    if (act) this.vehicle(c, cam, act, this.prog(act, t));
    if (on > 0 && t < this.tend + .1) this.names(c, t, wd, K, pos, live);
    this.heading(c, t, live); this.closing(c, cam, t, pos);
  }
  sky(c, cam) {
    const far = interp(cam.w, [1500, 6000], [.55, 1]), CC = dot(cam.C, cam.C); if (cam.w < 420 && cam.py > 500) return;
    for (const s of stars) { const z = dot(s.v, cam.f); if (z < .05) continue; const x = cam.px + cam.foc * dot(s.v, cam.r) / z, y = cam.py - cam.foc * dot(s.v, cam.u) / z; if (x < 0 || x > W || y < 0 || y > H) continue; const b = dot(cam.C, s.v); if (b < 0 && CC - b * b < 1.024) continue; c.fillStyle = `rgba(219,235,255,${.8 * s.m * far})`; c.beginPath(); c.arc(x, y, .7 + 1.3 * s.m, 0, 7); c.fill(); }
  }
  line(c, cam, l, k, d, w, style, step, from = 0) {
    c.beginPath(); let on = false; const A = l[k], L = l.L, put = P => { if (!cam.sees(P)) { on = false; return; } const q = cam.proj(P); on ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); on = true; };
    for (let i = 0; i < A.length && L[i] < d; i += step) if (L[i] >= d * from) put(A[i]); put(this.at(l, d, k)[0]); c.strokeStyle = style; c.lineWidth = w; c.lineCap = c.lineJoin = "round"; c.stroke();
  }
  dot(c, [x, y], k) { for (const [r, s] of [[17, "rgba(255,255,255,.34)"], [10.5, "rgba(13,23,41,.55)"], [8.5, "#fff"]]) { c.beginPath(); c.arc(x, y, Math.max(0, r * k), 0, 7); c.fillStyle = s; c.fill(); } }
  pill(c, p, x, y, a = 1, k = 1, small = false) {
    if (k < .03 || a < .004) return; const s = small ? 29 : 38, fh = s * .68, fw = fh * 4 / 3, px = s * .5, w = pillW(p.name, small), h = s * 1.62; x = clamp(x, w / 2 + 22, W - w / 2 - 22);
    c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(k, k); c.translate(-w / 2, -h); round(c, 0, 0, w, h, h * .36); c.fillStyle = "rgba(9,18,33,.8)"; c.fill(); c.strokeStyle = "rgba(255,255,255,.2)"; c.lineWidth = 1.6; c.stroke();
    c.save(); round(c, px, (h - fh) / 2, fw, fh, fh * .16); c.clip(); if (sheet) { const [i, j] = flagAt(p.cc); c.imageSmoothingQuality = "high"; c.drawImage(sheet, i * 88 + .5, j * 66 + .5, 87, 65, px, (h - fh) / 2, fw, fh); } c.restore(); text(c, p.name, px + fw + s * .36, h / 2 + s * .355, s, { wt: 600, al: "l", sh: 0 }); c.restore();
  }
  km(c, v, x, y, a) { const s = "+" + whole(v * this.u), w1 = wide(s, 44, 700), w = w1 + 9 + wide(this.unit, 26), x0 = clamp(x - w / 2, 24, W - 24 - w), yy = y + 8 * (1 - a); text(c, s, x0, yy, 44, { a, al: "l", sh: 1 }); text(c, this.unit, x0 + w1 + 9, yy, 26, { wt: 600, a, al: "l", sh: 1 }); }
  vehicle(c, cam, l, p) {
    if (l.by === "flight") {
      const d = p * l.len, [P, f] = this.at(l, d), [G, fg] = this.at(l, d, "G"); if (!cam.sees(P)) return; const lft = unit(cross(G, f)), up = cross(f, lft), b = -12 * Math.PI / 180 * Math.sin(Math.PI * p), lb = add(mul(lft, Math.cos(b)), up, Math.sin(b)), k = Math.min((140 + 34 * Math.sin(Math.PI * p)) * ease(p / .08) * ease((1 - p) / .06), Math.max(60, l.px * .75)), dep = dot(add(P, cam.C, -1), cam.f);
      if (k > 6) { const M = model("flight", l.col), q = dep / cam.foc; drawShadow(c, cam, M, G, fg, unit(cross(G, fg)), k * .92 * q, .3); drawModel(c, cam, M, P, f, lb, cross(f, lb), k * q); } return;
    }
    if (l.by !== "train") {
      const [P, f] = this.at(l, p * l.len), k = Math.min((l.by === "bus" ? 128 : l.by === "ferry" ? 96 : 88) * ease(p / .1) * ease((1 - p) / .08), (l.by === "ferry" ? .95 : .6) * l.px), q = dot(add(P, cam.C, -1), cam.f) / cam.foc, lf = unit(cross(P, f));
      if (k > 6 && cam.sees(P)) { const M = model(l.by, l.col); drawShadow(c, cam, M, P, f, lf, k * 1.1 * q, .34); drawModel(c, cam, M, P, f, lf, P, k * q); } return;
    }
    const tl = this.trainLen(l, cam), u = tl / 4, head = p * (l.len + tl), cars = []; for (let q = 0; q < 4; q++) { const d = head - (q + .5) * u; if (d < -.35 * u || d > l.len + .35 * u) continue; const [P, f] = this.at(l, d); cars.push([dot(add(P, cam.C, -1), cam.f), P, f, q, Math.min(ease((d + .35 * u) / (.7 * u)), ease((l.len + .35 * u - d) / (.7 * u)))]); }
    for (let [, P, f, q, a] of cars.sort((x, y) => y[0] - x[0])) { if (a < .05 || !cam.sees(P)) continue; if (q === 3) f = mul(f, -1); const lf = unit(cross(P, f)), M = model("coach", l.col, q === 0 || q === 3 ? "head" : ""); drawShadow(c, cam, M, P, f, lf, u * 1.12, .34 * a); drawModel(c, cam, M, P, f, lf, P, u, a); }
  }
  names(c, t, wd, K, pos, live) {
    const S = this.sc[Math.min(K, this.sc.length - 1)], l0 = this.legs[0], big = 1 - ease((t - l0.t0 - .10) / .25), hp = pos.get(this.home.id), soon = [];
    if (hp) {                                                                     // home keeps a small name, and starts with a large one
      const w = this.cuts[K - 1] && t < this.cuts[K - 1][1] ? ease((t - this.cuts[K - 1][0]) / (this.cuts[K - 1][1] - this.cuts[K - 1][0])) : 1, o1 = S.small?.get(this.home.id) || [0, -26], o0 = w < 1 ? this.sc[K - 1].small?.get(this.home.id) || o1 : o1, a = interp(wd, [2600, 4200], [1, 0]) * (1 - big);
      if (a > .01) this.pill(c, this.home, hp[0] + lerp(o0[0], o1[0], w), hp[1] + lerp(o0[1], o1[1], w), a, 1, true); if (big > 0) this.pill(c, this.home, hp[0], hp[1] - 26, big, pop((t - T0 + .45) / .32));
    }
    for (const q of this.hubs) { const a = ease((t - q.a) / .22) * (1 - ease((t - q.b) / .25)), p = pos.get(q.id), o = q.S.small.get(q.id); if (a > .01 && p) this.pill(c, this.places.get(q.id), p[0] + o[0], p[1] + o[1], a, 1, true); }
    const shown = new Map(); for (const l of live) {
      const u = t - l.t1 + .03, p = pos.get(l.b.id), nx = this.legs[l.i + 1]; if (u < 0 || !p) continue;
      let kt = l.t1 + (nx ? .62 : .9) + Math.max(0, (nx ? nx.t0 : l.t1) - l.t1 - .17); if (nx && nx.px < 330) kt = Math.min(kt, nx.t1 - (nx.px < 120 ? .30 : .16)); const a = ease(u / .16) * (1 - ease((t - kt) / .22)); if (a > .01) soon.push([l, p, a]);
      if (l.back) continue; let out; const N = nx?.sc;
      if (!nx) out = this.tend; else if (l.sc.hold) out = l.sc.te + (l === l.sc.legs[l.sc.legs.length - 1] ? .55 : .12); else if (N !== l.sc && N.hold) out = N.te + .12; else if (N === l.sc) out = l.sc.w / 1080 * 110 > kmBetween(l.b.V, nx.b.V) && nx.b !== this.home ? nx.t0 + .3 * (nx.t1 - nx.t0) : nx.t1 - .12; else out = nx.t0 + Math.min(.45, .35 * (nx.t1 - nx.t0));
      if (l.sc.small.has(l.b.id)) out = Math.min(out, nx ? nx.t0 + .10 : out); const v = 1 - ease((t - out) / .22), was = shown.get(l.b.id); if (v > .01) shown.set(l.b.id, [l, p, v, was ? 1 : pop(u / .28)]); else if (was) shown.delete(l.b.id);
    }
    for (const [l, p, a, k] of shown.values()) this.pill(c, l.b, p[0] + l.pill[0], p[1] + l.pill[1], a, k); for (const [l, p, a] of soon) this.km(c, l.km, p[0] + l.tag[0], p[1] + l.tag[1], a);
  }
  heading(c, t, live) {
    const a = ease((t - T0) / .4) * (1 - ease((t - this.tend) / .4)), ti = 1 - ease((t - 1.25) / .45);
    if (a > 0) {
      const g = c.createLinearGradient(0, 0, 0, 580); g.addColorStop(0, `rgba(3,8,18,${.74 * a})`); g.addColorStop(.55, `rgba(3,8,18,${.42 * a})`); g.addColorStop(1, "rgba(3,8,18,0)"); c.fillStyle = g; c.fillRect(0, 0, W, 580);
      const done = live.reduce((s, l) => s + l.km * this.prog(l, t), 0), cu = live[live.length - 1] || this.legs[0]; if (cu?.when) text(c, cu.when.toUpperCase(), W / 2, 262, 31, { wt: 600, a: .88 * a, tr: 6, sh: .6 }); this.total(c, done, 366, 104, 44, a, .6);
    }
    if (ti > 0) { const s = Math.min(98, 98 * 960 / Math.max(wide(this.title[0], 98, 700), wide(this.title[1], 98, 700), 1)); text(c, this.title[0], W / 2, 330, s, { a: ti, sh: .5 }); text(c, this.title[1], W / 2, 330 + s * 1.14, s, { a: ti, sh: .5, col: GOLD }); }
  }
  total(c, v, y, s1, s2, a, sh) { const n = whole(v * this.u), dw = Math.max(...[..."0123456789"].map(d => wide(d, s1, 700))), w1 = [...n].reduce((s, ch) => s + (ch >= "0" && ch <= "9" ? dw : wide(ch, s1, 700)), 0), gap = s1 * .15, x0 = W / 2 - (w1 + gap + wide(this.unit, s2)) / 2; text(c, n, x0, y, s1, { a, al: "l", tab: true, sh }); text(c, this.unit, x0 + w1 + gap, y, s2, { wt: 600, a: .9 * a, al: "l", sh }); }
  closing(c, cam, t, pos) {
    const R = this.sc.find(S => S.kind === "region"), E = this.sc[this.sc.length - 1], put = (list, a, k) => { for (const [p, dx, dy] of list) { const q = pos.get(p.id); if (q) this.pill(c, p, q[0] + dx, q[1] + dy, a, k, true); } };
    if (R) { const a = ease((t - this.tend - .55) / .35) * (1 - ease((t - this.tglobe - .05) / .25)); if (a > 0) put(R.names ||= this.spread(this.camera(this.tglobe - .6), R.list, [], 16), a, .92 + .08 * a); }
    const a = ease((t - this.tglobe - 1.15) / .4); if (a > 0) {
      if (!this.globe) { const g = c.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, `rgba(3,8,18,${.72 * a})`); g.addColorStop(.6, `rgba(3,8,18,${.40 * a})`); g.addColorStop(1, "rgba(3,8,18,0)"); c.fillStyle = g; c.fillRect(0, 0, W, 420); }
      if (!E.names) { const cm = this.camera(this.dur - 1.5); let list = E.list; if (this.globe) { list = [this.home]; while (list.length < 6) { const far = E.list.filter(p => dot(unit(cm.C), p.V) > .16).map(p => [Math.min(...list.map(q => dist(p.V, q.V))), p]).sort((x, y) => y[0] - x[0])[0]; if (!far || far[0] < .22) break; list.push(E.list.filter(p => dist(p.V, far[1].V) < .09).sort((x, y) => y.n - x.n || x.i - y.i)[0]); } } E.names = this.spread(cm, list, [[132, 1176, 948, 1700], [100, 120, 980, 250]], 12); }
      put(E.names, a, .9 + .1 * a); const full = wide(this.title.join(" "), 58, 700), s = 58 * Math.min(1, 980 / full), w1 = wide(this.title[0], s, 700), x = W / 2 - full * s / 116; text(c, this.title[0], x, 214, s, { a, al: "l", sh: .5 }); text(c, this.title[1], x + w1 + wide(" ", s, 700), 214, s, { a, al: "l", sh: .5, col: GOLD });
    }
    if (t > this.tcard) this.card(c, t);
  }
  card(c, t) {
    const a = ease((t - this.tcard) / .55), x = 132, w = 816, h = 462, y = Math.round(1186 + 46 * (1 - a)), S = this.sum ||= this.stats(), k = c.canvas.width / W, g = this.glass ||= [document.createElement("canvas"), document.createElement("canvas")];
    g[0].width = 102; g[0].height = 58; g[1].width = 26; g[1].height = 15; let q = g[0].getContext("2d"); q.drawImage(c.canvas, x * k, y * k, w * k, h * k, 0, 0, 102, 58); q = g[1].getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(g[0], 0, 0, 26, 15);
    c.save(); round(c, x, y, w, h, 54); c.clip(); c.globalAlpha = a; c.imageSmoothingQuality = "high"; c.drawImage(g[1], x - 8, y - 8, w + 16, h + 16); c.fillStyle = "rgba(10,20,34,.55)"; c.fillRect(x, y, w, h); c.restore(); round(c, x + 1, y + 1, w - 2, h - 2, 53); c.strokeStyle = `rgba(255,255,255,${.26 * a})`; c.lineWidth = 2; c.stroke();
    this.total(c, S.km * (1 - (1 - clamp((t - this.tcard - .1) / 1.15)) ** 3), y + 160, 132, 54, a, .35); c.fillStyle = `rgba(255,255,255,${.2 * a})`; c.fillRect(x + 56, y + 205, w - 112, 2); c.fillRect(W / 2 - 1, y + 230, 2, 104); c.fillRect(x + 56, y + 360, w - 112, 2);
    for (const [n, one, many, xx] of [[S.places, "PLACE", "PLACES", x + w * .27], [S.countries, "COUNTRY", "COUNTRIES", x + w * .73]]) { text(c, String(n), xx, y + 290, 72, { a, sh: .35 }); text(c, n === 1 ? one : many, xx, y + 332, 25, { wt: 600, a: .8 * a, tr: 4, sh: .3 }); }
    const line = S.line.join("  ·  "); text(c, line, W / 2, y + 419, Math.min(33, 33 * 700 / wide(line, 33)), { wt: 600, a: .95 * a, sh: .3 }); text(c, "Imagery: NASA Blue Marble   ·   Map data: Natural Earth", W / 2, y + h + 42, 21, { wt: 500, a: .62 * a, sh: .6 });
  }
}
