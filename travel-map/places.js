// Finds towns by name, and reads trips out of a pasted list.
import { file } from "./globe.js";

export const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[łŁ]/g, "l").replace(/[øØ]/g, "o").replace(/[đĐ]/g, "d").replace(/ı/g, "i").replace(/ß/g, "ss").replace(/[æÆ]/g, "ae").replace(/[’‘'`ʻʼ.]/g, "").replace(/[-–]/g, " ").replace(/\s+/g, " ").trim().toLowerCase().replace(/\bsaint\b/g, "st").replace(/\bsainte\b/g, "ste");
let names; try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch { names = { of: c => c }; }
export const country = cc => { try { return names.of(cc) || cc; } catch { return cc; } };
const ALSO = { usa: "US", "united states of america": "US", america: "US", uk: "GB", "great britain": "GB", england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB", uae: "AE", emirates: "AE", korea: "KR", "south korea": "KR", "north korea": "KP", russia: "RU", vietnam: "VN", "czech republic": "CZ", czechia: "CZ", holland: "NL", "the netherlands": "NL", "hong kong": "HK", macau: "MO", macao: "MO", turkey: "TR", turkiye: "TR", burma: "MM", myanmar: "MM", bharat: "IN", "ivory coast": "CI", bosnia: "BA", "republic of ireland": "IE", tanzania: "TZ", bolivia: "BO", laos: "LA", moldova: "MD", palestine: "PS", "north macedonia": "MK", swaziland: "SZ", vatican: "VA" };

export class Atlas {
  constructor() { this.rows = []; this.names = new Map(); this.states = new Map(); this.regions = new Map(); this.codes = new Map(Object.entries(ALSO)); }
  load() {
    return this.job ||= (async () => {
      const [t, r, f] = await Promise.all([file("data/towns.csv", "text"), file("data/regions.csv", "text"), file("data/airports.csv", "text").catch(() => "")]);
      this.air = new Map(f.split("\n").slice(1).filter(Boolean).map(l => { const [code, name, rg, cc, lat, lon] = l.split(","); return [code, { name, rg, cc, lat: +lat, lon: +lon, f: plain(name), rank: 0, air: code }]; }));
      for (const l of r.split("\n").slice(1)) { const i = l.indexOf(","); if (i > 0) { const k = l.slice(0, i), n = l.slice(i + 1), f = plain(n); this.regions.set(k, n); this.states.has(f) ? this.states.get(f).push(k) : this.states.set(f, [k]); } }
      this.add(t); for (const cc of new Set(this.rows.map(p => p.cc))) { this.codes.set(plain(country(cc)), cc); this.codes.set(cc.toLowerCase(), cc); } this.ready = true;
    })().catch(e => { this.job = null; throw e; });
  }
  small() { return this.more ||= file("data/villages.csv", "text").then(t => this.add(t)).catch(e => { this.more = null; throw e; }); }
  add(csv) { for (const l of csv.split("\n").slice(1)) { const [name, rg, cc, lat, lon] = l.split(","); if (!lon) continue; const p = { name, rg, cc, lat: +lat, lon: +lon, f: plain(name), rank: this.rows.length }; this.rows.push(p); this.names.has(p.f) ? this.names.get(p.f).push(p) : this.names.set(p.f, [p]); } }
  region(p) { return this.regions.get(p.cc + "." + p.rg) || ""; }
  about(p) { if (p.air) return `${p.air} airport, ${country(p.cc)}`; return [this.region(p), country(p.cc)].filter((v, i, a) => v && a.indexOf(v) === i && v !== p.name).join(", ") || country(p.cc); }

  // "28.61, 77.20" or "My village (28.61, 77.20)"
  static point(q) { const m = q.match(/^(.*?)[\s(]*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*\)?\s*$/i); if (!m) return null; const la = +m[2] * (/s/i.test(m[3] || "") ? -1 : 1), lo = +m[4] * (/w/i.test(m[5] || "") ? -1 : 1); return Math.abs(la) <= 90 && Math.abs(lo) <= 180 && (m[2] + m[4]).includes(".") ? { name: m[1].replace(/[,(\s]+$/, "").trim(), lat: la, lon: lo } : null; }
  nearest(la, lo) { let b = null, d = 1e9; const k = Math.cos(la * Math.PI / 180); for (const p of this.rows) { const e = (p.lat - la) ** 2 + ((p.lon - lo) * k) ** 2; if (e < d) { d = e; b = p; } } return b; }

  scan(name, hints, limit, exact) {
    const out = [[], [], [], []], fit = p => hints.every(h => { const cc = this.codes.get(h); return cc ? p.cc === cc : plain(this.region(p)).startsWith(h) || plain(country(p.cc)).startsWith(h) || p.rg.toLowerCase() === h; });
    for (const p of exact ? this.names.get(name) || [] : this.rows) { const f = p.f; let k = -1; if (f === name) k = 0; else if (!exact) { if (f.startsWith(name)) k = 1; else if (name.length > 2 && f.includes(" " + name)) k = 2; } if (k < 0 || out[k].length >= limit * 3 || (hints.length && !fit(p))) continue; out[k].push(p); }
    return out;
  }
  async search(q, limit = 7) {
    await this.load(); const pt = Atlas.point(q); if (pt) { const n = this.nearest(pt.lat, pt.lon); return [{ name: pt.name || "My stop", cc: n.cc, rg: n.rg, lat: pt.lat, lon: pt.lon, pin: true }]; }
    const code = /^\s*[A-Z]{3}\s*$/.test(q) && this.air.get(q.trim()); const [a, ...h] = q.split(",").map(plain); if (!a) return []; const hints = h.filter(Boolean); const run = () => { const [e, s, w] = this.scan(a, hints, limit), seen = new Set, L = [], big = s[0] && e[0] && s[0].rank * 8 < e[0].rank ? [s[0]] : []; for (const p of [...big, ...e.slice(0, 5), ...s, ...w]) { const k = p.f + p.cc + p.rg; if (!seen.has(k)) { seen.add(k); L.push(p); } if (L.length >= limit) break; } return L; };
    let L = run(); if (L.length < 3 && a.length > 2) { try { await this.small(); L = run(); } catch { /* towns alone will do */ } }
    const cc = !hints.length && (a.length > 3 || a in ALSO) && this.codes.get(a), top = cc ? this.largest(p => p.cc === cc, 5) : hints.length || a.length < 4 ? [] : this.state(a), own = L.find(p => p.f === a);      // a country or a state: its largest towns
    if (top.length) L = this.outranks(top[0], own) ? [...top, ...L] : cc ? [own, ...top, ...L] : L; if (code) L = [code, ...L];
    return L.filter((p, i, A) => A.findIndex(q => q.cc === p.cc && Math.abs(q.lat - p.lat) < .005 && Math.abs(q.lon - p.lon) < .005) === i).slice(0, limit);
  }
  state(a) { const R = [...(this.states.get(a) || [])]; if (a.length > 4) for (const [n, k] of this.states) if (n.startsWith(a + " ")) R.push(...k); return R.flatMap(k => this.largest(p => p.cc + "." + p.rg === k, 2)).sort((p, q) => p.rank - q.rank); }      // "kerala": its largest towns
  largest(test, n) { const out = []; for (const p of this.rows) { if (!test(p)) continue; const i = out.findIndex(q => q.lat === p.lat && q.lon === p.lon); if (i >= 0) out[i] = p; else if (out.length < n) out.push(p); else break; } return out; }      // a town's other names come just before its usual one
  outranks(big, own) { return !own || (own.rank > 9000 && big.rank * 8 < own.rank); }             // "California" means the state, not a village of that name
  async find(q, from) {                                                           // one best answer, or null
    await this.load(); const pt = Atlas.point(q); if (pt) return (await this.search(q))[0]; q = q.replace(/\s*\([^)]*\)/g, "").replace(/\s*\/[^,]*/g, "").trim(); const code = this.air.get(q.split(",")[0].trim()); if (code) return code;      // "Delhi (DEL)", "DEL"
    const parts = q.split(",").map(plain).filter(Boolean); if (!parts.length) return null; const near = L => from && L.length > 1 ? L.slice(0, 6).map((p, i) => [Math.min(1.5, Math.hypot(p.lat - from.lat, (p.lon - from.lon) * Math.cos(p.lat * Math.PI / 180)) / 40) + i, p]).sort((x, y) => x[0] - y[0])[0][1] : L[0];
    const land = parts.length > 1 && this.codes.has(parts[parts.length - 1]);    // a named country is never ignored
    const st = parts.length < 3 && parts[0].length > 3 ? this.state(parts[0]).find(p => land ? p.cc === this.codes.get(parts[1]) : parts.length === 1) : null, as = st && { ...st, name: q.split(",")[0].trim() }; const own = this.scan(parts[0], land ? parts.slice(-1) : [], 1, true)[0][0]; if (st && this.outranks(st, own)) return as;
    const cc = parts.length === 1 && this.codes.get(parts[0]), top = cc && this.rows.find(p => p.cc === cc); if (top && this.outranks(top, own)) return { ...top, name: q };      // "Iceland" becomes its largest town
    for (const more of [false, true]) { if (more) { try { await this.small(); } catch { break; } } for (const h of land ? [parts.slice(1), parts.slice(-1)] : [parts.slice(1), parts.slice(-1), []]) { if (h.length >= parts.length) continue; const e = this.scan(parts[0], h, 6, true)[0]; if (e.length) return h.length ? e[0] : near(e); } }
    const trimmed = parts[0].replace(/\b(city|town|airport|international|railway station|station|junction|jn|central|district)\b/g, "").replace(/\s+/g, " ").trim(); if (trimmed && trimmed !== parts[0]) return this.find([trimmed, ...parts.slice(1)].join(","), from);
    const s = parts[0].length > 3 ? this.scan(parts[0], land ? parts.slice(-1) : parts.slice(1), 6) : [[], [], []]; const whole = s[1].find(p => p.f.startsWith(parts[0] + " ")) || s[2][0]; if (whole) return whole; if (st) return as;
    return null;
  }
}

// ---- reading a pasted list ----
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const HOW = [["flight", /\b(flight|flights|flew|fly|plane|air|airplane|aeroplane)\b/i], ["train", /\b(train|rail|railway|metro|tram|subway)\b/i], ["bus", /\b(bus|coach)\b/i], ["ferry", /\b(ferry|boat|ship|cruise|sea)\b/i], ["car", /\b(car|drive|drove|driving|road|taxi|cab|bike|motorbike|motorcycle|uber|ola|auto)\b/i]];
export function when(s) {
  if (!s) return { m: null, y: null }; let m = s.match(/\b(20\d\d|19\d\d)[-/.](\d{1,2})(?:[-/.]\d{1,2})?\b/); if (m && +m[2] >= 1 && +m[2] <= 12) return { m: +m[2] - 1, y: +m[1] };
  m = s.match(/\b\d{1,2}[-/.](\d{1,2})[-/.](20\d\d|19\d\d)\b/); if (m && +m[1] >= 1 && +m[1] <= 12) return { m: +m[1] - 1, y: +m[2] };
  const k = s.toLowerCase().match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/), y = s.match(/\b(19|20)\d\d\b/); return { m: k ? MON.indexOf(k[1]) : null, y: y ? +y[0] : null };
}
const isWhen = s => /^[\s\d/.,'-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)?[a-z]*[\s\d/.,'-]*$/i.test(s) && (when(s).m !== null || when(s).y !== null);
const isHow = s => HOW.some(([, r]) => r.test(s)) && s.trim().split(/\s+/).length <= 3;
export function readLine(line) {                                                  // { from, to, by, m, y, km } or null
  let s = line.replace(/^[\s>*•\-–]+/, "").replace(/^\d+[.)]\s+/, "").replace(/[`*]/g, "").trim(); if (!s || /^[|\s:\-–]+$/.test(s) || /^(month|date)\b.*\bfrom\b/i.test(s)) return null;
  let by = null, w = { m: null, y: null }, km = null, route = []; const k = s.match(/(?:^|[|,;\s(])([\d,]{1,7}(?:\.\d+)?)\s*(km|kms|kilometres|kilometers|mi|miles)\b/i); if (k) { km = +k[1].replace(/,/g, "") * (/^mi/i.test(k[2]) ? 1.609344 : 1); s = s.replace(k[0], k[0][0] === "|" ? "|" : " "); }
  if (s.includes("|") || s.includes("\t")) { for (const f of s.split(/[|\t]/).map(v => v.trim()).filter(Boolean)) { if (!by && isHow(f)) by = HOW.find(([, r]) => r.test(f))[0]; else if (w.m === null && w.y === null && isWhen(f)) w = when(f); else route.push(f); } if (route.length === 1) route = route[0].split(/\s*(?:→|➔|⟶|->|=>|>|\bto\b)\s*/i); }
  else {
    const h = s.match(/[,;\s(]+(?:by\s+)?(flight|plane|air|train|rail|bus|coach|car|road|taxi|cab|bike|ferry|boat|ship)\b\)?/i); if (h) { by = HOW.find(([, r]) => r.test(h[1]))[0]; s = s.replace(h[0], " , "); }
    const d = s.match(/[,;(\s]*(?:\bin\b|\bon\b)?\s*\(?((?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+\d{1,2}(?:st|nd|rd|th)?\b)?,?(?:\s*(?:19|20)\d\d)?|(?:19|20)\d\d-\d\d(?:-\d\d)?)\)?[:\s,;-]*/i); if (d) { w = when(d[1]); s = s.replace(d[0], " , "); }
    route = s.replace(/^[\s,;:]+|[\s,;:]+$/g, "").replace(/\s+,/g, ",").replace(/(,\s*)+/g, ", ").split(/\s*(?:→|➔|⟶|->|=>|>)\s*|\s+to\s+|\s+[-–—]\s+/i);
  }
  route = route.map(r => r.replace(/^[\s,;:]+|[\s,;:]+$/g, "")).filter(Boolean); return route.length >= 2 ? { route, by, ...w, km } : null;
}
export async function readList(text, atlas) {
  const known = new Map(), look = async (n, near) => { const k = plain(n); if (!known.has(k)) known.set(k, await atlas.find(n, near)); return known.get(k); }, stops = [], lost = [], joined = [], far = (a, b) => Math.hypot(a.lat - b.lat, a.lon - b.lon) > 7 ? "flight" : "car"; let start = null, cur = null; const same = (a, b) => a && b && Math.hypot(a.lat - b.lat, a.lon - b.lon) < .02;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || /^```/.test(line.trim())) continue; const r = readLine(line); if (!r) { if (/[a-z]/i.test(line) && /(→|->|>|\||\bto\b)/i.test(line) && !/^(month|date)\b.*\bfrom\b/i.test(line.trim())) lost.push([line.trim(), ""]); continue; }
    const P = []; let ok = true; for (const n of r.route) { const p = await look(n, P[P.length - 1] || cur); if (!p) { if (/[|→>]/.test(line) || n.trim().split(/\s+/).length < 5) lost.push([line.trim(), n]); ok = false; break; } P.push(p); } if (!ok) continue;
    if (!start) start = cur = P[0]; if (!same(cur, P[0])) { const by = far(cur, P[0]); joined.push([cur.name, P[0].name, by]); stops.push({ place: P[0], by, m: r.m, y: r.y }); cur = P[0]; }
    for (const p of P.slice(1)) { if (same(cur, p)) continue; stops.push({ place: p, by: r.by || far(cur, p), m: r.m, y: r.y, km: P.length === 2 && r.km ? Math.round(r.km) : null }); cur = p; }
  }
  return { start, stops, lost, joined };
}
