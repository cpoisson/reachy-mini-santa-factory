// The robot, when the page runs inside the Reachy Mini app (http://reachy-mini.local:7860/): no Node
// server, the page talks to the app itself over its JSON-RPC WebSocket (/rpc, same origin). Same
// functions as web/robot-client.js, plus `start` (persona, language, muted microphone) and
// `onStatus` (the robot indicator). The voice itself is web/guide-core.js, as on the server.
// Voice play (docs/specs/contract.md, « Jeu à la voix »): `start` turns the app's game tools on or
// off (`game.voice`), and `onAction` hands their `game.action` notifications to the page.
// web/robot-mode.js picks this module or robot-client.js.

import { createGuideVoice } from './guide-core.js';
import { personaInstructions, playerNames, withVoicePlay } from './persona.js';
import { VOICE_MIC_OPEN_SECONDS } from './voice-play.js';
import { BASE } from './base.js';
import { loadSettings, sessionSettings } from './settings.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The side of the robot the screen is on, from the robot's point of view: `?screen=left|right` in
 * the address for this session, else the one of the settings screen (web/settings.js); `left` by default.
 */
export function chooseScreenSide(search = '', storage = globalThis.localStorage) {
  const { settings } = loadSettings(storage);
  return sessionSettings(settings, search).screen ?? 'left';
}

/**
 * `rpc`: an open web/guide-core.js createRpc on the app's /rpc. `app`: what `game.config` answered.
 * `langs`: the language packs the page has (content/langs.json).
 */
export function createRobotRpc({
  rpc,
  app = {},
  langs = ['fr'],
  screenSide = 'left',
  fetchImpl = (...args) => globalThis.fetch(...args),
  log = console,
  now,
  timings = {},
}) {
  const t = { retryMs: 3000, appWithinMs: 30000, restartGraceMs: 1500, readyWaitMs: 15000, ...timings };
  let texts = {};
  let categories = null; // content/lines.json: which lines are announced, which get a gesture
  const voice = createGuideVoice({ rpc, texts: () => texts, categories: () => categories, motion: 'game', screenSide, log, now, timings });
  const statusListeners = new Set();
  let wanted = null; // what start() was last asked: { lang, players, texts, solo, voicePlay }
  let version = 0; // bumped by start(), so an older one gives up
  const waits = new Set(); // lines waited for without him (not ready yet); stop() ends them
  // While start() reconnects the app (a language change restarts its session), a line waits for him
  // instead of passing in silence, up to `readyWaitMs` after start (#196).
  let readyBy = 0;
  const readyWaits = new Set();
  // The app offers voice play (0.3.0 and later: game.config answers `voice`).
  const canPlayByVoice = Boolean(app.voice && typeof app.voice === 'object');
  let voiceOn = false; // this page turned voice play on: it, and only it, answers game.action
  let onAction = null;

  const advertised = app.offlineVoices;
  const offlineLanguages = Array.isArray(advertised?.languages)
    ? langs.filter((lang) => advertised.languages.includes(lang)) : [];
  const offlineVoices = advertised?.schemaVersion === 2 && offlineLanguages.length
    && typeof advertised.version === 'string' && advertised.version
    ? { languages: offlineLanguages, version: advertised.version, schemaVersion: 2 } : null;
  let offline = null; // selected at page startup, before any connected guide is started
  // Offline speech owns the robot's speaker (#197): the app suspends its conversation (no greeting, reply or
  // idle prompt) until a connected page starts it again. Clips wait for that; an app without it still plays them.
  const takeSpeaker = (lang) => offlineCall('use', { lang }, 15000).catch(() => ({ ok: false }));
  let line = null;
  const playTimeoutMs = timings.offlinePlayMs ?? 1500;
  // Don't queue a clip on an opening connection: it might otherwise play after the caption was canceled.
  const offlineCall = (method, params, timeoutMs) => rpc.connected
    ? rpc.call(`game.offline.${method}`, params, timeoutMs)
    : Promise.reject(new Error('robot disconnected'));
  const requestStop = (lang) => offlineCall('stop', { lang }, playTimeoutMs).catch(() => ({ ok: false }));
  function stopOfflineLine() {
    if (!line) return Promise.resolve({ ok: true });
    const { mayPlay, finish, lang } = line;
    finish();
    return mayPlay ? requestStop(lang) : Promise.resolve({ ok: true });
  }
  function sayOffline(text, category, variant) {
    void stopOfflineLine();
    const { lang, muted } = offline;
    const readMs = Math.min(6000, 400 + text.length * 55);
    const began = Date.now();
    return new Promise((resolve) => {
      const current = {
        lang,
        mayPlay: false,
        timer: null,
        finish(answer = { played: false, durationMs: 0 }) {
          clearTimeout(current.timer);
          line = null;
          resolve(answer);
        },
      };
      line = current;
      const caption = (answer = { played: false, durationMs: 0 }) => {
        if (line !== current) return;
        current.timer = setTimeout(() => current.finish(answer), Math.max(readMs - (Date.now() - began), answer.durationMs));
      };
      if (muted || typeof category !== 'string' || !category || !Number.isInteger(variant) || variant < 0 || !rpc.connected) {
        caption();
        return;
      }
      current.mayPlay = true;
      offline.speaker.then(() => (line === current
        ? offlineCall('play', { lang, category, variant }, playTimeoutMs)
        : { played: false, durationMs: 0 })).then((answer) => {
        if (line !== current) return;
        if (answer?.played === true && Number.isFinite(answer.durationMs) && answer.durationMs > 0 && answer.durationMs <= 30000) {
          caption({ played: true, durationMs: answer.durationMs });
        } else {
          current.mayPlay = false;
          if (answer?.played !== false) void requestStop(lang);
          caption();
        }
      }, () => {
        if (line !== current) return;
        current.mayPlay = false;
        void requestStop(lang); // play may have started before its reply timed out
        caption();
      });
    });
  }

  const setReady = (on) => {
    if (voice.ready === on) return;
    voice.ready = on;
    if (on) for (const done of readyWaits) done();
    for (const cb of statusListeners) cb(voice.robotState);
  };

  async function readText(lang, name) {
    const res = await fetchImpl(`${BASE}content/${lang}/${name}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`content/${lang}/${name}: HTTP ${res.status}`);
    return res.text();
  }

  // game.voice: the three game tools (game_pick, game_go, game_menu: the app announces them) and the longer microphone limit, or neither.
  const voiceParams = (on) => (on ? { enabled: true, max_open_seconds: VOICE_MIC_OPEN_SECONDS } : { enabled: false });

  // The persona for this language and these players (with the voice-play paragraph in voice play),
  // the game tools on or off, the language, then the microphone off. The fork reconnects once, at
  // language.set, with the new instructions and tools.
  async function applyOnce({ lang, players, texts: guide, solo = false, voicePlay }) {
    const [instructions, greeting] = await Promise.all([readText(lang, 'instructions.txt'), readText(lang, 'greeting.txt')]);
    await voice.waitForApp(t.appWithinMs);
    const persona = personaInstructions({ instructions, texts: guide }, playerNames(players), { solo });
    // greet: false: the page says the first line (the title's), the app's greeting would be cut by it (#196).
    await rpc.call('game.persona', {
      instructions: voicePlay ? withVoicePlay(persona, guide) : persona,
      greeting: greeting.trim(),
      restart: false,
      greet: false,
    }, 10000);
    if (canPlayByVoice) {
      await rpc.call('game.voice', voiceParams(voicePlay), 10000);
      voiceOn = voicePlay;
    }
    await rpc.call('language.set', { language: lang, scope: 'profile' }, 20000);
    await sleep(t.restartGraceMs); // the reconnection starts: do not take the old session for the new one
    await voice.waitForApp(t.appWithinMs);
    await rpc.call('conversation.mic', { muted: true }, 3000);
  }

  // The connection came back after the app restarted (its persona is back to the profile, voice
  // play off): apply ours again. Voice play alone lost is turned on again without reconnecting. The
  // first opening is not a return.
  let opened = rpc.connected;
  rpc.on('rpc.open', () => {
    const back = opened;
    opened = true;
    // Offline speech owns the speaker on every opening, including the first one after a closed start
    // (the request made while disconnected failed): the conversation must not speak over the clips.
    if (offline) offline.speaker = takeSpeaker(offline.lang);
    if (!back || !wanted) return;
    rpc.call('game.config', {}, 3000)
      .then((config) => {
        if (config?.persona !== 'custom') return robot.start(wanted);
        if (canPlayByVoice && wanted.voicePlay && config?.voice?.enabled !== true) {
          return rpc.call('game.voice', voiceParams(true), 10000).then(() => {
            voiceOn = true;
          });
        }
        return null;
      })
      .catch(() => {});
  });

  // A game tool was called: the page's verdict goes back at once (the app waits 1.5 s at most).
  // Only the page that turned voice play on answers, and only while it waits for a child: `onAction`
  // returns null otherwise, and the page stays silent, so that an idle page (the desktop app's panel,
  // a forgotten tab) never answers before the one being played.
  rpc.on('game.action', (action) => {
    // The call to answer: `call_id` when the app sends one, else `id`.
    const callId = action?.call_id ?? action?.id;
    if (!voiceOn || !onAction || typeof callId !== 'string') return;
    let verdict;
    try {
      verdict = onAction(action);
    } catch (err) {
      log.warn?.(`[voice] game.action failed: ${err.message}`);
      verdict = 'error';
    }
    if (verdict == null) return;
    const ok = verdict === 'ok';
    const reason = typeof verdict === 'string' && /^[a-z][a-z0-9_]{0,31}$/.test(verdict) ? verdict : 'unknown';
    rpc.call('game.action_result', ok ? { id: callId, ok } : { id: callId, ok, reason }, 3000)
      .catch((err) => log.warn?.(`[voice] game.action_result failed: ${err.message}`));
  });

  // true once he is ready or the time is up, false when a newer line or stop() ends the wait.
  function untilReady(ms) {
    return new Promise((resolve) => {
      const done = (go) => {
        clearTimeout(timer);
        waits.delete(dropped);
        readyWaits.delete(ready);
        resolve(go);
      };
      const dropped = () => done(false);
      const ready = () => done(true);
      const timer = setTimeout(ready, ms);
      waits.add(dropped);
      readyWaits.add(ready);
    });
  }

  const robot = {
    async getConfig() {
      const lang = langs.includes(app.language) ? app.language : langs.includes('fr') ? 'fr' : langs[0];
      return { robot: voice.robotState, voice: 'guide', lang, langs, screenSide, ...(offlineVoices ? { offlineVoices } : {}) };
    },

    ...(offlineVoices ? {
      offlineStatus: (lang) => offlineCall('status', { lang }, 3000),
      offlineDownload: (lang) => offlineCall('download', { lang }, 120000),
      useOfflineSpeech(lang, { muted = false } = {}) {
        if (wanted || !offlineVoices.languages.includes(lang)) return false;
        offline = { lang, muted, speaker: takeSpeaker(lang) };
        return true;
      },
    } : {}),

    /** SafeShell in the app: `{ enabled, available }`, after turning it on or off when `enabled` is given. */
    safeShell: (enabled) => rpc.call('game.safeshell', typeof enabled === 'boolean' ? { enabled } : {}, 10000),

    // The language is applied with the persona (start), at every page load.
    async setLang(lang) {
      return { lang };
    },

    /** The app offers voice play (its game tools); with the Node server there is no such thing. */
    canPlayByVoice,

    /**
     * `cb(action)` for each game.action while this page has voice play on: `{ type: "pick", id }`
     * (a pick id), `{ type: "go" }` or `{ type: "mode", id }` (a mode id), passed on as received,
     * plus `call_id` when the app sends one (else the call is answered under `id`). It returns "ok"
     * or a refusal (`not_now`, `unknown`), synchronously, or null when this page is not waiting for
     * a child: then nothing is answered.
     */
    onAction(cb) {
      onAction = cb;
      return () => {
        if (onAction === cb) onAction = null;
      };
    },

    /**
     * Applies the persona of `lang` (content/<lang>/instructions.txt, greeting.txt, and the names of
     * `players` with the rule of `texts`, its guide.json), voice play on or off (`voicePlay`: its
     * paragraph in the persona, the game tools), the app's language, and mutes the microphone. The
     * app may still be starting: it waits for it, and tries again until it is done or start is
     * called again. Never throws.
     */
    async start({ lang, players = [], texts: guide = {}, categories: lines = null, solo = false, voicePlay = false }) {
      if (offline) return { ok: false };
      const mine = ++version;
      wanted = { lang, players, texts: guide, categories: lines, solo, voicePlay: Boolean(voicePlay) && canPlayByVoice };
      voiceOn = false;
      texts = guide;
      categories = lines;
      setReady(false);
      readyBy = Date.now() + t.readyWaitMs;
      for (;;) {
        try {
          await applyOnce(wanted);
          if (mine !== version) return { ok: false };
          setReady(true);
          return { ok: true };
        } catch (err) {
          if (mine !== version) return { ok: false };
          log.warn?.(`[guide] not ready yet, retrying: ${err.message}`);
          await sleep(t.retryMs);
          if (mine !== version) return { ok: false };
        }
      }
    },

    /**
     * What the screen shows on each pick now, by the names a child may say (`{ red: ["le nounours",
     * "ours", …], … }`, web/voice-play.js shownNames), or null: told to the app (`game.options`), so
     * that its game_pick finds a toy named by a child. Only while this page has voice play on; an app
     * without it is not a problem (the page resolves the name too). Never throws.
     */
    async setShown(names) {
      if (!voiceOn) return { ok: false };
      try {
        await rpc.call('game.options', { options: names && typeof names === 'object' ? names : null }, 3000);
        return { ok: true };
      } catch (err) {
        log.debug?.(`[voice] game.options failed: ${err.message}`);
        return { ok: false };
      }
    },

    /** `cb()` each time the app hears a child start to speak (its voice detector), whatever is said. */
    onSpeech(cb) {
      if (offline) return () => {};
      return rpc.on('conversation.activity', (p) => {
        if (p?.reason === 'user_speech_started') cb();
      });
    },

    /** `cb("live" | "mock")` each time the guide becomes ready, or stops being so. */
    onStatus(cb) {
      statusListeners.add(cb);
      return () => statusListeners.delete(cb);
    },

    // Resolves at the end of his speech. While start() connects him, the line first waits for him
    // (a newer line or stop() drops it); after that, before he is ready, it lasts the time the line
    // would take. `meta` = { category, detail?, gesture? } or { category, variant } for a local clip.
    async say(text, { category, detail, gesture, variant } = {}) {
      if (offline) return sayOffline(text, category, variant);
      for (const done of waits) done();
      if (wanted && !voice.ready && Date.now() < readyBy && !(await untilReady(readyBy - Date.now()))) {
        return { durationMs: 0, audioUrl: null, robot: voice.robotState, voice: 'guide' };
      }
      const answer = await voice.say(text, { category, detail, gesture });
      if (answer.durationMs > 0) {
        await new Promise((resolve) => {
          const done = () => {
            clearTimeout(timer);
            waits.delete(done);
            resolve();
          };
          const timer = setTimeout(done, answer.durationMs);
          waits.add(done);
        });
      }
      return answer;
    },

    async emote(move) {
      return voice.emote(move);
    },

    // `side`: the screen's side for this turn, else the one given at creation.
    async look(where, side) {
      return voice.look(where, side);
    },

    async listen(options = {}) {
      return offline ? { heard: false } : voice.listen(options);
    },

    async mic(on) {
      return offline ? { ok: false } : voice.mic(Boolean(on));
    },

    async stop() {
      if (offline) {
        const stopping = stopOfflineLine();
        if (rpc.connected) await rpc.call('game.stop', {}, 3000).catch(() => {});
        return stopping;
      }
      for (const done of waits) done();
      return voice.stop();
    },

    // The page is going away (pagehide): the microphone is muted if the app is still connected, and
    // voice play turned off if this page turned it on (its tools, its longer microphone limit). Not
    // waited for; the app's own time limit closes the microphone otherwise.
    muteOnLeave() {
      if (offline) {
        void robot.stop();
        return rpc.connected;
      }
      if (!rpc.connected) return false;
      rpc.call('conversation.mic', { muted: true }, 3000).catch(() => {});
      if (voiceOn) {
        voiceOn = false;
        rpc.call('game.voice', voiceParams(false), 3000).catch(() => {});
      }
      return true;
    },

    async prewarm() {
      return voice.prewarm();
    },
  };
  return robot;
}
