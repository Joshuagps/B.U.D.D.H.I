/* B.U.D.D.H.I. Graphics tab: draws pictures made by programs (Draw / draw.h / draw module),
   animates Python turtles, and shows matplotlib charts. */
(() => {
"use strict";
const SPEED_PPS = [Infinity, 60, 110, 170, 240, 320, 420, 600, 850, 1300, 2200];

function create(box, { onEvent, onActivity } = {}) {
  box.textContent = "";
  const title = document.createElement("div"); title.className = "g-title"; title.hidden = true;
  const stage = document.createElement("div"); stage.className = "g-stage"; stage.tabIndex = 0;
  const base = document.createElement("canvas"), over = document.createElement("canvas");
  base.className = "g-base"; over.className = "g-over";
  stage.append(base, over);
  const imgs = document.createElement("div"); imgs.className = "g-imgs";
  const empty = document.createElement("div"); empty.className = "g-empty";
  box.append(title, stage, imgs, empty);
  const ctx = base.getContext("2d"), octx = over.getContext("2d");
  let W = 400, H = 400, dpr = 1, used = false;
  let st, turtles, queue, anim, instant, listening, tracerOff;

  function reset() {
    st = { bg: "white", color: "black", thick: 1, tsize: 16 };
    turtles = new Map(); queue = []; anim = null; instant = false; listening = false; tracerOff = false;
    used = false; title.hidden = true; imgs.textContent = ""; stage.hidden = true; empty.hidden = false;
    size(400, 400);
  }
  function size(w, h) {
    W = Math.max(10, Math.min(4000, +w || 400)); H = Math.max(10, Math.min(4000, +h || 400));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [base, over]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.aspectRatio = W + " / " + H; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stage.style.aspectRatio = W + " / " + H;
    paintBg();
    if (typeof fit === "function") fit();
  }
  function paintBg() { ctx.save(); ctx.fillStyle = st.bg; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  function show() { if (!used) { used = true; stage.hidden = false; empty.hidden = true; if (onActivity) onActivity(); } }
  const tx = x => W / 2 + x, ty = y => H / 2 - y;

  /* ---- turtles ---- */
  function turtle(id) {
    let t = turtles.get(id);
    if (!t) { t = { x: 0, y: 0, h: 0, visible: true, pencolor: "black", fillcolor: "black", shape: "classic", width: 1 }; turtles.set(id, t); }
    return t;
  }
  const SHAPES = {
    classic: [[0, 0], [-9, 5], [-7, 0], [-9, -5]],
    arrow: [[0, 0], [-10, 7], [-10, -7]],
    triangle: [[8, 0], [-6, 7], [-6, -7]],
    square: [[7, 7], [-7, 7], [-7, -7], [7, -7]],
    turtle: [[12, 0], [9, 3], [7, 2], [5, 6], [3, 4], [-3, 4], [-5, 7], [-7, 4], [-9, 2], [-12, 0], [-9, -2], [-7, -4], [-5, -7], [-3, -4], [3, -4], [5, -6], [7, -2], [9, -3]],
  };
  function drawShape(c, t) {
    if (!t.visible) return;
    c.save();
    c.translate(tx(t.x), ty(t.y));
    c.rotate(-t.h * Math.PI / 180);
    c.fillStyle = t.fillcolor; c.strokeStyle = t.pencolor; c.lineWidth = 1;
    if (t.shape === "circle") { c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fill(); c.stroke(); }
    else {
      const pts = SHAPES[t.shape] || SHAPES.classic;
      c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, -y) : c.moveTo(x, -y))); c.closePath(); c.fill(); c.stroke();
    }
    c.restore();
  }
  function paintTurtles() {
    octx.clearRect(0, 0, W, H);
    for (const t of turtles.values()) drawShape(octx, t);
  }
  function stroke(x1, y1, x2, y2, color, width) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(tx(x1), ty(y1)); ctx.lineTo(tx(x2), ty(y2)); ctx.stroke(); ctx.restore();
  }

  /* ---- one command ---- */
  function exec(c) {
    const [k, ...a] = c;
    switch (k) {
      case "canvas": show(); size(a[0], a[1]); break;
      case "background": show(); st.bg = String(a[0]); paintBg(); break;
      case "color": st.color = String(a[0]); break;
      case "thickness": st.thick = +a[0] || 1; break;
      case "textSize": st.tsize = +a[0] || 16; break;
      case "clear": show(); paintBg(); break;
      case "line": show(); ctx.save(); ctx.strokeStyle = st.color; ctx.lineWidth = st.thick; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[2], a[3]); ctx.stroke(); ctx.restore(); break;
      case "circle": case "fillCircle": show(); ctx.save(); ctx.strokeStyle = ctx.fillStyle = st.color; ctx.lineWidth = st.thick; ctx.beginPath(); ctx.arc(a[0], a[1], Math.abs(a[2]), 0, Math.PI * 2); k === "fillCircle" ? ctx.fill() : ctx.stroke(); ctx.restore(); break;
      case "rect": case "fillRect": show(); ctx.save(); ctx.strokeStyle = ctx.fillStyle = st.color; ctx.lineWidth = st.thick; k === "fillRect" ? ctx.fillRect(a[0], a[1], a[2], a[3]) : ctx.strokeRect(a[0], a[1], a[2], a[3]); ctx.restore(); break;
      case "point": show(); ctx.save(); ctx.fillStyle = st.color; ctx.fillRect(a[0] - st.thick / 2, a[1] - st.thick / 2, Math.max(1, st.thick), Math.max(1, st.thick)); ctx.restore(); break;
      case "text": show(); ctx.save(); ctx.fillStyle = st.color; ctx.font = st.tsize + "px system-ui, sans-serif"; ctx.textBaseline = "alphabetic"; ctx.fillText(String(a[2] ?? ""), a[0], a[1]); ctx.restore(); break;
      case "image": {
        const img = document.createElement("img");
        img.alt = "Chart"; img.src = "data:image/png;base64," + a[0];
        imgs.append(img); used = true; empty.hidden = true; if (onActivity) onActivity();
        break;
      }
      // turtle graphics
      case "t_setup": show(); size(a[0], a[1]); break;
      case "t_title": title.textContent = String(a[0]); title.hidden = false; break;
      case "t_bg": show(); st.bg = String(a[0]); paintBg(); break;
      case "t_tracer": tracerOff = +a[0] === 0; break;
      case "t_update": break;
      case "t_listen": listening = true; stage.focus({ preventScroll: true }); break;
      case "t_new": show(); { const t = turtle(a[0]); t.shape = a[1] || "classic"; t.visible = a[2] !== false; } break;
      case "t_state": show(); { const t = turtle(a[0]); [t.x, t.y, t.h, t.visible, t.pencolor, t.fillcolor, t.shape, t.width] = a.slice(1); } break;
      case "t_dot": show(); ctx.save(); ctx.fillStyle = a[3]; ctx.beginPath(); ctx.arc(tx(a[0]), ty(a[1]), Math.max(0.5, a[2] / 2), 0, Math.PI * 2); ctx.fill(); ctx.restore(); break;
      case "t_fill": show(); {
        const t = turtle(a[0]), pts = a[1];
        ctx.save(); ctx.fillStyle = a[2]; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(tx(x), ty(y)) : ctx.moveTo(tx(x), ty(y)))); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = t.pencolor; ctx.lineWidth = t.width; ctx.lineJoin = "round"; ctx.stroke(); ctx.restore();
      } break;
      case "t_write": show(); {
        const f = a[5] || ["Arial", 8, "normal"];
        ctx.save(); ctx.fillStyle = a[3]; ctx.font = (/bold/.test(f[2]) ? "bold " : "") + (/italic/.test(f[2]) ? "italic " : "") + Math.round((+f[1] || 8) * 1.33) + "px " + (f[0] || "Arial") + ", sans-serif";
        ctx.textAlign = a[4] === "center" ? "center" : a[4] === "right" ? "right" : "left"; ctx.fillText(a[2], tx(a[0]), ty(a[1])); ctx.restore();
      } break;
      case "t_stamp": drawShape(ctx, turtle(a[0])); break;
      case "t_clear": case "t_clearscreen": paintBg(); if (k === "t_clearscreen") { turtles.clear(); } break;
      default: break;
    }
  }

  /* ---- animation queue: turtle moves and turns take time, everything else is instant ---- */
  function animated(c) { return !instant && !tracerOff && (c[0] === "t_move" || c[0] === "t_turn") && (c[0] === "t_move" ? c[9] : c[4]) > 0; }
  function push(list, now) {
    for (const c of list) queue.push(c);
    if (now) instant = true;
    pump();
    instant = false;
  }
  function pump() {
    while (queue.length && !anim) {
      const c = queue[0];
      if (c[0] === "t_move" || c[0] === "t_turn") {
        show();
        const t = turtle(c[1]);
        if (!animated(c)) {
          queue.shift();
          if (c[0] === "t_move") { if (c[6]) stroke(c[2], c[3], c[4], c[5], c[7], c[8]); t.x = c[4]; t.y = c[5]; }
          else t.h = ((c[3] % 360) + 360) % 360;
          continue;
        }
        const speed = c[0] === "t_move" ? c[9] : c[4];
        const pps = SPEED_PPS[Math.min(10, Math.max(1, speed))];
        const dist = c[0] === "t_move" ? Math.hypot(c[4] - c[2], c[5] - c[3]) : Math.abs(c[3] - c[2]) * 2.2;
        anim = { c, t0: performance.now(), dur: Math.max(4, dist / pps * 1000), done: 0 };
        requestAnimationFrame(step);
        return;
      }
      queue.shift();
      exec(c);
    }
    paintTurtles();
  }
  function step(now) {
    if (!anim) return;
    const { c, t0, dur } = anim, t = turtle(c[1]);
    const f = Math.min(1, (now - t0) / dur);
    if (c[0] === "t_move") {
      const x = c[2] + (c[4] - c[2]) * f, y = c[3] + (c[5] - c[3]) * f;
      if (c[6]) stroke(t.x, t.y, x, y, c[7], c[8]);
      t.x = x; t.y = y;
    } else t.h = c[2] + (c[3] - c[2]) * f;
    paintTurtles();
    if (f < 1) { requestAnimationFrame(step); return; }
    if (c[0] === "t_turn") t.h = ((c[3] % 360) + 360) % 360;
    queue.shift(); anim = null;
    // several short moves in one frame keep fast drawings smooth
    const until = performance.now() + 6;
    while (queue.length && !anim && performance.now() < until) pump();
    if (queue.length && !anim) requestAnimationFrame(() => pump());
  }

  /* ---- keys and clicks for turtle programs ---- */
  const KEYS = { ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", " ": "space", Enter: "Return", Escape: "Escape", Backspace: "BackSpace", Tab: "Tab" };
  stage.addEventListener("keydown", e => {
    if (!listening || !onEvent) return;
    e.preventDefault();
    onEvent({ kind: "key", key: KEYS[e.key] || e.key });
  });
  stage.addEventListener("pointerdown", e => {
    stage.focus({ preventScroll: true });
    if (!listening || !onEvent) return;
    const r = base.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    onEvent({ kind: "click", x: Math.round(x - W / 2), y: Math.round(H / 2 - y) });
  });

  // keep the whole picture visible in the panel
  function fit() {
    const bw = box.clientWidth - 24, bh = box.clientHeight - 24 - (title.hidden ? 0 : 28);
    if (bw <= 0 || bh <= 0) return;
    const s = Math.min(1.5, bw / W, Math.max(120, bh) / H);
    stage.style.width = Math.round(W * s) + "px";
    stage.style.maxWidth = "none";
  }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(box);
  reset();
  return {
    reset, push,
    setEmptyText(text) { empty.textContent = text; },
    get used() { return used; },
    get busy() { return !!anim || queue.length > 0; },
  };
}
window.BuddhiGfx = { create };
})();
