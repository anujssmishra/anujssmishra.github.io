// The page: the list of trips, the place search, the player's buttons, and saving the video.
import { Stage } from "./stage.js?v=4f7ebd4d";
import { Atlas, country, plain, readList } from "./places.js?v=4f7ebd4d";
import { flagAt, LONGER } from "./film.js?v=4f7ebd4d";
import { vec, kmBetween, samePlace as same } from "./geo.js?v=4f7ebd4d";

const $ = id => document.getElementById(id), MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], HOWS = [["flight", "Plane"], ["train", "Train"], ["bus", "Bus"], ["car", "Car"], ["ferry", "Ferry"]], BY = { flight: "by plane", train: "by train", bus: "by bus", car: "by car", ferry: "by ferry" };
const ICON = {
  flight: "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z",
  train: "M12 2c-4 0-8 .5-8 4v9.5A3.5 3.5 0 0 0 7.500 19L6 20.5v.5h2.200l2-2H14l2 2h2v-.5L16.500 19a3.5 3.5 0 0 0 3.500-3.500V6c0-3.500-3.600-4-8-4zM7.500 17a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zM11 10H6V6h5zm2 0V6h5v4zm3.500 7a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3z",
  bus: "M4 16c0 .900.400 1.700 1 2.200V20c0 .600.400 1 1 1h1c.600 0 1-.400 1-1v-1h8v1c0 .600.400 1 1 1h1c.600 0 1-.400 1-1v-1.800c.600-.500 1-1.300 1-2.200V6c0-3.500-3.600-4-8-4s-8 .500-8 4zm3.500 1a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zm9 0a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zM18 11H6V6h12z",
  car: "M18.900 6c-.200-.600-.700-1-1.400-1h-11c-.700 0-1.200.400-1.400 1L3 12v8c0 .600.400 1 1 1h1c.600 0 1-.400 1-1v-1h12v1c0 .600.400 1 1 1h1c.600 0 1-.400 1-1v-8zM6.500 16a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zm11 0a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zM5 11l1.500-4.500h11L19 11z",
  ferry: "M20 21c-1.400 0-2.800-.500-4-1.300-2.400 1.700-5.600 1.700-8 0C6.800 20.500 5.400 21 4 21H2v2h2c1.400 0 2.700-.300 4-1 2.500 1.300 5.500 1.300 8 0 1.300.700 2.600 1 4 1h2v-2zM3.900 19H4c1.600 0 3-.900 4-2 1 1.100 2.400 2 4 2s3-.900 4-2c1 1.100 2.400 2 4 2h.100l1.900-6.700c.200-.500-.100-1.100-.700-1.300L20 10.600V6c0-1.100-.900-2-2-2h-3V1H9v3H6c-1.100 0-2 .900-2 2v4.600L2.700 11c-.600.200-.900.800-.700 1.300zM6 6h12v4l-6-2-6 2z",
  pin: "M12 2a7 7 0 0 0-7 7c0 5.200 7 13 7 13s7-7.800 7-13a7 7 0 0 0-7-7zm0 9.500a2.500 2.500 0 1 1 0-5 2.500 2.500 0 0 1 0 5z", play: "M8 5v14l11-7z", pause: "M7 5h4v14H7zM13 5h4v14h-4z", full: "M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z"
};
const svg = (k, s = 24) => { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); for (const [n, v] of [["viewBox", "0 0 24 24"], ["width", s], ["height", s], ["aria-hidden", "true"]]) e.setAttribute(n, v); p.setAttribute("d", ICON[k]); e.append(p); return e; };
function el(tag, props = {}, ...kids) {                                           // el("button", { class: "go", onclick }, "Add")
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "class") e.className = v; else if (k in e && typeof v !== "string") e[k] = v; else e.setAttribute(k, v === true ? "" : v); }
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e;
}
const flag = cc => { const [x, y] = flagAt(cc); return el("span", { class: "flag", style: `--i:${x};--j:${y}` }); };
const now = new Date(), YEAR = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear(), touch = matchMedia("(pointer: coarse)").matches, still = matchMedia("(prefers-reduced-motion: reduce)").matches, glide = still ? "auto" : "smooth";      // in January people look back at the year that has just ended

// ---- what the person has entered ----
const town = (name, cc, lat, lon) => ({ name, cc, lat, lon }), DEL = town("Delhi", "IN", 28.652, 77.231), IST = town("Istanbul", "TR", 41.014, 28.95), ATH = town("Athens", "GR", 37.984, 23.728), local = /-(US|GB|LR)$/i.test(navigator.language || "") ? "mi" : "km";
const sample = () => ({ sample: true, auto: true, title: ["A year of", "good trips"], unit: local, pace: 1, start: DEL, stops: [
  { place: town("Agra", "IN", 27.18, 78.02), by: "train", m: 1 }, { place: town("Jaipur", "IN", 26.92, 75.788), by: "bus", m: 1 }, { place: DEL, by: "car", m: 1 }, { place: IST, by: "flight", m: 4 }, { place: ATH, by: "flight", m: 4 },
  { place: town("Santorini", "GR", 36.421, 25.431), by: "ferry", m: 4 }, { place: ATH, by: "ferry", m: 5 }, { place: DEL, by: "flight", m: 5 }].map(q => ({ ...q, y: YEAR })) });
const blank = () => ({ sample: false, auto: true, title: ["Everywhere I went", `in ${YEAR}`], unit: S?.unit || local, pace: S?.pace || 1, start: null, stops: [] });
const KEY = "travel-map-maker", fresh = () => ({ place: null, text: "", by: "flight", m: null, y: YEAR, at: null }); let S = null, open = -2, gone = null, just = -1, draft = fresh();
const good = s => s && Array.isArray(s.stops) && Array.isArray(s.title) && s.stops.every(q => q.place && LONGER[q.by] && isFinite(q.place.lat) && isFinite(q.place.lon)) && (s.start ? isFinite(s.start.lat) : !s.stops.length);
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private windows cannot remember */ } }, recall = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return good(s) ? s : null; } catch { return null; } };
const say = q => (q.m ?? null) === null ? (q.y ? String(q.y) : "") : MON[q.m] + (q.y ? " " + q.y : ""), before = i => i <= 0 ? S.start : S.stops[i - 1].place;
const toTrip = () => S.start && S.stops.length ? { title: S.title, unit: S.unit, pace: S.pace, start: S.start, stops: S.stops.map(q => ({ place: q.place, by: q.by, when: say(q), km: q.km })) } : null;
const far = (a, b, by) => kmBetween(vec(+a.lat, +a.lon), vec(+b.lat, +b.lon)) * LONGER[by], unit = km => S.unit === "mi" ? km * .621371 : km, shown = km => Math.max(1, Math.round(unit(km))).toLocaleString("en-US") + " " + S.unit;
const years = () => [...new Set(S.stops.map(q => q.y).filter(Boolean))].sort((a, b) => a - b);
function mine() { S.sample = false; loops = false; }                              // once touched, it is the person's own map
function changed(o = {}) { if (!o.undo) gone = null; if (S.auto && !S.sample) { const Y = years(); S.title = ["Everywhere I went", Y.length > 1 ? `${Y[0]} to ${Y[Y.length - 1]}` : `in ${Y[0] || YEAR}`]; } keep(); draw(); show(o); }

// The phone's Back button closes what is open on top of the page (full screen, the video being made, the finished video) instead of leaving and losing it.
const inClaude = !!window.claude?.use; let over = null;
const cover = f => { if (inClaude) return; if (!over) history.pushState({ over: 1 }, ""); over = f; }, uncover = () => { if (over) { over = null; history.back(); } };
addEventListener("popstate", () => { const f = over; over = null; f?.(); });

// ---- the film ----
const atlas = new Atlas(), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`; let until = 0, loops = !still, taking = null, clip = null, broken = false, seen = true, waiting = null, rested = false, rounds = 0;
const stage = new Stage($("film"), {
  time(t) { const c = `${clock(t)} / ${clock(stage.dur)}`; $("seek").value = Math.round(t / stage.dur * 1000); if ($("clock").textContent !== c) { $("clock").textContent = c; $("seek").setAttribute("aria-valuetext", c); } if (until && t >= until) { until = 0; stage.pause(); } },
  state() { $("play").replaceChildren(svg(stage.playing ? "pause" : "play", 24)); $("play").setAttribute("aria-label", stage.playing ? "Pause" : "Play"); if (stage.playing) shade(""); hush(); },
  end() { return loops && ++rounds < 3; }                                         // three times round, then it rests on the last picture
});
const theatreOn = () => document.body.classList.contains("theatre"), trouble = text => { $("trouble").hidden = !text; $("trouble").textContent = text || ""; };
const shade = text => { $("window").classList.toggle("open", !text); if (text) $("status").textContent = text; }, lock = off => { for (const id of ["play", "seek", "full"]) $(id).disabled = off; };
function fly(i) {                                                                 // replay the journey to one stop
  const F = stage.film; if (!F || stage.busy) return; const l = F.legs.find(l => l.stop >= i) || F.legs[F.legs.length - 1]; loops = false; stage.pause();
  if (still) stage.seek(l.t1 + .3); else { stage.seek(Math.max(0, l.t0 - .5)); until = l.t1 + 1.1; stage.play(); }
}
async function show({ from = null, play = false } = {}) {
  if (!stage.ready || broken || stage.busy) return; until = 0; waiting = null; rested = false; stage.pause(); stage.setTrip(toTrip(), { keep: from === null && !play }); const F = stage.film; lock(!F); $("make").disabled = $("record").disabled = !F; $("watch").hidden = !F || S.sample; $("words").hidden = !F;
  if (!F) { $("seek").value = 0; $("clock").textContent = "0:00"; shade(S.start ? "Add a trip and it will fly here" : "Where do you live? Your map starts there"); return; }
  stage.seek(stage.t); const l = from === null ? null : F.legs.find(l => l.stop >= from) || F.legs[F.legs.length - 1]; await stage.sceneReady(F, l && F.sheets[F.sc.indexOf(l.sc)]?.length ? F.sc.indexOf(l.sc) : null); if (stage.film !== F || stage.busy) return; shade("");
  if (from !== null) { if (seen) fly(from); else waiting = from; } else if (play) { if (still) stage.seek(F.legs[0].t1 + .3); else if (seen) stage.play(); else rested = true; }
}
new IntersectionObserver(([e]) => {                                               // rest while the window is off the screen, carry on when it is back
  seen = e.isIntersecting; if (theatreOn() || stage.busy) return; if (!seen) { if (stage.playing) { stage.pause(); rested = true; } } else if (waiting !== null) { const i = waiting; waiting = null; fly(i); } else if (rested) { rested = false; stage.play(); }
}, { threshold: .25 }).observe($("window"));
const mineToRun = () => { until = 0; loops = false; waiting = null; rested = false; };
$("watch").onclick = () => { mineToRun(); stage.pause(); stage.seek(0); if (seen) stage.play(); else rested = true; $("cabin").scrollIntoView({ behavior: glide }); };

// ---- place search box ----
let uid = 0;
function finder(label, value, pick, { hint = "Town or city", id = "place" + ++uid, revert = false, from = null } = {}) {
  const list = el("ul", { role: "listbox", id: id + "-list", "aria-label": "Places", hidden: true }), input = el("input", { id, type: "text", role: "combobox", "aria-expanded": "false", "aria-controls": id + "-list", "aria-autocomplete": "list", autocomplete: "off", autocapitalize: "words", autocorrect: "off", spellcheck: "false", enterkeyhint: "done", placeholder: hint }), help = el("p", { class: "hint", hidden: true }, "Choose a place from the list to use it."); input.value = value || "";
  let found = [], at = -1, ask = 0, typed = false; const shut = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); at = -1; };
  const mark = i => { at = i; [...list.children].forEach((c, k) => { c.setAttribute("aria-selected", String(k === i)); if (k === i) { input.setAttribute("aria-activedescendant", c.id); if (c.offsetTop < list.scrollTop) list.scrollTop = c.offsetTop - 6; else if (c.offsetTop + c.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = c.offsetTop + c.offsetHeight + 6 - list.clientHeight; } }); };
  const take = p => { typed = false; ask++; input.value = p.name; help.hidden = true; shut(); pick({ name: p.name, cc: p.cc, lat: p.lat, lon: p.lon }); };
  const paint = (L, note) => {
    found = L; list.replaceChildren(...L.map((p, i) => el("li", { role: "option", id: `${id}-o${i}`, "aria-selected": "false", onpointerdown: e => e.preventDefault(), onclick: () => take(p) }, flag(p.cc), el("span", {}, p.name, el("small", {}, p.pin ? "Pinned near " + (atlas.about(p) || country(p.cc)) : atlas.about(p))))));
    if (note) list.append(el("li", { class: "none", role: "presentation" }, note)); list.hidden = !L.length && !note; input.setAttribute("aria-expanded", String(!list.hidden)); if (L.length) mark(0);
  };
  input.addEventListener("input", async () => {
    typed = true; help.hidden = true; pick(null, input.value); const q = input.value.trim(), n = ++ask; if (q.length < 2) return shut(); if (!atlas.ready) paint([], "Loading place names");
    try { const L = await atlas.search(q, { from, early: G => { if (n === ask) paint(G); } }); if (n === ask) paint(L, L.length ? "" : "Not found. Try the nearest town, or paste its position, such as 25.35, 78.64"); } catch { if (n === ask) paint([], "Place names didn't load. Check your connection and try again."); }
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); if (!list.hidden && found.length) take(found[Math.max(at, 0)]); return; } if (list.hidden || !found.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); mark((at + 1) % found.length); } else if (e.key === "ArrowUp") { e.preventDefault(); mark((at + found.length - 1) % found.length); } else if (e.key === "Escape") { e.stopPropagation(); shut(); }
  });
  input.addEventListener("focus", () => { atlas.load().catch(() => {}); input.select(); if (touch) setTimeout(() => { if (document.activeElement === input) box.scrollIntoView({ block: "start", behavior: glide }); }, 320); });
  input.addEventListener("blur", () => setTimeout(() => {                         // typed the whole name but didn't tap it
    if (!input.isConnected || document.activeElement === input) return; shut(); if (!typed || !input.value.trim()) return; const f = found[0]; if (f && plain(f.name) === plain(input.value.split(",")[0])) take(f); else if (revert) { input.value = value; typed = false; } else help.hidden = false;
  }, 180));
  const box = el("div", { class: "field" }, el("label", { for: id }, label), el("div", { class: "find" }, input, list), help); return box;
}
const hows = (id, value, set) => el("fieldset", {}, el("legend", {}, "How did you get there?"), el("div", { class: "how" }, HOWS.map(([k, t]) => el("label", {}, el("input", { type: "radio", name: id, id: `${id}-${k}`, value: k, checked: k === value, onchange: () => set(k) }), el("span", {}, svg(k, 24), t)))));
const dates = (id, q, set) => el("div", { class: "two" }, el("label", { class: "field" }, el("span", {}, "Month"), el("select", { id: id + "-m", onchange: e => set({ m: e.target.value === "" ? null : +e.target.value }) }, el("option", { value: "", selected: (q.m ?? null) === null }, "Leave out"), MON.map((m, i) => el("option", { value: String(i), selected: q.m === i }, m)))),
  el("label", { class: "field" }, el("span", {}, "Year"), el("select", { id: id + "-y", onchange: e => set({ y: e.target.value === "" ? null : +e.target.value }) }, el("option", { value: "", selected: !q.y }, "Leave out"), [...new Set([q.y, ...[...Array(26)].map((_, i) => now.getFullYear() + 1 - i)])].filter(Boolean).sort((a, b) => b - a).map(y => el("option", { value: String(y), selected: q.y === y }, String(y))))));

// ---- the tickets ----
function ticket(i, wideYears) {
  const first = i < 0, q = first ? null : S.stops[i], on = open === i, twin = !first && same(before(i), q.place), km = first || twin ? 0 : q.km || far(before(i), q.place, q.by), when = first ? "" : (q.m ?? null) === null ? (q.y || HOWS.find(([k]) => k === q.by)[1]) : MON[q.m] + (wideYears && q.y ? " " + q.y : "");
  const face = el("button", { class: "face", type: "button", "aria-expanded": String(on), id: "trip" + i, onclick: () => { open = on ? -2 : i; draw(); if (!on && !first && seen) fly(i); } }, svg(first ? "pin" : q.by, 26),
    el("span", {}, el("b", {}, first ? S.start.name : q.place.name), el("small", {}, first ? "Where you start" : twin ? "Same place as before, so not shown" : `from ${before(i).name}`, first ? "" : el("span", { class: "quiet" }, " " + BY[q.by]))), el("span", { class: "stub" }, first ? flag(S.start.cc) : [el("b", {}, when), el("small", {}, twin ? "" : shown(km))]));
  const li = el("li", { class: "ticket cut" + (on ? " wide" : "") + (i === just ? " fresh" : "") }, face); if (!on) return li;
  if (first) { li.append(el("div", { class: "edit" }, finder("Start from", S.start.name, p => { if (p) { S.start = p; mine(); open = -2; changed({ from: 0 }); } }, { id: "home2", revert: true }))); return li; }
  const swap = d => { const a = S.stops; [a[i], a[i + d]] = [a[i + d], a[i]]; for (const j of [-1, 0, 1, 2]) if (a[i + j]) a[i + j].km = null; open = i + d; mine(); changed(); $("trip" + open)?.scrollIntoView({ block: "nearest" }); };
  li.append(el("div", { class: "edit" }, finder("Where to?", q.place.name, p => { if (p) { q.place = p; q.km = null; if (S.stops[i + 1]) S.stops[i + 1].km = null; mine(); changed({ from: i }); } }, { id: "to" + i, revert: true, from: before(i) }), hows("by" + i, q.by, k => { q.by = k; q.km = null; mine(); changed({ from: i }); }), dates("on" + i, q, v => { Object.assign(q, v); mine(); changed(); }),
    !twin && el("label", { class: "field" }, el("span", {}, `Distance in ${S.unit}, if you know it`), el("input", { id: "km" + i, type: "number", min: "1", max: "30000", inputmode: "numeric", placeholder: String(Math.max(1, Math.round(unit(far(before(i), q.place, q.by))))), value: q.km ? String(Math.round(unit(q.km))) : "", onchange: e => { const v = +e.target.value; q.km = v > 0 && v <= 30000 ? (S.unit === "mi" ? v / .621371 : v) : null; mine(); changed(); } })),
    el("div", { class: "tools" }, el("button", { class: "chip", type: "button", onclick: () => { draft.at = i + 1; open = -2; draw(); $("next")?.focus(); } }, "Add a trip after this"), i > 0 && el("button", { class: "chip", type: "button", id: "up" + i, onclick: () => swap(-1) }, "Move up"), i < S.stops.length - 1 && el("button", { class: "chip", type: "button", id: "down" + i, onclick: () => swap(1) }, "Move down"),
      el("button", { class: "chip", type: "button", onclick: () => { const n = S.stops[i + 1] && same(before(i), S.stops[i + 1].place) ? 2 : 1; gone = { i, was: S.stops.splice(i, n) }; if (S.stops[i]) S.stops[i].km = null; open = -2; draft.at = null; mine(); changed({ undo: true }); } }, "Remove"))));
  return li;
}
function composer() {
  const f = $("add"); if (!S.start) { f.onsubmit = e => e.preventDefault(); return f.replaceChildren(el("h3", {}, "Where do you start?"), finder("Your home town", "", p => { if (p) { S.start = p; draft.text = ""; changed(); if (!touch) $("next")?.focus({ preventScroll: true }); } }, { id: "home" })); }
  const n = S.stops.length, at = draft.at === null || draft.at >= n ? n : draft.at, last = before(at), ok = el("button", { class: "go", type: "submit", disabled: !draft.place || same(draft.place, last) }, "Add this trip"), home = same(last, S.start) || !n ? null : el("button", { class: "chip", type: "button", onclick: () => add(S.start, draft.by) }, `Back to ${S.start.name} ${BY[draft.by]}`);
  const add = (p, by) => {
    if (same(p, last)) return; const y0 = f.getBoundingClientRect().top; S.stops.splice(at, 0, { place: p, by, m: draft.m, y: draft.y }); if (S.stops[at + 1]) S.stops[at + 1].km = null; just = at; if (at < n) draft.at = at + 1; draft.place = null; draft.text = ""; open = -2; mine(); changed({ from: at }); just = -1;
    if (f.getBoundingClientRect().top !== y0) scrollBy({ top: f.getBoundingClientRect().top - y0, behavior: "instant" }); if (!touch) $("next")?.focus({ preventScroll: true });
  };
  f.onsubmit = e => { e.preventDefault(); if (draft.place) add(draft.place, draft.by); };
  f.replaceChildren(el("h3", {}, `From ${last.name}, where next?`), finder("Where to?", draft.place ? draft.place.name : draft.text, (p, t) => { draft.place = p; draft.text = t || ""; ok.disabled = !p || same(p, last); if (p) { if (touch) document.activeElement?.blur(); else ok.focus({ preventScroll: true }); } }, { id: "next", from: last }), hows("by", draft.by, k => { draft.by = k; if (home) home.textContent = `Back to ${S.start.name} ${BY[k]}`; }), dates("on", draft, v => Object.assign(draft, v)),
    el("div", { class: "tools" }, ok, home, at < n && el("button", { class: "chip", type: "button", onclick: () => { draft.at = null; draw(); } }, "Done here")));
}
function draw() {
  const had = document.activeElement?.id, n = S.stops.length, many = years().length > 1, L = [...(S.start ? [ticket(-1, many)] : []), ...S.stops.map((_, i) => ticket(i, many))]; if (draft.at !== null && draft.at >= n) draft.at = null;
  if (gone) L.splice(gone.i + 1, 0, el("li", { class: "gone" }, `Removed ${gone.was.map(q => q.place.name).join(" and ")}`, el("button", { class: "link", type: "button", onclick: () => { S.stops.splice(gone.i, 0, ...gone.was); changed(); } }, "Undo")));
  composer(); if (draft.at !== null) { const li = el("li", { style: "list-style:none" }, $("add")); L.splice(draft.at + 1, 0, li); $("list").replaceChildren(...L); } else { if (!$("slot").contains($("add"))) $("slot").append($("add")); $("list").replaceChildren(...L); }
  $("sample").hidden = $("own").hidden = $("begin").hidden = !S.sample; document.querySelector(".deck").classList.toggle("demo", S.sample); $("clear").hidden = S.sample || (!S.start && !n); for (const [id, v] of [["t1", S.title[0]], ["t2", S.title[1]], ["unit", S.unit], ["pace", String(S.pace)]]) if (document.activeElement !== $(id)) $(id).value = v;      // until people have trips of their own, the big button starts their map
  if (had && document.activeElement?.id !== had) { const e = $(had); if (e && e.type !== "text" && e.type !== "number") e.focus({ preventScroll: true }); }
}

// ---- buttons ----
let undoer = 0; function undo(was, text) { $("undo")?.remove(); clearTimeout(undoer); const b = el("div", { class: "gone", id: "undo" }, text, el("button", { class: "link", type: "button", onclick: () => { S = was; draft = fresh(); open = -2; b.remove(); changed({ play: true }); } }, "Undo")); document.querySelector(".head").after(b); undoer = setTimeout(() => b.remove(), 60000); }
$("words").onclick = () => { $("film-h").scrollIntoView({ behavior: glide }); if (!touch) $("t1").focus({ preventScroll: true }); };
$("own").onclick = $("begin").onclick = $("clear").onclick = () => { const was = S; S = blank(); open = -2; draft = fresh(); loops = false; $("found").replaceChildren(); changed(); if (!was.sample) undo(was, "Your trips were cleared."); $("home")?.focus({ preventScroll: true }); if (!touch) $("trips-h").scrollIntoView({ block: "nearest", behavior: glide }); };
$("play").onclick = () => { mineToRun(); stage.playing ? stage.pause() : stage.play(); }; $("seek").oninput = e => { mineToRun(); stage.pause(); stage.seek(e.target.value / 1000 * stage.dur); }; $("full").append(svg("full", 22)); $("play").append(svg("play", 24));
let typing = 0; for (const [id, i] of [["t1", 0], ["t2", 1]]) $(id).oninput = e => { S.title[i] = e.target.value; S.auto = false; keep(); clearTimeout(typing); typing = setTimeout(() => { if (!stage.film || stage.busy) return; mineToRun(); stage.pause(); stage.setTrip(toTrip()); stage.seek(.9); }, 350); };
$("unit").onchange = e => { S.unit = e.target.value; changed(); }; $("pace").onchange = e => { S.pace = +e.target.value; changed(); };

// full screen, also for recording the screen
let hide = 0; const leave = $("leave"), hush = () => {                          // the Close button keeps out of the picture while the film plays, and for a moment after its last frame
  clearTimeout(hide); if (!theatreOn()) return; if (!stage.playing && stage.t > stage.dur - .1) { hide = setTimeout(() => leave.classList.remove("gone"), 2500); return; } leave.classList.remove("gone"); if (stage.playing) hide = setTimeout(() => leave.classList.add("gone"), 1200);
};
function theatre(on, clean) {
  if (on === theatreOn()) return; on ? cover(() => theatre(false)) : uncover(); document.body.classList.toggle("theatre", on); leave.hidden = !on; $("top").querySelectorAll(".band,.wallpart,footer,.intro,.deck").forEach(e => { e.inert = on; }); mineToRun(); stage.pause();
  if (on) { document.documentElement.requestFullscreen?.()?.catch?.(() => {}); stage.seek(0); setTimeout(() => { if (!theatreOn()) return; still && !clean ? stage.paint() : stage.play(); if (clean) { clearTimeout(hide); leave.classList.add("gone"); } else leave.focus({ preventScroll: true }); }, clean ? 900 : 400); if (clean) leave.classList.add("gone"); }
  else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setTimeout(() => { stage.paint(); $("full").focus({ preventScroll: true }); }, 60); }
}
$("full").onclick = () => theatre(true); $("record").onclick = () => theatre(true, true); leave.onclick = () => theatre(false); $("window").onclick = () => { if (!stage.film || stage.busy) return; mineToRun(); stage.playing ? stage.pause() : stage.play(); };
addEventListener("keydown", e => { if (e.key !== "Escape") return; if (!$("done").hidden) $("close").click(); else theatre(false); }); document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) theatre(false); }); new ResizeObserver(() => stage.paint()).observe($("film"));

// ---- making and saving the video ----
let saver = null; const asked = inClaude ? Promise.resolve().then(() => window.claude.use("downloads")).catch(() => null) : null, downloads = () => Promise.race([asked, new Promise(r => setTimeout(r, 6000, null))]);
const offer = can => { for (const id of ["record", "how2"]) $(id).hidden = can; $("make").classList.toggle("link", !can); $("make").classList.toggle("big", can); if (!taking) $("make").querySelector("span").textContent = LABEL(); }, LABEL = () => $("make").classList.contains("link") ? "Make a video file instead" : "Make my video";
if (inClaude) { downloads().then(d => { saver = d; offer(!!d); }); asked.then(d => { saver = d; if (d) offer(true); }); }      // where this page isn't allowed to save files, recording the screen is the sure way
$("make").onclick = async () => {
  if (taking || !stage.film) return; trouble(""); mineToRun(); taking = new AbortController(); const b = $("make"), bar = b.querySelector("i"), t = b.querySelector("span"); $("busy").hidden = false; $("words").hidden = true; lock(true); for (const e of [document.querySelector(".band"), document.querySelector(".wallpart")]) e.inert = true; $("record").disabled = true; if (!saver && inClaude) offer(true); let light = null;
  cover(() => taking?.abort()); try {
    try { if (!inClaude) light = await navigator.wakeLock?.request("screen"); } catch { /* the screen may dim */ } t.textContent = "Getting ready";
    const r = await stage.record({ signal: taking.signal, progress: p => { bar.style.width = p * 100 + "%"; t.textContent = `Making your video, ${Math.floor(p * 100)}%`; } }); await finished(r, saver);
  } catch (e) { if (!taking.signal.aborted) { console.error(e); trouble("This browser couldn't make the video. Open the film in full screen and record your screen, or try Chrome."); } }
  finally { light?.release?.().catch?.(() => {}); taking = null; bar.style.width = 0; if (inClaude) offer(!!saver); else t.textContent = LABEL(); $("record").disabled = false; $("busy").hidden = true; $("words").hidden = false; lock(false); for (const e of [document.querySelector(".band"), document.querySelector(".wallpart")]) e.inert = false; stage.seek(0); if (!$("done").hidden) $("top").inert = true; else uncover(); }
};
$("stop").onclick = () => taking?.abort();
const nameOf = ext => (S.title.join(" ").normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "travel-map") + "." + ext, LATER = "Add a song in Instagram or YouTube when you post it.", BYHAND = "Press and hold the video to save it. If your phone doesn't offer that, go back, open the film in full screen and record your screen.", song = () => clip.ext === "webm" ? "This browser makes WebM videos, which Instagram may not accept. For an MP4, open this page in Chrome." : LATER;
async function finished(r, d) {
  if (clip) URL.revokeObjectURL(clip.url); clip = { ...r, url: URL.createObjectURL(r.blob), name: nameOf(r.ext), save: d }; const v = $("clip"), url = clip.url; let tries = 0; v.hidden = false; v.onerror = () => { if (++tries > 3) v.hidden = true; else setTimeout(() => { if (clip.url === url) v.src = url; }, 250 * tries); }; v.src = url;
  $("save").hidden = !d && inClaude; $("send").hidden = inClaude || iPhone || !touch || clip.blob.size > 49e6 || !sendable(); $("tip").textContent = $("save").hidden ? BYHAND : !inClaude && iPhone && sendable() ? "Tap Save video, then choose Save Video to put it in Photos." : song(); $("done").hidden = false; cover(shut); v.play?.()?.catch?.(() => {}); ($("save").hidden ? $("close") : $("save")).focus({ preventScroll: true });
}
const iPhone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), sendable = () => { try { const f = new File([clip.blob], clip.name, { type: clip.blob.type }); return navigator.canShare?.({ files: [f] }) ? f : null; } catch { return null; } };
$("send").onclick = async () => { try { await navigator.share({ files: [sendable()] }); } catch (e) { if (e?.name !== "AbortError") $("tip").textContent = "Sharing didn't work here. Save the video first, then share it from your gallery."; } };
$("save").onclick = async () => {
  const tip = $("tip"); try {
    if (clip.save) { await clip.save.save({ filename: clip.name, data: clip.blob }); tip.textContent = "Saved. " + song(); return; }
    if (iPhone && sendable()) { await navigator.share({ files: [sendable()] }); return; }      // its share sheet is the way into Photos
    const a = el("a", { href: clip.url, download: clip.name }); document.body.append(a); a.click(); a.remove(); tip.textContent = "Saved to your downloads. " + song();
  } catch (e) { const c = e?.code || e?.name; tip.textContent = c === "declined" || c === "AbortError" ? "Not saved yet. Tap Save video when you're ready." : c === "host_unavailable" ? "This app can't save files. Open the page in a browser to save your video." : c === "rate_limited" ? "One save at a time. Wait a moment and try again." : "Saving didn't work here. " + BYHAND; }
};
function shut() { $("clip").pause(); $("done").hidden = true; $("top").inert = false; $("make").focus({ preventScroll: true }); }
$("close").onclick = () => { shut(); uncover(); };

// ---- opened inside another app, such as Instagram, whose small browser has no way to save a file ----
const UA = navigator.userAgent, shares = (() => { try { return !!navigator.canShare?.({ files: [new File(["0"], "film.mp4", { type: "video/mp4" })] }); } catch { return false; } })();
const inApp = inClaude || shares ? null : [[/Instagram/, "Instagram"], [/Orca|Messenger/, "Messenger"], [/FBAN|FBAV|FB_IAB/, "Facebook"], [/Snapchat/, "Snapchat"], [/LinkedInApp/, "LinkedIn"], [/; wv\)/, ""]].find(([r]) => r.test(UA));
if (inApp) {
  const [, app] = inApp; $("inapp").hidden = false; $("inapp-h").textContent = app ? `${app}'s browser can't save videos.` : "This app's browser may not save videos."; $("inapp-t").textContent = ` Before you add your trips, tap the three dots at the top and open this page in ${/iP(hone|ad|od)/.test(UA) ? "Safari" : "Chrome"}.`; if (app) { offer(false); $("make").hidden = true; }
  $("here").onclick = async () => { const b = $("here"), link = location.href.split("#")[0]; try { await navigator.clipboard.writeText(link); b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy the link"; }, 3000); } catch { b.replaceWith(el("p", { style: "user-select:all;-webkit-user-select:all;overflow-wrap:anywhere" }, link)); } };
}

// ---- finding trips with an assistant, and reading a list ----
const request = y => `Find every trip I took in ${y}. Look through my email and calendar for flight, train, bus, ferry and hotel bookings, and through my photos if you can. Leave out anything cancelled or refunded, and check that I really made each return journey. If something is unclear, ask me before you finish.

Then give me one line for each journey, in the order I travelled, in exactly this form:
Month Year | From, Country | To, Country | flight, train, bus, car or ferry

For example:
Mar ${y} | London, UK | Paris, France | train
Mar ${y} | Paris, France | Rome, Italy | flight`;
$("ryear").append(...[...Array(12)].map((_, i) => el("option", { value: String(now.getFullYear() - i), selected: now.getFullYear() - i === YEAR }, String(now.getFullYear() - i)))); $("ryear").onchange = e => { $("prompt").textContent = request(e.target.value); }; $("prompt").textContent = request(YEAR);
$("copy").onclick = async () => { const b = $("copy"); try { await navigator.clipboard.writeText($("prompt").textContent); b.textContent = "Copied"; } catch { const r = document.createRange(); r.selectNodeContents($("prompt")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = "Selected. Copy it from the box"; } setTimeout(() => { b.textContent = "Copy the request"; }, 3000); };
$("paste").oninput = () => { $("read").disabled = !$("paste").value.trim(); $("found").replaceChildren(); };
$("read").onclick = async () => {
  const out = $("found"), b = $("read"), lines = L => el("ul", {}, L.map(([l, n, g]) => el("li", {}, n ? `Unknown place "${n}" in: ${l}` : `Couldn't read: ${l}`, g ? el("b", {}, ` Did you mean ${g.name}, ${atlas.about(g)}?`) : ""))); b.disabled = true; out.replaceChildren(el("p", {}, "Reading your list")); try {
    const r = await readList($("paste").value, atlas); if (!r.stops.length) { out.replaceChildren(el("p", {}, "I couldn't find any trips in that. Put one trip on each line, such as \"Delhi to Agra by train, Jan 2026\"."), r.lost.length ? lines(r.lost.slice(0, 8)) : ""); return; }
    const was = S; S = { ...blank(), start: r.start, stops: r.stops }; if (!was.sample && !was.auto) Object.assign(S, { title: was.title, auto: false }); open = -2; draft = fresh(); loops = false; const tidy = !r.joined.length && !r.lost.length && !r.fixed.length; if (tidy) $("cabin").scrollIntoView({ behavior: glide }); changed({ play: true }); if (!was.sample && was.stops.length) undo(was, "Your earlier trips were replaced.");
    out.replaceChildren(el("p", {}, el("b", {}, `${r.stops.length} ${r.stops.length === 1 ? "trip is" : "trips are"} on your map.`)), ...(r.fixed.length ? [el("p", {}, "Some names were spelled differently, so I used the nearest match. Check that these are right:"), el("ul", {}, r.fixed.map(([n, p]) => el("li", {}, `${n}: ${p.name}, ${atlas.about(p)}`)))] : []), ...(r.joined.length ? [el("p", {}, "The list had gaps, so I added these to join it up. Check how you really travelled:"), el("ul", {}, r.joined.map(([a, c, k]) => el("li", {}, `${a} to ${c}, ${BY[k]}`)))] : []), ...(r.lost.length ? [el("p", {}, `${r.lost.length === 1 ? "One line needs" : r.lost.length + " lines need"} a fix. Correct ${r.lost.length === 1 ? "it" : "them"} above and press the button again:`), lines(r.lost)] : []), el("button", { class: "chip", type: "button", onclick: () => $("watch").click() }, "Watch my map"));
  } catch (e) { console.error(e); out.replaceChildren(el("p", {}, "Place names didn't load. Check your connection and try again.")); } finally { b.disabled = false; }
};

// ---- start ----
async function start(d) {
  window.mapStarted = true; d = d || {}; S = good(d.S) ? d.S : recall() || sample(); if (d.draft) draft = { ...fresh(), ...d.draft }; if (d.paste) { $("paste").value = d.paste; $("read").disabled = false; } if (!S.sample) loops = false; draw();
  try { await stage.start(p => { if ($("loaded")) $("loaded").textContent = `, ${Math.floor(p * 100)}%`; }); } catch (e) { broken = true; console.error(e); shade(e?.message === "no-webgl" ? "This browser can't draw the globe. Try Chrome or Safari on a newer device." : "The Earth didn't load. Check your connection and reload the page."); return; }
  show({ play: true }); (window.requestIdleCallback || setTimeout)(() => atlas.load().catch(() => {}));
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ S, draft, paste: $("paste").value })); if (hot?.ready) hot.ready(start); else start(hot?.data);
