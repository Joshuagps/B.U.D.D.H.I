/* B.U.D.D.H.I. terminal for code runners (runs inside the background workers).
   - streams what a program prints to the page, a few times a second
   - reads a line of input while the program runs:
       "jspi":   the program pauses (WebAssembly JSPI) until you type the answer
       "sab":    the worker waits on shared memory until you type the answer
       "replay": the program stops, and runs again from the start with your answers
   - turns drawing commands (ESC ] B D ; name TAB args BEL) into pictures for the Graphics tab */
(function () {
  "use strict";
  const enc = new TextEncoder(), dec = new TextDecoder();
  class NeedInput extends Error { constructor() { super("BUDDHI_NEEDS_INPUT"); this.name = "NeedInput"; } }
  const post = m => self.postMessage(m);
  const BD = self.BD = {
    NeedInput, mode: "replay", inputs: [], needInput: false, waiting: null,
    sab: null, ctrl: null, data: null,
    events: [], size: 0, last: 0, esc: "", outBytes: 0, limitHit: false,
  };
  BD.configure = cfg => {
    BD.mode = cfg.mode || "replay";
    BD.inputs = (cfg.inputs || []).slice();
    BD.needInput = false; BD.esc = ""; BD.events = []; BD.size = 0; BD.outBytes = 0; BD.limitHit = false;
    if (cfg.sab) { BD.sab = cfg.sab; BD.ctrl = new Int32Array(cfg.sab, 0, 2); BD.data = new Uint8Array(cfg.sab, 8); }
    if (BD.mode === "replay") {
      // the same "random" numbers on every run, so running again with your answers gives the same program
      let a = (cfg.seed >>> 0) || 1234567;
      Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    }
  };
  function push(ev, size) {
    BD.events.push(ev); BD.size += size;
    const now = performance.now();
    if (BD.size > 16384 || now - BD.last > 40) BD.flush();
  }
  function text(s, fd) {
    if (!s) return;
    BD.outBytes += s.length;
    if (BD.outBytes > 4e6) {             // stop runaway output from freezing the page
      if (!BD.limitHit) { BD.limitHit = true; push({ t: "o", fd: 2, s: "\n[Too much output — B.U.D.D.H.I. stopped showing it]\n" }, 60); }
      return;
    }
    const e = BD.events[BD.events.length - 1];
    if (e && e.t === "o" && e.fd === fd) { e.s += s; BD.size += s.length; const now = performance.now(); if (BD.size > 16384 || now - BD.last > 40) BD.flush(); }
    else push({ t: "o", fd, s }, s.length);
  }
  const num = v => (v !== "" && !isNaN(v) ? +v : v);
  BD.drawText = cmd => { const parts = cmd.split("\t"); BD.draw([parts[0], ...parts.slice(1).map(num)]); };
  BD.draw = c => push({ t: "g", c }, 32);
  BD.write = (s, fd = 1) => {
    s = String(s);
    if (fd === 1 || fd === 2) {
      s = BD.esc + s; BD.esc = "";
      let i;
      while ((i = s.indexOf("\x1b]BD;")) >= 0) {
        const j = s.indexOf("\x07", i);
        if (j < 0) { BD.esc = s.slice(i); s = s.slice(0, i); break; }
        text(s.slice(0, i), fd);
        BD.drawText(s.slice(i + 5, j));
        s = s.slice(j + 1);
      }
      // a lone ESC at the end may be the start of a drawing command
      if (s.endsWith("\x1b") || s.endsWith("\x1b]") || s.endsWith("\x1b]B") || s.endsWith("\x1b]BD")) {
        const k = s.lastIndexOf("\x1b"); BD.esc = s.slice(k) + BD.esc; s = s.slice(0, k);
      }
    }
    text(s, fd);
  };
  BD.flush = () => {
    if (BD.events.length) { post({ type: "ev", list: BD.events }); BD.events = []; BD.size = 0; }
    BD.last = performance.now();
  };
  BD.finish = () => { if (BD.esc) { text(BD.esc, 1); BD.esc = ""; } BD.flush(); };

  /* input */
  BD.readLineSync = () => {
    BD.flush();
    if (BD.inputs.length) return BD.inputs.shift();
    if (BD.mode === "sab" && BD.ctrl) {
      Atomics.store(BD.ctrl, 0, 0);
      post({ type: "need-input" });
      Atomics.wait(BD.ctrl, 0, 0);
      const n = Atomics.load(BD.ctrl, 1);
      return n < 0 ? null : dec.decode(BD.data.slice(0, n));
    }
    BD.needInput = true;
    throw new NeedInput();
  };
  BD.readLineAsync = () => {
    BD.flush();
    if (BD.inputs.length) return Promise.resolve(BD.inputs.shift());
    post({ type: "need-input" });
    return new Promise(r => { BD.waiting = r; });
  };
  BD.sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
  self.addEventListener("message", e => {
    const d = e.data;
    if (d && d.type === "stdin" && BD.waiting) { const w = BD.waiting; BD.waiting = null; w(d.text); }
  });
  BD.isNeedInput = e => BD.needInput || (e && (e.name === "NeedInput" || /BUDDHI_NEEDS_INPUT/.test(String(e && e.message || e))));
  BD.encode = s => enc.encode(s);
  BD.decode = b => dec.decode(b);
})();
