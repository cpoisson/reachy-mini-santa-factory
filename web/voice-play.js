// Voice play (docs/specs/contract.md, « Jeu à la voix »): the child speaks to the guide, whose
// tools (game_pick, game_go, game_menu, in the Reachy Mini app) reach the page as
// `game.action` notifications; the space bar and Escape still work. No DOM here, so all of it is tested with a fake RPC:
//  - createInputQueue: the one path of every input to the engine, keys and voice actions alike;
//  - actionToInput: a game.action as an engine input (pickOf: the pick a child named, by colour, seal,
//    place, or the name of what it shows now: shownNames);
//  - voiceDetail: what the guide must ask the children to say, in phrases long enough for the robot to hear;
//  - createMicPolicy: when the robot's microphone is open.


/** How long the app may leave the microphone open in voice play (game.voice max_open_seconds). */
export const VOICE_MIC_OPEN_SECONDS = 120;
/** The app does not extend the limit when the microphone is unmuted again: before it, mute then unmute. */
export const MIC_REARM_MS = (VOICE_MIC_OPEN_SECONDS - 20) * 1000;
/** The `p` key opens the microphone for this long at most, in both ways of playing; then release and press again. */
export const HOLD_MAX_MS = 30000;

/**
 * The inputs of the engine (its `io.nextInput`). A key is handed to the wait in progress, whatever it
 * is, and dropped when nobody waits (children mash keys during speech and animations); Escape is
 * kept for the next wait. A voice action is first judged by the wait's `verdict` (web/engine/context.js)
 * and handed over only when it is "ok". The first input ends the wait, so a key and a voice action
 * never both act on the same wait. `onWaiting(on)`: the engine starts or stops waiting for a child.
 *
 * A wait with `voice: false` (a scene played with the keyboard and the mouse only) takes keys and
 * clicks as any other, refuses every voice action ("not_now") and does not count as waiting for
 * `onWaiting`: the microphone stays closed and no listening sign is shown.
 *
 * Someone is playing, even when nothing is handed over (a refused voice action, a key dropped during
 * a line, `stir()`): the wait in progress starts its silence again, and the engine's next drain gets
 * one `{ type: "stir" }`, so that it counts no idle reminder for that time (it goes back to the
 * title screen after three reminders in a row with no input of any kind).
 */
export function createInputQueue({ onWaiting = () => {} } = {}) {
  let waiter = null; // { verdict, deliver, restart }
  let pendingMenu = false;
  let stirred = false;

  // `onWaiting` follows the waits a child may answer by voice: a wait of a scene played without
  // the voice (`voice: false`) keeps the microphone closed.
  const byVoice = (w) => Boolean(w) && w.voice !== false;
  const setWaiter = (next) => {
    const was = byVoice(waiter);
    waiter = next;
    if (was !== byVoice(next)) onWaiting(byVoice(next));
  };
  const take = (input) => {
    const { deliver } = waiter;
    setWaiter(null);
    deliver(input);
  };
  const stir = () => {
    stirred = true;
    waiter?.restart();
  };

  return {
    get waiting() {
      return Boolean(waiter);
    },

    /** A key. Returns true when a wait took it; false when dropped (a menu request is kept). */
    press(input) {
      if (waiter) {
        take(input);
        return true;
      }
      if (input?.type === 'menu') pendingMenu = true;
      else stir();
      return false;
    },

    /** Someone did something that is no input of the game (another key, `p`, a click beside): see above. */
    stir,

    /** A voice action: "ok" when the wait in progress took it, else the refusal, and nothing happens. */
    offer(input) {
      if (!input || !waiter || waiter.voice === false) {
        stir();
        return input ? 'not_now' : 'unknown';
      }
      let verdict = 'ok';
      if (typeof waiter.verdict === 'function') {
        try {
          verdict = waiter.verdict(input);
        } catch {
          verdict = 'not_now';
        }
      }
      if (verdict !== 'ok') {
        stir();
        return typeof verdict === 'string' && verdict ? verdict : 'not_now';
      }
      take(input);
      return 'ok';
    },

    nextInput({ timeoutMs, verdict, voice = true } = {}) {
      if (pendingMenu) {
        pendingMenu = false;
        return Promise.resolve({ type: 'menu' });
      }
      // The engine drains with timeoutMs 0 before each real wait: no input is ever buffered here,
      // only the fact that someone played meanwhile.
      if (timeoutMs === 0) {
        const was = stirred;
        stirred = false;
        return Promise.resolve(was ? { type: 'stir' } : null);
      }
      return new Promise((resolve) => {
        let timer = null;
        const arm = () => {
          if (timeoutMs == null) return;
          clearTimeout(timer);
          timer = setTimeout(() => {
            if (waiter === mine) setWaiter(null);
            resolve(null);
          }, timeoutMs);
        };
        const mine = {
          verdict,
          voice,
          deliver: (input) => {
            clearTimeout(timer);
            resolve(input);
          },
          restart: arm,
        };
        arm();
        setWaiter(mine);
      });
    },
  };
}

/** Lower case, no accents, words of letters and digits with one space between: « À gauche ! » → "a gauche". */
const plainWords = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * The pick a child named, or null. `said` is a pick id or words: the pick's `spoken`, `label` or one
 * of its `words` in the language pack (its colour, its seal, its place: left, middle, right), whole
 * words, accents and case ignored, anywhere in what was said: « à gauche », « le sac du milieu »,
 * « celui de droite ». When several picks are named, the first one said. `picks`: pick ids, or the
 * picks of the content (`{ id, spoken, label, words }`). A place names the place on screen when the
 * child answers (in the mail game, the place a sack stands on, whichever sack it is). A word that
 * names two picks (two toys shown with the same name) names none: it is ambiguous.
 */
export function pickOf(said, picks = []) {
  const heard = ` ${plainWords(said)} `;
  if (!heard.trim()) return null;
  const owners = new Map(); // plain words → the picks they name
  for (const entry of picks) {
    const pick = typeof entry === 'string' ? { id: entry } : entry;
    if (!pick || typeof pick.id !== 'string') continue;
    if (said === pick.id) return pick.id;
    const names = [pick.id, pick.spoken, pick.label, ...(Array.isArray(pick.words) ? pick.words : [])];
    for (const name of names) {
      const words = plainWords(name);
      if (!words) continue;
      if (!owners.has(words)) owners.set(words, new Set());
      owners.get(words).add(pick.id);
    }
  }
  let best = null;
  for (const [words, ids] of owners) {
    if (ids.size !== 1) continue; // ambiguous
    const at = heard.indexOf(` ${words} `);
    if (at < 0) continue;
    if (!best || at < best.at || (at === best.at && words.length > best.length)) best = { id: [...ids][0], at, length: words.length };
  }
  return best?.id ?? null;
}

/**
 * The names a child may say for what is shown on each pick right now (the machine's three gears):
 * `{ [pickId]: [words] }`, or null when nothing nameable is shown. `shown`: `{ [pickId]: id }`
 * (e.g. `{ red: "big", green: "small", yellow: "medium" }`); `toyWords`: the pack's words by id,
 * `{ [id]: [words] }` (`gearWords`: « le grand », « grand », « gros »…).
 */
export function shownNames(shown, toyWords = {}) {
  if (!shown || typeof shown !== 'object') return null;
  const names = {};
  for (const [pickId, partId] of Object.entries(shown)) {
    const words = Array.isArray(toyWords?.[partId]) ? toyWords[partId].filter((w) => typeof w === 'string' && w.trim()) : [];
    if (words.length) names[pickId] = words;
  }
  return Object.keys(names).length ? names : null;
}

/** The picks with the names of what each one shows now (`names`: shownNames) added to their words. */
export function withShown(picks = [], names = null) {
  if (!names) return picks;
  return picks.map((entry) => {
    const pick = typeof entry === 'string' ? { id: entry } : entry;
    const extra = names[pick?.id];
    return extra ? { ...pick, words: [...(Array.isArray(pick.words) ? pick.words : []), ...extra] } : entry;
  });
}

/** The plain names of each carol (`carols`: the pack's, { [id]: { label, words? } }): its id, its label, its other names. */
function carolNames(carols = {}) {
  return Object.entries(carols ?? {}).map(([id, carol]) => {
    const names = [id, carol?.label, ...(Array.isArray(carol?.words) ? carol.words : [])].map(plainWords).filter(Boolean);
    return [id, [...new Set(names)]];
  });
}

/** A name as it sounds, roughly: one word, no h, no doubled letter, no plural s (« Jingle Bells » → "jinglebel"). */
const loose = (words) =>
  words
    .split(' ')
    .map((w) => (w.length > 3 ? w.replace(/s$/, '') : w))
    .join('')
    .replace(/h/g, '')
    .replace(/(.)\1+/g, '$1');

/** Edit distance between two short strings. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** How a name sounds like what was said, 0..1: the best window of as many words in what was said. */
function likeness(said, name) {
  const words = said.split(' ');
  const n = name.split(' ').length;
  const target = loose(name);
  let best = 0;
  for (let size = Math.max(1, n - 1); size <= n + 1; size++) {
    for (let at = 0; at + size <= Math.max(size, words.length); at++) {
      const heard = loose(words.slice(at, at + size).join(' '));
      if (!heard) continue;
      best = Math.max(best, 1 - distance(heard, target) / Math.max(heard.length, target.length));
    }
  }
  return best;
}

/** At least this like a carol's name, and clearly more than any other carol, a name said roughly names it. */
const LIKE_ENOUGH = 0.72;
const LIKE_MARGIN = 0.1;

/**
 * The carol of the concert a child named, or null. `words`: its id, its name (`label`) or one of its
 * other names (`words`: « Vive le vent » for Jingle Bells, « Mon beau sapin »), whole, within a
 * longer phrase (« je veux Jingle Bells »), or in part (« les anges » for the whole title, never a
 * lone short word: "the", "o"); else a name said roughly (« jingueul bell », as a French child says
 * an English title), when it sounds clearly more like one carol than the others. A word of two carols
 * names none. `carols`: the pack's, { [id]: { label, words? } }; `rough: false`: no name said roughly.
 */
export function carolOf(words, carols = {}, { rough = true } = {}) {
  const said = plainWords(words);
  if (!said) return null;
  const all = carolNames(carols);
  for (const [id, names] of all) if (names.includes(said)) return id;
  // a name within what was said: the first one said, the longest at the same place
  const owners = new Map();
  for (const [id, names] of all) for (const name of names) owners.set(name, (owners.get(name) ?? new Set()).add(id));
  let best = null;
  for (const [name, ids] of owners) {
    if (ids.size !== 1 || name.replace(/ /g, '').length < 5) continue;
    const at = ` ${said} `.indexOf(` ${name} `);
    if (at >= 0 && (!best || at < best.at || (at === best.at && name.length > best.length))) best = { id: [...ids][0], at, length: name.length };
  }
  if (best) return best.id;
  if (said.replace(/ /g, '').length < 5) return null;
  // what was said is part of one carol's name
  const part = all.filter(([, names]) => names.some((name) => ` ${name} `.includes(` ${said} `)));
  if (part.length === 1) return part[0][0];
  if (part.length > 1 || !rough) return null;
  // a name said roughly
  const scores = all.map(([id, names]) => [id, Math.max(0, ...names.filter((n) => loose(n).length >= 5).map((n) => likeness(said, n)))]);
  scores.sort((a, b) => b[1] - a[1]);
  const [first, second] = scores;
  return first && first[1] >= LIKE_ENOUGH && first[1] - (second?.[1] ?? 0) >= LIKE_MARGIN ? first[0] : null;
}

/**
 * The carol a pick names on the page of carols, or null: the one whose names say one of the pick's
 * words (its seal: « Mon beau sapin », « O Christmas Tree » for the tree), when only one does. The
 * app turns such a name into that pick before the page hears it.
 */
export function carolOfPick(pickId, carols = {}, picks = []) {
  const found = carolNames(carols).filter(([, names]) => names.some((name) => pickOf(name, picks) === pickId));
  return found.length === 1 ? found[0][0] : null;
}

/**
 * A game.action ({ type: "pick", id } | { type: "go" } | { type: "mode", id } | { type: "menu" }) as
 * an engine input, exactly the one its key gives; null when it names no pick or game of the factory.
 * A pick's `id` is a pick id, or words that name one (see pickOf: a colour, a seal, a place, or the
 * name of what a pick shows now, `shown`: shownNames). A mode's `id` may also be a carol of the
 * concert, by its id or its name (`carols`: the pack's, { [id]: { label, words? } }): its card.
 * On the page of carols (`onCarols`), a pick's words may name a carol too (game_pick { name }: the
 * child's words, sent on by the app), and a pick other than the first and the last (those move the
 * light) is the carol its words name (carolOfPick: the middle, the tree, is « O Tannenbaum »).
 */
export function actionToInput(action, { picks: offered = [], scenes = [], shown = null, carols = {}, onCarols = false } = {}) {
  if (!action || typeof action !== 'object') return null;
  if (action.type === 'pick') {
    const picks = withShown(offered, shown);
    const ids = picks.map((p) => (typeof p === 'string' ? p : p?.id));
    const words = onCarols && !ids.includes(action.id); // a child's own words, not a pick id
    // a carol's name first (« Mon beau sapin » names the carol, not the tree), then a pick, then a name said roughly
    const carol = words ? carolOf(action.id, carols, { rough: false }) : null;
    if (carol) return { type: 'mode', id: carol };
    const id = pickOf(action.id, picks);
    if (id && onCarols) {
      const moves = id === ids[0] || id === ids.at(-1);
      const named = moves ? null : carolOfPick(id, carols, picks);
      if (named) return { type: 'mode', id: named };
    }
    if (id) return { type: 'pick', id };
    const rough = words ? carolOf(action.id, carols) : null;
    return rough ? { type: 'mode', id: rough } : null;
  }
  if (action.type === 'go') return { type: 'go' };
  if (action.type === 'mode') {
    const known = action.id === 'story' || scenes.some((s) => s.menu && s.id === action.id);
    if (known) return { type: 'mode', id: action.id };
    const carol = carolOf(action.id, carols);
    return carol ? { type: 'mode', id: carol } : null;
  }
  if (action.type === 'menu') return { type: 'menu' };
  return null;
}

// The lines after which a child answers by voice (docs/specs/contract.md, "Voice"): what the guide
// must ask for, in a phrase long enough to pass the robot's voice detector.
const ASK_GO = ['door_ask', 'machine_go'];
const ASK_PICK = ['mail_find', 'mail_bad', 'mail_hint'];
const ASK_SHOWN = ['machine_gear', 'machine_gear_big', 'machine_gear_small'];
const ASK_CAROL = ['choir_choose'];

const fillVars = (template, vars) => String(template ?? '').replace(/\{(\w+)\}/g, (m, key) => (vars[key] != null ? String(vars[key]) : m));

/**
 * In voice play, what the guide is told with a line that asks the children something (the `detail`
 * of its [USINE] message), or null: the magic word to say for Go (`page.voiceGo`, `{go}`: the first
 * word of the pack's `go`), the places to say for a pick (`page.voicePick`), or what the machine
 * shows on each place, by its name (`page.voiceShown`, `{red}` `{green}` `{yellow}`: the first name
 * of each part in `toyWords`), or the names of the carols on the concert's page (`page.voiceCarol`,
 * `{chants}`: their labels, `carols` in the order of their cards). `page`: guide.json's `page`;
 * `shown`: `{ [pickId]: partId }`.
 */
export function voiceDetail(category, { page = {}, go = [], shown = null, toyWords = {}, carols = [] } = {}) {
  if (ASK_CAROL.includes(category) && page.voiceCarol && carols.length) return fillVars(page.voiceCarol, { chants: carols.join(', ') });
  if (ASK_GO.includes(category) && page.voiceGo && go[0]) return fillVars(page.voiceGo, { go: go[0] });
  if (ASK_PICK.includes(category) && page.voicePick) return String(page.voicePick);
  if (ASK_SHOWN.includes(category) && page.voiceShown) {
    const names = shownNames(shown, toyWords);
    if (!names) return page.voicePick ? String(page.voicePick) : null;
    return fillVars(page.voiceShown, Object.fromEntries(Object.entries(names).map(([id, words]) => [id, words[0]])));
  }
  return null;
}

/**
 * When the robot's microphone is open. `mic(on)`: robot.mic. `setListening(on)`: the « microphone
 * open » sign on the page, shown in voice play only.
 *  - `held`: push-to-talk (the `p` key), in both ways of playing, for `holdMaxMs` at most;
 *  - `voice` only: open while the engine waits for a child (`waiting`) and the guide is not
 *    saying a line of the game (`speaking`); closed otherwise: during his [USINE] lines, the
 *    animations, after Escape, at the end of a round, on the title screen. Every `rearmMs` while
 *    open for a wait, muted and opened again, because the app mutes it at its limit
 *    (VOICE_MIC_OPEN_SECONDS) and unmuting does not extend it.
 *  - `hidden`: the page is hidden (another tab, a minimised window): closed, whatever else, and
 *    never re-armed; opened again by the rules above once the page is visible.
 * The calls to `mic` are sent one after the other, in order.
 */
export function createMicPolicy({
  mic,
  setListening = () => {},
  voice = false,
  rearmMs = MIC_REARM_MS,
  holdMaxMs = HOLD_MAX_MS,
  timers = globalThis,
  log = console,
}) {
  let waiting = false;
  let speaking = 0;
  let held = false;
  let hidden = false;
  let open = false;
  let rearm = null;
  let holdTimer = null;
  let chain = Promise.resolve();

  const send = (on) => {
    chain = chain.then(() => mic(on)).catch((err) => log.warn?.(`[voice] mic failed: ${err?.message ?? err}`));
    return chain;
  };
  const stopRearm = () => {
    if (rearm != null) timers.clearTimeout(rearm);
    rearm = null;
  };
  const startRearm = () => {
    stopRearm();
    rearm = timers.setTimeout(() => {
      rearm = null;
      if (!open) return;
      send(false);
      send(true);
      startRearm();
    }, rearmMs);
  };

  const forWait = () => voice && waiting && speaking === 0;

  function apply() {
    const want = !hidden && (held || forWait());
    // Only a wait is re-armed: `p` gets the app's own limit, and holdMaxMs.
    if (want && forWait()) {
      if (rearm == null) startRearm();
    } else stopRearm();
    if (want === open) return;
    open = want;
    send(want);
    if (voice) setListening(want);
  }

  return {
    get open() {
      return open;
    },
    /** The engine starts (true) or stops (false) waiting for a child's input. */
    setWaiting(on) {
      waiting = Boolean(on);
      apply();
    },
    /** Push-to-talk: the key is held (true) or released (false). Held longer than holdMaxMs, it closes. */
    hold(on) {
      if (Boolean(on) === held) return;
      held = Boolean(on);
      if (holdTimer != null) timers.clearTimeout(holdTimer);
      holdTimer = null;
      if (held) {
        holdTimer = timers.setTimeout(() => {
          holdTimer = null;
          held = false;
          apply();
        }, holdMaxMs);
      }
      apply();
    },
    /** The page is hidden (true) or visible again (false). Hiding closes the microphone at once. */
    setHidden(on) {
      hidden = Boolean(on);
      if (hidden) {
        // Closed even when the policy thinks it is (a game's own listening opens it outside the policy).
        stopRearm();
        open = false;
        send(false);
        if (voice) setListening(false);
        return;
      }
      apply();
    },
    /** Runs `say` (a line of the game) with the microphone closed; resolves with its result. */
    async speaking(say) {
      speaking++;
      apply();
      try {
        return await say();
      } finally {
        speaking--;
        apply();
      }
    },
    /** Resolves once every call to `mic` asked so far has been answered. */
    settled() {
      return chain;
    },
  };
}
