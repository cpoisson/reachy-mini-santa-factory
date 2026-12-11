// Injected into the page before any of its scripts (CDP Page.addScriptToEvaluateOnNewDocument).
// Replaces the page's clocks with a virtual one, so a capture is the same on every run and does
// not depend on how fast headless Chrome draws: performance.now, Date.now, requestAnimationFrame,
// setTimeout / setInterval, and CSS animations and transitions all follow `__clock.advance(ms)`.
// Also silences WebAudio: the page never makes a sound, whatever it asks for.
(() => {
  const realTimeout = window.setTimeout.bind(window);
  const realNow = performance.now.bind(performance);
  const dateBase = Date.now();
  let now = 0; // virtual milliseconds
  let seq = 0;
  const timers = new Map(); // id -> { at, fn, args, every }
  let frames = []; // pending requestAnimationFrame callbacks
  const seen = new WeakMap(); // CSS animation -> virtual time it was first seen

  performance.now = () => now;
  Date.now = () => dateBase + now;
  window.requestAnimationFrame = (fn) => (frames.push({ id: ++seq, fn }), seq);
  window.cancelAnimationFrame = (id) => (frames = frames.filter((f) => f.id !== id));
  window.setTimeout = (fn, ms = 0, ...args) => (timers.set(++seq, { at: now + Math.max(0, +ms || 0), fn, args }), seq);
  window.setInterval = (fn, ms = 0, ...args) => (timers.set(++seq, { at: now + Math.max(1, +ms || 0), fn, args, every: Math.max(1, +ms || 0) }), seq);
  window.clearTimeout = window.clearInterval = (id) => timers.delete(id);

  // No sound at all: an AudioContext that never reaches the speakers.
  for (const name of ["AudioContext", "webkitAudioContext"]) {
    if (window[name]) window[name] = class extends OfflineAudioContext { constructor() { super(2, 44100, 44100); } resume() { return Promise.resolve(); } };
  }
  HTMLMediaElement.prototype.play = function () { this.muted = true; return Promise.resolve(); };

  const flush = () => new Promise((r) => realTimeout(r, 0));

  function syncCss() {
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) {
        seen.set(a, now);
        a.pause();
      }
      const t = now - seen.get(a);
      a.currentTime = t;
    }
  }

  async function runTimers(until) {
    for (;;) {
      let next = null;
      for (const [id, t] of timers) if (t.at <= until && (!next || t.at < next[1].at)) next = [id, t];
      if (!next) return;
      const [id, t] = next;
      if (t.every) t.at += t.every;
      else timers.delete(id);
      try {
        typeof t.fn === "function" ? t.fn(...t.args) : (0, eval)(String(t.fn));
      } catch (e) {
        console.warn("[clock] timer", e);
      }
      await flush();
    }
  }

  window.__clock = {
    get now() {
      return now;
    },
    realNow,
    // Advances virtual time by `ms` in steps of `step` ms, one animation frame per step.
    async advance(ms, step = 1000 / 30) {
      const end = now + ms;
      while (now < end - 1e-6) {
        const to = Math.min(end, now + step);
        await runTimers(to);
        now = to;
        const due = frames;
        frames = [];
        for (const f of due) {
          try {
            f.fn(now);
          } catch (e) {
            console.warn("[clock] frame", e);
          }
        }
        await flush();
        syncCss();
      }
    },
  };
})();
