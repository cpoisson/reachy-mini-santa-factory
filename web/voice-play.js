// Voice play (docs/specs/contract.md, « Jeu à la voix »): the child speaks to the guide, whose
// tools (game_pick, game_go, game_menu, in the Reachy Mini app) reach the page as
// `game.action` notifications; the space bar and Escape still work. No DOM here, so all of it is tested with a fake RPC:
//  - createInputQueue: the one path of every input to the engine, keys and voice actions alike;
//  - actionToInput: a game.action as an engine input (pickOf: the pick a child named, by colour, seal or place);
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
 * child answers (in the mail game, the place a sack stands on, whichever sack it is).
 */
export function pickOf(said, picks = []) {
  const heard = ` ${plainWords(said)} `;
  if (!heard.trim()) return null;
  let best = null;
  for (const entry of picks) {
    const pick = typeof entry === 'string' ? { id: entry } : entry;
    if (!pick || typeof pick.id !== 'string') continue;
    if (said === pick.id) return pick.id;
    const names = [pick.id, pick.spoken, pick.label, ...(Array.isArray(pick.words) ? pick.words : [])];
    for (const name of names) {
      const words = plainWords(name);
      if (!words) continue;
      const at = heard.indexOf(` ${words} `);
      if (at < 0) continue;
      if (!best || at < best.at || (at === best.at && words.length > best.length)) best = { id: pick.id, at, length: words.length };
    }
  }
  return best?.id ?? null;
}

/**
 * A game.action ({ type: "pick", id } | { type: "go" } | { type: "mode", id } | { type: "menu" }) as
 * an engine input, exactly the one its key gives; null when it names no pick or game of the factory.
 * A pick's `id` is a pick id, or words that name one (see pickOf: a colour, a seal, a place).
 */
export function actionToInput(action, { picks = [], scenes = [] } = {}) {
  if (!action || typeof action !== 'object') return null;
  if (action.type === 'pick') {
    const id = pickOf(action.id, picks);
    return id ? { type: 'pick', id } : null;
  }
  if (action.type === 'go') return { type: 'go' };
  if (action.type === 'mode') {
    const offered = action.id === 'story' || scenes.some((s) => s.menu && s.id === action.id);
    return offered ? { type: 'mode', id: action.id } : null;
  }
  if (action.type === 'menu') return { type: 'menu' };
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
