// The DOM layer above the 3D canvas: title, menu, banners, pick buttons, prompt, subtitle,
// microphone, robot dot, magic gauge, finale text. Clicks are reported through `onInput`.

import { sealSvg } from "./seals.js";

const ARROWS = { ArrowLeft: "←", ArrowDown: "↓", ArrowRight: "→", ArrowUp: "↑" };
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

  // ---- top: mode banner, count, record; objective; turn ------------------------------------
  const left = el("div", "f-left");
  const mode = el("div", "f-mode");
  const count = el("div", "f-count");
  const record = el("div", "f-record");
  mode.hidden = count.hidden = record.hidden = true;
  left.append(mode, count, record);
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

  // ---- title and menu -------------------------------------------------------------------------------------
  const title = el("div", "f-title");
  title.hidden = true;
  const menu = el("div", "f-menu");
  menu.hidden = true;
  root.append(menu, title);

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

  function showMenu(modes) {
    const items = Array.isArray(modes) ? modes : [];
    if (!items.length) {
      menu.hidden = true;
      menu.replaceChildren();
      root.classList.remove("f-menu-open");
      return;
    }
    showTitle(false);
    const head = el("h1", "f-menu-title", T("title", ""));
    const cards = el("div", "f-menu-cards");
    cards.style.setProperty("--count", String(items.length));
    const colors = picks.map((p) => p.color);
    items.forEach((m, i) => {
      const card = el("button", "f-menu-card");
      card.type = "button";
      card.style.setProperty("--c", colors[i % colors.length] ?? "#ffd21e");
      card.style.setProperty("--i", String(i));
      card.append(el("span", "keycap", String(m.key ?? i + 1)), el("span", "f-menu-label", String(m.label ?? m.id ?? "")));
      if (m.hint) card.append(el("span", "f-menu-hint", String(m.hint)));
      card.addEventListener("click", (e) => emit({ type: "mode", key: String(m.key ?? i + 1) }, e));
      cards.append(card);
    });
    const inner = el("div", "f-menu-inner");
    inner.append(head, cards);
    menu.replaceChildren(inner);
    menu.hidden = false;
    root.classList.add("f-menu-open");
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

  function setPrompt(kind) {
    const k = ["go", "next", "mash", "talk"].includes(kind) ? kind : null;
    prompt.hidden = !k;
    prompt.dataset.kind = k ?? "";
    if (!k) return prompt.replaceChildren();
    const label = k === "go" ? T("go", "Go") : k === "next" ? T("next", "Encore") : k === "mash" ? T("mash", "Tape vite") : T("talk", "Parle");
    const key = k === "talk" ? "P" : T("space", "Espace");
    prompt.innerHTML = `<span class="f-go-label">${k === "talk" ? MIC : ""}${esc(label)}</span><span class="keycap">${esc(key)}</span>`;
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

  function setRecord(n) {
    const v = n == null ? null : Math.floor(Number(n));
    if (!Number.isFinite(v)) {
      record.hidden = true;
      return;
    }
    record.innerHTML = `${esc(T("record", "Record"))} <b>${v}</b>`;
    record.hidden = false;
    pop(record);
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

  function reset() {
    setPicks(null);
    setObjective(null);
    setPrompt(null);
    setCount(null);
    setRecord(null);
    setGauge(null);
    for (const b of buttons.values()) b.classList.remove("is-hint", "is-ok", "is-bad");
  }

  return {
    showTitle, showMenu, setMode, setPicks, flashPick, setObjective, setPrompt, setCount, setRecord, setTurn,
    setSubtitle, setListening, setRobotStatus, setGauge, showFinale, reset,
    get offered() {
      return offered;
    },
    element: hud,
  };
}
