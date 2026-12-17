/* Walk of Fame (deck_fj v30, 15/12/2026) — click / → / space = next, ← = back, F = fullscreen, P = page dots, Home = start, 0-9 = jump.
   Horse A = left (poor walker, red), Horse B = right (good walker, green). Pair: comp_fj/par.py.
   v30 (user): NO new videos — every new animation is drawn live on top of the clips that already exist:
     * intro: the 30 keep their green / red from the zoom back; the keypoints appear green / red on the next slide
     * each variable takes one more click: the measure of each stride -> the horse's average -> it flies into the bar, where A / B appear
     * Long Hind Reach: one horizontal bar per stride from the croup's vertical (x = 0), stacked, collapsed to the average
     * a new slide: the reach distribution (normal 0,1) with the thumbnails of our clips and the graded winners
     * Head-Foot Rhythm: standardized head curve, a stopwatch (1 s per turn), first stride on repeat, then the three strides and their average
     * Croup Symmetry (ex Croup Balance), High Hip Travel: 3 strides, then the average and the bar
     * Locomotion Rating built variable by variable from 50; then only the rating and the names
     * Results with the side AND rear clips; zoom into Horse B's card; Conformation; Conformation + Locomotion; closing line
   Data: data/fj.js (datos_fj.py), data/pair.js (clips_planos.py), data/live.js (datos_live.py). */
(() => {
"use strict";
const W = 1920, H = 1080;
const $ = (id) => document.getElementById(id);
const stage = $("stage");
const RATE = 0.7;
const MOBILE = matchMedia("(pointer: coarse)").matches || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
if (MOBILE) document.body.classList.add("mobile");
const FJ = window.FJ, C = FJ.cards, LIVE = window.LIVE;
const R99 = (v) => Math.min(99, Math.round(v));
const PR = window.PAIR, PTS = PR.pts, PI = Object.fromEntries(PTS.map((p, i) => [p, i]));
const BONES = [["nose","eye"],["eye","poll"],["poll","withers"],["withers","mid_back"],["mid_back","croup"],["croup","tail_base"],
  ["withers","point_shoulder_R"],["point_shoulder_R","elbow_R"],["elbow_R","carpus_R"],["carpus_R","fore_fetlock_R"],["fore_fetlock_R","fore_toe_ground_R"],
  ["croup","stifle_R"],["stifle_R","point_hock_R"],["point_hock_R","hind_fetlock_R"],["hind_fetlock_R","hind_toe_ground_R"]].map(([a, b]) => [PI[a], PI[b]]);
const DOTS = [...new Set(BONES.flat())].filter((i) => i !== PI.tail_base);
const VB_REACH = [["croup","stifle_R"],["stifle_R","point_hock_R"],["point_hock_R","hind_fetlock_R"],["hind_fetlock_R","hind_toe_ground_R"]].map(([a, b]) => [PI[a], PI[b]]);
const VB_HEAD = [["withers","poll"],["poll","eye"],["eye","nose"],["withers","point_shoulder_R"],["point_shoulder_R","elbow_R"],["elbow_R","carpus_R"],
  ["carpus_R","fore_fetlock_R"],["fore_fetlock_R","fore_toe_ground_R"]].map(([a, b]) => [PI[a], PI[b]]);
const HC = { A: [232, 84, 104], B: [46, 184, 120] };
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const INK = "#1b2230", GOLD = "#e8b33a", TEAL = "rgb(10,143,166)", PINK = "rgb(196,48,122)";
const FONT = (w, s) => `${w} ${s}px "CMU", Georgia, "Times New Roman", serif`;

/* ---------- time + tweens ---------- */
const now = () => performance.now() / 1000;
const EIO = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const EOUT = (u) => 1 - Math.pow(1 - u, 3);
let INST = false;
function val(o, k) {
  const t = o["_" + k]; if (!t) return o[k];
  const u = (now() - t.t0) / t.d;
  if (u <= 0) return t.a;
  if (u >= 1) { o[k] = t.b; delete o["_" + k]; return t.b; }
  return t.a + (t.b - t.a) * t.e(u);
}
function tw(o, k, to, dur = 0.8, delay = 0, ease = EIO) {
  const a = val(o, k);
  if (INST || (dur <= 0 && delay <= 0)) { o[k] = to; delete o["_" + k]; return; }
  o[k] = a; o["_" + k] = { a, b: to, t0: now() + delay, d: Math.max(dur, 1e-3), e: ease };
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
let timers = [];
const later = (fn, s) => { if (INST) { fn(); return; } timers.push(setTimeout(fn, s * 1000)); };
const cls = (el, c, on) => (typeof el === "string" ? $(el) : el).classList.toggle(c, on);
let GEN = 0;                                           // step generation: callbacks of an old step do nothing

/* ---------- fit to screen ---------- */
const cv = $("fx"), cx = cv.getContext("2d"), icv = $("ifx"), icx = icv.getContext("2d");
let ROT = false;
function fit() {
  const vw = innerWidth, vh = innerHeight;
  ROT = MOBILE && vh > vw;
  let SC;
  if (ROT) { SC = Math.min(vh / W, vw / H); stage.style.transform = `translate(${(vw + H * SC) / 2}px,${(vh - W * SC) / 2}px) rotate(90deg) scale(${SC})`; }
  else { SC = Math.min(vw / W, vh / H); stage.style.transform = `translate(${(vw - W * SC) / 2}px,${(vh - H * SC) / 2}px) scale(${SC})`; }
  const k = Math.min(2, (window.devicePixelRatio || 1) * SC);
  for (const [c, x] of [[cv, cx], [icv, icx]]) { c.width = Math.round(W * k); c.height = Math.round(H * k); x.setTransform(k, 0, 0, k, 0, 0); }
}
addEventListener("resize", fit); fit();

/* ---------- loading ---------- */
const allVideos = [];
function trackLoad(v) { allVideos.push(v); v.addEventListener("canplaythrough", checkLoaded, { once: true }); }
function checkLoaded() { if (allVideos.every((v) => v.readyState >= 4)) cls("loading", "done", true); }
const mkVideo = (src, loop) => { const v = document.createElement("video"); v.muted = true; v.defaultMuted = true; v.setAttribute("muted", "");
  v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.playsInline = true; v.loop = loop;
  v.preload = MOBILE ? "metadata" : "auto"; v.src = src; if (!MOBILE) trackLoad(v); return v; };
if (MOBILE) setTimeout(() => cls("loading", "done", true), 1500);
const slow = (v) => { v.playbackRate = RATE; v.defaultPlaybackRate = RATE; return v; };
const play = (v) => { v.playbackRate = RATE; v.play().catch(() => {}); };

/* ---------- intro videos ---------- */
const IV = {};
// v56 (user): the green / red look and keypoints of the 30 are baked into the videos (intro_kp.py); nothing is drawn live on them
for (const [n, loop] of [["i1_loop", 1], ["i2_zoom5k", 0], ["i2_gw5k", 0], ["i3_backc5k", 0], ["i5_still", 1], ["i5_kp", 1], ["i4c_shuffle", 0], ["i4c_loop", 1]]) {
  const v = mkVideo(`../assets/intro/${n}${MOBILE ? "_m" : ""}.mp4`, !!loop); $("intro").append(v); IV[n] = v;
  // v31: the time of the frame actually on screen (the live keypoints must sit exactly on the video's own)
  if (v.requestVideoFrameCallback) { const cb = (_, md) => { v._mt = md.mediaTime; v._mtAt = v.currentTime; v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
}
const vt = (v) => (v._mt !== undefined && Math.abs(v.currentTime - v._mtAt) < 0.25 ? v._mt : v.currentTime);
// v46 (user: keypoints off): every clip with live keypoints reports the time of the frame actually on screen
function trackFrame(v) { if (v.requestVideoFrameCallback) { const cb = (_, md) => { v._mt = md.mediaTime; v._mtAt = v.currentTime; v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); } }
let zTop = 1;
function showIntro(name, then, atEnd = false, t0 = 0) {
  const v = IV[name];
  for (const k in IV) IV[k].onended = null;
  const others = Object.keys(IV).filter((k) => k !== name);
  v.style.zIndex = ++zTop;
  if (atEnd) { v.pause(); const go = () => { v.currentTime = Math.max(0, v.duration - 0.04); }; if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true }); }
  else { v.currentTime = t0; v.play().catch(() => {}); }
  v.classList.add("on");
  for (const k of others) { IV[k].classList.remove("on"); if (!IV[k].paused) IV[k].pause(); }
  if (then) v.onended = () => { const w = IV[then]; w.currentTime = 0; w.style.zIndex = ++zTop; w.classList.add("on"); w.play().catch(() => {});
    setTimeout(() => v.classList.remove("on"), 120); };
}
function introOff() { for (const k in IV) { IV[k].classList.remove("on"); IV[k].onended = null; if (!IV[k].paused) IV[k].pause(); } IOV.mode = null; }

/* zoom-out counter (same schedule as intro.py) */
const NG = 5040, CW = 320, CH = 216, ZD = 12.0;
const DS = (() => { const d = [];
  for (let i = -36; i <= 41; i++) for (let j = -30; j <= 34; j++) { const x = (i + 0.5) * CW, y = (j + 0.5) * CH, q = Math.max(Math.abs(x - 960) / 1920, Math.abs(y - 540) / 1080); if (q >= 0.5) d.push(q); }
  d.sort((a, b) => a - b); return Float64Array.from(d.slice(0, NG)); })();
const DEND = DS[NG - 1], S_END = 0.5 * 0.92 / DEND;
const upper = (d) => { let lo = 0, hi = NG; while (lo < hi) { const m = (lo + hi) >> 1; if (DS[m] <= d) lo = m + 1; else hi = m; } return lo; };
function counterTick() {
  if (curStep === 2) {
    const t = IV.i2_zoom5k.currentTime;
    const s = Math.exp(Math.log(S_END) * EIO(clamp(t / ZD))); const d = t >= ZD ? DEND + 1e-9 : Math.min(DEND, 0.5 * 0.92 / s);
    const n = Math.min(NG + 30, 30 + upper(d));
    const c5 = Math.max(30, Math.round(n * 5000 / (NG + 30)));   // v51 (user): ends as "+5,000" (no "2022 sales")
    $("uniN").textContent = c5 >= 5000 ? "+5,000" : c5.toLocaleString("en-US");
  }
}
function message(text, delay) {
  cls("msg", "on", false);
  if (!text) return;
  later(() => { $("msgT").innerHTML = text; cls("msg", "on", true); }, delay);
}

/* ---------- v30: the 30 keep their colour from the zoom back; green / red keypoints drawn live (intro.py geometry) ---------- */
const IT = LIVE.intro, IG = [110, 215, 60], IR = [255, 70, 70];
const cellRect = (c, r, s = 1) => [(c * IT.CW - 960) * s + 960, (r * IT.CH - 540) * s + 540, IT.CW * s, IT.CH * s];
const IOV = { mode: null, t0: 0, swapped: false };
function tileKp(T, t) {
  const ph = t / IT.P + T.off, n = T.nfr;
  const fi = Math.floor((((ph % 3) + 3) % 3) / 3 * n) % n;
  return T.kp[Math.floor(fi / n * T.kp.length) % T.kp.length];
}
function inner(r) { const g = IT.GAP * Math.min(1, r[2] / IT.CW); return [r[0] + g, r[1] + g, r[2] - 2 * g, r[3] - 2 * g]; }
// v31 (user): ONE look all along = the look of the sorted grid (i4 video): non-winners grey and dimmed with red keypoints, winners with a
// green frame and green keypoints. The grey is made from the video's own pixels (canvas filter).
const HASF = "filter" in icx;
const DIMA = 0.62 * 0.55, KPL = 0.95 * (1 - 0.45 * 0.55);
function styleTile(vid, T, r, a, dimA = DIMA * a) {
  if (a <= 0.01) return;
  const q = inner(r);
  if (!T.gw) {
    if (vid && vid.readyState >= 2 && vid.videoWidth) {
      const k = vid.videoWidth / W;
      icx.save(); if (HASF) icx.filter = `grayscale(${0.85 * a})`;
      try { icx.drawImage(vid, q[0] * k, q[1] * k, q[2] * k, q[3] * k, q[0], q[1], q[2], q[3]); } catch (e) { /* not ready */ }
      icx.restore();
    }
    icx.fillStyle = `rgba(14,23,38,${dimA})`; icx.fillRect(q[0], q[1], q[2], q[3]);
  } else {
    const u = q[2] / IT.CW, lw = Math.max(1, 6 * u);
    icx.strokeStyle = rgb(IG, a); icx.lineWidth = lw; icx.strokeRect(q[0] + 4 * u, q[1] + 4 * u, q[2] - 8 * u, q[3] - 8 * u);
  }
}
function tints(vid, s, a) { for (const T of IT.tiles) styleTile(vid, T, cellRect(T.start[0], T.start[1], s), a); }
function tileSkel(T, r, t, a) {
  const K = tileKp(T, t); if (!K || a <= 0.01) return;
  a *= T.gw ? 1 : KPL / 0.95;
  const q = inner(r), u = q[2] / IT.CW, col = rgb(T.gw ? IG : IR);
  const P = K.map((p) => (p ? [q[0] + p[0] * q[2], q[1] + p[1] * q[3]] : null));
  icx.save(); icx.beginPath(); icx.rect(q[0], q[1], q[2], q[3]); icx.clip(); icx.globalAlpha = a * 0.95;
  icx.strokeStyle = col; icx.lineWidth = Math.max(1, 2 * u); icx.lineCap = "round"; icx.beginPath();
  for (const [i, j] of IT.bones) if (P[i] && P[j]) { icx.moveTo(P[i][0], P[i][1]); icx.lineTo(P[j][0], P[j][1]); }
  icx.stroke();
  for (const i of IT.dots) if (P[i]) {
    icx.beginPath(); icx.arc(P[i][0], P[i][1], Math.max(1.2, 4 * u), 0, 6.2832); icx.fillStyle = "rgba(25,25,25,.95)"; icx.fill();
    icx.beginPath(); icx.arc(P[i][0], P[i][1], Math.max(0.9, 3 * u), 0, 6.2832); icx.fillStyle = col; icx.fill();
  }
  icx.restore();
}
function introOverlay() {
  icx.clearRect(0, 0, W, H);
  const m = IOV.mode; if (!m) return;
  if (m === "back") {
    const v = IV.i3_back5k, t = v.currentTime;
    if (t >= 2.85 && !IOV.swapped) {                     // before the video's white keypoints: continue on the plain 30 (same phase)
      IOV.swapped = true; const w = IV.i1_loop;
      w.currentTime = 2.85 % (w.duration || 6.6); w.style.zIndex = ++zTop; w.classList.add("on"); w.play().catch(() => {});
      setTimeout(() => { v.classList.remove("on"); v.pause(); }, 80);
      IOV.mode = "loop";
    }
    const u = EIO(clamp(t / IT.BACK)), s = Math.exp(Math.log(IT.S_END) * (1 - u));
    tints(v, s, clamp((t - 0.6) / 1.6));
    return;
  }
  if (m === "loop" || m === "kp") {
    const v = IV.i1_loop;
    tints(v, 1, 1);
    if (m === "kp") { const a = clamp((now() - IOV.t0) / 0.8), t = vt(v); for (const T of IT.tiles) tileSkel(T, cellRect(T.start[0], T.start[1]), t, a); }
    return;
  }
  if (m === "shuffle") {                                  // the video turns its tiles grey / green and its keypoints coloured on its own clock:
    const v = IV.i4_shuffle, t = vt(v);           // until it is done, the canvas keeps the final look on the moving tiles
    const order = [...IT.tiles].sort((a, b) => a.gw - b.gw);
    let any = false;
    for (const T of order) {
      const c = clamp((t - T.dl - 1.2) / 0.8); if (c >= 1) continue; any = true;
      const u = EIO(clamp((t - T.dl) / 1.7)), a = cellRect(T.start[0], T.start[1]), b = cellRect(T.end[0], T.end[1]), r = a.map((x, i) => lerp(x, b[i], u));
      styleTile(v, T, r, 1, 1 - (1 - DIMA) / (1 - DIMA * c));
      tileSkel(T, r, t, 1);
    }
    if (!any && t > 1) IOV.mode = null;
  }
}

/* ---------- the two horses' side clips (canvas skeleton) + rear clips (results, card) ---------- */
const PAIRS = {};
for (const tag of ["A", "B"]) {
  const d = PR[tag], el = document.createElement("div"); el.className = "pair";
  const v = slow(mkVideo(`assets/fj/${tag}_side.mp4`, true));
  v.addEventListener("loadedmetadata", () => { v.playbackRate = RATE; v.play().catch(() => {}); });
  const pc = document.createElement("canvas"); pc.width = 960; pc.height = 540; const pcx = pc.getContext("2d");
  el.append(v, pc); $("pairs").append(el);
  const p = PAIRS[tag] = { tag, el, v, pc, K: d.kp, fps: d.fps, n: d.n, fi: -1, x: 0, y: 0, w: 320, h: 216, op: 0, kp: 0, r: 245, g: 245, b: 245, _last: "" };
  const grab = (tm) => { const f = Math.floor(tm * p.fps + 0.001) % p.n; if (f !== p.fi || !p._drawn) { pcx.drawImage(v, 0, 0, 960, 540); p.fi = f; p._drawn = true; } };
  if (v.requestVideoFrameCallback) { const cb = (_, md) => { grab(md.mediaTime); v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
  else p.poll = () => { if (v.readyState >= 2) grab(v.currentTime); };
}
const PA = PAIRS.A, PB = PAIRS.B;
// v49 (user): the clips of the Results bars and of Horse B's card carry their keypoints drawn into the video (A red, B green; clips_kp.py)
const RPV = {}, RSV = {};
for (const tag of ["A", "B"]) for (const [kind, M] of [["rear", RPV], ["side", RSV]]) {
  const el = document.createElement("div"); el.className = "pair"; const v = slow(mkVideo(`assets/fj/${tag}_${kind}_kp.mp4`, true));
  el.append(v); $("pairs").append(el); M[tag] = { tag, el, v, x: 0, y: 0, w: 136, h: 77, op: 0, _last: "" };
}
function drawSkeleton(p, sx, sy, sw, sh, op) {
  const ka = val(p, "kp"); if (ka <= 0.01) return;
  const K = p.K[p.fi >= 0 ? p.fi : 0] || p.K[0];
  const k = Math.max(sw / 960, sh / 540), dw = 960 * k, dh = 540 * k, ox = sx + (sw - dw) / 2, oy = sy + (sh - dh) / 2;
  const P = K.map((q) => (q ? [ox + q[0] * dw, oy + q[1] * dh] : null));
  const col = `rgb(${val(p, "r") | 0},${val(p, "g") | 0},${val(p, "b") | 0})`;
  const u = dw / 960, lw = Math.max(1.2, 5 * u), ro = Math.max(2, 7 * u), ri = Math.max(1.5, 5 * u);
  cx.save(); cx.beginPath(); cx.rect(sx, sy, sw, sh); cx.clip(); cx.globalAlpha = ka * op * 0.95;
  cx.strokeStyle = col; cx.lineWidth = lw; cx.lineCap = "round"; cx.beginPath();
  for (const [a, b] of BONES) if (P[a] && P[b]) { cx.moveTo(P[a][0], P[a][1]); cx.lineTo(P[b][0], P[b][1]); }
  cx.stroke();
  for (const i of DOTS) if (P[i]) {
    cx.beginPath(); cx.arc(P[i][0], P[i][1], ro, 0, 6.2832); cx.fillStyle = "rgba(30,30,30,.95)"; cx.fill();
    cx.beginPath(); cx.arc(P[i][0], P[i][1], ri, 0, 6.2832); cx.fillStyle = col; cx.fill();
  }
  cx.restore();
}
function placeBox(p) {
  const op = val(p, "op"), x = val(p, "x"), y = val(p, "y"), w = val(p, "w"), h = val(p, "h");
  const st = `${op.toFixed(3)}|${x.toFixed(1)}|${y.toFixed(1)}|${w.toFixed(1)}|${h.toFixed(1)}`;
  if (st !== p._last) { p._last = st; Object.assign(p.el.style, { opacity: op, left: x + "px", top: y + "px", width: w + "px", height: h + "px", visibility: op < 0.005 ? "hidden" : "visible" }); }
  return [op, x, y, w, h];
}
const setRect = (p, r, dur = 1, delay = 0, ease = EIO) => { tw(p, "x", r[0], dur, delay, ease); tw(p, "y", r[1], dur, delay, ease); tw(p, "w", r[2], dur, delay, ease); tw(p, "h", r[3], dur, delay, ease); };
const setCol = (p, c, dur = 0.6, delay = 0) => { tw(p, "r", c[0], dur, delay); tw(p, "g", c[1], dur, delay); tw(p, "b", c[2], dur, delay); };
const WHITE = [245, 245, 245], GREEN = [46, 204, 138], RED = [232, 84, 104];
const HSIDE = { A: [84, 282, 840, 472], B: [996, 282, 840, 472] };
function pairsHide() { for (const p of [PA, PB]) { tw(p, "op", 0, 0); tw(p, "kp", 0, 0); } for (const p of [...Object.values(RPV), ...Object.values(RSV)]) tw(p, "op", 0, 0); }

/* ---------- the two horses: rear + front plain clips ---------- */
const HV = [];
for (const tag of ["A", "B"]) for (const kind of ["rear", "front"]) {
  const v = slow(mkVideo(`assets/fj/${tag}_${kind}.mp4`, true)); $(`hb${tag}_${kind}`).append(v); HV.push(v);
}
function horsesOn(on) { for (const v of HV) { if (on) { v.currentTime = 0; play(v); } else if (!v.paused) later(() => v.pause(), 0.7); } }

/* ---------- price charts ---------- */
const COLS = ["#5b6d8f", "#4d7cff"], COLS2 = ["#3a4256", "#e8b023"];
const AXW = 1480, YMAX = 10;
const barCenter = (g, hi) => 260 + g * AXW / 3 + AXW / 3 * (hi ? 0.72 : 0.28);
const barTop = (v) => 360 + 600 - v / YMAX * 600;
function legend(cols, ghost) {
  let h = `<div class="leg">`;
  if (ghost) h += `<span><i class="sw ghostsw"></i>Conformation only</span>`;
  h += `<span><i class="sw" style="background:${cols[0]}"></i><i class="sw" style="background:${cols[1]}"></i>${ghost ? "Conformation and Locomotion" : ""}</span>`;
  return h + `</div>`;
}
function buildChart(id, data, xl, cols = COLS, ghost = null) {
  const ch = $(id); let h = `<div class="ax">`;
  for (let y = 0; y <= YMAX; y += 2) h += `<div class="gl" style="top:${600 - y / YMAX * 600}px"></div><div class="yl" style="top:${600 - y / YMAX * 600}px">${y}%</div>`;
  h += `<div class="ytitle">Graded Winners (%)</div>`;
  data.forEach(([lab, lo, hi], g) => {
    if (g) h += `<div class="sep" style="left:${g * AXW / 3}px"></div>`;
    h += `<div class="grp" style="left:${g * AXW / 3}px">${lab}</div>`;
    [[lo, 0], [hi, 1]].forEach(([v, k]) => {
      const c = AXW / 3 * (g + (k ? 0.72 : 0.28));
      if (ghost) h += `<div class="ghost on" style="left:${c - 75}px;height:${ghost[g][k + 1] / YMAX * 600}px"></div>`;
      h += `<div class="bar" data-v="${v}" style="left:${c - 75}px;background:${cols[k]}"></div>`;
      if (k) h += `<div class="mult" data-g="${g}" style="left:${c - 75}px;bottom:${v / YMAX * 600 + 44}px">×${(hi / lo).toFixed(1)}</div>`;
      h += `<div class="val" data-v="${v}" style="left:${c - 75}px">${v.toFixed(1)}%</div>`;
      h += `<div class="xl" style="left:${c - 75}px">${xl[k]}</div>`;
    });
  });
  ch.innerHTML = h + `</div>` + (ghost ? legend(cols, true) : "");
}
function chartOn(on, id) {
  cls(id, "on", on);
  document.querySelectorAll(`#${id} .bar`).forEach((b, i) => { b.style.transitionDelay = INST ? "0s" : `${0.15 + i * 0.12}s`; b.style.height = on ? `${b.dataset.v / YMAX * 600}px` : "0px"; });
  document.querySelectorAll(`#${id} .val`).forEach((b, i) => { b.style.transitionDelay = INST ? "0s" : `${0.15 + i * 0.12}s`; b.style.bottom = on ? `${b.dataset.v / YMAX * 600 + 6}px` : "0px"; });
}
function chartTo(id, data) {
  const bars = document.querySelectorAll(`#${id} .bar`), vals = document.querySelectorAll(`#${id} .val`), mult = document.querySelectorAll(`#${id} .mult`);
  const ax = document.querySelector(`#${id} .ax`);
  bars.forEach((b, i) => {
    const gh = document.createElement("div"); gh.className = "ghost"; gh.style.left = b.style.left; gh.style.height = b.style.height;
    ax.insertBefore(gh, b); requestAnimationFrame(() => gh.classList.add("on"));
    b.style.background = COLS2[i % 2];
  });
  document.querySelectorAll(`#${id} .xl`).forEach((e, i) => { e.textContent = XL2[i % 2]; });
  $(id).insertAdjacentHTML("beforeend", legend(COLS2, true));
  requestAnimationFrame(() => $(id).querySelector(".leg").classList.add("on"));
  data.forEach(([, lo, hi], g) => {
    [[lo, 0], [hi, 1]].forEach(([v, k]) => { const i = 2 * g + k; bars[i].dataset.v = v; vals[i].dataset.v = v; vals[i].textContent = v.toFixed(1) + "%"; });
    mult[g].textContent = "×" + (hi / lo).toFixed(1); mult[g].style.bottom = `${hi / YMAX * 600 + 44}px`;
  });
  chartOn(true, id);
}
const XL = ["Below 50", "Above 50"], XL2 = ["Both low", "Both high"];
buildChart("chartL", FJ.charts.LOC, XL);
// v30 (user): side AND rear clip inside each "Over $200K" bar, name + rating below
const PRP = { A: [barCenter(2, 0) - 68, barTop(FJ.charts.LOC[2][1]) + 6, 136, 77], B: [barCenter(2, 1) - 68, barTop(FJ.charts.LOC[2][2]) + 6, 136, 77] };
const RRP = { A: [PRP.A[0], PRP.A[1] + 81, 136, 77], B: [PRP.B[0], PRP.B[1] + 81, 136, 77] };
const tags = [];
for (const tag of ["A", "B"]) {
  const r = RRP[tag], v = R99(C[tag].loc), col = v >= 50 ? "#1f9d6b" : "#d04a5a", d = document.createElement("div");
  const below = tag === "A" ? PRP.A[1] - 6 - 36 - 58 : r[1] + r[3] + 6;      // Horse A: above its (short) bar's value
  d.style.cssText = `position:absolute;left:${r[0] + r[2] / 2}px;top:${below}px;transform:translateX(-50%);text-align:center;font-size:18px;font-weight:700;color:${tag === "A" ? "#1b2230" : "#fff"};line-height:1.35;opacity:0;transition:opacity .6s;white-space:nowrap`;
  d.innerHTML = `${C[tag].name}<br><span style="color:#fff;background:${col};border-radius:6px;padding:0 8px;font-weight:800;box-shadow:0 0 0 2px #fff">${v}</span>`;
  $("price").append(d); tags.push(d);
}
const priceTags = (on) => tags.forEach((d) => { d.style.transitionDelay = INST || !on ? "0s" : "1.7s"; d.style.opacity = on ? 1 : 0; });

/* ---------- variables ---------- */
const ORDER = ["reach", "head", "sacrum", "pelvic"].filter((v) => (FJ.vars || ["reach", "head", "pelvic", "sacrum"]).includes(v));
const VT = {
  reach: ["Long Hind Reach", "How far forward the hind hoof reaches under the body, relative to the withers. Longer reach is better.", "side"],
  head: ["Head-Foot Rhythm", "When the head bottoms out, as a share of the stride. Good walkers drop the head right as the front foot takes the weight.", "side"],
  sacrum: ["Croup Symmetry", "Whether the croup rises the same after the left and the right hind step. More even is better.", "rear"],
  pelvic: ["High Hip Travel", "How much the hips rise and fall with each hind step. More travel is better.", "rear"] };
const WORD = { reach: ["longer reach", "shorter reach"], head: ["earlier head drop", "later head drop"], pelvic: ["more hip travel", "less hip travel"], sacrum: ["more even croup", "less even croup"] };
const frase = (v, p) => (p >= 50 ? `${WORD[v][0]} than ${Math.min(99, Math.round(p))}% of yearlings` : `${WORD[v][1]} than ${Math.min(99, Math.round(100 - p))}% of yearlings`);
// boxes: placed every frame from their tweened position, so the live drawings follow them
const VB = {}, K960 = 800 / 960;
const HOME = { A: [140, 268, 1], B: [980, 268, 1] }, DISTP = { A: [1500, 236, 0.46], B: [1500, 584, 0.46] };
for (const tag of ["A", "B"]) VB[tag] = { el: $("vb" + tag), x: HOME[tag][0], y: HOME[tag][1], s: 1, _last: "" };
function placeVB(b) {
  const x = val(b, "x"), y = val(b, "y"), s = val(b, "s"), st = `${x.toFixed(1)}|${y.toFixed(1)}|${s.toFixed(4)}`;
  if (st !== b._last) { b._last = st; Object.assign(b.el.style, { left: x + "px", top: y + "px", transform: `scale(${s})` }); }
  return [x, y, s];
}
const vbTo = (tag, r, dur = 1.1) => { tw(VB[tag], "x", r[0], dur); tw(VB[tag], "y", r[1], dur); tw(VB[tag], "s", r[2], dur); };
// frame units (960 x 800: clip 0..540, chart 540..800) -> stage
const SP = (tag, u, v) => { const b = VB[tag], s = val(b, "s") * K960; return [val(b, "x") + u * s, val(b, "y") + v * s]; };
const SS = (tag) => val(VB[tag], "s") * K960;
// the rear clips (existing videos with their own charts)
const CVID = {};
for (const box of ["A", "B"]) for (const v of ORDER.filter((x) => VT[x][2] === "rear")) {
  const e = slow(mkVideo(`assets/fj/${box}_${v}.mp4`, true)); $("vb" + box).append(e); CVID[box + v] = e;
}
// the live side clip (the plain side clip; pauses and drawings by the deck)
const PL = {};
for (const tag of ["A", "B"]) {
  // v48 (user): each side variable has its own clip with its bones drawn into the video (clips_kp.py); the player switches between them
  const V2 = {};
  for (const w of ["reach", "head"]) { const v = slow(mkVideo(`assets/fj/${tag}_side_${w}_kp.mp4`, false)); v.classList.add("lv"); $("vb" + tag).append(v); trackFrame(v); V2[w] = v; }
  const S = LIVE.side[tag];
  PL[tag] = { tag, v: V2.reach, V2, S, fps: S.fps, n: S.n, st: "off", ev: [], k: 0, seg: [0, S.n - 1], loop: false, holdT: 0, last: null, lastT: 0 };
}
const frameOf = (p) => Math.min(p.n - 1, Math.max(0, Math.floor(vt(p.v) * p.fps + 0.01)));   // v46: the frame ON SCREEN (rVFC)
function plStart(p, seg, ev, loop, onEv, onEnd, onLoop) {
  Object.assign(p, { seg, ev, k: 0, loop, onEv, onEnd, onLoop, st: "play", last: null });
  p.v.currentTime = (seg[0] + 0.5) / p.fps; play(p.v);
}
function plStop(p) { p.st = "off"; if (!p.v.paused) p.v.pause(); }
function plTick(p) {
  if (p.st === "hold") { if (now() >= p.holdT) { p.st = "play"; play(p.v); } return; }
  if (p.st !== "play") return;
  const f = p.v.currentTime * p.fps - 0.5, e = p.ev[p.k];
  if (e && f >= e.f - 0.5) {
    p.v.pause(); p.v.currentTime = (Math.max(0, Math.round(e.f)) + 0.5) / p.fps;
    p.st = "hold"; p.holdT = now() + e.hold; p.k++; p.last = e; p.lastT = now(); if (p.onEv) p.onEv(e); return;
  }
  if (f >= p.seg[1] - 0.5 || p.v.ended) {
    if (p.loop) { p.k = 0; p.last = null; p.v.currentTime = (p.seg[0] + 0.5) / p.fps; play(p.v); if (p.onLoop) p.onLoop(); }
    else { p.v.pause(); p.st = "end"; if (p.onEnd) p.onEnd(); }
  }
}
function plSeek(p, f) { p.st = "off"; p.v.pause(); p.v.currentTime = (Math.max(0, Math.min(p.n - 1, Math.round(f))) + 0.5) / p.fps; }

/* the bar under the variables (DOM): percentile scale, or z scale on the distribution slide */
const VBAR = $("vbar");
const TK = [{ q: 0.10, z: -1.2816, lab: "bottom 10%" }, { q: 0.5, z: 0, lab: "average yearling" }, { q: 1, z: 3, lab: "better", end: 1 }];
VBAR.innerHTML = `<div class="vt"></div>` + TK.map((t, i) => (t.end ? "" : `<div class="vtk" id="vtk${i}"></div>`) + `<div class="vtl${t.end ? " end" : ""}" id="vtl${i}">${t.lab}</div>`).join("")
  + ["A", "B"].map((t) => `<div class="vph" id="vph${t}"></div><div class="vmk" id="vmk${t}">${t}</div>`).join("");
const posQ = (q) => 75 + q * 1350, posZ = (z) => 75 + (clamp(z, -3, 3) + 3) / 6 * 1350;
let BARV = null, BARZ = false;
function barSet(v, zmode) {
  BARV = v; BARZ = zmode;
  TK.forEach((t, i) => { const x = zmode ? posZ(t.z) : posQ(t.q); if (!t.end) $("vtk" + i).style.left = x + "px"; $("vtl" + i).style.left = (t.end ? 1425 : x) + "px"; });
  const pp = FJ.var4[v], order = ["A", "B"].sort((a, b) => pp[a] - pp[b]), boxes = [];
  order.forEach((tag, n) => {
    const x = barX(v, tag, zmode), ph = $("vph" + tag), mk = $("vmk" + tag);
    mk.style.left = x + "px"; ph.textContent = frase(v, pp[tag]);
    const w = ph.offsetWidth || 9 * ph.textContent.length;
    let l = n === 0 ? (x + 20 - w >= 75 ? x + 20 - w : Math.max(x - 20, 75)) : (x - 20 + w <= 1425 ? x - 20 : Math.min(x + 20, 1425) - w);
    let top = 44;
    if (boxes.length && !(l >= boxes[0][1] + 30 || l + w <= boxes[0][0] - 30)) top -= 32;
    boxes.push([l, l + w]); ph.style.left = l + "px"; ph.style.top = top + "px";
  });
}
const barX = (v, tag, zmode) => (zmode && v === "reach" ? posZ(FJ.dist.AB[tag]) : posQ(FJ.var4[v][tag] / 100));
const barMk = (tag, on) => { cls("vmk" + tag, "on", on); cls("vph" + tag, "on", on); };
function barStage(tag) { return [210 + barX(BARV, tag, false), 938 + 94]; }   // stage point of a marker (normal bar position)

/* ---------- live variable state + drawings ---------- */
let VCUR = null;                 // {v, ph}
const VS = { A: {}, B: {} };
const FLY = [];                  // flying averages
function resetVS(tag) { VS[tag] = { bars: [], col: null, gone: false, h: { marks: [], fold: null, gone: false }, cr: null, hip: null }; }
resetVS("A"); resetVS("B");
const ORO = GOLD;

function drawLine(pts) { cx.beginPath(); pts.forEach((p, i) => (i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]))); cx.stroke(); }
function dashed(x0, y0, x1, y1, d = 8, g = 7) { cx.setLineDash([d, g]); cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); cx.setLineDash([]); }
function txt(s, x, y, size, col, align = "left", w = 700, base = "alphabetic", outline = null) {
  cx.font = FONT(w, size); cx.textAlign = align; cx.textBaseline = base;
  if (outline) { cx.lineWidth = Math.max(2, size / 6); cx.strokeStyle = outline; cx.lineJoin = "round"; cx.strokeText(s, x, y); }
  cx.fillStyle = col; cx.fillText(s, x, y);
}
const sg = (p) => (Math.round(p) === 0 ? "0%" : `${Math.round(p) > 0 ? "+" : "−"}${Math.abs(Math.round(p))}%`);
// v32 (user): reach in words, not %: below 0 = "below average", above 0 = "above average" (rounds to 0 = "average")
const wd = (p) => (Math.round(p) < 0 ? "below average" : Math.round(p) > 0 ? "above average" : "average");
function kpAt(tag, f) { return PR[tag].kp[Math.max(0, Math.min(PR[tag].kp.length - 1, f))]; }
function vidPt(tag, q) { return SP(tag, q[0] * 960, q[1] * 540); }
// v58 (user: croup on the left, withers on the right of the reach chart): the chart is put in each horse's own body, 0 = its croup,
// 1 = its withers, so a bar ends where the hoof is on the clip. reach (datos_live) = toe - withers in body units, + 1; the horse's
// croup-to-withers distance in those units (median over the 3 landings, from the clip keypoints) gives position = 1 + reach / D.
// The average yearling is placed the same way (its reach, in this horse's body); above / below average stays exactly as it was.
for (const tag of ["A", "B"]) {
  const S = LIVE.side[tag], D = [];
  for (const r of S.reach) { const K = kpAt(tag, Math.round(r[0])); if (!K || !K[PI.croup] || !K[PI.withers] || !K[PI.hind_toe_ground_R]) continue;
    const c = K[PI.croup][0], w = K[PI.withers][0], t = K[PI.hind_toe_ground_R][0]; if (Math.abs(t - w) > 1e-3) D.push((w - c) * (r[1] - 1) / (t - w)); }
  D.sort((a, b) => a - b); const d = D.length ? D[D.length >> 1] : 1;
  if (d > 0.05) { S.reach = S.reach.map((r) => [r[0], 1 + (r[1] - 1) / d, r[2]]); S.typ = 1 + (S.typ - 1) / d; }
}
function bonesOnClip(tag, f, bones) {
  const K = kpAt(tag, f); if (!K) return; const s = SS(tag);
  const [bx, by] = SP(tag, 0, 0);
  cx.save(); cx.beginPath(); cx.rect(bx, by, 960 * s, 540 * s); cx.clip();
  cx.strokeStyle = rgb(HC[tag]); cx.lineWidth = 5 * s; cx.lineCap = "round"; cx.beginPath();
  for (const [a, b] of bones) if (K[a] && K[b]) { const p = vidPt(tag, K[a]), q = vidPt(tag, K[b]); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); }
  cx.stroke();
  for (const i of new Set(bones.flat())) if (K[i]) { const p = vidPt(tag, K[i]); cx.beginPath(); cx.arc(p[0], p[1], 7 * s, 0, 6.2832); cx.fillStyle = "rgba(30,30,30,.95)"; cx.fill();
    cx.beginPath(); cx.arc(p[0], p[1], 5 * s, 0, 6.2832); cx.fillStyle = rgb(HC[tag]); cx.fill(); }
  cx.restore();
}
function chartBg(tag) { const [x, y] = SP(tag, 0, 540), s = SS(tag); cx.fillStyle = "#fff"; cx.fillRect(x, y, 960 * s, 260 * s); }

// ---- Long Hind Reach: one horizontal bar per stride from the croup's vertical (x = 0)
const RX0 = 70, RX1 = 930, RROW = [742, 690, 638], RH = 38;
const rX = (tag, v) => SP(tag, RX0 + (RX1 - RX0) * v, 0)[0];
function reachAvg(tag) { const r = LIVE.side[tag].reach; return [r.reduce((a, x) => a + x[1], 0) / r.length, r.reduce((a, x) => a + x[2], 0) / r.length]; }
// v38 (user): the average bar fills (almost) the room of the three, centred on them
const RAVG_Y = (RROW[0] + RROW[2]) / 2, RAVG_H = 118;
function avgBarRect(tag) { const s = SS(tag), [m] = reachAvg(tag), [, y] = SP(tag, 0, RAVG_Y); const x0 = rX(tag, 0); return [x0, y - RAVG_H / 2 * s, rX(tag, m) - x0, RAVG_H * s]; }
function drawReach(tag) {
  const p = PL[tag], S = LIVE.side[tag], st = VS[tag], s = SS(tag), f = frameOf(p), col = HC[tag];
  // v48: the bones are drawn into the clip (A_side_reach_kp.mp4)
  // the measure on the clip while paused (and fading after): croup vertical, gold bar to the hind hoof
  const e = p.last && p.last.kind === "reach" ? p.last : null;
  const al = e ? (p.st === "hold" ? 1 : clamp(1 - (now() - p.holdT) / 0.5)) : 0;
  if (al > 0.01) {
    const K = kpAt(tag, Math.round(e.f));
    if (K && K[PI.croup] && K[PI.hind_toe_ground_R]) {
      const c = vidPt(tag, K[PI.croup]), t = vidPt(tag, K[PI.hind_toe_ground_R]), gy = Math.min(t[1] + 8 * s, SP(tag, 0, 528)[1]);
      cx.save(); cx.globalAlpha = al; cx.strokeStyle = "rgba(250,250,250,.95)"; cx.lineWidth = 3 * s; dashed(c[0], c[1], c[0], gy + 20 * s, 12 * s, 10 * s);
      if (K[PI.withers]) { const w = vidPt(tag, K[PI.withers]); dashed(w[0], w[1], w[0], gy + 20 * s, 12 * s, 10 * s); }   // v58 (user): the withers' vertical too
      cx.strokeStyle = ORO; cx.lineWidth = 8 * s; drawLine([[c[0], gy], [t[0], gy]]);
      cx.lineWidth = 4 * s; for (const xx of [c[0], t[0]]) drawLine([[xx, gy - 15 * s], [xx, gy + 15 * s]]);
      cx.strokeStyle = rgb(col); cx.lineWidth = 3 * s; cx.beginPath(); cx.arc(t[0], t[1], 22 * s, 0, 6.2832); cx.stroke();
      txt(wd(S.reach[e.i][2]), (c[0] + t[0]) / 2, gy - 22 * s, 30 * s, ORO, "center", 800, "alphabetic", "rgba(20,20,20,.9)");
      cx.restore();
    }
  }
  // chart (not on the distribution slide: there the boxes show only the clip)
  if (VCUR.ph === "dist") return;
  chartBg(tag);
  const [ax, ay0] = SP(tag, RX0, 560), [, ay1] = SP(tag, RX0, 790);
  cx.strokeStyle = INK; cx.lineWidth = Math.max(1.5, 3 * s); drawLine([[ax, ay0], [ax, ay1]]);
  txt("croup", ax - 6 * s, ay1, 19 * s, "#6b7385", "right", 700);
  // v58 (user): the withers' line on the right (chart units: croup = 0, withers = 1, i.e. reach 0 = the hoof under the withers)
  const wx = rX(tag, 1); cx.strokeStyle = INK; cx.lineWidth = Math.max(1.5, 3 * s); drawLine([[wx, ay0], [wx, ay1]]);
  txt("withers", wx - 6 * s, ay1, 19 * s, "#6b7385", "right", 700);
  const tx = rX(tag, S.typ); cx.strokeStyle = "#8a909c"; cx.lineWidth = 2 * s; dashed(tx, ay0 + 16 * s, tx, ay1, 9 * s, 7 * s);
  txt("average yearling", tx, ay0 + 10 * s, 20 * s, "#5b6375", "center", 700);
  const ce = st.col === null ? 0 : EIO(clamp((now() - st.col) / 1.0));
  const [m, mp] = reachAvg(tag);
  if (st.gone) return;
  st.bars.forEach((b, k) => {
    const g = EOUT(clamp((now() - b.t0) / 0.6)), v = lerp(b.v, m, ce) * g;
    const [, yc] = SP(tag, 0, lerp(RROW[k], RAVG_Y, ce)), h = lerp(RH, RAVG_H, ce) * s, a = k === 1 ? 1 : 1 - clamp((ce - 0.75) / 0.25);
    if (a <= 0.01) return;
    const x0 = rX(tag, 0), x1 = rX(tag, v);
    cx.globalAlpha = a; cx.fillStyle = rgb(col); cx.beginPath(); cx.roundRect ? cx.roundRect(x0, yc - h / 2, x1 - x0, h, 5 * s) : cx.rect(x0, yc - h / 2, x1 - x0, h); cx.fill();
    if (g > 0.95) {                                   // value inside the bar's end (the dashed average line crosses outside)
      const lab = ce > 0.9 ? wd(mp) : wd(b.pct);
      if (ce > 0.9 && k !== 1) { cx.globalAlpha = 1; return; }   // the collapsed bar is labelled once
      txt(lab, x1 - 14 * s, yc + (ce > 0.9 ? 12 : 8) * s, (ce > 0.9 ? 34 : 23) * s, "#fff", "right", 800);
      if (ce < 0.5) txt(`stride ${k + 1}`, x0 + 12 * s, yc + 7 * s, 19 * s, "rgba(255,255,255,.95)", "left", 700);
    }
    cx.globalAlpha = 1;
  });
}

// ---- Head-Foot Rhythm: standardized head curve (head lowest = curve lowest), stopwatch
const HXL = 60, HXR = 930, HT = 575, HB = 735;
function hX(tag, f, seg) { return SP(tag, HXL + (HXR - HXL) * (f - seg[0]) / Math.max(1, seg[1] - seg[0]), 0)[0]; }
function hY(tag, z) { return SP(tag, 0, (HT + HB) / 2 - z * (HB - HT) / 5.6)[1]; }
function zAt(S, f) { const i = Math.floor(f), u = f - i, a = S.headz[clamp(i, 0, S.n - 1)], b = S.headz[clamp(i + 1, 0, S.n - 1)]; return lerp(a, b, u); }
function stopwatch(tag, el, stopped, lag) {
  const s = SS(tag), [c0, c1] = SP(tag, 878, 84), r = 56 * s;
  cx.save();
  cx.fillStyle = "rgba(255,255,255,.95)"; cx.beginPath(); cx.arc(c0, c1, r, 0, 6.2832); cx.fill();
  cx.strokeStyle = INK; cx.lineWidth = 3 * s; cx.stroke();
  cx.fillStyle = INK; cx.fillRect(c0 - 7 * s, c1 - r - 12 * s, 14 * s, 9 * s);
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832 - Math.PI / 2, l = i % 2 ? 5 : 10;
    cx.lineWidth = (i % 2 ? 1.5 : 2.5) * s; drawLine([[c0 + Math.cos(a) * (r - 3 * s), c1 + Math.sin(a) * (r - 3 * s)], [c0 + Math.cos(a) * (r - (3 + l) * s), c1 + Math.sin(a) * (r - (3 + l) * s)]]); }
  txt("0", c0, c1 - r + 26 * s, 13 * s, "#6b7385", "center", 700);
  txt("½ stride", c0, c1 + r - 15 * s, 11 * s, "#6b7385", "center", 700);
  if (el > 0) { cx.fillStyle = rgb(HC[tag], 0.22); cx.beginPath(); cx.moveTo(c0, c1); cx.arc(c0, c1, r - 6 * s, -Math.PI / 2, -Math.PI / 2 + el * 6.2832); cx.closePath(); cx.fill(); }
  const a = -Math.PI / 2 + el * 6.2832;
  cx.strokeStyle = rgb(HC[tag]); cx.lineWidth = 4 * s; cx.lineCap = "round"; drawLine([[c0, c1], [c0 + Math.cos(a) * (r - 10 * s), c1 + Math.sin(a) * (r - 10 * s)]]);
  cx.fillStyle = INK; cx.beginPath(); cx.arc(c0, c1, 5 * s, 0, 6.2832); cx.fill();
  const t = `${PCT(el)} of stride`;
  cx.font = FONT(800, 24 * s); const w = cx.measureText(t).width + 18 * s;
  cx.fillStyle = stopped ? rgb(HC[tag]) : "rgba(255,255,255,.95)"; cx.beginPath(); cx.roundRect ? cx.roundRect(c0 - w / 2, c1 + r + 8 * s, w, 32 * s, 8 * s) : cx.rect(c0 - w / 2, c1 + r + 8 * s, w, 32 * s); cx.fill();
  txt(t, c0, c1 + r + 32 * s, 24 * s, stopped ? "#fff" : INK, "center", 800);
  if (lag) {                                           // v38: the average yearling's mark on the dial
    const ta = -Math.PI / 2 + lag * 6.2832;
    cx.strokeStyle = "#7c8393"; cx.lineWidth = 3 * s; cx.setLineDash([5 * s, 4 * s]);
    drawLine([[c0, c1], [c0 + Math.cos(ta) * (r - 2 * s), c1 + Math.sin(ta) * (r - 2 * s)]]); cx.setLineDash([]);
    cx.fillStyle = "#7c8393"; cx.beginPath(); cx.arc(c0 + Math.cos(ta) * (r + 7 * s), c1 + Math.sin(ta) * (r + 7 * s), 6 * s, 0, 6.2832); cx.fill();
    const t2 = `average yearling ${PCT(lag)}`; cx.font = FONT(700, 16 * s); const w2 = cx.measureText(t2).width + 16 * s;
    cx.fillStyle = "rgba(255,255,255,.92)"; cx.beginPath(); cx.roundRect ? cx.roundRect(c0 - w2 / 2, c1 + r + 46 * s, w2, 24 * s, 6 * s) : cx.rect(c0 - w2 / 2, c1 + r + 46 * s, w2, 24 * s); cx.fill();
    txt(t2, c0, c1 + r + 63 * s, 16 * s, "#5b6375", "center", 700);
  }
  cx.restore();
}
function headCurvePts(tag, seg, f1, shift = 0) {
  const S = LIVE.side[tag], out = [];
  for (let f = Math.max(0, seg[0]); f <= Math.min(f1, S.n - 1); f += 0.5) out.push([hX(tag, f - shift, seg), hY(tag, zAt(S, f))]);
  return out;
}
// v38 (user): the window of the repeated stride (2nd stride, from a bit before the front hoof lands); the average is shown on it too
// preview 16/12 (user): Head-Foot Rhythm as a share of the stride; head = [landing, head lowest, share, stride frames]
for (const t of ["A", "B"]) { LIVE.side[t].head = HFRAC[t].head; FJ.var4.head[t] = HFRAC[t].beats; }
const HSF = (tag) => { const h = LIVE.side[tag].head; return h.reduce((a, x) => a + x[3], 0) / h.length; };
const PCT = (x) => `${Math.round(100 * x)}%`;
const TYP_HEAD = HFRAC.typ;                                      // the average yearling's Head-Foot lag (s), as render_side_v2.TYP
function headSegA(tag) {
  const S = LIVE.side[tag], fps = S.fps, [td, tl] = S.head[Math.min(1, S.head.length - 1)];
  return { seg: [Math.max(0, Math.floor(td - 0.45 * fps)), Math.min(S.n - 1, Math.ceil(tl + 0.35 * fps))], td };
}
function headMeanA(tag) {                                   // the three strides aligned on their landing, averaged, over the window
  const S = LIVE.side[tag], A = headSegA(tag), out = [];
  for (let o = A.seg[0] - A.td; o <= A.seg[1] - A.td + 1e-9; o += 0.5) {
    let a = 0, n = 0; for (const [td] of S.head) { const f = td + o; if (f >= 0 && f <= S.n - 1) { a += zAt(S, f); n++; } }
    if (n) out.push([o, a / n]);
  }
  return out;
}
const headML = (tag) => { const h = LIVE.side[tag].head; return h.reduce((a, x) => a + x[2], 0) / h.length; };
function drawHead(tag) {
  const p = PL[tag], S = LIVE.side[tag], st = VS[tag].h, s = SS(tag), f = frameOf(p), col = HC[tag];
  const A = headSegA(tag), seg = st.fold ? A.seg : p.seg;
  // v48: the bones are drawn into the clip (A_side_head_kp.mp4)
  // stopwatch: from the front hoof landing to the lowest head
  const evs = S.head.filter((h) => h[0] <= p.seg[1] && h[1] >= p.seg[0]);
  let el = 0, stopped = false;
  for (const [td, tl, lag, sf] of evs) { if (f >= td) { if (f >= tl) { el = lag; stopped = true; } else { el = (f - td) / sf; stopped = false; } } }
  if (st.fold) {                                       // the average stride: the hand runs from the landing to the AVERAGE lag
    const ml = headML(tag), e2 = (f - A.td) / HSF(tag);
    el = clamp(e2, 0, ml); stopped = e2 >= ml;
  }
  if (!st.gone) stopwatch(tag, el, stopped, st.fold ? TYP_HEAD : null);
  // the hoof that just landed / the head at its lowest (rings on the clip while paused)
  const e = p.last && p.st === "hold" ? p.last : null;
  if (e) { const K = kpAt(tag, Math.round(e.f)), q = e.kind === "td" ? K && K[PI.fore_toe_ground_R] : K && K[PI.nose];
    if (q) { const c = vidPt(tag, q); cx.strokeStyle = rgb(col); cx.lineWidth = 4 * s; cx.beginPath(); cx.arc(c[0], c[1], 26 * s, 0, 6.2832); cx.stroke(); } }
  // chart
  chartBg(tag);
  const [l0, ym] = SP(tag, HXL, (HT + HB) / 2), [l1] = SP(tag, HXR, 0);
  cx.strokeStyle = "#d9dde5"; cx.lineWidth = 1.5 * s; dashed(l0, ym, l1, ym, 6 * s, 6 * s);
  txt(st.fold ? `average of the 3 strides · dashed = average yearling (${PCT(TYP_HEAD)} of the stride)` : "head height · line = front hoof lands · dot = head at its lowest (% of the stride)",
    l0, SP(tag, 0, 566)[1], 19 * s, "#5b6375", "left", 700);
  if (st.gone) return;
  const fold = st.fold ? EIO(clamp((now() - st.fold) / 1.1)) : 0, fm = st.fold ? clamp((now() - st.fold - 1.1) / 0.5) : 0;
  if (!st.fold) {
    cx.lineJoin = "round";
    cx.strokeStyle = rgb(col, 0.25); cx.lineWidth = 3 * s; drawLine(headCurvePts(tag, seg, seg[1]));
    cx.strokeStyle = rgb(col); cx.lineWidth = 4 * s; drawLine(headCurvePts(tag, seg, f));
    for (const [td, tl, lag] of evs) {
      if (f >= td) { const x = hX(tag, Math.max(td, seg[0]), seg); cx.strokeStyle = rgb(col, 0.8); cx.lineWidth = 2.5 * s; drawLine([[x, SP(tag, 0, HT)[1]], [x, SP(tag, 0, HB)[1]]]); }
      if (f >= tl) {
        const x = hX(tag, tl, seg), y = hY(tag, zAt(S, tl)), xb = hX(tag, Math.max(td, seg[0]), seg), yb = SP(tag, 0, HB + 8)[1];
        cx.fillStyle = rgb(col); cx.beginPath(); cx.arc(x, y, 7 * s, 0, 6.2832); cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 1.5 * s; cx.stroke();
        cx.fillStyle = rgb(col); cx.fillRect(xb, yb, x - xb, 8 * s);
        txt(PCT(lag), (x + xb) / 2, yb + 32 * s, 22 * s, INK, "center", 800);
      } else if (f >= td) { const xb = hX(tag, Math.max(td, seg[0]), seg), yb = SP(tag, 0, HB + 8)[1]; cx.fillStyle = rgb(col, 0.35); cx.fillRect(xb, yb, hX(tag, f, seg) - xb, 8 * s); }
    }
    return;
  }
  // v38: the three strides slide AND stretch onto the window of the repeated stride (aligned on their landing), then their average
  const segF = [0, S.n - 1], lead = A.td - A.seg[0], tail = A.seg[1] - A.td;
  S.head.forEach(([td]) => {
    const pts = [];
    for (let f2 = Math.max(0, td - lead); f2 <= Math.min(S.n - 1, td + tail); f2 += 0.5)
      pts.push([lerp(hX(tag, f2, segF), hX(tag, A.td + f2 - td, A.seg), fold), hY(tag, zAt(S, f2))]);
    cx.strokeStyle = rgb(col, (1 - fm) * 0.75); cx.lineWidth = 3 * s; drawLine(pts);
  });
  if (fm > 0) {
    const mc = headMeanA(tag), ml = headML(tag), fps = p.fps, zo = (o) => { let best = mc[0]; for (const q of mc) if (Math.abs(q[0] - o) < Math.abs(best[0] - o)) best = q; return best[1]; };
    const yT = SP(tag, 0, HT)[1], yB = SP(tag, 0, HB)[1];
    cx.globalAlpha = fm;
    // the average yearling: dashed line at its lag after the landing
    const xt = hX(tag, A.td + TYP_HEAD * HSF(tag), A.seg);
    cx.strokeStyle = "#8a909c"; cx.lineWidth = 2.5 * s; dashed(xt, yT + 8 * s, xt, yB + 12 * s, 9 * s, 7 * s);
    cx.strokeStyle = rgb(col); cx.lineWidth = 6 * s; drawLine(mc.map(([o, z]) => [hX(tag, A.td + o, A.seg), hY(tag, z)]));
    const xl = hX(tag, A.td + ml * HSF(tag), A.seg), yl = hY(tag, zo(ml * HSF(tag))), xb = hX(tag, A.td, A.seg), yb = SP(tag, 0, HB + 8)[1];
    cx.strokeStyle = rgb(col); cx.lineWidth = 3 * s; drawLine([[xb, yT], [xb, yB]]);
    cx.fillStyle = rgb(col); cx.beginPath(); cx.arc(xl, yl, 9 * s, 0, 6.2832); cx.fill(); cx.strokeStyle = INK; cx.lineWidth = 2 * s; cx.stroke();
    cx.fillStyle = rgb(col); cx.fillRect(xb, yb, xl - xb, 9 * s);
    txt(`average ${PCT(ml)}`, xl + 12 * s, yb + 30 * s, 24 * s, INK, "left", 800);
    // cursor: where the looping clip is now
    if (p.st === "play" && f >= A.seg[0] && f <= A.seg[1]) { const xc = hX(tag, f, A.seg); cx.strokeStyle = "rgba(27,34,48,.55)"; cx.lineWidth = 2 * s; drawLine([[xc, yT], [xc, yB]]); }
    cx.globalAlpha = 1;
  }
}
const headFlyGeom = (tag) => { const A = headSegA(tag), mc = headMeanA(tag), ml = headML(tag), fps = LIVE.side[tag].fps;
  let best = mc[0]; for (const q of mc) if (Math.abs(q[0] - ml * HSF(tag)) < Math.abs(best[0] - ml * HSF(tag))) best = q;
  return { pts: mc.map(([o, z]) => [hX(tag, A.td + o, A.seg), hY(tag, z)]), anchor: [hX(tag, A.td + ml * HSF(tag), A.seg), hY(tag, best[1])] }; };
function headMean(tag) {
  const S = LIVE.side[tag], evs = S.head, N = Math.round(S.per), out = [];
  for (let j = 0; j <= N; j++) { let a = 0, n = 0; for (const [td] of evs) { const f = Math.max(0, td) + j; if (f <= S.n - 1) { a += zAt(S, f); n++; } } if (n) out.push([j, a / n]); }
  return out;
}
const meanAt = (mc, j) => { const i = clamp(Math.round(j), 0, mc.length - 1); return mc[i][1]; };

// ---- Croup Symmetry (existing clip; at the next click its bars join into the two averages)
const CR = (tag) => LIVE.rear[tag].croup;
function crPt(tag, x, y) { return SP(tag, x, 540 + y); }
function drawCroup(tag) {
  const st = VS[tag].cr; if (!st) return;
  const c = CR(tag), s = SS(tag), u = EIO(clamp((now() - st.t0) / 1.2));
  const [x0, y0] = crPt(tag, 0, c.chart.T - 26), [x1, y1] = crPt(tag, 960, 260);
  cx.fillStyle = "#fff"; cx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // v39 (user): the axes and the yellow band (the asymmetry) stay, as on the clip's chart (render_rear_v2.chart_croup: 75-100)
  const Yv = (v) => c.chart.T + (c.chart.B - c.chart.T) * (100 - v) / 25;
  for (let tk = 75; tk <= 100; tk += 5) {
    const [g0, gy] = crPt(tag, c.chart.L, Yv(tk)), [g1] = crPt(tag, c.chart.R, 0);
    cx.strokeStyle = "#eaedf2"; cx.lineWidth = 1; drawLine([[g0, gy], [g1, gy]]);
    txt(`${tk}`, g0 - 7 * s, gy + 5 * s, 15 * s, "#7c8393", "right", 600);
  }
  const yL = c.yL, yR = c.yR;
  const [bx0, by0] = crPt(tag, c.chart.L, Math.min(yL, yR)), [bx1, by1] = crPt(tag, c.chart.R, Math.max(yL, yR));
  cx.fillStyle = "rgb(252,236,196)"; cx.fillRect(bx0, by0, bx1 - bx0, Math.max(2, by1 - by0));
  cx.strokeStyle = "#969ca8"; cx.lineWidth = 2 * s; drawLine([crPt(tag, c.chart.L, c.bars[0].y1), crPt(tag, c.chart.R, c.bars[0].y1)]);
  if (st.gone) return;
  const xL = c.chart.L + (c.chart.R - c.chart.L) * 0.30, xR = c.chart.L + (c.chart.R - c.chart.L) * 0.62, bw = 120;
  c.bars.forEach((b) => {
    const tx = b.side === "L" ? xL : xR, tY = b.side === "L" ? yL : yR;
    const cxm = lerp((b.x0 + b.x1) / 2, tx, u), w = lerp(b.x1 - b.x0, bw, u), top = lerp(b.y0, tY, u);
    const [a0, a1] = crPt(tag, cxm - w / 2, top), [b0, b1] = crPt(tag, cxm + w / 2, b.y1);
    cx.fillStyle = b.side === "L" ? TEAL : PINK; cx.fillRect(a0, a1, b0 - a0, b1 - a1);
  });
  for (const [yy, colr] of [[yL, TEAL], [yR, PINK]]) {          // the two averages, dashed across (as on the clip)
    const [d0, dy] = crPt(tag, c.chart.L, yy), [d1] = crPt(tag, c.chart.R, 0); cx.strokeStyle = colr; cx.lineWidth = 3 * s; dashed(d0, dy, d1, dy, 12 * s, 8 * s);
  }
  if (u >= 1) {
    for (const [side, xx, yy, colr] of [["L", xL, yL, TEAL], ["R", xR, yR, PINK]]) {
      const [a0, a1] = crPt(tag, xx - bw / 2, yy), [b0, b1] = crPt(tag, xx + bw / 2, c.bars[0].y1);
      cx.fillStyle = colr; cx.fillRect(a0, a1, b0 - a0, b1 - a1);
      txt(side === "L" ? "average after the left hind" : "after the right", (a0 + b0) / 2, b1 + 22 * s, 15 * s, "#6b7385", "center", 600);
    }
    const [mx, my] = crPt(tag, c.chart.R + 20, (yL + yR) / 2);
    txt("uneven by", mx, my - 4 * s, 16 * s, INK, "left", 600); txt(`${Math.round(c.rel)}%`, mx, my + 34 * s, 40 * s, INK, "left", 800);
  }
}
// v39 (user): what flies to the bar comes out of the yellow band (the asymmetry); the band stays on the chart
function croupFlyRect(tag) { const c = CR(tag), s = SS(tag), a = crPt(tag, c.chart.L, Math.min(c.yL, c.yR)), b = crPt(tag, c.chart.R, Math.max(c.yL, c.yR));
  return [a[0], a[1], b[0] - a[0], Math.max(10 * s, b[1] - a[1])]; }

// ---- High Hip Travel (existing clip, stopped after the 3rd stride; at the next click the measure flies)
const HP = (tag) => LIVE.rear[tag].hip;
function drawHip(tag) {
  const h = HP(tag), s = SS(tag), st = VS[tag].hip;
  // v40 (user): the 3 strides fill the whole chart: the clip's own chart, from its left edge to the end of the 3rd stride, is copied live
  // from the video and stretched to the full width (the 4th stride is not shown); legend and right margin stay as they are
  const e = CVID[tag + "pelvic"], y0 = 540 + h.chart.T - 3, y1 = 540 + h.chart.B + 26;   // below the "typical yearling" line
  const [m0, m1] = SP(tag, h.chart.L, y0), [n0, n1] = SP(tag, h.chart.R + 2, y1);
  cx.fillStyle = "#fff"; cx.fillRect(m0, m1, n0 - m0, n1 - m1);
  if (e.readyState >= 2 && e.videoWidth) {
    const k = e.videoWidth / 960;
    try { cx.drawImage(e, h.chart.L * k, y0 * k, (h.x3 + 1 - h.chart.L) * k, (y1 - y0) * k, m0, m1, n0 - m0, n1 - m1); } catch (err) { /* not ready */ }
  }
  if (!st || st.gone) return;
  const u = EIO(clamp((now() - st.t0) / 0.6));
  const [a0, a1] = SP(tag, h.xa - 9, 540 + h.yup), [b0, b1] = SP(tag, h.xa + 9, 540 + h.ydn);
  cx.fillStyle = rgb(HC[tag], u); cx.fillRect(a0, a1, b0 - a0, b1 - a1);
}
const hipFlyRect = (tag) => { const h = HP(tag), [a0, a1] = SP(tag, h.xa - 9, 540 + h.yup), [b0, b1] = SP(tag, h.xa + 9, 540 + h.ydn); return [a0, a1, b0 - a0, b1 - a1]; };

// ---- flying averages -> the bar's A / B
function fly(tag, rect, kind, onDone, extra = {}) {
  const [tx, ty] = barStage(tag);
  FLY.push(Object.assign({ tag, rect, kind, to: [tx, ty], t0: now(), d: kind === "curve" ? 2.0 : 1.3, onDone, gen: GEN, trail: [] }, extra));
}
function drawFly() {
  for (let i = FLY.length - 1; i >= 0; i--) {
    const F = FLY[i];
    if (F.gen !== GEN) { FLY.splice(i, 1); continue; }
    const u = clamp((now() - F.t0) / F.d), col = rgb(HC[F.tag]);
    const [x, y, w, h] = F.rect, p0 = [x + w / 2, y + h / 2], p1 = F.to;
    if (F.kind === "curve") {                                             // the average curve shrinks into a dot, then a loop down to the bar
      const u1 = clamp(u / 0.3), u2 = EIO(clamp((u - 0.3) / 0.7));
      if (u1 < 1) {
        const c0 = F.anchor; cx.strokeStyle = col; cx.lineWidth = 5; cx.globalAlpha = 1 - 0.2 * u1;
        drawLine(F.pts.map((q) => [lerp(q[0], c0[0], EIO(u1)), lerp(q[1], c0[1], EIO(u1))])); cx.globalAlpha = 1;
        cx.fillStyle = col; cx.beginPath(); cx.arc(c0[0], c0[1], 6 + 8 * u1, 0, 6.2832); cx.fill();
      } else {
        const a = F.anchor, R = 70, c = [lerp(a[0], p1[0], 0.5) + 160, Math.min(a[1], p1[1]) - 40];
        const bz = (t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]];
        const lp = (t) => { const b = bz(t), k = Math.sin(Math.PI * t); return [b[0] + R * k * Math.sin(2 * Math.PI * t * 1.0), b[1] - R * k * (1 - Math.cos(2 * Math.PI * t * 1.0))]; };
        const q = lp(u2); F.trail.push(q); if (F.trail.length > 26) F.trail.shift();
        for (let j = 1; j < F.trail.length; j++) { cx.strokeStyle = rgb(HC[F.tag], j / F.trail.length * 0.8); cx.lineWidth = 2 + 6 * j / F.trail.length; drawLine([F.trail[j - 1], F.trail[j]]); }
        cx.fillStyle = col; cx.beginPath(); cx.arc(q[0], q[1], 14, 0, 6.2832); cx.fill();
      }
    } else {
      const e = EIO(u), c = [lerp(p0[0], p1[0], 0.5), Math.min(p0[1], p1[1]) - 60];
      const q = [(1 - e) * (1 - e) * p0[0] + 2 * (1 - e) * e * c[0] + e * e * p1[0], (1 - e) * (1 - e) * p0[1] + 2 * (1 - e) * e * c[1] + e * e * p1[1]];
      const ww = lerp(w, 28, e), hh = lerp(h, 28, e), rr = lerp(5, 14, e);
      if (F.kind === "pair" && e < 0.6) {
        const k = 1 - e / 0.6; cx.fillStyle = TEAL; cx.fillRect(q[0] - ww / 2, q[1] - hh / 2, ww / 2 - 2 * k, hh); cx.fillStyle = PINK; cx.fillRect(q[0] + 2 * k, q[1] - hh / 2 + hh * 0.1 * k, ww / 2, hh * (1 - 0.1 * k));
        cx.globalAlpha = 1 - k; cx.fillStyle = col; cx.beginPath(); cx.roundRect ? cx.roundRect(q[0] - ww / 2, q[1] - hh / 2, ww, hh, rr) : cx.rect(q[0] - ww / 2, q[1] - hh / 2, ww, hh); cx.fill(); cx.globalAlpha = 1;
      } else { cx.fillStyle = F.kind === "band" ? (e < 0.5 ? `rgb(${Math.round(lerp(240, HC[F.tag][0], e * 2))},${Math.round(lerp(200, HC[F.tag][1], e * 2))},${Math.round(lerp(90, HC[F.tag][2], e * 2))})` : col) : col; cx.beginPath(); cx.roundRect ? cx.roundRect(q[0] - ww / 2, q[1] - hh / 2, ww, hh, rr) : cx.rect(q[0] - ww / 2, q[1] - hh / 2, ww, hh); cx.fill(); }
    }
    if (u >= 1) { FLY.splice(i, 1); if (F.onDone) F.onDone(); }
  }
}

// ---- the reach distribution (normal 0,1), our clips' thumbnails, the graded winners
const DIST = FJ.dist, THUMB = new Image(); THUMB.src = "assets/fj/dist_thumbs.jpg";
const pdf = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
let DST = null;
const DX0 = 80 + 75 * 0.92, DWID = 1350 * 0.92, DBASE = 938 - 250 + 88 * 0.92, DHC = 330;
const dX = (z) => DX0 + (clamp(z, -3, 3) + 3) / 6 * DWID, dY = (z) => DBASE - 10 - pdf(z) / pdf(0) * DHC;
// v31 (user): the normal's shape forced; first the clips of non-winners fall (red, everywhere on the curve), then ALL the graded winners
// (green) at their real reach; the long-reach end (top 20 %) is highlighted with its real graded-winner rate vs the rest
const ZTOP = 0.8416;
const DRATE = (() => { const w = DIST.winners, k = w.filter((z) => z > ZTOP).length; return { top: 100 * k / (0.2 * DIST.n), rest: 100 * (w.length - k) / (0.8 * DIST.n) }; })();
const DRND = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const yUnder = (z, h) => DBASE - 10 - h / 2 - 2 - DRND() * Math.max(0, pdf(z) / pdf(0) * DHC - h - 4);
const TPOS = (() => {                                       // non-winner clips: x = normal quantile of their reach rank (the shape is the normal)
  const L = DIST.thumbs.map((t, k) => ({ k, z0: t[2], gw: t[3] })).filter((t) => !t.gw).sort((a, b) => a.z0 - b.z0);
  const qn = (p) => { let lo = -4, hi = 4; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, c = 0.5 * (1 + erf(m / Math.SQRT2)); if (c < p) lo = m; else hi = m; } return lo; };
  return L.map((t, i) => { const z = clamp(qn((i + 0.5) / L.length), -2.6, 2.6); return Object.assign(t, { z, x: dX(z) - 20, y: yUnder(z, 27) - 13, d: DRND() * 1.5 }); });
})();
function erf(x) { const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)); }
// v32 (user): an ILLUSTRATION of the idea, no numbers: the graded winners' clips (green) fall only on the long-reach side
// v50 (user): more winners, so that the share of green clearly grows with reach (a few on the left, more and more to the right), and some
// right at Horse B's reach. Illustration: winners placed by a density that rises with reach (curve x logistic), not their own measures.
// v51 (user): the graded winners of the 2023 sales, each at its REAL reach (69 % of them above the average; the winner rate rises with
// every fifth of reach, 0.9 -> 2.3 %); the thumbnails are our clips' stills, not those horses
const WPOS = (() => {
  const nT = DIST.thumbs.length; let k = 0;
  return (DIST.winners_2023 || DIST.winners).map((z0) => { const z = clamp(z0, -2.8, 2.8);
    return { k: (k++ * 37) % nT, z, gw: 1, x: dX(z) - 20, y: yUnder(z, 27) - 13, d: DRND() * 1.4 }; }); })();
function drawDist() {
  if (!DST) return;
  const t = now() - DST.t0;
  const grad = cx.createLinearGradient(DX0, 0, DX0 + DWID, 0); grad.addColorStop(0, "#d64840"); grad.addColorStop(0.5, "#e89628"); grad.addColorStop(1, "#40aa5a");
  const curve = (z1) => { const pts = []; for (let z = -3; z <= z1 + 1e-9; z += 0.03) pts.push([dX(z), dY(z)]); return pts; };
  const cu = clamp(t / 0.8), full = curve(3);
  if (cu > 0) {
    const pts = curve(-3 + 6 * cu);
    cx.globalAlpha = 0.08; cx.fillStyle = grad; cx.beginPath(); cx.moveTo(dX(-3), DBASE - 10); pts.forEach((p) => cx.lineTo(p[0], p[1])); cx.lineTo(pts[pts.length - 1][0], DBASE - 10); cx.closePath(); cx.fill(); cx.globalAlpha = 1;
  }
  // 1) the non-winners' clips fall (red), all over the curve
  if (THUMB.complete) for (const T of TPOS) {
    const u = clamp((t - 0.5 - T.d) / 0.8); if (u <= 0) continue;
    const y = lerp(-60, T.y, EOUT(u)), sx = (T.k % 16) * 88, sy = Math.floor(T.k / 16) * 60;
    cx.globalAlpha = t > 2.6 ? lerp(1, 0.45, clamp((t - 2.6) / 0.6)) : 1;
    cx.drawImage(THUMB, sx, sy, 88, 60, T.x, y, 40, 27);
    cx.strokeStyle = "#d64840"; cx.lineWidth = 2; cx.strokeRect(T.x - 1, y - 1, 42, 29);
    cx.globalAlpha = 1;
  }
  if (cu > 0) { cx.strokeStyle = grad; cx.lineWidth = 5; cx.lineJoin = "round"; drawLine(curve(-3 + 6 * cu)); }
  // 2) the graded winners' clips (green) fall on the long-reach side
  if (THUMB.complete) for (const P of WPOS) {
    const u = clamp((t - 2.8 - P.d) / 0.8); if (u <= 0) continue;
    const y = lerp(-60, P.y, EOUT(u)), sx = (P.k % 16) * 88, sy = Math.floor(P.k / 16) * 60;
    cx.drawImage(THUMB, sx, sy, 88, 60, P.x, y, 40, 27);
    cx.strokeStyle = "#1fa463"; cx.lineWidth = 3; cx.strokeRect(P.x - 1.5, y - 1.5, 43, 30);
  }
  if (cu >= 1) { cx.strokeStyle = "rgba(27,34,48,.5)"; cx.lineWidth = 2; dashed(dX(0), dY(0) - 10, dX(0), DBASE - 4, 8, 7); }
  // v67 (user): top right, the share of graded winners above the average reach (user's figure: 60 %)
  const pa = clamp((t - 4.3) / 0.6);
  if (pa > 0) { cx.globalAlpha = pa; const px = DX0 + DWID - 10, py = dY(0) + 40;
    txt("60%", px, py, 64, "#138a50", "right", 800, "alphabetic", "#fff");
    txt("of graded winners", px, py + 34, 24, "#1b2230", "right", 700, "alphabetic", "#fff");
    txt("above average reach", px, py + 62, 24, "#1b2230", "right", 700, "alphabetic", "#fff");
    cx.globalAlpha = 1; }
  // legend (no numbers)
  const la = clamp((t - 2.8) / 0.5);
  if (la > 0) {
    cx.globalAlpha = la; const lx = DX0, ly = DBASE + 78;
    cx.strokeStyle = "#d64840"; cx.lineWidth = 2; cx.strokeRect(lx, ly - 13, 26, 18); txt("didn't win a graded race", lx + 36, ly + 2, 20, "#5b6375", "left", 700);
    cx.strokeStyle = "#1fa463"; cx.lineWidth = 3; cx.strokeRect(lx + 330, ly - 13, 26, 18); txt("graded winners", lx + 366, ly + 2, 20, "#5b6375", "left", 700);
    cx.globalAlpha = 1;
  }
}

// ---- the per-frame part of the variable slides
function drawVars() {
  if (!VCUR) return;
  const v = VCUR.v;
  for (const tag of ["A", "B"]) {
    if (VT[v][2] === "side") plTick(PL[tag]);
    if (v === "reach") drawReach(tag);
    else if (v === "head") drawHead(tag);
    else if (v === "sacrum") drawCroup(tag);
    else if (v === "pelvic") { const e = CVID[tag + "pelvic"], h = HP(tag); if (e.currentTime * LIVE.rear[tag].fps >= h.cut_frame) { e.currentTime = 0; } drawHip(tag); }
  }
  if (VCUR.ph === "dist") drawDist();
}

// ---- v59 (user): hip travel x croup symmetry, "political compass" style (datos_compass.py). Yearlings of the 2023 sales: the non-winners
// fall everywhere, then every graded winner at its real place (most in lots-of-movement + even); then the model's trade-off line: in the
// mixed corners the winners are mostly the ones that make up for one trait with the other (above the line).
const CM = window.CMP || null;
let CMS = null;                                             // {t0, ph}
const CPX0 = 340, CPX1 = 1060, CPY0 = 300, CPY1 = 1000, CZ = 2.8;
const cX = (z) => CPX0 + (clamp(z, -CZ, CZ) + CZ) / (2 * CZ) * (CPX1 - CPX0), cY = (z) => CPY1 - (clamp(z, -CZ, CZ) + CZ) / (2 * CZ) * (CPY1 - CPY0);
const CRND = (() => { let s = 11; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const CL = CM ? CM.lose.map((p) => ({ x: p[0], y: p[1], d: CRND() * 1.6 })) : [];
// share of graded winners per quadrant (largest remainder -> sums to 100): keys q<x>y<y>, x/y = 1 when > 0
const CQP = (() => {
  if (!CM) return null;
  const n = { q1y1: 0, q0y1: 0, q1y0: 0, q0y0: 0 };
  for (const p of CM.win) n[`q${p[0] > 0 ? 1 : 0}y${p[1] > 0 ? 1 : 0}`]++;
  const N = CM.win.length, r = Object.entries(n).map(([k, c]) => [k, (100 * c) / N]), out = {};
  r.forEach(([k, v]) => (out[k] = Math.floor(v)));
  let left = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  [...r].sort((a, b) => (b[1] % 1) - (a[1] % 1)).forEach(([k]) => { if (left > 0) { out[k]++; left--; } });
  return out;
})();
const CW_ = CM ? CM.win.map((p) => ({ x: p[0], y: p[1], d: CRND() * 1.4, mixed: (p[0] > 0) !== (p[1] > 0), up: p[0] * CM.bh + p[1] * CM.bs > 0 })) : [];
function drawCompass() {
  if (!CMS || !CM) return;
  const t = now() - CMS.t0, ph = CMS.ph, mx = cX(0), my = cY(0);
  const a2 = ph >= 2 ? (ph > 2 ? 1 : clamp(t / 0.8)) : 0, a3 = ph >= 3 ? clamp(t / 0.9) : 0;
  // the "much + even" quadrant lights up with the winners
  if (a2 > 0) { cx.fillStyle = `rgba(31,164,99,${0.10 * a2})`; cx.fillRect(mx, CPY0, CPX1 - mx, my - CPY0); }
  // the model's trade-off line (hip * bh + sym * bs = 0) and its good side
  if (a3 > 0) {
    const k = -CM.bh / CM.bs, sc = (CPX1 - CPX0) / (2 * CZ), ux = (z) => mx + z * sc, uy = (z) => my - z * sc;   // unclamped
    const p0 = [ux(-CZ * 2), uy(-k * CZ * 2)], p1 = [ux(CZ * 2), uy(k * CZ * 2)];
    cx.save(); cx.beginPath(); cx.rect(CPX0, CPY0, CPX1 - CPX0, CPY1 - CPY0); cx.clip();
    cx.fillStyle = `rgba(232,170,40,${0.12 * a3})`; cx.beginPath(); cx.moveTo(p0[0], p0[1]); cx.lineTo(p1[0], p1[1]); cx.lineTo(p1[0], CPY0 - 2000); cx.lineTo(p0[0], CPY0 - 2000); cx.closePath(); cx.fill();
    cx.globalAlpha = a3; cx.strokeStyle = "#c8901c"; cx.lineWidth = 4; dashed(p0[0], p0[1], p1[0], p1[1], 16, 10);
    cx.restore();
  }
  // axes
  cx.strokeStyle = "#1b2230"; cx.lineWidth = 3; drawLine([[CPX0, my], [CPX1, my]]); drawLine([[mx, CPY0], [mx, CPY1]]);
  cx.strokeStyle = "#c9ced8"; cx.lineWidth = 1.5; cx.strokeRect(CPX0, CPY0, CPX1 - CPX0, CPY1 - CPY0);
  txt("high hip travel →", CPX1, CPY1 + 36, 24, "#2a3140", "right", 800);       // labels outside the plot (16/12 user: high / low)
  txt("← low hip travel", CPX0, CPY1 + 36, 24, "#2a3140", "left", 800);
  txt("even croup ↑", CPX0 - 14, CPY0 + 22, 24, "#2a3140", "right", 800);
  txt("uneven croup ↓", CPX0 - 14, CPY1 - 6, 24, "#2a3140", "right", 800);
  // 1) the non-winners fall everywhere
  for (const P of CL) {
    const u = ph > 1 ? 1 : clamp((t - 0.3 - P.d) / 0.7); if (u <= 0) continue;
    const y = lerp(CPY0 - 80, cY(P.y), EOUT(u));
    cx.globalAlpha = (ph > 1 ? 0.32 : 0.55) * Math.min(1, u * 3); cx.fillStyle = "#d64840"; cx.beginPath(); cx.arc(cX(P.x), y, 4.5, 0, 6.2832); cx.fill();
  }
  cx.globalAlpha = 1;
  // 2) every graded winner
  if (ph >= 2) for (const P of CW_) {
    const u = ph > 2 ? 1 : clamp((t - 0.4 - P.d) / 0.7); if (u <= 0) continue;
    const x = cX(P.x), y = lerp(CPY0 - 80, cY(P.y), EOUT(u)), dim = a3 > 0 && P.mixed && !P.up ? lerp(1, 0.35, a3) : 1;
    cx.globalAlpha = Math.min(1, u * 3) * dim;
    cx.beginPath(); cx.arc(x, y, 10, 0, 6.2832); cx.fillStyle = "#fff"; cx.fill();
    cx.beginPath(); cx.arc(x, y, 8, 0, 6.2832); cx.fillStyle = "#1fa463"; cx.fill();
    if (a3 > 0 && P.mixed && P.up) { cx.globalAlpha = a3; cx.strokeStyle = "#c8901c"; cx.lineWidth = 3.5; cx.beginPath(); cx.arc(x, y, 15, 0, 6.2832); cx.stroke(); }
  }
  cx.globalAlpha = 1;
  // 16/12 (user): % of the graded winners in each quadrant, shown as the winners land
  if (a2 > 0 && CQP) {
    const L = [["q1y1", CPX1 - 18, CPY0 + 54, "right"], ["q0y1", CPX0 + 18, CPY0 + 54, "left"],
               ["q1y0", CPX1 - 18, CPY1 - 40, "right"], ["q0y0", CPX0 + 18, CPY1 - 40, "left"]];
    cx.globalAlpha = a2;
    for (const [k, x, y, al] of L) {
      txt(CQP[k] + "%", x, y, 48, "#138a50", al, 800, "alphabetic", "#fff");
      txt("of graded winners", x, y + 26, 19, "#138a50", al, 700, "alphabetic", "#fff");
    }
    cx.globalAlpha = 1;
  }
  // Horse A and Horse B
  const ab = ph > 1 ? 1 : clamp((t - 2.4) / 0.6);
  if (ab > 0) for (const [tag, col] of [["A", "#d64840"], ["B", "#1fa463"]]) {
    const p = CM.AB[tag]; if (!p) continue; const x = cX(p[0]), y = cY(p[1]);
    cx.globalAlpha = ab; cx.beginPath(); cx.arc(x, y, 21, 0, 6.2832); cx.fillStyle = "#fff"; cx.fill();
    cx.lineWidth = 4; cx.strokeStyle = "#1b2230"; cx.stroke(); txt(tag, x, y + 9, 26, "#1b2230", "center", 800);
    cx.globalAlpha = 1;
  }
  // legend
  const lx = 1195, ly = 880;                                  // legend under the caption
  cx.globalAlpha = 0.8; cx.fillStyle = "#d64840"; cx.beginPath(); cx.arc(lx + 8, ly - 7, 6, 0, 6.2832); cx.fill(); cx.globalAlpha = 1;
  txt("didn't win a graded race", lx + 26, ly, 22, "#5b6375", "left", 700);
  if (ph >= 2) { cx.beginPath(); cx.arc(lx + 8, ly + 33, 8, 0, 6.2832); cx.fillStyle = "#1fa463"; cx.fill(); txt("graded winners", lx + 26, ly + 40, 22, "#5b6375", "left", 700); }
  if (a3 > 0) { cx.globalAlpha = a3; cx.strokeStyle = "#c8901c"; cx.lineWidth = 3; dashed(lx - 6, ly + 73, lx + 22, ly + 73, 9, 6); txt("the model's trade-off (shaded side = better)", lx + 32, ly + 80, 22, "#5b6375", "left", 700); cx.globalAlpha = 1; }
}
const CMCAP = [
  "Put the two rear variables together. <b style=\"color:#d64840\">Yearlings that didn't win a graded race</b> land everywhere.",
  "The most <b>graded winners</b> are where both are good: <b>high hip travel and an even croup.</b>",
  "In the mixed corners, the winners are mostly the ones that <span class=\"gold\"><b class=\"gold\">make up for one trait with the other.</b></span> How much of one is worth how much of the other? <b>That is what our model measures.</b>",
];
function compassStep(ph) {
  pageBase("compass", "Travel vs Symmetry"); pairsHide();
  CMS = { t0: INST ? now() - 10 : now(), ph };
  const c = $("cmpCap"); cls(c, "on", false);
  later(() => { c.innerHTML = CMCAP[ph - 1]; cls(c, "on", true); }, INST ? 0 : ph === 1 ? 0.6 : 0.5);
}

/* ---------- variable steps ---------- */
function title(t) {
  const e = $("hdrTitle"); if (e.textContent === t) return;
  if (INST) { e.textContent = t; return; }
  e.classList.add("swap"); later(() => { e.textContent = t; e.classList.remove("swap"); }, 0.35);
}
function varsOff() {
  for (const e of Object.values(CVID)) { cls(e, "on", false); if (!e.paused) e.pause(); }
  for (const t of ["A", "B"]) { plStop(PL[t]); for (const v of Object.values(PL[t].V2)) { cls(v, "on", false); if (!v.paused) v.pause(); } }
  VCUR = null; DST = null; FLY.length = 0;
}
function varsBase(v, ph) {
  cls("cover", "off", true); paper(true); secs("vars"); introOff(); message(""); resetAll("vars"); pairsHide();
  title(`#${ORDER.indexOf(v) + 1} ${VT[v][0]}`);
  $("varSub").textContent = VT[v][1]; cls("varSub", "off", ph === "dist"); cls("distSub", "on", ph === "dist");
  const side = VT[v][2] === "side";
  for (const tag of ["A", "B"]) {
    vbTo(tag, ph === "dist" ? DISTP[tag] : HOME[tag], INST ? 0 : 1.1);
    if (side && PL[tag].v !== PL[tag].V2[v]) { plStop(PL[tag]); PL[tag].v = PL[tag].V2[v]; }
    for (const [w, e] of Object.entries(PL[tag].V2)) { const on = side && w === v; cls(e, "on", on); if (!on && !e.paused) e.pause(); }
    for (const w of ORDER) if (VT[w][2] === "rear") { const e = CVID[tag + w], on = w === v; cls(e, "on", on); if (!on && !e.paused) e.pause(); }
    if (!side) plStop(PL[tag]);
  }
  const same = VCUR && VCUR.v === v;
  VCUR = { v, ph }; FLY.length = 0;
  VBAR.classList.remove("down"); cls(VBAR, "dist", ph === "dist"); cls("vars", "dist", ph === "dist");
  barSet(v, ph === "dist");
  return same;
}
// v31 (user): while the average is shown (and when it flies to the bar) the clip keeps playing from the start, on a loop, without pauses
const plLoop = (tag) => { const S = LIVE.side[tag]; plStart(PL[tag], [0, S.n - 1], [], true, null, null); };
// v57 (user): with the average on screen the reach clip keeps its stops at the three landings (with the measure), on a loop
const reachLoop = (tag) => { const S = LIVE.side[tag]; plStart(PL[tag], [0, S.n - 1], S.reach.map((r, i) => ({ f: r[0], hold: 1.3, kind: "reach", i })), true, null, null); };
// v67 (user): the three strides stay separate until one more click collapses them to the average
function reachStrides(tag) { const S = LIVE.side[tag]; Object.assign(VS[tag], { bars: S.reach.map((r) => ({ v: r[1], pct: r[2], t0: -99 })), col: null }); reachLoop(tag); }
function reachFinal(tag) { const S = LIVE.side[tag]; Object.assign(VS[tag], { bars: S.reach.map((r) => ({ v: r[1], pct: r[2], t0: -99 })), col: -99 }); reachLoop(tag); }
const STEPV = {
  reach: {
    a: () => { varsBase("reach", "a");
      for (const tag of ["A", "B"]) { resetVS(tag); barMk(tag, false);
        if (INST) { reachStrides(tag); continue; }
        const S = LIVE.side[tag], g = GEN;
        plStart(PL[tag], [0, S.n - 1], S.reach.map((r, i) => ({ f: r[0], hold: 1.3, kind: "reach", i })), false,
          (e) => VS[tag].bars.push({ v: S.reach[e.i][1], pct: S.reach[e.i][2], t0: now() }),
          () => { if (g !== GEN) return; later(() => { if (g === GEN) reachLoop(tag); }, 0.6); });
      } },
    avg: () => { varsBase("reach", "avg");
      for (const tag of ["A", "B"]) { barMk(tag, false);
        const S = LIVE.side[tag], st = VS[tag];
        if (st.bars.length < S.reach.length) st.bars = S.reach.map((r) => ({ v: r[1], pct: r[2], t0: -99 }));
        if (st.col === null) st.col = INST ? -99 : now() + 0.15;
        if (PL[tag].st === "end" || PL[tag].st === "off") reachLoop(tag);
      } },
    b: () => { varsBase("reach", "b");
      for (const tag of ["A", "B"]) {
        if (VS[tag].col === null || VS[tag].bars.length < LIVE.side[tag].reach.length || (now() - VS[tag].col) < 1.0) { resetVS(tag); reachFinal(tag); }
        else if (PL[tag].st === "end" || PL[tag].st === "off") reachLoop(tag);
        barMk(tag, false);
        if (INST) { barMk(tag, true); continue; }
        const r = avgBarRect(tag);                          // a copy flies; the average stays on the chart
        later(() => fly(tag, r, "rect", () => barMk(tag, true)), tag === "A" ? 0.2 : 0.45);
      } },
    dist: () => { varsBase("reach", "dist");
      for (const tag of ["A", "B"]) { if (VS[tag].col === null) { resetVS(tag); reachFinal(tag); } else if (PL[tag].st === "end" || PL[tag].st === "off") reachLoop(tag); barMk(tag, true); }
      DST = { t0: INST ? now() - 10 : now() };
      // v36 (user): above vs below average reach, same pedigree AND price: probit wongroup ~ ln_prs_fun + ln_price + hembra + birthyear FE
      // + reach (base_yearlings 2011-22, n 14,271, reach z 2.72), at the mean reach of each half: 2.56% vs 2.02% -> x1.27.
      // (pedigree only x1.30; + conformation CR_XB, photo subset n 10,034: x1.10, z 0.85.) Script: html_deck\reach_check_dist.py
      // v55 (user): the message describes the picture (2023 sales: 69 % of the graded winners above the average reach; all years 54 %)
      $("distSub").innerHTML = "Most <b>graded winners</b> walked with <b>above-average reach</b>."; },   // v37 (user): x1.27 -> "about 30% more likely"
  },
  head: {
    a: () => { varsBase("head", "a");
      for (const tag of ["A", "B"]) { resetVS(tag); barMk(tag, false);
        // v31 (user): start a bit before the front hoof lands -> the 2nd stride (the clip starts right at the 1st landing)
        const S = LIVE.side[tag], fps = S.fps, [td, tl] = S.head[Math.min(1, S.head.length - 1)];
        const seg = [Math.max(0, Math.floor(td - 0.45 * fps)), Math.min(S.n - 1, Math.ceil(tl + 0.35 * fps))];
        plStart(PL[tag], seg, [{ f: Math.max(td, seg[0]), hold: 0.9, kind: "td" }, { f: tl, hold: 1.4, kind: "low" }], true, null, null);
      } },
    b: () => { varsBase("head", "b");
      for (const tag of ["A", "B"]) { resetVS(tag); barMk(tag, false);
        const S = LIVE.side[tag], g = GEN, seg = [0, S.n - 1];
        const ev = []; for (const [td, tl] of S.head) { ev.push({ f: Math.max(0, td), hold: 0.8, kind: "td" }); ev.push({ f: tl, hold: 1.2, kind: "low" }); }
        const done = () => {
          if (g !== GEN) return;
          VS[tag].h.fold = now();
          // v38 (user): the clip keeps running on the repeated stride's window (from before the landing), as on the first click
          later(() => { if (g === GEN) plStart(PL[tag], headSegA(tag).seg, [], true, null, null); }, 0.4);
          later(() => { if (g !== GEN) return;
            const G = headFlyGeom(tag);
            fly(tag, [G.anchor[0], G.anchor[1], 0, 0], "curve", () => barMk(tag, true), G);   // a copy flies; the average stays
          }, 2.6);
        };
        if (INST) { VS[tag].h.fold = -99; plStart(PL[tag], headSegA(tag).seg, [], true, null, null); barMk(tag, true); continue; }
        plStart(PL[tag], seg, ev, false, null, done);
      } },
  },
  sacrum: {
    a: () => { varsBase("sacrum", "a");
      for (const tag of ["A", "B"]) { resetVS(tag); barMk(tag, false); const e = CVID[tag + "sacrum"]; e.loop = true; e.currentTime = 0; play(e); } },
    b: () => { varsBase("sacrum", "b");
      for (const tag of ["A", "B"]) {
        resetVS(tag); barMk(tag, false); const e = CVID[tag + "sacrum"];
        if (e.paused) { e.loop = true; e.currentTime = 0; play(e); }                // the clip keeps running under the averages
        VS[tag].cr = { t0: INST ? -99 : now() + 0.3, gone: false };
        if (INST) { barMk(tag, true); continue; }
        later(() => { const r = croupFlyRect(tag); fly(tag, r, "band", () => barMk(tag, true)); }, tag === "A" ? 2.3 : 2.55);
      } },
  },
  pelvic: {
    a: () => { varsBase("pelvic", "a");
      for (const tag of ["A", "B"]) { resetVS(tag); barMk(tag, false); const e = CVID[tag + "pelvic"]; e.loop = true; e.currentTime = 0; play(e); } },
    b: () => { varsBase("pelvic", "b");
      for (const tag of ["A", "B"]) {
        resetVS(tag); barMk(tag, false); const e = CVID[tag + "pelvic"];
        if (e.paused) { e.loop = true; e.currentTime = 0; play(e); }
        VS[tag].hip = { t0: INST ? -99 : now(), gone: false };
        if (INST) { barMk(tag, true); continue; }
        later(() => { const r = hipFlyRect(tag); fly(tag, r, "rect", () => barMk(tag, true)); }, tag === "A" ? 1.0 : 1.25);
      } },
  },
};

/* ---------- Locomotion Rating, variable by variable ---------- */
const money = (v) => "$" + v.toLocaleString("en-US");
for (const tag of ["A", "B"]) $("hl" + tag).innerHTML = `Horse ${tag} <span class="hprice">&middot; ${money(C[tag].price)}</span>`;
let LRSUB_FIN;
{
  const same = C.A.sale === C.B.sale, q = C.A.price / C.B.price;
  const cost = q >= 1.9 ? `cost ${q >= 2.9 ? (Math.abs(q - Math.round(q)) < 0.15 ? Math.round(q) : q.toFixed(1)) + " times" : "twice"} as much` : q > 1 ? `cost ${money(C.A.price - C.B.price)} more` : q === 1 ? "cost the same" : `cost ${money(C.B.price - C.A.price)} less`;
  LRSUB_FIN = (same ? `Two yearlings from the same sale, ${C.A.sale}.` : `Two yearlings from two sales: ${C.A.sale} and ${C.B.sale}.`) + ` <b>Horse A ${cost}.</b>`;
}
const LRS = FJ.loc_steps;
for (const tag of ["A", "B"]) {
  // v41 (user): the horse's side and rear clips above its variables; no "beats X%" text on the rows
  let h = `<div class="lrh">Horse ${tag}</div><div class="lrclips"><div class="lrv" data-k="side"><span class="chip">Side</span></div>`
    + `<div class="lrv" data-k="rear"><span class="chip">Rear</span></div></div><div class="lrrows">`;
  LRS[tag].forEach(([g, lab, p]) => {
    if (p === null) { h += `<div class="lrrow"><span class="g">${g}</span><span class="l">${lab}</span><span class="t"><i></i></span></div>`; return; }
    const up = p >= 50, w = Math.abs(p - 50);
    h += `<div class="lrrow"><span class="g">${g}</span><span class="l">${lab}</span><span class="t"><i></i><b class="${up ? "up" : "dn"}" data-w="${w}"></b></span></div>`;
  });
  h += `</div><div class="lrg"><div class="lgl">Locomotion Rating</div><div class="track"></div><div class="mk"><div class="box"><span class="n">50</span></div><div class="tri"></div></div>`
    + `<div class="ends"><span>0</span><span>average yearling = 50</span><span>100</span></div></div>`
    + `<div class="lrname2">${C[tag].name}</div><div class="lrfacts2"><div><span>${C[tag].sale}</span> &middot; <b>${money(C[tag].price)}</b></div>`
    + `<div class="${tag === "B" ? "good" : "bad"}">${C[tag].record}</div></div>`;
  $("lr" + tag).innerHTML = h;
}
const LRV = [];
for (const tag of ["A", "B"]) for (const d of $("lr" + tag).querySelectorAll(".lrv")) { const v = slow(mkVideo(`assets/fj/${tag}_${d.dataset.k}_kp.mp4`, true)); v._tag = tag; v._k = d.dataset.k; v._box = d; d.append(v); trackFrame(v); LRV.push(v); }
// v47: the rating clips have their keypoints drawn into the video (clips_kp.py)
// v42 (user): keypoints on both clips, all red for Horse A, all green for Horse B (side: pair.js; rear: data/rearkp.js, datos_rearkp.py)
const RK = window.REARKP, RKI = Object.fromEntries(RK.pts.map((p, i) => [p, i]));
const RBONES = [["tuber_coxae_L", "tuber_sacrale"], ["tuber_sacrale", "tuber_coxae_R"], ["tuber_sacrale", "tail_base"], ["tail_base", "tail_mid"],
  ...["L", "R"].flatMap((s) => [[`tuber_coxae_${s}`, `stifle_lat_${s}`], [`stifle_lat_${s}`, `gaskin_lat_${s}`], [`gaskin_lat_${s}`, `point_hock_${s}`],
    [`point_hock_${s}`, `mt3_dist_lat_${s}`], [`mt3_dist_lat_${s}`, `heel_lat_ground_${s}`]])].map(([a, b]) => [RKI[a], RKI[b]]);
function boxRect(el) { let x = 0, y = 0, e = el; while (e && e !== stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y, el.offsetWidth, el.offsetHeight]; }
function drawLrKp() {
  return;                                              // v47 (user: keypoints lagging): the rating clips carry their keypoints in the video now
  if (!$("lr").classList.contains("on")) return;      // eslint-disable-line no-unreachable
  for (const v of LRV) {
    const side = v._k === "side", D = side ? PR[v._tag] : RK[v._tag]; if (!D || !v.readyState) continue;
    const f = Math.min(D.kp.length - 1, Math.floor(vt(v) * D.fps + 0.01)), K = D.kp[Math.max(0, f)]; if (!K) continue;
    const [x, y, w, h] = boxRect(v._box), k = Math.max(w / 960, h / 540), dw = 960 * k, dh = 540 * k, ox = x + (w - dw) / 2, oy = y + (h - dh) / 2;
    const P = K.map((q) => (q ? [ox + q[0] * dw, oy + q[1] * dh] : null)), col = rgb(HC[v._tag]), u = dw / 960;
    cx.save(); cx.beginPath(); cx.rect(x, y, w, h); cx.clip();
    cx.strokeStyle = col; cx.lineWidth = Math.max(1.5, 5 * u); cx.lineCap = "round"; cx.beginPath();
    for (const [a, b] of (side ? BONES : RBONES)) if (P[a] && P[b]) { cx.moveTo(P[a][0], P[a][1]); cx.lineTo(P[b][0], P[b][1]); }
    cx.stroke();
    for (const i of (side ? DOTS : [...new Set(RBONES.flat())])) if (P[i]) {
      cx.beginPath(); cx.arc(P[i][0], P[i][1], Math.max(2.5, 7 * u), 0, 6.2832); cx.fillStyle = "rgba(30,30,30,.95)"; cx.fill();
      cx.beginPath(); cx.arc(P[i][0], P[i][1], Math.max(1.8, 5 * u), 0, 6.2832); cx.fillStyle = col; cx.fill();
    }
    cx.restore();
  }
}
function lrClips(on) { for (const v of LRV) { if (on) { if (v.paused) { v.currentTime = 0; play(v); } } else if (!v.paused) later(() => v.pause(), 0.7); } }
function gauge(tag, v) {
  const col = $("lr" + tag), mk = col.querySelector(".lrg .mk"), box = col.querySelector(".lrg .box"), tri = col.querySelector(".lrg .tri");
  mk.style.left = clamp(v, 0, 100) / 100 * 760 + "px"; box.querySelector(".n").textContent = Math.round(v) === 50 ? 50 : R99(v);
  const c = Math.round(v) === 50 ? "#e89628" : v > 50 ? "#1f9d6b" : "#d04a5a"; box.style.borderColor = c; box.style.color = c; tri.style.borderTopColor = c;
}
function lrRows(tag, n) {
  $("lr" + tag).querySelectorAll(".lrrow").forEach((r, i) => { cls(r, "on", i < n); const b = r.querySelector("b"); if (b) b.style.width = i < n ? `${b.dataset.w}%` : "0%"; });
}
// 16/12 (user): the deck's 4 variables first (datos_fj.py orders loc_steps that way); one click later all the others
const KEY4 = ["Long Hind Reach", "Head-Foot Rhythm", "High Hip Travel", "Croup Symmetry"];
function lrSeq(fin, ph) {
  const sec = $("lr");
  cls(sec, "fin", !!fin);
  $("lrSub").innerHTML = fin ? LRSUB_FIN : ph === 1 ? "Every locomotion trait moves the rating up or down, starting from the average yearling (50). First, the four we just saw."
    : "Every locomotion trait moves the rating up or down, starting from the average yearling (50). Then, all the others.";
  lrClips(true);
  for (const tag of ["A", "B"]) {
    const S = LRS[tag], nk = S.filter((s) => KEY4.includes(s[1])).length;
    if (fin) { lrRows(tag, S.length); gauge(tag, S[S.length - 1][3]); continue; }
    const k0 = ph === 1 ? 0 : nk, k1 = ph === 1 ? nk : S.length;
    if (INST) { lrRows(tag, k1); gauge(tag, k1 ? S[k1 - 1][3] : 50); continue; }
    lrRows(tag, k0); gauge(tag, k0 ? S[k0 - 1][3] : 50);
    for (let k = k0; k < k1; k++) { const j = k - k0; later(() => lrRows(tag, k + 1), 0.7 + j * 0.55); later(() => gauge(tag, S[k][3]), 0.7 + j * 0.55 + 0.3); }
  }
}

/* ---------- card of Horse B: conformation, side and rear ---------- */
const FV = {};
const fileOf = (tag) => C[tag].name.replace(/ /g, "_");
{
  const tag = "B", F = C[tag], sec = $("ficha_B");
  let h = `<div class="psub">${F.sale} &middot; ${money(F.price)} &middot; ${F.record}</div>`;
  [["Conformation Rating", `<div class="f3m"><img src="assets/conf/${fileOf(tag)}.jpg" alt=""></div>`, F.rows.conf],
   ["Locomotion Rating &ndash; Side", `<div class="f3m" data-src="assets/fj/${tag}_side_kp.mp4"></div>`, F.rows.side],
   ["Locomotion Rating &ndash; Rear", `<div class="f3m" data-src="assets/fj/${tag}_rear_kp.mp4"></div>`, F.rows.rear]].forEach(([lab, media, rows], k) => {
    h += `<div class="f3 k${k}" style="left:${84 + k * 600}px"><div class="f3h">${lab}</div>${media}<div class="frows">`;
    for (const [name, p] of rows) {
      if (p === null) { h += `<div class="frow"><span class="fl">${name}</span><span class="ft"><i class="fc"></i></span><span class="fv na">n/a</span></div>`; continue; }
      const up = p >= 50, w = Math.abs(p - 50) / 50 * 50;
      h += `<div class="frow"><span class="fl">${name}</span><span class="ft"><i class="fc"></i><b class="fb ${up ? "up" : "dn"}" data-w="${w}" style="${up ? "left:50%" : "right:50%"}"></b></span>`;
      h += `<span class="fv ${up ? "up" : "dn"}">beats ${Math.round(p)}%</span></div>`;
    }
    h += `</div><div class="f3s"><span>worse than most</span><span>average</span><span>better than most</span></div></div>`;
  });
  [["Conformation Rating", F.cr], ["Locomotion Rating", F.loc]].forEach(([lab, r], k) => {
    const v = R99(r), c = v >= 50 ? "#1f9d6b" : "#d04a5a";
    h += `<div class="frat" style="left:${84 + k * 900}px"><div class="frl">${lab}</div><div class="frt"></div>`
      + `<div class="frm" data-v="${v}"><span style="color:${c};border-color:${c}">${v}</span><i></i></div>`
      + `<div class="fre"><span>0</span><span>100</span></div></div>`;
  });
  sec.innerHTML = h;
  FV[tag] = [...sec.querySelectorAll(".f3m[data-src]")].map((d) => { const v = slow(mkVideo(d.dataset.src, true)); d.append(v); return v; });
}
function mediaRect(k) { const f = $("ficha_B").querySelector(`.f3.k${k}`), m = f.querySelector(".f3m"); return [84 + k * 600 + m.offsetLeft, f.offsetTop + m.offsetTop, 560, 315]; }
function fichaRows(sel, on, d0) {
  const sec = $("ficha_B");
  sec.querySelectorAll(`${sel} .fb`).forEach((b, i) => { b.style.transitionDelay = INST || !on ? "0s" : `${d0 + i * 0.05}s`; b.style.width = on ? `${b.dataset.w}%` : "0%"; });
  sec.querySelectorAll(`${sel} .fv`).forEach((b, i) => { b.style.transitionDelay = INST || !on ? "0s" : `${d0 + 0.2 + i * 0.05}s`; b.style.opacity = on ? 1 : 0; });
}
function fichaRat(on, d0) {
  $("ficha_B").querySelectorAll(".frm").forEach((m, i) => { m.style.transitionDelay = INST || !on ? "0s" : `${d0 + i * 0.4}s`; m.style.left = on ? `${m.dataset.v / 100 * 760}px` : "0px"; m.style.opacity = on ? 1 : 0; });
}
function fichaOff() { fichaRows("", false, 0); fichaRat(false, 0); for (const v of FV.B) if (!v.paused) later(() => v.pause(), 0.7); }

/* ---------- Conformation alone, then Conformation + Locomotion ---------- */
const PSC = ["For similar market prices, <b>Conformation</b> alone helps: a high Conformation Rating wins graded races about twice as often.",
  "Yearlings high in <b>both</b> Conformation and Locomotion win graded races up to <b>five times</b> as often as those low in both."];
const PNC = ["Yearlings born 2016&ndash;2022 with a walk video and a conformation photo. Low / high = Conformation Rating below / above 50.",
  "Same yearlings. Both low / both high = Conformation Rating and Locomotion Rating both below / both above 50."];
function psubC(k) {
  const e = $("psubC"); if (e.dataset.k === String(k)) return;
  const set = () => { e.innerHTML = PSC[k]; $("pnoteC").innerHTML = PNC[k]; e.dataset.k = k; e.classList.remove("swap"); };
  if (INST || e.dataset.k === undefined) { set(); return; }
  e.classList.add("swap"); later(set, 0.35);
}

/* ---------- closing line (placeholder, user) ---------- */
$("cl1").innerHTML = "The market doesn't price it all in.<br><b>The edge goes to those who measure it.</b>";   // v52 (user)
$("cl2").textContent = "Walk of Fame · Locomotion and Conformation Ratings for yearling selection";

/* ---------- steps ---------- */
const SECS = ["horses", "vars", "compass", "lr", "price", "ficha_B", "priceC"];
function secs(on) { for (const s of SECS) cls(s, "on", s === on); }
function paper(on) { cls("paper", "on", on); cls("hdr", "on", on); }
function resetAll(keep) {
  if (keep !== "horses") horsesOn(false);
  if (keep !== "vars") varsOff();
  if (keep !== "price") { chartOn(false, "chartL"); priceTags(false); }
  if (keep !== "ficha_B") fichaOff();
  if (keep !== "priceC") chartOn(false, "chartC");
  if (keep !== "lr") { cls("lr", "fin", false); lrClips(false); }
  cls("closing", "on", false);
}
const pageBase = (sec, ttl) => { cls("cover", "off", true); paper(true); title(ttl); secs(sec); introOff(); message(""); cls("counter", "on", false); resetAll(sec); };
const intro = (n, then, msg, delay, counter = false, atEnd = false) => {
  cls("cover", "off", true); paper(false); secs(""); resetAll(""); pairsHide(); cls("counter", "on", counter); IOV.mode = null;
  showIntro(n, then, atEnd); message(msg, delay);
};
const MSG_KP = "Our model measures <b>every stride of every walk.</b>";
const MSG_GW = "We find the traits more common among <b>graded winners</b> than among those that didn't make it. <b>Desirable features are what the data tells us, not what the eye likes.</b>";
const STEPS = [];
const add = (k, f) => STEPS.push({ k, f });
add("", () => { cls("cover", "off", false); paper(false); secs(""); resetAll(""); introOff(); pairsHide(); cls("counter", "on", false); message(""); });
add("", () => intro("i1_loop", null, "Buyers look at hundreds of yearling walks to find desirable features. <b>What exactly is a desirable feature, and why?</b>", 2.2));
add("", () => intro("i2_zoom5k", null, "It is challenging not to miss opportunities when there are <b>over 5,000 walks at Keeneland and Fasig-Tipton every year.</b>", 12.4, true, INST));
add("", () => { intro("i2_gw5k", null, `Only about <b style="color:#5fd98a">120</b> of them become graded winners.`, 2.0, true, INST); $("uniN").textContent = "+5,000"; });
// back to the 30: they keep their green / red (no keypoints yet)
add("", () => {
  if (INST) { intro("i5_still", null, "", 0); return; }
  intro("i3_backc5k", "i5_still", "", 0);
});
// the keypoints appear green / red; then the winners are sorted together
add("", () => {
  cls("cover", "off", true); paper(false); secs(""); resetAll(""); pairsHide(); cls("counter", "on", false);
  IOV.mode = null;
  if (INST) { showIntro("i4c_loop", null); message(MSG_GW, 0); return; }
  const w = IV.i5_still; if (!(w.classList.contains("on") && !w.paused)) showIntro("i5_still", null);
  for (const k in IV) if (k !== "i5_still") { IV[k].classList.remove("on"); IV[k].onended = null; if (!IV[k].paused) IV[k].pause(); }
  // the keypoints fade in = cross-fade to the same 30 with keypoints, on the same clock
  const kv = IV.i5_kp, LP = LIVE.intro.L;
  kv.style.transition = "opacity .8s"; kv.style.zIndex = ++zTop; kv.currentTime = (vt(w) + 0.05) % (w.duration || 2 * LP); kv.play().catch(() => {});
  kv.addEventListener("playing", () => kv.classList.add("on"), { once: true });
  message(MSG_KP, 0.8);
  // the shuffle starts where the walk cycle restarts (every clip is retimed to one cycle of L s), so nobody jumps
  let wt = (LP - (vt(w) % LP)) % LP; while (wt < 2.6) wt += LP;
  later(() => { kv.style.transition = ""; showIntro("i4c_shuffle", "i4c_loop"); message(MSG_GW, 1.8); }, wt);
});
// the two horses: side, rear and front
add("Locomotion features", () => { pageBase("horses", "Two yearlings"); pairsHide(); horsesOn(true);
  for (const p of [PA, PB]) { setRect(p, HSIDE[p.tag], 0); tw(p, "kp", 0, 0); setCol(p, WHITE, 0); tw(p, "op", 0, 0); tw(p, "op", 1, 0.7, 0.3); } });
// the variables: each one = the strides + their average, then the average flies into the bar (one more click)
for (const v of ORDER) {
  add("Locomotion features", () => STEPV[v].a());
  if (STEPV[v].avg) add("Locomotion features", () => STEPV[v].avg());   // v67 (user): reach: strides, then one click for the average
  add("Locomotion features", () => STEPV[v].b());
  if (v === "reach") add("Locomotion features", () => STEPV.reach.dist());
}
// v59 (user): after the two rear variables, hip travel x croup symmetry in three clicks
if (window.CMP) for (const ph of [1, 2]) add("Locomotion features", () => compassStep(ph));   // v69 (user): no gold trade-off step
// Locomotion Rating built variable by variable; then only the rating and the names
add("Locomotion Rating", () => { pageBase("lr", "Locomotion Rating"); pairsHide(); lrSeq(false, 1); });
add("Locomotion Rating", () => { pageBase("lr", "Locomotion Rating"); pairsHide(); lrSeq(false, 2); });
add("Locomotion Rating", () => { pageBase("lr", "Locomotion Rating"); pairsHide(); lrSeq(true); });
// 16/12 (user): no locomotion-only Results chart any more; the Locomotion Rating goes straight to Horse B's card
// zoom into Horse B: side and rear fly into its card, the conformation photo slides in from the left
add("Conformation and Locomotion", () => {
  const fromPrice = !INST && $("price").classList.contains("on");
  pageBase("ficha_B", C.B.name);
  const sec = $("ficha_B"), m1 = mediaRect(1), m2 = mediaRect(2);
  for (const v of FV.B) { v.currentTime = 0; play(v); }
  tw(PA, "op", 0, 0); tw(PB, "op", 0, 0); tw(RSV.A, "op", 0, 0.4); tw(RPV.A, "op", 0, 0.4);
  if (INST || !fromPrice) { cls(sec, "b1", false); cls(sec, "b2", false); tw(RSV.B, "op", 0, 0); tw(RPV.B, "op", 0, 0); fichaRows("", true, 0.3); fichaRat(true, 0.6); return; }
  cls(sec, "b1", true); cls(sec, "b2", true); fichaRows("", false, 0); fichaRat(false, 0);
  setRect(RSV.B, m1, 1.3, 0.1); setRect(RPV.B, m2, 1.3, 0.1);
  later(() => { cls(sec, "b1", false); tw(RSV.B, "op", 0, 0.5, 0.2); tw(RPV.B, "op", 0, 0.5, 0.2); fichaRows(".k1", true, 0.2); fichaRows(".k2", true, 0.4); }, 1.45);
  later(() => { cls(sec, "b2", false); fichaRows(".k0", true, 0.9); fichaRat(true, 1.4); }, 2.6);
});
add("Conformation + Locomotion", () => { pageBase("priceC", "Results"); pairsHide();
  buildChart("chartC", FJ.charts.CONF, XL); psubC(0); chartOn(false, "chartC"); later(() => chartOn(true, "chartC"), 0.5); });
add("Conformation + Locomotion", () => { pageBase("priceC", "Results"); pairsHide(); psubC(1);
  if (INST || !$("chartC").classList.contains("on")) { buildChart("chartC", FJ.charts.BOTH, XL2, COLS2, FJ.charts.CONF); $("chartC").querySelector(".leg").classList.add("on"); chartOn(true, "chartC"); }
  else later(() => chartTo("chartC", FJ.charts.BOTH), 0.3); });
add("", () => { cls("cover", "off", true); introOff(); message(""); pairsHide(); resetAll(""); cls("closing", "on", true); });

/* ---------- render loop ---------- */
function render() {
  cx.clearRect(0, 0, W, H);
  introOverlay();
  for (const b of Object.values(VB)) placeVB(b);
  for (const p of [PA, PB]) {
    if (p.poll) p.poll();
    const [op, x, y, w, h] = placeBox(p);
    if (op > 0.02) drawSkeleton(p, x, y, w, h, op);
  }
  for (const p of [...Object.values(RPV), ...Object.values(RSV)]) placeBox(p);
  if ($("vars").classList.contains("on")) drawVars();
  if ($("compass").classList.contains("on")) drawCompass();
  drawLrKp();
  drawFly();
  counterTick();
  requestAnimationFrame(render);
}

/* ---------- navigation ---------- */
let curStep = -1;
const pager = $("pager"); STEPS.forEach(() => pager.append(document.createElement("i")));
if (MOBILE) $("hint").innerHTML = "tap or swipe to move &nbsp;&middot;&nbsp; tap the left edge to go back";
function go(i, animate) {
  i = Math.max(0, Math.min(STEPS.length - 1, i));
  timers.forEach(clearTimeout); timers = []; GEN++;
  INST = !animate;
  if (INST) document.body.classList.add("inst");
  curStep = i;
  $("hdrKicker").textContent = STEPS[i].k;
  STEPS[i].f();
  if (INST) { void stage.offsetWidth; requestAnimationFrame(() => document.body.classList.remove("inst")); }
  INST = false;
  [...pager.children].forEach((d, k) => d.classList.toggle("on", k === i));
  $("hint").style.opacity = i === 0 ? 1 : 0;
}
const next = () => (curStep === STEPS.length - 1 ? (location.href = "appendix/") : go(curStep + 1, true)), prev = () => go(curStep - 1, false);
addEventListener("keydown", (e) => {
  if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); next(); }
  else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); prev(); }
  else if (e.key === "Home") go(0, false);
  else if (e.key === "End") go(STEPS.length - 1, false);
  else if (e.key === "f" || e.key === "F") { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
  else if (e.key === "p" || e.key === "P") document.body.classList.toggle("pager");
  else if (/^[0-9]$/.test(e.key)) go(+e.key, false);
});
addEventListener("click", (e) => { if (e.button === 0) next(); });
let T0 = null;
addEventListener("touchstart", (e) => { const t = e.changedTouches[0]; T0 = { x: t.clientX, y: t.clientY }; }, { passive: true });
addEventListener("touchend", (e) => {
  if (!T0) return;
  const t = e.changedTouches[0], dx = t.clientX - T0.x, dy = t.clientY - T0.y; T0 = null;
  e.preventDefault();
  const sx = ROT ? dy : dx, sy = ROT ? -dx : dy;
  if (Math.max(Math.abs(sx), Math.abs(sy)) > 40) { if (Math.abs(sx) >= Math.abs(sy) ? sx < 0 : sy < 0) next(); else prev(); return; }
  const fx = ROT ? t.clientY / innerHeight : t.clientX / innerWidth;
  if (fx < 0.25) prev(); else next();
}, { passive: false });
addEventListener("contextmenu", (e) => { e.preventDefault(); prev(); });
window.__deck = { go, steps: STEPS.length, cur: () => curStep,
  dbgi: () => [IOV.mode, ...Object.entries(IV).map(([k, v]) => [k, v.classList.contains("on"), v.paused, +v.currentTime.toFixed(2), v.readyState, v.style.zIndex])],
  dbg: () => ["A", "B"].map((t) => [t, PL[t].st, +PL[t].v.currentTime.toFixed(2), PL[t].k, PL[t].v.ended, PL[t].v.duration, VS[t].h.fold !== null]) };
go(location.hash === "#end" ? STEPS.length - 1 : +(location.hash.slice(1) || 0), false);
requestAnimationFrame(render);
})();
