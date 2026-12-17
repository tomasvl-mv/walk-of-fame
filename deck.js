/* Walk of Fame — click / → / space = next, ← = back, F = fullscreen, P = page dots, Home = start, 0-9 = jump.
   Steps 1-4 are pre-rendered videos (one decoder at a time). From step 5 on, the two example horses are ALWAYS the same two clips
   (the video part of the comparison media: same frames, same speed), Horse A = Hollywoodland (left), Horse B = Arabian Knight (right).
   Every step sets the complete state of the page, so going back (or jumping) always lands in a clean state. */
(() => {
"use strict";
const W = 1920, H = 1080;
const $ = (id) => document.getElementById(id);
const stage = $("stage");
const RATE = 0.7;                                   // the two horses and their comparison media play a bit slower
const PR = window.PAIR, PTS = PR.pts, PI = Object.fromEntries(PTS.map((p, i) => [p, i]));
const BONES = [["nose","eye"],["eye","poll"],["poll","withers"],["withers","mid_back"],["mid_back","croup"],["croup","tail_base"],
  ["withers","point_shoulder_R"],["point_shoulder_R","elbow_R"],["elbow_R","carpus_R"],["carpus_R","fore_fetlock_R"],["fore_fetlock_R","fore_toe_ground_R"],
  ["croup","stifle_R"],["stifle_R","point_hock_R"],["point_hock_R","hind_fetlock_R"],["hind_fetlock_R","hind_toe_ground_R"]].map(([a, b]) => [PI[a], PI[b]]);
const DOTS = [...new Set(BONES.flat())].filter((i) => i !== PI.tail_base);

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
let timers = [];
const later = (fn, s) => { if (INST) { fn(); return; } timers.push(setTimeout(fn, s * 1000)); };
const cls = (el, c, on) => (typeof el === "string" ? $(el) : el).classList.toggle(c, on);

/* ---------- fit to screen ---------- */
let SC = 1;
const cv = $("fx"), cx = cv.getContext("2d");
function fit() {
  SC = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `translate(${(innerWidth - W * SC) / 2}px,${(innerHeight - H * SC) / 2}px) scale(${SC})`;
  const k = Math.min(2, (window.devicePixelRatio || 1) * SC);
  cv.width = Math.round(W * k); cv.height = Math.round(H * k); cx.setTransform(k, 0, 0, k, 0, 0);
}
addEventListener("resize", fit); fit();

/* ---------- loading ---------- */
const allVideos = [];
function trackLoad(v) { allVideos.push(v); v.addEventListener("canplaythrough", checkLoaded, { once: true }); }
function checkLoaded() { if (allVideos.every((v) => v.readyState >= 4)) cls("loading", "done", true); }
const mkVideo = (src, loop) => { const v = document.createElement("video"); v.src = src; v.muted = true; v.loop = loop; v.playsInline = true; v.preload = "auto"; trackLoad(v); return v; };

/* ---------- intro videos (steps 1-4) ---------- */
const IV = {};
for (const [n, loop] of [["i1_loop", 1], ["i2_zoom", 0], ["i3_back", 0], ["i3_loop", 1], ["i4_shuffle", 0], ["i4_loop", 1]]) {
  const v = mkVideo(`assets/intro/${n}.mp4`, !!loop); $("intro").append(v); IV[n] = v;
}
let zTop = 1;
function showIntro(name, then, atEnd = false) {
  const v = IV[name];
  for (const k in IV) { IV[k].onended = null; }
  const others = Object.keys(IV).filter((k) => k !== name);
  v.style.zIndex = ++zTop;
  if (atEnd) { v.pause(); const go = () => { v.currentTime = Math.max(0, v.duration - 0.04); }; if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true }); }
  else { v.currentTime = 0; v.play().catch(() => {}); }
  v.classList.add("on");
  for (const k of others) { IV[k].classList.remove("on"); if (!IV[k].paused) IV[k].pause(); }
  if (then) v.onended = () => { const w = IV[then]; w.currentTime = 0; w.style.zIndex = ++zTop; w.classList.add("on"); w.play().catch(() => {});
    setTimeout(() => v.classList.remove("on"), 120); };
}
function introOff() { for (const k in IV) { IV[k].classList.remove("on"); IV[k].onended = null; if (!IV[k].paused) IV[k].pause(); } }

/* zoom-out counter, driven by the video clock (same schedule as intro.py) */
const NG = 27566, CW = 320, CH = 216, ZD = 12.0;
const DS = (() => { const d = [];
  for (let i = -100; i <= 105; i++) for (let j = -90; j <= 95; j++) { const x = (i + 0.5) * CW, y = (j + 0.5) * CH, q = Math.max(Math.abs(x - 960) / 1920, Math.abs(y - 540) / 1080); if (q >= 0.5) d.push(q); }
  d.sort((a, b) => a - b); return Float64Array.from(d.slice(0, NG)); })();
const DEND = DS[NG - 1], S_END = 0.5 * 0.92 / DEND;
const upper = (d) => { let lo = 0, hi = NG; while (lo < hi) { const m = (lo + hi) >> 1; if (DS[m] <= d) lo = m + 1; else hi = m; } return lo; };
function counterTick() {
  if (curStep === 2) {
    const t = IV.i2_zoom.currentTime;
    const s = Math.exp(Math.log(S_END) * EIO(clamp(t / ZD))); const d = t >= ZD ? DEND + 1e-9 : Math.min(DEND, 0.5 * 0.92 / s);
    const n = Math.min(NG, 30 + upper(d));                       // shown scaled to 30,000+ (rounded up from 27,566)
    $("uniN").textContent = n >= NG ? "30,000+" : Math.round(30 + (n - 30) * (30000 - 30) / (NG - 30)).toLocaleString("en-US");
  }
}
function message(text, delay) {
  cls("msg", "on", false);
  if (!text) return;
  later(() => { $("msgT").innerHTML = text; cls("msg", "on", true); }, delay);
}

/* ---------- the two horses ---------- */
const PAIRS = {};
for (const [tag, key] of [["A", "HW"], ["B", "AK"]]) {
  const d = PR[key], el = document.createElement("div"); el.className = "pair";
  const v = mkVideo(`assets/pair/${key}.mp4`, true); v.playbackRate = RATE; v.defaultPlaybackRate = RATE;
  v.addEventListener("loadedmetadata", () => { v.playbackRate = RATE; v.play().catch(() => {}); });
  // the horse is shown through a canvas that gets EXACTLY the frame the skeleton is drawn for: on every presented video frame we copy
  // that frame and remember its index, so picture and keypoints can never drift apart (the <video> only decodes, underneath)
  const pc = document.createElement("canvas"); pc.width = 960; pc.height = 540; const pcx = pc.getContext("2d");
  el.append(v, pc); $("pairs").append(el);
  const p = PAIRS[tag] = { tag, key, el, v, pc, K: d.kp, fps: d.fps, n: d.n, fi: -1, x: 0, y: 0, w: 320, h: 216, op: 0, kp: 0, r: 245, g: 245, b: 245, _last: "" };
  const grab = (tm) => { const f = Math.floor(tm * p.fps + 0.001) % p.n; if (f !== p.fi || !p._drawn) { pcx.drawImage(v, 0, 0, 960, 540); p.fi = f; p._drawn = true; } };
  if (v.requestVideoFrameCallback) { const cb = (_, md) => { grab(md.mediaTime); v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
  else p.poll = () => { if (v.readyState >= 2) grab(v.currentTime); };
}
const PA = PAIRS.A, PB = PAIRS.B;
const frameOf = (p) => (p.fi >= 0 ? p.fi : 0);
function drawSkeleton(p, sx, sy, sw, sh, op) {
  const ka = val(p, "kp"); if (ka <= 0.01) return;
  const K = p.K[frameOf(p)] || p.K[0];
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
function render() {
  cx.clearRect(0, 0, W, H);
  for (const p of [PA, PB]) {
    if (p.poll) p.poll();
    const op = val(p, "op"), x = val(p, "x"), y = val(p, "y"), w = val(p, "w"), h = val(p, "h");
    const st = `${op.toFixed(3)}|${x.toFixed(1)}|${y.toFixed(1)}|${w.toFixed(1)}|${h.toFixed(1)}`;
    if (st !== p._last) { p._last = st; Object.assign(p.el.style, { opacity: op, left: x + "px", top: y + "px", width: w + "px", height: h + "px", visibility: op < 0.005 ? "hidden" : "visible" }); }
    if (op > 0.02) drawSkeleton(p, x, y, w, h, op);
  }
  counterTick();
  requestAnimationFrame(render);
}
const setRect = (p, r, dur = 1, delay = 0, ease = EIO) => { tw(p, "x", r[0], dur, delay, ease); tw(p, "y", r[1], dur, delay, ease); tw(p, "w", r[2], dur, delay, ease); tw(p, "h", r[3], dur, delay, ease); };
const setCol = (p, c, dur = 0.6, delay = 0) => { tw(p, "r", c[0], dur, delay); tw(p, "g", c[1], dur, delay); tw(p, "b", c[2], dur, delay); };
const WHITE = [245, 245, 245], GREEN = [46, 204, 138], RED = [232, 84, 104];
const GRID_CELL = { A: [0, 864, 320, 216], B: [1600, 0, 320, 216] };          // Hollywoodland bottom-left, Arabian Knight top-right in i4_loop
const PAIRR = { A: [140, 300, 800, 450], B: [980, 300, 800, 450] };
const VARV = { A: [140, 268, 800, 450], B: [980, 268, 800, 450] };
const LRP = { A: [160, 316, 760, 428], B: [1000, 316, 760, 428] };

/* ---------- price chart ---------- */
const PRICE = [["Under $50K", 0.4, 1.2], ["$50K to $200K", 1.7, 3.0], ["Over $200K", 3.4, 7.0]];   // ../../precio_bandas/chart_bandas.py 50 200
// side + rear: poor walk on both views vs good walk on both views (../../precio_bandas/side_rear_opciones.py)
const PRICE2 = [["Under $50K", 0.3, 1.5], ["$50K to $200K", 1.6, 3.8], ["Over $200K", 2.5, 7.2]];
const COLS = ["#5b6d8f", "#4d7cff"];
const AXL = 260, AXT = 330, AXW = 1480, AXH = 600, YMAX = 12;
const barCenter = (g, hi) => AXL + g * AXW / 3 + AXW / 3 * (hi ? 0.72 : 0.28);
const barTop = (v) => AXT + AXH - v / YMAX * AXH;
const PRP = { B: [barCenter(2, 1) - 105, barTop(7.0) - 95 - 118, 210, 118], A: [barCenter(2, 0) - 105, barTop(3.4) - 95 - 118, 210, 118] };
function buildChart(id, data, xl) {
  const ch = $(id); let h = `<div class="ax">`;
  for (let y = 0; y <= YMAX; y += 2) h += `<div class="gl" style="top:${600 - y / YMAX * 600}px"></div><div class="yl" style="top:${600 - y / YMAX * 600}px">${y}%</div>`;
  h += `<div class="ytitle">Graded Winners (%)</div>`;
  data.forEach(([lab, lo, hi], g) => {
    if (g) h += `<div class="sep" style="left:${g * AXW / 3}px"></div>`;
    h += `<div class="grp" style="left:${g * AXW / 3}px">${lab}</div>`;
    [[lo, 0], [hi, 1]].forEach(([v, k]) => {
      const c = AXW / 3 * (g + (k ? 0.72 : 0.28));
      h += `<div class="bar" data-v="${v}" style="left:${c - 75}px;background:${COLS[k]}"></div>`;
      if (k) h += `<div class="mult" style="left:${c - 75}px;bottom:${v / YMAX * 600 + 44}px">×${(hi / lo).toFixed(1)}</div>`;
      h += `<div class="val" data-v="${v}" style="left:${c - 75}px">${v.toFixed(1)}%</div>`;
      h += `<div class="xl" style="left:${c - 75}px">${xl[k]}</div>`;
    });
  });
  ch.innerHTML = h + `</div>`;
}
buildChart("chart", PRICE, ["Low LR", "High LR"]);
buildChart("chart2", PRICE2, ["Poor walk<small>side &amp; rear</small>", "Good walk<small>side &amp; rear</small>"]);
function chartOn(on, id = "chart") {
  cls(id, "on", on);
  document.querySelectorAll(`#${id} .bar`).forEach((b, i) => { b.style.transitionDelay = INST ? "0s" : `${0.15 + i * 0.12}s`; b.style.height = on ? `${b.dataset.v / YMAX * 600}px` : "0px"; });
  document.querySelectorAll(`#${id} .val`).forEach((b, i) => { b.style.transitionDelay = INST ? "0s" : `${0.15 + i * 0.12}s`; b.style.bottom = on ? `${b.dataset.v / YMAX * 600 + 6}px` : "0px"; });
}
const tags = [];
for (const [tag, name, lr, col] of [["A", "Hollywoodland", 7, "#d04a5a"], ["B", "Arabian Knight", 96, "#1f9d6b"]]) {
  const d = document.createElement("div"); const r = PRP[tag];
  d.style.cssText = `position:absolute;left:${r[0]}px;top:${r[1] - 42}px;font-size:23px;font-weight:700;color:#0b2b55;opacity:0;transition:opacity .6s;white-space:nowrap`;
  d.innerHTML = `${name} <span style="color:#fff;background:${col};border-radius:6px;padding:1px 8px;margin-left:4px;font-weight:800">LR ${lr}</span>`;
  $("price").append(d); tags.push(d);
}
const priceTags = (on) => tags.forEach((d) => { d.style.transitionDelay = INST || !on ? "0s" : "1.7s"; d.style.opacity = on ? 1 : 0; });

/* ---------- rear example (Horse A = Sands of War, poor walker; Horse B = Locked, good walker), KEESEP 2022 ---------- */
const RVARS = ["pelvic", "sacrum"];
const RT = { pelvic: ["#4 Hip Travel", "How much the hips rise and fall with each hind step. More travel is better."],
  sacrum: ["#5 Croup Balance", "Whether the croup rises the same after the left and the right hind step. More even is better."] };
const chips = (a, b) => { document.querySelector("#vbA .chip").textContent = a; document.querySelector("#vbB .chip").textContent = b; };
const RV = {};
for (const box of ["A", "B"]) for (const v of RVARS) {
  const e = mkVideo(`assets/rear/Horse${box}_${v}.mp4`, true); e.playbackRate = RATE; e.defaultPlaybackRate = RATE;
  $("vb" + box).append(e); RV[box + v] = e;
}
const RBARS = {};
for (const v of RVARS) { const i = document.createElement("img"); i.src = `assets/rear/bar_${v}_ab.png`; $("vbar").append(i); RBARS[v] = i; }
function showRear(v) {
  for (const box of ["A", "B"]) for (const w of RVARS) {
    const e = RV[box + w], on = w === v;
    if (on) { e.currentTime = 0; e.playbackRate = RATE; e.play().catch(() => {}); } else if (!e.paused) later(() => e.pause(), 0.7);
    cls(e, "on", on);
  }
  for (const w of RVARS) cls(RBARS[w], "on", w === v);
}
function rearOff() { for (const e of Object.values(RV)) { cls(e, "on", false); if (!e.paused) e.pause(); } for (const w of RVARS) cls(RBARS[w], "on", false); }
// thumbnails above the "Over $200K" bars of the side + rear chart (top part of the rear clips = the video, not the plot)
const R2P = { A: [barCenter(2, 0) - 105, barTop(2.5) - 95 - 118, 210, 118], B: [barCenter(2, 1) - 105, barTop(7.2) - 95 - 118, 210, 118] };
const rtags = [];
for (const [tag, name, side, back, col] of [["A", "Sands of War", 3, 19, "#d04a5a"], ["B", "Locked", 74, 99, "#1f9d6b"]]) {
  const r = R2P[tag], d = document.createElement("div");
  d.style.cssText = `position:absolute;left:${r[0]}px;top:${r[1] - 42}px;width:${r[2]}px;opacity:0;transition:opacity .6s`;
  d.innerHTML = `<div style="font-size:20px;font-weight:700;color:#0b2b55;white-space:nowrap">${name} <span style="color:#fff;background:${col};border-radius:6px;padding:1px 6px;margin-left:3px;font-weight:800;font-size:15px">side ${side} · rear ${back}</span></div>`;
  const v = mkVideo(`assets/rear/Horse${tag}_pelvic.mp4`, true); v.playbackRate = RATE; v.defaultPlaybackRate = RATE;
  v.style.cssText = `display:block;margin-top:8px;width:${r[2]}px;height:${r[3]}px;object-fit:cover;object-position:top;border-radius:4px;box-shadow:0 3px 12px rgba(10,30,60,.18)`;
  d.append(v); $("price2").append(d); rtags.push([d, v]);
}
const rearTags = (on) => rtags.forEach(([d, v]) => { d.style.transitionDelay = INST || !on ? "0s" : "1.7s"; d.style.opacity = on ? 1 : 0;
  if (on) { v.playbackRate = RATE; v.play().catch(() => {}); } else if (!v.paused) later(() => v.pause(), 0.7); });

/* ---------- per-horse cards (side + rear) ---------- */
const FICHAS = window.FICHAS;
const FV = {};
for (const [key, box, col] of [["sands", "A", "#d04a5a"], ["locked", "B", "#1f9d6b"]]) {
  const F = FICHAS[key], sec = $("ficha_" + key), file = key === "sands" ? "Sands_of_War" : "Locked";
  let h = `<div class="psub">${F.facts}</div>`;
  for (const [grp, x, lab, vid] of [["side", 140, "From the side", `assets/rear/side_${file}.mp4`], ["rear", 980, "From the rear", `assets/rear/Horse${box}_pelvic.mp4`]]) {
    h += `<div class="fpanel" style="left:${x}px"><div class="fhead">${lab} <span class="fpill" style="background:${col}">${grp} rating ${F[grp]}</span></div>`;
    h += `<div class="fvid" data-src="${vid}"></div><div class="frows">`;
    for (const [name, p] of F.rows[grp]) {
      if (p === null) { h += `<div class="frow"><span class="fl">${name}</span><span class="ft"><i class="fc"></i></span><span class="fv na">n/a</span></div>`; continue; }
      const up = p >= 50, w = Math.abs(p - 50) / 50 * 50;
      h += `<div class="frow"><span class="fl">${name}</span><span class="ft"><i class="fc"></i><b class="fb ${up ? "up" : "dn"}" data-w="${w}" style="${up ? "left:50%" : "right:50%"}"></b></span>`;
      h += `<span class="fv ${up ? "up" : "dn"}">beats ${Math.round(p)}%</span></div>`;
    }
    h += `</div></div>`;
  }
  h += `<div class="fscale"><span>worse than most</span><span>average yearling</span><span>better than most</span></div>`;
  sec.innerHTML = h;
  FV[key] = [...sec.querySelectorAll(".fvid")].map((d) => { const v = mkVideo(d.dataset.src, true); v.playbackRate = RATE; v.defaultPlaybackRate = RATE; d.append(v); return v; });
}
function fichaOn(key, on) {
  const sec = $("ficha_" + key);
  sec.querySelectorAll(".fb").forEach((b, i) => { b.style.transitionDelay = INST || !on ? "0s" : `${0.5 + i * 0.07}s`; b.style.width = on ? `${b.dataset.w}%` : "0%"; });
  sec.querySelectorAll(".fv").forEach((b, i) => { b.style.transitionDelay = INST || !on ? "0s" : `${0.7 + i * 0.07}s`; b.style.opacity = on ? 1 : 0; });
  for (const v of FV[key]) { if (on) { v.currentTime = 0; v.playbackRate = RATE; v.play().catch(() => {}); } else if (!v.paused) later(() => v.pause(), 0.7); }
}

/* ---------- side-only cards for the side pair (Hollywoodland = A, Arabian Knight = B) ---------- */
for (const [key, file, col] of [["hw", "HW", "#d04a5a"], ["ak", "AK", "#1f9d6b"]]) {
  const F = FICHAS[key], sec = $("ficha_" + key);
  let h = `<div class="psub">${F.facts}</div>`;
  h += `<div class="fsolo"><div class="fhead">From the side <span class="fpill" style="background:${col}">Locomotion Rating ${F.side}</span></div>`;
  h += `<div class="fvid" data-src="assets/pair/${file}.mp4"></div></div><div class="fsolo-rows"><div class="frows">`;
  for (const [name, p] of F.rows.side) {
    if (p === null) { h += `<div class="frow"><span class="fl">${name}</span><span class="ft"><i class="fc"></i></span><span class="fv na">n/a</span></div>`; continue; }
    const up = p >= 50, w = Math.abs(p - 50) / 50 * 50;
    h += `<div class="frow"><span class="fl">${name}</span><span class="ft"><i class="fc"></i><b class="fb ${up ? "up" : "dn"}" data-w="${w}" style="${up ? "left:50%" : "right:50%"}"></b></span>`;
    h += `<span class="fv ${up ? "up" : "dn"}">beats ${Math.round(p)}%</span></div>`;
  }
  h += `</div><div class="fscale2"><span>worse than most</span><span>average yearling</span><span>better than most</span></div></div>`;
  sec.innerHTML = h;
  FV[key] = [...sec.querySelectorAll(".fvid")].map((d) => { const v = mkVideo(d.dataset.src, true); v.playbackRate = RATE; v.defaultPlaybackRate = RATE; d.append(v); return v; });
}
const fichaSide = (on) => { fichaOn("hw", on === "hw"); fichaOn("ak", on === "ak"); };

/* ---------- rail (race) + zoom panel ---------- */
// ZK = which post the last slide zooms into (5 by default; index_3races.html sets window.ZOOM_K = 3)
const ZK = window.ZOOM_K === 3 ? 3 : 5;
const SVGNS = "http://www.w3.org/2000/svg";
const el = (tag, at, parent) => { const e = document.createElementNS(SVGNS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.append(e); return e; };
const txt = (s, at, parent) => { const e = el("text", at, parent); e.textContent = s; return e; };
// adjusted chance of a later graded win, Low LR vs High LR, same price / sex / crop / best figure / wins / odds / race model (ratio_ajustado.do)
const RAIL = [["At the sale", "price + pedigree", 1.47, 2.81, "1.9"], ["After 1 race", "+ speed figure + odds", 2.27, 3.85, "1.7"],
  ["After 3 races", "+ speed figure + odds", 2.00, 3.26, "1.6"], ["After 5 races", "+ speed figure + odds", 1.69, 2.71, "1.6"],
  ["After 8 races", "+ speed figure + odds", 1.21, 1.78, "1.5"]];
const RX = [300, 630, 960, 1290, 1620], RY = 790, BH = 300 / 4.0;   // 4% = 300 px
const railPosts = [];
{
  const s = $("rail");
  const rl = el("rect", { x: 160, y: RY - 7, width: 1600, height: 14, rx: 7, fill: "#b8d4ea" }, s);
  rl.style.transformBox = "fill-box"; rl.style.transformOrigin = "0 50%"; rl.style.transition = "transform 1.2s cubic-bezier(.65,0,.35,1)";
  // legend
  const lg = el("g", {}, s); lg.style.transition = "opacity .6s"; lg.style.opacity = 0;
  el("rect", { x: 1290, y: 318, width: 22, height: 22, fill: "#5b6d8f" }, lg); txt("Low LR", { x: 1320, y: 337, "font-size": 24, fill: "#0b2b55" }, lg);
  el("rect", { x: 1440, y: 318, width: 22, height: 22, fill: "#4d7cff" }, lg); txt("High LR", { x: 1470, y: 337, "font-size": 24, fill: "#0b2b55" }, lg);
  txt("% that go on to win a graded race", { x: 1290, y: 372, "font-size": 21, "font-style": "italic", fill: "#6b7690" }, lg);
  railPosts.legend = lg;
  RAIL.forEach(([lab, known, lo, hi, m], k) => {
    const g = el("g", {}, s); g.style.transition = "opacity .5s"; g.style.opacity = 0;
    const bars = [];
    for (const [v, dx, col] of [[lo, -30, "#5b6d8f"], [hi, 30, "#4d7cff"]]) {
      const b = el("rect", { x: RX[k] + dx - 24, y: RY - 7 - v * BH, width: 48, height: v * BH, fill: col }, g);
      b.style.transformBox = "fill-box"; b.style.transformOrigin = "50% 100%"; b.style.transition = "transform .9s cubic-bezier(.65,0,.35,1)"; b.style.transform = "scaleY(0)";
      const t = txt(v.toFixed(1) + "%", { x: RX[k] + dx, y: RY - 16 - v * BH, "text-anchor": "middle", "font-size": 20, fill: "#444" }, g);
      t.style.transition = "opacity .4s"; t.style.opacity = 0;
      bars.push(b, t);
    }
    const mt = txt("1.0×", { x: RX[k], y: RY - 60 - hi * BH, "text-anchor": "middle", "font-size": 64, "font-weight": 700, fill: "#d39a12" }, g);
    mt.dataset.v = m; mt.style.transition = "opacity .5s"; mt.style.opacity = 0;
    el("circle", { cx: RX[k], cy: RY, r: 13, fill: "#0b2b55", stroke: "#fff", "stroke-width": 3 }, g);
    txt(lab, { x: RX[k], y: RY + 56, "text-anchor": "middle", "font-size": 34, "font-weight": 700, fill: "#0b2b55" }, g);
    txt(known, { x: RX[k], y: RY + 94, "text-anchor": "middle", "font-size": 24, "font-style": "italic", fill: "#6b7690" }, g);
    railPosts.push({ g, bars, mt });
  });
  railPosts.rl = rl;
  // the zoom of the next step goes into the chosen post
  const P = ZK === 3 ? 2 : 3;
  s.style.transformOrigin = `${RX[P]}px ${RY - 120}px`;
}
function countUp(t, to, dur) {
  if (INST) { t.textContent = to.toFixed(1) + "×"; return; }
  const t0 = now();
  const f = () => { const u = clamp((now() - t0) / dur); t.textContent = (1 + (to - 1) * EOUT(u)).toFixed(1) + "×"; if (u < 1) requestAnimationFrame(f); };
  f();
}
function railShow(on) {
  railPosts.rl.style.transform = on ? "scaleX(1)" : "scaleX(0)";
  railPosts.legend.style.transitionDelay = INST || !on ? "0s" : "0.6s"; railPosts.legend.style.opacity = on ? 1 : 0;
  railPosts.forEach((p, k) => {
    const d0 = 0.8 + k * 0.45;
    p.g.style.transitionDelay = INST || !on ? "0s" : `${d0}s`; p.g.style.opacity = on ? 1 : 0;
    p.bars.forEach((b, i) => {
      b.style.transitionDelay = INST || !on ? "0s" : `${d0 + 0.15 + (i > 1 ? 0.15 : 0)}s`;
      if (b.tagName === "rect") b.style.transform = on ? "scaleY(1)" : "scaleY(0)"; else b.style.opacity = on ? 1 : 0;
    });
    p.mt.style.transitionDelay = INST || !on ? "0s" : `${d0 + 0.8}s`; p.mt.style.opacity = on ? 1 : 0;
    if (on) later(() => countUp(p.mt, +p.mt.dataset.v, 0.8), d0 + 0.8); else p.mt.textContent = "1.0×";
  });
}
// zoom panel: numbers for the post after 3 or after 5 races (zoom_tres_grupos.do, ganadores_de_sprint*.do)
const ZC = ZK === 3
  ? { word: "three", share: ["42%", "45%", "13%"], m: ["2.0", "1.5", "1.4"], good: "1 in 4", poor: "1 in 7" }
  : { word: "five", share: ["29%", "61%", "10%"], m: ["2.0", "1.6", "1.0"], good: "1 in 3", poor: "1 in 7" };
const LANES = [["Only sprints so far", ZC.share[0] + " of horses", "under a mile", 760, ZC.m[0], "#d39a12", 110, "its figures only show sprints"],
  ["Sprints and some miles", ZC.share[1] + " of horses", "both", 920, ZC.m[1], "#0b2b55", 92, "figures start to show distance"],
  ["Already ran a mile or longer", ZC.share[2] + " of horses", "a mile +", 1080, ZC.m[2], "#5b6d8f", 80, "figures already show it"]];
const LX0 = 560, LY = [600, 740, 880];
const zParts = { lanes: [], mini: null };
{
  $("zsub").innerHTML = `<b>Fast sprinter, good walk: untapped potential.</b> Send it longer, into graded company.`;
  $("call2").querySelector("h4").textContent = "Who to step up";
  $("call2").querySelector("p").innerHTML = `Sprint winners moved up to graded races: good walkers win <b>${ZC.good.replace(/ /g, "&nbsp;")}</b>, poor walkers <b>${ZC.poor.replace(/ /g, "&nbsp;")}</b>.`;
  const s = $("zsvg");
  const mini = el("g", {}, s); mini.style.transition = "opacity .8s"; mini.style.opacity = 0; zParts.mini = mini;
  el("rect", { x: 84, y: 436, width: 420, height: 8, rx: 4, fill: "#b8d4ea" }, mini);
  const P = ZK === 3 ? 2 : 3;
  ["Sale", "1", "3", "5", "8"].forEach((l, k) => {
    const x = 110 + k * 92, on = k === P;
    el("rect", { x: x - 4, y: 370, width: 8, height: 68, fill: on ? "#0b2b55" : "#c5cfdb" }, mini);
    el("circle", { cx: x, cy: 366, r: 10, fill: on ? "#d39a12" : "#c5cfdb" }, mini);
    txt(l, { x, y: 472, "text-anchor": "middle", "font-size": 20, "font-weight": on ? 700 : 400, fill: on ? "#0b2b55" : "#6b7690" }, mini);
  });
  el("circle", { cx: 110 + P * 92, cy: 402, r: 56, fill: "none", stroke: "#d39a12", "stroke-width": 4 }, mini);
  txt(`After ${ZC.word} races, the walk adds most where the figures can't see yet`, { x: 560, y: 412, "font-size": 30, "font-style": "italic", fill: "#0b2b55" }, mini);
  el("line", { x1: LX0, y1: 560, x2: LX0, y2: 950, stroke: "#c9d3de", "stroke-width": 2 }, mini);
  LANES.forEach(([title, share, dist, end, mult, col, size, note], k) => {
    const y = LY[k], g = el("g", {}, s); g.style.transition = "opacity .6s"; g.style.opacity = 0;
    txt(title, { x: 84, y: y + 12, "font-size": 32, "font-weight": 700, fill: "#0b2b55" }, g);
    txt(share, { x: 84, y: y + 50, "font-size": 23, "font-style": "italic", fill: "#6b7690" }, g);
    const lane = el("g", {}, g); lane.style.transformBox = "fill-box"; lane.style.transformOrigin = "0 50%";
    lane.style.transition = "transform 1.1s cubic-bezier(.65,0,.35,1)"; lane.style.transform = "scaleX(0)";
    el("rect", { x: LX0, y: y - 4, width: end - LX0, height: 36, fill: "#e8f0f8" }, lane);
    el("line", { x1: LX0, y1: y - 4, x2: end, y2: y - 4, stroke: "#b8d4ea", "stroke-width": 3 }, lane);
    el("line", { x1: LX0, y1: y + 32, x2: end, y2: y + 32, stroke: "#b8d4ea", "stroke-width": 3 }, lane);
    txt(dist, { x: LX0 + 14, y: y + 21, "font-size": 19, fill: "#6b7690" }, lane);
    txt(note, { x: LX0 + 14, y: y + 62, "font-size": 20, "font-style": "italic", fill: "#6b7690" }, g);
    const post = el("g", {}, g); post.style.transition = "opacity .4s"; post.style.opacity = 0;
    for (let q = 0; q < 4; q++) el("rect", { x: end - 6, y: y - 26 + q * 19, width: 12, height: 19, fill: q % 2 ? "#fff" : col, stroke: col, "stroke-width": 1.2 }, post);
    const m = txt("1.0×", { x: 1130, y: y + 34, "font-size": size, "font-weight": 800, fill: col }, g); m.dataset.v = mult;
    m.style.transition = "opacity .5s"; m.style.opacity = 0;
    zParts.lanes.push({ g, lane, post, m });
  });
}
function zoomShow(on) {
  zParts.mini.style.transitionDelay = INST || !on ? "0s" : ".2s"; zParts.mini.style.opacity = on ? 1 : 0;
  zParts.lanes.forEach((L, k) => {
    const d0 = 0.6 + k * 0.55;
    L.g.style.transitionDelay = INST || !on ? "0s" : `${d0}s`; L.g.style.opacity = on ? 1 : 0;
    L.lane.style.transitionDelay = INST || !on ? "0s" : `${d0 + 0.1}s`; L.lane.style.transform = on ? "scaleX(1)" : "scaleX(0)";
    L.post.style.transitionDelay = INST || !on ? "0s" : `${d0 + 1.1}s`; L.post.style.opacity = on ? 1 : 0;
    L.m.style.transitionDelay = INST || !on ? "0s" : `${d0 + 1.0}s`; L.m.style.opacity = on ? 1 : 0;
    if (on) later(() => countUp(L.m, +L.m.dataset.v, 0.8), d0 + 1.0); else L.m.textContent = "1.0×";
  });
}

/* ---------- comparison media (left = Hollywoodland = comp "HorseB", right = Arabian Knight = comp "HorseA") ---------- */
const VARS = ["reach", "fet", "head"];
const VT = { reach: ["#1 Long Hind Reach", "How far forward the hind hoof lands, measured from a vertical line through the withers. Higher reach is better."],
  fet: ["#2 Fetlock Landing", "How much the hind fetlock gives as the hoof lands. Good walkers land firm; weaker walkers sink into the fetlock."],
  head: ["#3 Head-Foot Rhythm", "How quickly the head drops after the front hoof lands. Good walkers drop the head right as the front foot takes the weight."] };
const CV = {};
for (const [box, comp, pair] of [["A", "HorseB", PA], ["B", "HorseA", PB]]) for (const v of VARS) {
  const e = mkVideo(`assets/comp/${comp}_${v}.mp4`, true); e.playbackRate = RATE; e.defaultPlaybackRate = RATE; e._pair = pair;
  $("vb" + box).append(e); CV[box + v] = e;
}
const BARS = {};
for (const v of VARS) { const i = document.createElement("img"); i.src = `assets/comp/bar_${v}_ab.png`; $("vbar").append(i); BARS[v] = i; }
function showVar(v) {
  for (const box of ["A", "B"]) for (const w of VARS) {
    const e = CV[box + w], on = w === v;
    if (on) { e.currentTime = e._pair.v.currentTime; e.playbackRate = RATE; e.play().catch(() => {}); }
    else if (!e.paused) later(() => e.pause(), 0.7);
    cls(e, "on", on);
  }
  for (const w of VARS) cls(BARS[w], "on", w === v);
}
function varsOff() { if (typeof rearOff === "function") rearOff(); for (const e of Object.values(CV)) { cls(e, "on", false); if (!e.paused) e.pause(); } for (const w of VARS) cls(BARS[w], "on", false); }
function title(t) {
  const e = $("hdrTitle"); if (e.textContent === t) return;
  if (INST) { e.textContent = t; return; }
  e.classList.add("swap"); later(() => { e.textContent = t; e.classList.remove("swap"); }, 0.35);
}

/* ---------- LR bars ---------- */
const LRV = { A: 7, B: 96 };
const lrCol = (q) => { const R = [214, 72, 64], O = [232, 150, 40], G = [64, 170, 90]; const m = (a, b, u) => a.map((x, i) => Math.round(x + (b[i] - x) * u));
  return `rgb(${q < 0.5 ? m(R, O, q / 0.5) : m(O, G, (q - 0.5) / 0.5)})`; };
function lrRun(on) {
  for (const tag of ["A", "B"]) {
    const col = $("lr" + tag), mk = col.querySelector(".mk"), dot = col.querySelector(".dot"), box = col.querySelector(".box"), tri = col.querySelector(".tri");
    const v = LRV[tag], x = on ? v / 100 * 760 : 0, dl = tag === "A" ? 1.0 : 1.3;
    mk.style.transitionDelay = dot.style.transitionDelay = INST || !on ? "0s" : `${dl}s`;
    mk.style.left = x + "px"; dot.style.left = x + "px";
    const c = v >= 50 ? "#1f9d6b" : "#d04a5a"; box.style.borderColor = c; box.style.color = c; tri.style.borderTopColor = c; const num = box.querySelector(".n");
    if (on && !INST) { const t0 = now() + dl; const f = () => { const u = clamp((now() - t0) / 1.6); num.textContent = Math.round(v * EIO(u)); if (u < 1) requestAnimationFrame(f); }; f(); }
    else num.textContent = on ? v : 0;
  }
}

/* ---------- steps ---------- */
const SECS = ["pairLbl", "vars", "lr", "price", "price2", "ficha_hw", "ficha_ak", "ficha_sands", "ficha_locked", "race", "zoom"];
function secs(on) { for (const s of SECS) cls(s, "on", s === on); if (on !== "race" && on !== "zoom") cls("race", "zoomout", false); }
function paper(on) { cls("paper", "on", on); cls("hdr", "on", on); }
function pairsHide() { for (const p of [PA, PB]) { tw(p, "op", 0, 0); tw(p, "kp", 0, 0); } }
const STEPS = [
  // 0 cover
  () => { cls("cover", "off", false); paper(false); secs(""); introOff(); pairsHide(); cls("counter", "on", false); message(""); },
  // 1 the 30 walking yearlings
  () => { cls("cover", "off", true); paper(false); secs(""); pairsHide(); cls("counter", "on", false);
    showIntro("i1_loop"); message("Every yearling walks for the buyers. <b>Not everything in that walk ends up in the price.</b>", 2.2); },
  // 2 zoom out
  () => { cls("cover", "off", true); paper(false); secs(""); pairsHide(); cls("counter", "on", true);
    showIntro("i2_zoom", null, INST); message("You can watch 30. <b>Can you watch 30,000?</b>", 12.4); },
  // 3 back to the 30, keypoints
  () => { cls("cover", "off", true); paper(false); secs(""); pairsHide(); cls("counter", "on", false);
    if (INST) showIntro("i3_loop"); else showIntro("i3_back", "i3_loop"); message("<b>Our model can.</b> Every horse, every stride.", 3.9); },
  // 4 shuffle
  () => { cls("cover", "off", true); paper(false); secs(""); pairsHide(); cls("counter", "on", false);
    if (INST) showIntro("i4_loop"); else showIntro("i4_shuffle", "i4_loop"); message("The ones that went on to win graded races <b>walk alike.</b>", 3.6); },
  // 5 the two examples come to a white page, white skeleton
  () => { cls("cover", "off", true); cls("counter", "on", false); message("");
    if (INST || !IV.i4_loop.classList.contains("on")) showIntro("i4_loop");
    paper(true); title("Two yearlings, one sale"); secs("pairLbl"); varsOff();
    for (const p of [PA, PB]) {
      if (!INST) { setRect(p, GRID_CELL[p.tag], 0); tw(p, "op", 1, 0); }
      setRect(p, PAIRR[p.tag], 1.3, 0.25); tw(p, "op", 1, 0.2); tw(p, "kp", 1, 0.6, 0.8); setCol(p, WHITE, 0);
    } },
  // 6-8 the three variables
  ...VARS.map((v, k) => () => {
    cls("cover", "off", true); paper(true); title(VT[v][0]); secs("vars"); introOff(); message("");
    $("varSub").textContent = VT[v][1]; chips("Horse A", "Horse B");
    for (const p of [PA, PB]) {
      setRect(p, VARV[p.tag], k === 0 ? 0.9 : 0); setCol(p, WHITE, 0);
      tw(p, "kp", 0, 0.4, k === 0 ? 0.9 : 0); tw(p, "op", 0, 0.4, k === 0 ? 1.2 : 0);
      if (k > 0 || INST) { tw(p, "op", 0, 0); tw(p, "kp", 0, 0); }
    }
    later(() => showVar(v), k === 0 ? 0.9 : 0); }),
  // 9 Locomotion Rating: same clips, red for the poor walker, green for the good one
  () => { cls("cover", "off", true); paper(true); title("Locomotion Rating"); secs("lr"); introOff(); message(""); varsOff();
    for (const p of [PA, PB]) { setRect(p, LRP[p.tag], 0); tw(p, "op", 1, 0.7, 0.2); tw(p, "kp", 1, 0.6, 0.6); setCol(p, p.tag === "A" ? RED : GREEN, 0); }
    cls("lr", "run", false); cls("lr", "facts", false); lrRun(false);
    later(() => { cls("lr", "run", true); lrRun(true); }, 0.6); later(() => cls("lr", "facts", true), 2.8); },
  // 10 price groups: the two clips fly into their columns
  () => { cls("cover", "off", true); paper(true); title("Results"); secs("price"); introOff(); message(""); varsOff();
    rearTags(false); chartOn(false); later(() => chartOn(true), 0.5);
    for (const p of [PA, PB]) { if (INST) setRect(p, LRP[p.tag], 0); setRect(p, PRP[p.tag], 1.6, 0.2); tw(p, "op", 1, 0.3); tw(p, "kp", 1, 0.3); setCol(p, p.tag === "A" ? RED : GREEN, 0); }
    priceTags(true); fichaSide(""); },
  // 11-12 one side-only card per horse of the side pair: the pair clip, the 9 side variables against the average yearling
  ...["hw", "ak"].map((key) => () => {
    cls("cover", "off", true); paper(true); title(FICHAS[key].name); secs("ficha_" + key); introOff(); message(""); varsOff(); pairsHide();
    priceTags(false); rearTags(false); fichaSide(""); later(() => fichaSide(key), 0.05); }),
  // 13-14 the walk from behind: a second pair (KEESEP 2022), same layout as #1-#3
  ...RVARS.map((v) => () => {
    cls("cover", "off", true); paper(true); title(RT[v][0]); secs("vars"); introOff(); message(""); pairsHide(); priceTags(false); rearTags(false);
    $("varSub").textContent = RT[v][1]; chips("Sands of War", "Locked"); varsOff(); fichaSide(""); showRear(v); fichaOn("sands", false); fichaOn("locked", false); }),
  // 15 price groups again, now with the walk seen from the side AND from behind
  () => { cls("cover", "off", true); paper(true); title("Results"); secs("price2"); introOff(); message(""); varsOff(); pairsHide(); priceTags(false);
    fichaOn("sands", false); fichaOn("locked", false); chartOn(false, "chart2"); later(() => chartOn(true, "chart2"), 0.5); rearTags(true); },
  // 16-17 one card per horse: side and rear clips, every variable against the average yearling
  ...["sands", "locked"].map((key) => () => {
    cls("cover", "off", true); paper(true); title(FICHAS[key].name); secs("ficha_" + key); introOff(); message(""); varsOff(); pairsHide();
    priceTags(false); rearTags(false); fichaOn(key === "sands" ? "locked" : "sands", false); fichaOn(key, false); later(() => fichaOn(key, true), 0.05); }),
  // 18 once they start racing
  () => { cls("cover", "off", true); paper(true); title("Results"); secs("race"); introOff(); message(""); varsOff();
    for (const p of [PA, PB]) { tw(p, "op", 0, 0.6); } priceTags(false); rearTags(false);
    cls("race", "zoomout", false); cls("race", "up", false); cls("race", "i1", false); cls("race", "i2", false); railShow(false);
    if (INST) { cls("race", "up", true); railShow(true); return; }
    later(() => cls("race", "i1", true), 0.4); later(() => cls("race", "i2", true), 1.8);
    later(() => { cls("race", "i1", false); cls("race", "i2", false); cls("race", "up", true); railShow(true); }, 3.8); },
  // 19 zoom into the post after five (or three) races
  () => { cls("cover", "off", true); paper(true); title("Results"); introOff(); message(""); varsOff(); pairsHide(); priceTags(false); rearTags(false);
    secs(INST ? "zoom" : "race"); cls("race", "up", true); railShow(true);
    cls("zoom", "c1", false); cls("zoom", "c2", false); zoomShow(false);
    if (INST) { cls("race", "zoomout", true); secs("zoom"); zoomShow(true); cls("zoom", "c1", true); cls("zoom", "c2", true); return; }
    cls("race", "zoomout", true);
    later(() => { secs("zoom"); zoomShow(true); }, 0.9); later(() => cls("zoom", "c1", true), 3.4); later(() => cls("zoom", "c2", true), 4.4); },
];

/* ---------- navigation ---------- */
let curStep = -1;
if (window.NO_RACE) STEPS.length = 18;   // index_sin_carreras.html: stop after the side + rear price slide
const pager = $("pager"); STEPS.forEach(() => pager.append(document.createElement("i")));
function go(i, animate) {
  i = Math.max(0, Math.min(STEPS.length - 1, i));
  timers.forEach(clearTimeout); timers = [];
  INST = !animate;
  if (INST) document.body.classList.add("inst");
  curStep = i;
  if (i < 9) { cls("lr", "run", false); cls("lr", "facts", false); }
  if (i !== 10) { chartOn(false); priceTags(false); }
  if (i < 6 || i > 8) varsOff();
  STEPS[i]();
  if (INST) { void stage.offsetWidth; requestAnimationFrame(() => document.body.classList.remove("inst")); }
  INST = false;
  [...pager.children].forEach((d, k) => d.classList.toggle("on", k === i));
  $("hint").style.opacity = i === 0 ? 1 : 0;
}
const next = () => go(curStep + 1, true), prev = () => go(curStep - 1, false);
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
addEventListener("contextmenu", (e) => { e.preventDefault(); prev(); });
go(+(location.hash.slice(1) || 0), false);
requestAnimationFrame(render);
})();
