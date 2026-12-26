// Little solid models of a plane, train, bus, car and ferry. x is forward (length 1), y is left, z is up.
import { add, cross, dot, mul, unit } from "./geo.js?v=4f7ebd4d";

const WHITE = [.97, .98, 1], GLASS = [.13, .17, .25], TAU = 2 * Math.PI;
const flip = (p, s) => s < 0 ? p : p.slice().reverse();
const face = (F, p, c, cull = true) => F.push({ p, c, cull });

function rings(F, st, n, colour) {
  const a = [...Array(n)].map((_, i) => TAU * i / n + Math.PI / n), R = st.map(([x, r, z]) => a.map(t => [x, r * Math.cos(t), z + r * Math.sin(t)]));
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n; k++) { const q = (k + 1) % n; face(F, [R[i][k], R[i][q], R[i + 1][q], R[i + 1][k]], colour(i, a[k] + Math.PI / n)); }
}
function box(F, x0, x1, w0, w1, z0, z1, c, top) {
  for (const s of [1, -1]) face(F, flip([[x0, s * w0, z0], [x1, s * w0, z0], [x1, s * w1, z1], [x0, s * w1, z1]], s), c);
  face(F, [[x1, -w0, z0], [x1, w0, z0], [x1, w1, z1], [x1, -w1, z1]], c); face(F, [[x0, w0, z0], [x0, -w0, z0], [x0, -w1, z1], [x0, w1, z1]], c);
  if (top) face(F, [[x0, -w1, z1], [x1, -w1, z1], [x1, w1, z1], [x0, w1, z1]], top);
}
function wheels(F, xs, w, r) {
  for (const x of xs) for (const s of [1, -1]) for (const [k, off, c] of [[1, .006, [.09, .10, .13]], [.45, .012, [.72, .75, .80]]])
    face(F, flip([...Array(10)].map((_, i) => [x + r * k * Math.cos(TAU * i / 10), s * (w + off), r + r * k * Math.sin(TAU * i / 10)]), s), c);
}
const lamps = (F, y, w, z0, z1) => { for (const s of [1, -1]) face(F, [[.503, s * y - w, z0], [.503, s * y + w, z0], [.503, s * y + w, z1], [.503, s * y - w, z1]], [1, .97, .80]); };

const make = {
  flight(acc) {
    const F = [], G = [.80, .84, .90];
    rings(F, [[.5, .004, -.012], [.482, .022, -.009], [.45, .038, -.004], [.4, .051, 0], [.31, .057, 0], [-.12, .057, 0], [-.27, .05, .006], [-.39, .033, .02], [-.5, .01, .036]], 12, (i, t) => i === 2 && t % TAU > .35 && t % TAU < Math.PI - .35 ? [.16, .20, .28] : WHITE);
    for (const s of [1, -1]) {
      const Y = p => p.map(([x, y, z]) => [x, s * y, z]);
      face(F, Y([[.135, .045, -.02], [-.115, .5, .03], [-.168, .5, .03], [-.08, .19, -.004], [-.095, .045, -.02]]), G, false);
      face(F, Y([[-.108, .497, .03], [-.172, .497, .03], [-.192, .52, .092], [-.158, .52, .092]]), acc, false);
      face(F, Y([[-.365, .02, .03], [-.468, .185, .042], [-.505, .185, .042], [-.462, .02, .034]]), G, false);
      const E = []; rings(E, [[.125, .02, -.05], [.105, .028, -.05], [.01, .026, -.048], [-.02, .016, -.046]], 8, i => i ? WHITE : acc);
      for (const f of E) face(F, f.p.map(([x, y, z]) => [x, y + s * .165, z]), f.c);
    }
    face(F, [[-.315, 0, .048], [-.452, 0, .205], [-.508, 0, .205], [-.48, 0, .04]], acc, false); return F;
  },
  coach(acc, kind) {
    const F = [], w = .165, h = .30, W = [.96, .97, .99], R = [.86, .89, .94], x0 = -.475, x1 = kind === "head" ? .2 : .475;
    for (const s of [1, -1]) {
      const side = (z0, z1, c) => face(F, flip([[x0, s * w, z0], [x1, s * w, z0], [x1, s * w, z1], [x0, s * w, z1]], s), c);
      side(.03, .11, acc); side(.11, .215, GLASS); side(.215, h - .03, W);
      face(F, flip([[x0, s * w, h - .03], [x1, s * w, h - .03], [x1, s * w * .72, h], [x0, s * w * .72, h]], s), R);
    }
    face(F, [[x0, -w * .72, h], [x1, -w * .72, h], [x1, w * .72, h], [x0, w * .72, h]], R);
    for (const c of kind === "head" ? [-.27] : [-.27, 0, .27]) face(F, [[c - .075, -w * .4, h + .012], [c + .075, -w * .4, h + .012], [c + .075, w * .4, h + .012], [c - .075, w * .4, h + .012]], [.66, .71, .78], false);
    face(F, [[x0, w, .03], [x0, -w, .03], [x0, -w, h - .03], [x0, w, h - .03]], [.55, .60, .68]);
    if (kind === "head") {
      const n = .56, z = .10;
      face(F, [[x1, -w * .72, h], [.4, -w * .55, .2], [.4, w * .55, .2], [x1, w * .72, h]], GLASS);
      face(F, [[.4, -w * .55, .2], [n, -w * .3, z], [n, w * .3, z], [.4, w * .55, .2]], acc); face(F, [[n, -w * .3, z], [n, -w * .3, .03], [n, w * .3, .03], [n, w * .3, z]], acc);
      for (const s of [1, -1]) {
        face(F, flip([[x1, s * w, .03], [.4, s * w * .86, .03], [.4, s * w * .55, .2], [x1, s * w * .72, h], [x1, s * w, h - .03]], s), W);
        face(F, flip([[.4, s * w * .86, .03], [n, s * w * .3, .03], [n, s * w * .3, z], [.4, s * w * .55, .2]], s), acc);
      }
    }
    return F;
  },
  bus(acc) {
    const F = [], w = .15, R = acc.map(c => Math.min(1, c * .8 + .2));
    box(F, -.5, .5, w, w, .035, .135, acc); box(F, -.5, .5, w, w, .135, .17, WHITE); box(F, -.5, .5, w, w * .97, .17, .29, GLASS); box(F, -.5, .49, w * .97, w * .9, .29, .345, WHITE, R);
    for (const x of [-.3, -.12, .06, .24]) for (const s of [1, -1]) face(F, flip([[x - .01, s * (w + .002), .17], [x + .01, s * (w + .002), .17], [x + .01, s * (w * .97 + .002), .29], [x - .01, s * (w * .97 + .002), .29]], s), WHITE);
    lamps(F, .095, .03, .075, .11); box(F, -.3, -.02, w * .52, w * .46, .345, .378, [.86, .89, .94], [.95, .97, 1]); wheels(F, [-.3, .31], w, .052); return F;
  },
  car(acc) {
    const F = [], w = .205, a = w * .9, b = w * .74, z = .195, t = .335;
    box(F, -.5, .5, w, w, .06, .15, acc, acc); box(F, -.47, .47, w, w * .93, .15, z, acc, acc);
    for (const s of [1, -1]) face(F, flip([[-.4, s * a, z], [.17, s * a, z], [.03, s * b, t], [-.3, s * b, t]], s), GLASS);
    face(F, [[.17, -a, z], [.17, a, z], [.03, b, t], [.03, -b, t]], GLASS); face(F, [[-.4, a, z], [-.4, -a, z], [-.3, -b, t], [-.3, b, t]], GLASS);
    face(F, [[-.3, -b, t], [.03, -b, t], [.03, b, t], [-.3, b, t]], acc.map(c => Math.min(1, c * .55 + .45))); lamps(F, .135, .04, .095, .13); wheels(F, [-.3, .31], w, .072); return F;
  },
  ferry(acc) {
    const F = [], K = [.80, .74, .64], st = [[-.5, .12], [-.26, .15], [.1, .15], [.31, .108], [.5, .006]];
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) for (const [z0, z1, f0, f1, c] of [[0, .062, .74, .92, acc], [.062, .112, .92, 1, WHITE]]) {
      const [xa, wa] = st[i], [xb, wb] = st[i + 1]; face(F, flip([[xa, s * wa * f0, z0], [xb, s * wb * f0, z0], [xb, s * wb * f1, z1], [xa, s * wa * f1, z1]], s), c);
    }
    face(F, [[-.5, .12, .112], [-.5, -.12, .112], [-.5, -.089, 0], [-.5, .089, 0]].reverse(), acc); face(F, [...st.map(([x, w]) => [x, -w, .112]), ...st.slice().reverse().map(([x, w]) => [x, w, .112])], K);
    box(F, -.38, .17, .118, .11, .112, .196, GLASS); box(F, -.41, .2, .126, .126, .196, .212, WHITE, WHITE);
    for (const x of [-.28, -.17, -.06, .05]) for (const s of [1, -1]) face(F, flip([[x - .012, s * .1185, .112], [x + .012, s * .1185, .112], [x + .012, s * .1115, .196], [x - .012, s * .1115, .196]], s), WHITE);
    box(F, -.02, .13, .08, .07, .212, .29, GLASS); box(F, -.04, .15, .086, .086, .29, .304, WHITE, WHITE); box(F, -.27, -.18, .036, .03, .212, .318, acc, [.2, .23, .3]); return F;
  }
};

const cache = new Map();
export function model(kind, colour, part = "") {
  const id = kind + part + colour; if (cache.has(id)) return cache.get(id);
  const F = make[kind](colour, part);
  for (const f of F) { let n = [0, 0, 0]; f.p.forEach((v, i) => n = add(n, cross(v, f.p[(i + 1) % f.p.length]))); f.n = unit(n); }
  cache.set(id, F); return F;
}
const place = (v, P, f, l, u, k) => [0, 1, 2].map(i => P[i] + k * (v[0] * f[i] + v[1] * l[i] + v[2] * u[i]));

export function drawModel(c, cam, F, P, f, l, u, k, alpha = 1) {
  const L = add(add(mul(cam.r, -.45), cam.u, .5), cam.f, -.74), out = [];
  for (const a of F) {
    const w = a.p.map(v => place(v, P, f, l, u, k)), n = [0, 1, 2].map(i => a.n[0] * f[i] + a.n[1] * l[i] + a.n[2] * u[i]);
    let m = [0, 0, 0]; for (const v of w) m = add(m, v, 1 / w.length);
    const to = dot(add(cam.C, m, -1), n); if (a.cull && to <= 0) continue;
    out.push([dot(add(m, cam.C, -1), cam.f), w, a.c, .56 + .46 * Math.max(0, dot(n, L) * (to > 0 ? 1 : -1))]);
  }
  out.sort((a, b) => b[0] - a[0]); c.lineJoin = "round"; c.lineWidth = .8; c.globalAlpha = alpha;
  for (const [, w, col, s] of out) {
    c.fillStyle = c.strokeStyle = `rgb(${col.map(v => Math.min(255, Math.round(v * s * 255))).join()})`;
    c.beginPath(); w.forEach((v, i) => { const q = cam.proj(v); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); c.stroke();
  }
  c.globalAlpha = 1;
}
export function drawShadow(c, cam, F, P, f, l, k, alpha) {                        // the model pressed flat on the ground
  c.beginPath();
  for (const a of F) {
    const q = a.p.map(v => cam.proj(place([v[0], v[1], 0], P, f, l, P, k))); let s = 0; q.forEach((v, i) => { const w = q[(i + 1) % q.length]; s += v[0] * w[1] - w[0] * v[1]; });
    (s < 0 ? q.reverse() : q).forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.closePath();
  }
  c.fillStyle = `rgba(0,0,0,${alpha})`; c.fill("nonzero");
}
