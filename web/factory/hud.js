// The DOM layer above the 3D canvas: title, menu, banners, pick buttons, prompt, subtitle,
// microphone, robot dot, magic gauge, clock, the Story's tray (the mystery letter and the four
// badges), Micro Duck's letter, finale text. Clicks are reported through `onInput`.

import { sealSvg, duckFootSvg } from "./seals.js";
import { BADGE_IDS, badgeSvg, mysteryLetterSvg } from "./badges.js";
import { workshopIcons, carolArt } from "./menu-art.js";

// The picture in the storybook: a capture of the game, the factory house with Micro Duck on the ice.
const STORY_PICTURE = new URL("../assets/story.jpg", import.meta.url).href;

const ARROWS = { ArrowLeft: "←", ArrowDown: "↓", ArrowRight: "→", ArrowUp: "↑" };
// pull back: a hand grabbing, an arrow down (the slingshot of the flight)
const PULL = `<svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2.5a1.5 1.5 0 0 1 3 0V8h.5V3.5a1.5 1.5 0 0 1 3 0V9h.5V5.5a1.5 1.5 0 0 1 3 0v7a5.5 5.5 0 0 1-5.5 5.5h-1A5.5 5.5 0 0 1 7 14.6l-2.6-3.7a1.4 1.4 0 0 1 2.2-1.7L9 11.5z"/><path d="M12 19.2l-2.6-2h1.8V15h1.6v2.2h1.8z" transform="translate(0 2.6)"/></svg>`;
const MIC = `<svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2z"/></svg>`;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

const pop = (node) => node.animate?.([{ transform: "scale(0.85)" }, { transform: "scale(1.1)" }, { transform: "none" }], { duration: 320, easing: "ease-out" });

export function createHud(root, { picks, T, onInput }) {
  const hud = el("div", "f-hud");
  root.append(hud);
  const emit = (input, e) => {
    e?.stopPropagation();
    onInput(input);
  };

  // ---- top: mode banner, count; objective; turn ------------------------------------
  const left = el("div", "f-left");
  const mode = el("div", "f-mode");
  const count = el("div", "f-count");
  mode.hidden = count.hidden = true;
  left.append(mode, count);
  const objective = el("div", "f-objective");
  objective.hidden = true;
  const turn = el("div", "f-turn");
  turn.hidden = true;
  hud.append(left, objective, turn);

  // ---- prompt / Go button ---------------------------------------------------------------------
  const prompt = el("button", "f-prompt");
  prompt.type = "button";
  prompt.hidden = true;
  prompt.addEventListener("click", (e) => emit({ type: "go" }, e));
  hud.append(prompt);

  // ---- picks ------------------------------------------------------------------------------------
  const pickBar = el("div", "f-picks");
  pickBar.hidden = true;
  const buttons = new Map();
  for (const p of picks) {
    const b = el("button", "f-pick");
    b.type = "button";
    b.style.setProperty("--c", p.color);
    b.dataset.pick = p.id;
    const key = p.key ? String(p.key).toUpperCase() : "";
    const arrow = ARROWS[p.arrow] ?? "";
    b.innerHTML = `<span class="f-pick-disc">${sealSvg(p.seal, "#fff")}</span><span class="f-pick-keys">${key ? `<span class="keycap">${esc(key)}</span>` : ""}${arrow ? `<span class="keycap keycap-arrow">${arrow}</span>` : ""}</span>`;
    b.setAttribute("aria-label", p.label ?? p.id);
    b.addEventListener("click", (e) => emit({ type: "pick", id: p.id }, e));
    pickBar.append(b);
    buttons.set(p.id, b);
  }
  hud.append(pickBar);

  // ---- subtitle, microphone, robot dot, gauge -----------------------------------------------------------
  const subtitle = el("div", "f-subtitle");
  subtitle.append(el("p"));
  subtitle.hidden = true;
  const listen = el("div", "f-listen");
  listen.innerHTML = `<i class="listen-ring"></i><i class="listen-ring"></i>${MIC}`;
  listen.hidden = true;
  const robot = el("div", "f-robot");
  const gauge = el("div", "f-gauge");
  gauge.innerHTML = `<div class="f-gauge-fill"></div><div class="f-gauge-star">${sealSvg("star", "#ffd21e")}</div>`;
  gauge.hidden = true;
  const finaleText = el("div", "f-finale");
  finaleText.hidden = true;
  hud.append(subtitle, listen, robot, gauge, finaleText);

  // ---- clock (19 h → midnight) ------------------------------------------------------------------------
  const clock = el("div", "f-clock");
  const ticks = Array.from({ length: 12 }, (_, i) => `<rect x="48" y="${i % 3 ? 9 : 7}" width="4" height="${i % 3 ? 6 : 10}" rx="2" transform="rotate(${i * 30} 50 50)"/>`).join("");
  clock.innerHTML = `<div class="f-clock-face"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="f-clock-disc" cx="50" cy="50" r="46"/><g class="f-clock-ticks">${ticks}</g><g class="f-clock-hand f-clock-min"><rect x="47.5" y="14" width="5" height="40" rx="2.5"/></g><g class="f-clock-hand f-clock-hour"><rect x="46" y="27" width="8" height="27" rx="4"/></g><circle class="f-clock-pin" cx="50" cy="50" r="5"/></svg></div><div class="f-clock-label"></div>`;
  clock.hidden = true;
  const clockHour = clock.querySelector(".f-clock-hour");
  const clockMin = clock.querySelector(".f-clock-min");
  const clockLabel = clock.querySelector(".f-clock-label");
  let clockAt = null;

  // ---- Micro Duck's letter, in a child's wobbly handwriting ----------------------------------------------
  const wish = el("div", "f-wish");
  wish.hidden = true;
  let wishTimer = 0;

  // ---- the Story's tray, under the clock: the mystery letter Micro Duck carries, his four badges ---------
  const tray = el("div", "f-tray");
  tray.hidden = true;
  const trayLetter = el("div", "f-tray-letter");
  trayLetter.innerHTML = mysteryLetterSvg();
  tray.append(trayLetter);
  const slots = new Map();
  for (const id of BADGE_IDS) {
    const b = el("div", "f-badge");
    b.dataset.badge = id;
    b.innerHTML = badgeSvg(id);
    tray.append(b);
    slots.set(id, b);
  }

  hud.append(clock, tray, wish);
  const sparks = new Set();

  // ---- title and menu -------------------------------------------------------------------------------------
  const title = el("div", "f-title");
  title.hidden = true;
  const menu = el("div", "f-menu");
  menu.hidden = true;
  const carols = el("div", "f-menu f-carols");
  carols.hidden = true;
  root.append(menu, carols, title);

  function buildTitle() {
    const name = T("title", "La Fabrique à jouets du Père Noël");
    let k = 0;
    const words = name.split(/\s+/).filter(Boolean);
    const letters = words.map((w) => `<span class="f-word">${[...w].map((ch) => `<span class="f-letter" style="--k:${k++}">${esc(ch)}</span>`).join("")}</span>`).join(" ");
    const flakes = Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 7.3 + 3) % 100}%;--d:${6 + (i % 5)}s;--delay:${(i * 0.7) % 6}s;--s:${0.6 + (i % 3) * 0.3}">${sealSvg(picks[i % picks.length]?.seal ?? "star", picks[i % picks.length]?.color ?? "#fff")}</i>`).join("");
    title.innerHTML = `<div class="f-title-flakes">${flakes}</div><div class="f-title-stage"><h1 class="f-title-name" aria-label="${esc(name)}">${letters}</h1><button type="button" class="f-go f-title-go"><span class="f-go-label">${esc(T("go", "Go"))}</span><span class="keycap">${esc(T("space", "Espace"))}</span></button></div>`;
    title.querySelector(".f-title-go").addEventListener("click", (e) => emit({ type: "go" }, e));
  }
  buildTitle();

  let titleTimer = 0;
  function showTitle(on) {
    clearTimeout(titleTimer);
    if (on) {
      title.classList.remove("is-leaving");
      title.hidden = false;
      root.classList.add("f-title-open");
      return;
    }
    if (title.hidden) return;
    root.classList.remove("f-title-open");
    title.classList.add("is-leaving");
    titleTimer = setTimeout(() => {
      title.hidden = true;
      title.classList.remove("is-leaving");
    }, 380);
  }

  // The menu: the Story is a big open storybook on the left; the episodes hang as baubles
  // from a garland on the right, each with its icon and its name. No number: a click, or a word.
  const BAUBLE = ["#d8343a", "#2e9a55", "#e0a12a", "#3a6fc4", "#9b3fb0"];
  // a long name goes on two lines, cut at the space nearest its middle, so that the tags of a
  // row never meet (German, Spanish and Portuguese names are the longest)
  const tagLines = (label) => {
    const spaces = [...label.matchAll(/ /g)].map((x) => x.index);
    if (label.length <= 11 || !spaces.length) return esc(label);
    const at = spaces.reduce((a, b) => (Math.abs(b - label.length / 2) < Math.abs(a - label.length / 2) ? b : a));
    return `${esc(label.slice(0, at))}<br>${esc(label.slice(at + 1))}`;
  };
  function showMenu(modes) {
    const items = Array.isArray(modes) ? modes : [];
    if (!items.length) {
      menu.hidden = true;
      menu.replaceChildren();
      root.classList.remove("f-menu-open");
      return;
    }
    showTitle(false);
    const keyOf = (m, i) => String(m.key ?? i + 1);
    const choose = (m, i) => (e) => emit({ type: "mode", key: keyOf(m, i) }, e);
    const storyAt = Math.max(0, items.findIndex((m) => m.id === "story"));
    const story = items[storyAt];
    const rest = items.filter((_, i) => i !== storyAt);

    const book = el("button", "f-story");
    book.type = "button";
    const label = String(story.label ?? story.id ?? "");
    const longest = Math.max(4, ...label.split(/\s+/).map((w) => w.length));
    book.style.setProperty("--len", String(longest));
    book.innerHTML = `<span class="f-book"><span class="f-book-page f-book-art"><img src="${STORY_PICTURE}" alt=""></span><span class="f-book-page f-book-text"><span class="f-book-title">${esc(label)}</span>${story.hint ? `<span class="f-book-hint">${esc(story.hint)}</span>` : ""}</span></span><span class="f-book-ribbon"></span>`;
    book.addEventListener("click", choose(story, storyAt));

    const tree = el("div", "f-shops");
    tree.innerHTML = `<svg class="f-shops-garland" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M-4 4 Q50 28 104 4" /><path class="f-needles" d="M-4 4 Q50 28 104 4" /></svg><span class="f-shops-title">${esc(T("episodes", "Un épisode"))}</span>`;
    rest.forEach((m, j) => {
      const i = items.indexOf(m);
      const b = el("button", "f-shop");
      b.type = "button";
      b.style.setProperty("--b", BAUBLE[j % BAUBLE.length]);
      b.style.setProperty("--j", String(j));
      b.style.setProperty("--n", String(rest.length)); // six with the choir: spread them all
      b.classList.add(j % 2 ? "is-low" : "is-high");
      // hang it from the garland: its curve (viewBox 100x20 over (W + 6)u x 8u, from -3u) at this x
      const W = 80, t = (((j + 0.5) * W) / rest.length / ((W + 6) / 100) + 3 / ((W + 6) / 100) + 4) / 108;
      b.style.setProperty("--top", String(((4 + 48 * t * (1 - t)) * 0.4 - 0.5).toFixed(2)));
      b.innerHTML = `<span class="f-shop-string"></span><span class="f-shop-ball"><span class="f-shop-cap"></span>${workshopIcons[m.id] ?? ""}</span><span class="f-shop-tag"><span class="f-shop-name">${tagLines(String(m.label ?? m.id ?? ""))}</span></span>`;
      b.addEventListener("click", choose(m, i));
      tree.append(b);
    });

    const inner = el("div", "f-menu-inner");
    inner.append(book, tree);
    menu.replaceChildren(inner);
    menu.hidden = false;
    root.classList.add("f-menu-open");
  }

  // The concert's page (choir): the choir's name, one card per carol with its picture and its name,
  // the lit one raised (Go sings it: Space under its name), and the way back to the menu (Escape).
  // `page`: { title, cards: [{ key, id, label }], at } or null.
  const carolCards = new Map();
  function showCarols(page) {
    const cards = Array.isArray(page?.cards) ? page.cards : [];
    if (!cards.length) {
      carols.hidden = true;
      carols.replaceChildren();
      carolCards.clear();
      if (menu.hidden) root.classList.remove("f-menu-open");
      return;
    }
    const at = Math.max(0, Math.min(cards.length - 1, Math.floor(Number(page.at) || 0)));
    const same = carolCards.size === cards.length && cards.every((c) => carolCards.has(c.id));
    if (!same) {
      showTitle(false);
      carolCards.clear();
      const inner = el("div", "f-menu-inner");
      const back = el("button", "f-carols-back");
      back.type = "button";
      back.setAttribute("aria-label", T("escape", "Échap"));
      back.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="keycap">${esc(T("escape", "Échap"))}</span>`;
      back.addEventListener("click", (e) => emit({ type: "menu" }, e));
      const head = el("div", "f-carols-title", String(page.title ?? ""));
      head.innerHTML = `${workshopIcons.choir ?? ""}<span>${esc(page.title ?? "")}</span>`;
      const row = el("div", "f-carols-row");
      row.style.setProperty("--n", String(cards.length));
      cards.forEach((c, j) => {
        const art = carolArt[c.id] ?? { color: BAUBLE[j % BAUBLE.length], svg: workshopIcons.choir ?? "" };
        const b = el("button", "f-carol");
        b.type = "button";
        b.style.setProperty("--b", art.color);
        b.style.setProperty("--j", String(j));
        b.innerHTML = `<span class="f-carol-ball"><span class="f-shop-cap"></span>${art.svg}</span><span class="f-carol-name">${esc(c.label ?? c.id)}</span><span class="keycap">${esc(T("space", "Espace"))}</span>`;
        b.addEventListener("click", (e) => emit({ type: "mode", key: String(c.key ?? j + 1), id: c.id }, e));
        row.append(b);
        carolCards.set(c.id, b);
      });
      inner.append(back, head, row);
      carols.replaceChildren(inner);
      carols.hidden = false;
      root.classList.add("f-menu-open");
    }
    cards.forEach((c, j) => carolCards.get(c.id)?.classList.toggle("is-lit", j === at));
  }

  function setMode(m) {
    const label = m && (m.label ?? m.id);
    mode.hidden = !label;
    mode.textContent = label ? String(label) : "";
    if (label) pop(mode);
  }

  let offered = new Set();
  function setPicks(ids) {
    const list = Array.isArray(ids) ? ids.map(String) : [];
    offered = new Set(list);
    for (const [id, b] of buttons) b.hidden = !offered.has(id);
    pickBar.hidden = !list.length;
    pickBar.style.setProperty("--n", String(list.length || 1));
  }

  const flashTimers = new Map();
  function flashPick(id, kind) {
    const b = buttons.get(id);
    if (!b) return;
    clearTimeout(flashTimers.get(id));
    b.classList.remove("is-hint", "is-ok", "is-bad");
    void b.offsetWidth;
    const k = ["hint", "ok", "bad"].includes(kind) ? kind : "hint";
    b.classList.add(`is-${k}`);
    flashTimers.set(id, setTimeout(() => b.classList.remove(`is-${k}`), k === "hint" ? 3200 : 700));
  }

  const colorOf = (id) => picks.find((p) => p.id === id)?.color ?? "#999";
  const sealOf = (id) => picks.find((p) => p.id === id)?.seal ?? "star";
  function setObjective(obj) {
    const steps = Array.isArray(obj?.steps) ? obj.steps : [];
    if (!obj || !steps.length) {
      objective.hidden = true;
      objective.replaceChildren();
      return;
    }
    const done = Math.max(0, Math.min(steps.length, Math.floor(Number(obj.done) || 0)));
    const hidden = !!obj.hidden;
    objective.style.setProperty("--n", String(steps.length));
    objective.replaceChildren(
      ...steps.map((id, i) => {
        const pill = el("span", "f-pill");
        pill.style.setProperty("--c", colorOf(id));
        if (i < done) {
          pill.classList.add("is-done");
          pill.innerHTML = sealSvg(sealOf(id), "#fff");
        } else if (hidden) {
          pill.classList.add("is-hidden");
          pill.textContent = "?";
        } else pill.innerHTML = sealSvg(sealOf(id), "#fff");
        if (i === done) pill.classList.add("is-next");
        return pill;
      }),
    );
    objective.hidden = false;
  }

  // `text`: another label for the button (by voice, the magic word to say for Go); the key stays.
  function setPrompt(kind, text) {
    const k = ["go", "next", "mash", "talk", "pull"].includes(kind) ? kind : null;
    prompt.hidden = !k;
    prompt.dataset.kind = k ?? "";
    if (!k) return prompt.replaceChildren();
    const label = typeof text === "string" && text.trim() ? text
      : k === "go" ? T("go", "Go") : k === "next" ? T("next", "Encore") : k === "mash" ? T("mash", "Tape vite") : k === "pull" ? T("pull", "Tire") : T("talk", "Parle");
    const key = k === "talk" ? "P" : T("space", "Espace");
    prompt.innerHTML = `<span class="f-go-label">${k === "talk" ? MIC : k === "pull" ? PULL : ""}${esc(label)}</span><span class="keycap">${esc(key)}</span>`;
    prompt.classList.add("f-go");
  }

  function setCount(c) {
    const n = Number(c?.n), total = Number(c?.total);
    if (!c || !Number.isFinite(n)) {
      count.hidden = true;
      return;
    }
    const text = Number.isFinite(total) ? `${n} / ${total}` : String(n);
    const changed = count.textContent !== text;
    count.textContent = text;
    count.hidden = false;
    if (changed) pop(count);
  }

  function setTurn(n, name) {
    const v = n == null ? null : Math.floor(Number(n));
    if (!Number.isFinite(v) && !(typeof name === "string" && name.trim())) {
      turn.hidden = true;
      return;
    }
    const label = typeof name === "string" && name.trim() ? name.trim() : `${T("player", "Lutin")} ${v}`;
    const changed = turn.textContent !== label || turn.hidden;
    turn.textContent = label;
    turn.hidden = false;
    if (changed) pop(turn);
  }

  function setSubtitle(text) {
    const t = text == null ? "" : String(text).trim();
    subtitle.hidden = !t;
    subtitle.firstElementChild.textContent = t;
    subtitle.classList.toggle("is-long", t.length > 90);
  }

  function setListening(on, kind) {
    listen.hidden = !on;
    listen.classList.toggle("f-listen--voice", Boolean(on) && kind === "voice");
  }

  function setRobotStatus(s) {
    robot.dataset.status = s === "live" || s === "mock" ? s : "";
  }

  function setGauge(r) {
    if (r == null) {
      gauge.hidden = true;
      return;
    }
    gauge.hidden = false;
    const k = Math.max(0, Math.min(1, Number(r) || 0));
    gauge.style.setProperty("--k", k.toFixed(3));
    gauge.classList.toggle("is-full", k >= 1);
  }

  function showFinale(text) {
    if (!text) {
      if (finaleText.hidden) return;
      finaleText.classList.add("is-leaving");
      setTimeout(() => {
        finaleText.hidden = true;
        finaleText.classList.remove("is-leaving");
      }, 600);
      return;
    }
    let k = 0;
    finaleText.innerHTML = String(text)
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => `<span class="f-word">${[...w].map((ch) => `<span class="f-letter" style="--k:${k++}">${esc(ch)}</span>`).join("")}</span>`)
      .join(" ");
    finaleText.classList.remove("is-leaving");
    finaleText.hidden = false;
  }

  // hour 19 … 24 (24 = midnight), or null to hide
  function setClock(h) {
    clearTimeout(clock._ring);
    if (h == null || !Number.isFinite(Number(h))) {
      fadeOut(clock);
      clockAt = null;
      return;
    }
    const hour = Math.max(0, Math.min(24, Math.round(Number(h))));
    const first = clock.hidden || clockAt == null;
    fadeIn(clock);
    // the hands only go forwards: the hour hand to its number, the minute hand one full turn per hour
    if (first) {
      clockHour.style.transition = clockMin.style.transition = "none";
      void clock.offsetWidth;
    }
    clockHour.style.transform = `rotate(${hour * 30}deg)`;
    clockMin.style.transform = `rotate(${hour * 360}deg)`;
    if (first) requestAnimationFrame(() => (clockHour.style.transition = clockMin.style.transition = ""));
    const midnight = hour === 24 || hour === 0;
    clockLabel.textContent = midnight ? T("midnight", "Minuit") : `${hour} h`;
    clock.classList.toggle("is-midnight", midnight);
    if (!first && hour !== clockAt) pop(clock);
    clockAt = hour;
  }

  function setLetter(text) {
    clearTimeout(wishTimer);
    if (text == null || text === "") {
      if (wish.hidden) return;
      wish.classList.add("is-leaving");
      wishTimer = setTimeout(() => {
        wish.hidden = true;
        wish.classList.remove("is-leaving");
      }, 450);
      return;
    }
    // a steady wobble per letter (the same text always looks the same), like a child's hand
    let k = 0;
    const wob = (n, a) => (Math.sin(n * 12.9898 + a * 78.233) * 43758.5453) % 1;
    const lines = String(text).split(/\r?\n/).map((line, li) => {
      const chars = [...line].map((ch) => {
        k++;
        const r = (wob(k, 1) * 9).toFixed(1), y = (wob(k, 2) * 0.15).toFixed(3), sz = (1 + wob(k, 3) * 0.08).toFixed(3);
        return `<span style="--r:${r}deg;--y:${y}em;--s:${sz}">${ch === " " ? "&nbsp;" : esc(ch)}</span>`;
      });
      return `<p class="f-wish-line" style="--tilt:${(wob(li, 4) * 1.6).toFixed(2)}deg;--in:${Math.abs(wob(li, 5) * 0.6).toFixed(2)}em">${chars.join("") || "&nbsp;"}</p>`;
    });
    wish.innerHTML = `<div class="f-wish-paper"><div class="f-wish-text">${lines.join("")}</div><div class="f-wish-seal">${duckFootSvg("#ffd0a0")}</div></div>`;
    wish.classList.remove("is-leaving");
    wish.hidden = false;
  }

  // The clock and the tray fade out instead of going at once
  function fadeOut(node, then = null) {
    clearTimeout(node._fade);
    if (node.hidden) return then?.();
    node.classList.add("is-leaving");
    node._fade = setTimeout(() => {
      node.hidden = true;
      node.classList.remove("is-leaving");
      then?.();
    }, 450);
  }
  function fadeIn(node) {
    clearTimeout(node._fade);
    node.classList.remove("is-leaving");
    node.hidden = false;
  }

  // The Story's tray: `{ letter, badges: [ids] }`, or null to hide it. It stays through reset(), as the clock.
  function setStory(state) {
    if (!state || typeof state !== "object") {
      fadeOut(tray, () => {
        trayLetter.classList.remove("is-on");
        for (const b of slots.values()) b.classList.remove("is-on", "is-lit");
      });
      return;
    }
    const earned = new Set(Array.isArray(state.badges) ? state.badges.map(String) : []);
    fadeIn(tray);
    if (trayLetter.classList.toggle("is-on", Boolean(state.letter)) && state.letter) pop(trayLetter);
    for (const [id, b] of slots) {
      const was = b.classList.contains("is-on");
      b.classList.toggle("is-on", earned.has(id));
      if (!was && earned.has(id)) pop(b);
    }
  }
  /** The centre of a badge's place on the tray, in pixels of the factory root; null when hidden. */
  function badgeAt(id) {
    const b = slots.get(String(id));
    if (!b || tray.hidden) return null;
    const r = b.getBoundingClientRect(), rootBox = root.getBoundingClientRect();
    return { x: r.left + r.width / 2 - rootBox.left, y: r.top + r.height / 2 - rootBox.top, size: r.width };
  }
  /** A badge of the tray lights up for a moment (the take-off, Santa's count). */
  function lightBadge(id) {
    const b = slots.get(String(id));
    if (!b) return;
    b.classList.remove("is-lit");
    void b.offsetWidth;
    b.classList.add("is-lit");
  }
  /**
   * A badge is given: it pops up big at `from` (the host), hops to `via` (Micro Duck), then flies to
   * its place on the tray, which lights. Points are pixels in the factory root. Resolves at the end.
   */
  function awardBadge(id, from, via) {
    const key = String(id);
    const slot = slots.get(key);
    if (!slot) return Promise.resolve();
    fadeIn(tray);
    const to = badgeAt(key);
    const rootBox = root.getBoundingClientRect();
    const u = Math.min(rootBox.height / 100, (rootBox.width * 0.5625) / 100);
    const big = u * 17;
    const a = from ?? { x: rootBox.width / 2, y: rootBox.height * 0.4 };
    const b = via ?? a;
    const fly = el("div", "f-badge-fly");
    fly.innerHTML = `<i class="f-badge-rays"></i>${badgeSvg(key)}`;
    fly.style.width = fly.style.height = `${big}px`;
    hud.append(fly);
    sparks.add(fly);
    const at = (p, k, rot = 0) => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${k}) rotate(${rot}deg)`;
    const small = to ? to.size / big : 0.4;
    const end = to ?? b;
    const frames = [
      { transform: at(a, 0.05, -40), offset: 0 },
      { transform: at(a, 1.15, 6), offset: 0.14 },
      { transform: at(a, 1, 0), offset: 0.2 },
      { transform: at(a, 1, 0), offset: 0.42 },
      { transform: at({ x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - u * 9 }, 0.9, 180), offset: 0.52 },
      { transform: at(b, 0.75, 360), offset: 0.62 },
      { transform: at(b, 0.75, 360), offset: 0.76 },
      { transform: at({ x: (b.x + end.x) / 2, y: Math.min(b.y, end.y) - u * 6 }, 0.6, 540), offset: 0.88 },
      { transform: at(end, small, 720), offset: 1 },
    ];
    const ms = 3000;
    return new Promise((resolve) => {
      const done = () => {
        if (!sparks.has(fly)) return resolve();
        fly.remove();
        sparks.delete(fly);
        slot.classList.add("is-on");
        pop(slot);
        lightBadge(key);
        resolve();
      };
      const anim = fly.animate?.(frames, { duration: ms, easing: "ease-in-out", fill: "forwards" });
      if (!anim) fly.style.transform = frames.at(-1).transform;
      setTimeout(() => fly.classList.add("is-flying"), ms * 0.42);
      setTimeout(done, ms);
    });
  }

  // a spark flies from (x, y) (pixels in the factory root) into the magic gauge, or to the point
  // `to`; resolves on arrival
  function spark(x, y, ms = 900, to = null) {
    const rootBox = root.getBoundingClientRect();
    let tx, ty;
    if (to) {
      tx = to.x;
      ty = to.y;
    } else if (!gauge.hidden) {
      const g = gauge.querySelector(".f-gauge-star").getBoundingClientRect();
      tx = g.left + g.width / 2 - rootBox.left;
      ty = g.top + g.height / 2 - rootBox.top;
    } else {
      const u = Math.min(rootBox.height / 100, (rootBox.width * 0.5625) / 100);
      tx = u * 7.25;
      ty = rootBox.height / 2 - u * 23;
    }
    const s = el("div", "f-spark");
    s.innerHTML = sealSvg("star", "#fff6c8");
    hud.append(s);
    sparks.add(s);
    const mx = (x + tx) / 2, my = Math.min(y, ty) - rootBox.height * 0.18;
    const at = (t) => {
      const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      return [a * x + b * mx + c * tx, a * y + b * my + c * ty];
    };
    const frames = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, [px, py] = at(t);
      return { transform: `translate(${px}px, ${py}px) translate(-50%, -50%) scale(${0.6 + Math.sin(t * Math.PI) * 0.7}) rotate(${t * 540}deg)`, opacity: t < 0.95 ? 1 : 0.6 };
    });
    // a few crumbs of light along the way
    for (let i = 1; i <= 5; i++) {
      const [px, py] = at(i / 6);
      const c = el("div", "f-spark-crumb");
      c.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`;
      c.style.animationDelay = `${(i / 6) * ms}ms`;
      hud.append(c);
      sparks.add(c);
      setTimeout(() => (c.remove(), sparks.delete(c)), ms + 900);
    }
    return new Promise((resolve) => {
      const done = () => {
        if (!sparks.has(s)) return resolve();
        s.remove();
        sparks.delete(s);
        if (!to) {
          gauge.classList.remove("is-zap");
          void gauge.offsetWidth;
          gauge.classList.add("is-zap");
        }
        resolve();
      };
      const anim = s.animate?.(frames, { duration: ms, easing: "cubic-bezier(.4,.1,.6,1)", fill: "forwards" });
      setTimeout(done, ms);
      if (!anim) s.style.transform = frames[8].transform;
    });
  }

  function reset() {
    setLetter(null);
    for (const s of sparks) s.remove();
    sparks.clear();
    setPicks(null);
    setObjective(null);
    setPrompt(null);
    setCount(null);
    setGauge(null);
    for (const b of buttons.values()) b.classList.remove("is-hint", "is-ok", "is-bad");
  }

  return {
    showTitle, showMenu, showCarols, setMode, setPicks, flashPick, setObjective, setPrompt, setCount, setTurn,
    setSubtitle, setListening, setRobotStatus, setGauge, showFinale, setClock, setLetter, spark, reset,
    setStory, badgeAt, lightBadge, awardBadge,
    get offered() {
      return offered;
    },
    element: hud,
  };
}
