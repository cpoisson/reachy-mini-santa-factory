// Assembles the factory on screen (web/factory), the game engine (web/engine), the sound and the
// robot client. See docs/specs/contract.md.
import { createFactory } from './factory/factory.js';
import { createMusic } from './factory/music.js';
import { createSfx } from './factory/sfx.js';
import { createChoirPlayer } from './factory/chorale/player.js';
import { runGame } from './engine/story.js';
import { numberWords, toyName } from './engine/words.js';
import { loadContent, loadLanguageNames } from './content.js';
import { loadSettings, saveSettings, forgetNames, sessionSettings, pickLanguage, playMode } from './settings.js';
import { openSettings, settingsOpen, gearIcon, SETTINGS_KEY_NAME } from './settings-screen.js';
import * as apiRobot from './robot-client.js';
import { chooseRobot } from './robot-mode.js';
import { createInputQueue, actionToInput, createMicPolicy, shownNames, voiceDetail } from './voice-play.js';

// The robot client: web/robot-client.js with the Node server, web/robot-rpc.js inside the Reachy
// Mini app (web/robot-mode.js decides, at page start).
let robot = apiRobot;

const STORE_PREFIX = 'santa-factory:';

// The splash of web/index.html, kept to cover the page again while it reloads (hideSplash removes it).
const splashCopy = document.getElementById('splash')?.cloneNode(true) ?? null;

// The page starts again with the saved settings: what the address asked for this session goes away.
// The splash covers the screen at once, so the menu in the language being left does not stay up while
// the browser loads the page again (#196).
function reloadWithSettings() {
  // A splash already leaving is transparent and its removal timer is pending: replace it with a fresh one.
  const leaving = document.getElementById('splash');
  if (splashCopy && (!leaving || leaving.classList.contains('is-leaving'))) {
    const fresh = splashCopy.cloneNode(true);
    if (leaving) leaving.replaceWith(fresh);
    else document.body.append(fresh);
  }
  const url = new URL(location.href);
  for (const name of ['lang', 'enfants', 'screen']) url.searchParams.delete(name); // `mute` stays
  if (url.href === location.href) location.reload();
  else location.assign(url);
}

// Fills `{name}` placeholders of a pack text.
const fillText = (template, vars) => String(template ?? '').replace(/\{(\w+)\}/g, (m, key) => (vars[key] != null ? String(vars[key]) : m));

// Every sentence the game can say, so the server can send their recordings to the robot before the children arrive.
export function knownTexts(content) {
  const texts = [];
  for (const category of Object.values(content.lines)) texts.push(...(category.variants ?? []));
  const upTo = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const words = (first, last) => upTo(first, last).map((n) => numberWords(n, content.numbers));
  const fill = (category, key, values) =>
    (content.lines[category]?.variants ?? []).flatMap((variant) => values.map((v) => variant.replaceAll(`{${key}}`, v)));
  texts.push(...fill('turn', 'numero', words(1, content.settings.players)));
  // The 27 toys of the machine, composed in this language.
  const { slots = [] } = content.toys ?? {};
  const pickIds = content.picks.map((p) => p.id);
  const toys = slots.reduce((all, slot) => all.flatMap((toy) => pickIds.map((id) => ({ ...toy, [slot]: id }))), [{}]);
  const toyNames = slots.length ? toys.map((toy) => toyName(toy, content.toyNames)) : [];
  texts.push(...fill('machine_toy', 'jouet', toyNames));
  texts.push(...fill('flight_done', 'nombre', words(0, 12)));
  texts.push(...fill('flight_stars', 'nombre', words(1, 40)));
  return texts.filter((t) => typeof t === 'string' && t && !t.includes('{'));
}

// Keyboard and clicks → engine inputs, through the queue that voice actions also use
// (web/voice-play.js). A key pressed while nobody is waiting is dropped, not queued: children mash
// keys during speech and animations. Escape is the exception: it is kept and it cuts the current
// speech. Any other key or click still tells the queue that someone plays (queue.stir). On the
// title screen (`onTitle()`) the game takes no key: the title has its own.
function createInputs(picks, { factory, talkKey = null, queue, mic, onTitle = () => false, titleGo, flightLane = () => null, crane = () => null }) {
  const byKey = new Map();
  for (const pick of picks) {
    if (pick.key) byKey.set(String(pick.key).toLowerCase(), pick.id);
    if (pick.arrow) byKey.set(pick.arrow.toLowerCase(), pick.id);
  }

  function toInput(event) {
    if (event.key === 'Escape') return { type: 'menu' };
    if (event.key === 'Enter' || event.key === ' ' || event.code === 'Space') return { type: 'go' };
    if (/^[1-9]$/.test(event.key)) return { type: 'mode', key: event.key };
    // While the sleigh flies, Left and Right move it one lane, so the middle lane is on the way.
    const lane = picks.findIndex((p) => p.id === flightLane());
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (lane >= 0 && step) return { type: 'pick', id: picks[Math.max(0, Math.min(picks.length - 1, lane + step))].id };
    // The sleigh's crane: Left and Right move it one place among the places offered, whichever
    // arrow names; never onto the place it is above (that would drop the present).
    const c = crane();
    if (c && step) {
      const places = picks.map((p) => p.id).filter((id) => c.allowed.includes(id));
      const at = places.indexOf(c.aimed);
      const next = at < 0 ? (step < 0 ? places[0] : places[places.length - 1]) : places[at + step];
      return next && next !== c.aimed ? { type: 'pick', id: next } : null;
    }
    const id = byKey.get(event.key.toLowerCase());
    return id ? { type: 'pick', id } : null;
  }

  // Push-to-talk: the robot's microphone is open while the key is held.
  if (talkKey) {
    window.addEventListener('keydown', (event) => {
      if (event.repeat || event.key.toLowerCase() !== talkKey) return;
      mic.hold(true);
      queue.stir();
    });
    window.addEventListener('keyup', (event) => {
      if (event.key.toLowerCase() === talkKey) mic.hold(false);
    });
    window.addEventListener('blur', () => mic.hold(false));
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || settingsOpen() || onTitle()) return;
    if (talkKey && event.key.toLowerCase() === talkKey) return event.preventDefault();
    const input = toInput(event);
    if (!input) return queue.stir();
    event.preventDefault();
    if (!queue.press(input) && input.type === 'menu') robot.stop().catch(() => {});
  });

  // The mouse does what the keys do: the factory says what was clicked (a pick button or its object
  // in the scene, the Go button, a card of the menu).
  factory.onInput?.((input) => {
    if (settingsOpen()) return;
    if (onTitle()) return titleGo.handler?.(input);
    if (input) queue.press(input);
    else queue.stir();
  });

  return queue.nextInput;
}

const store = {
  get(key) {
    try {
      const raw = localStorage.getItem(STORE_PREFIX + key);
      return raw == null ? undefined : JSON.parse(raw);
    } catch {
      return undefined;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(STORE_PREFIX + key, JSON.stringify(value));
    } catch {
      // Private browsing or a full store: the game goes on without saving.
    }
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The splash of web/index.html stays until the title screen has been drawn, then fades away.
function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  // A start that needed the watchdog's reload (web/index.html) leaves no trace in the address.
  const url = new URL(location.href);
  if (url.searchParams.has('retry')) {
    url.searchParams.delete('retry');
    history.replaceState(history.state, '', url);
  }
  let left = false;
  const leave = () => {
    if (left) return;
    left = true;
    splash.classList.add('is-leaving');
    setTimeout(() => splash.remove(), 700);
  };
  requestAnimationFrame(() => requestAnimationFrame(leave));
  // A browser may hold animation frames back (a frame embedded in another app): leave anyway.
  setTimeout(leave, 1000);
}

// Title screen, outside in the snow in front of the factory: Reachy says a short line now and then,
// Micro Duck waddles or slides by, until Go. The settings open from the gear button or
// the settings key, never automatically.
async function titleScreen({ factory, lines, offlineLines, guideVoice, showSubtitles, look, screen, languages, settings, music, titleGo }) {
  await factory.reset();
  factory.setMode(null);
  factory.setPicks(null);
  factory.setPrompt(null);
  factory.setTurn(null);
  factory.goTo('outside');
  factory.showTitle(true);
  hideSplash();
  const gear = document.createElement('button');
  gear.type = 'button';
  gear.className = 'title-settings';
  const keycap = document.createElement('span');
  keycap.className = 'keycap';
  keycap.textContent = SETTINGS_KEY_NAME;
  gear.append(gearIcon(), ` ${screen.settings ?? ''} `, keycap);
  document.body.append(gear);
  // Music on or off, kept in this browser.
  const note = document.createElement('button');
  note.type = 'button';
  note.className = 'title-music';
  const showNote = () => {
    note.textContent = `♪ ${screen.music ?? ''}`;
    note.setAttribute('aria-pressed', String(music.on));
  };
  showNote();
  note.addEventListener('click', () => {
    music.toggle();
    showNote();
  });
  document.body.append(note);
  const langBar = document.createElement('div');
  langBar.className = 'title-langs';
  if (languages.langs.length > 1) {
    for (const code of languages.langs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = code.toUpperCase();
      if (code === languages.lang) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => {
        if (code === languages.lang) return;
        saveSettings({ ...loadSettings().settings, lang: code });
        reloadWithSettings();
      });
      langBar.append(button);
    }
    document.body.append(langBar);
  }
  const showSettings = async () => {
    robot.stop().catch(() => {});
    const next = await openSettings(settings.current, {
      texts: screen,
      langs: await languages.names,
      canListen: settings.canListen,
      showScreen: guideVoice,
      screenSide: settings.screenSide,
      offlineVoices: settings.offlineVoices,
      safeShell: robot.safeShell,
    });
    if (!next) return;
    if (next.forget) forgetNames();
    else saveSettings(next.settings);
    reloadWithSettings();
    await new Promise(() => {}); // the page is going away
  };
  gear.addEventListener('click', () => {
    if (!settingsOpen()) showSettings();
  });
  let started = false;
  let stopped = Promise.resolve();
  const pressed = new Promise((resolve) => {
    const start = () => {
      if (started) return;
      window.removeEventListener('keydown', onKey);
      titleGo.handler = null;
      gear.remove();
      note.remove();
      langBar.remove();
      started = true;
      stopped = robot.stop().catch(() => {});
      resolve();
    };
    const onKey = (event) => {
      if (event.repeat || settingsOpen()) return;
      if (event.key === SETTINGS_KEY_NAME && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        showSettings();
        return;
      }
      if (event.code !== 'Space' && event.key !== 'Enter') return;
      event.preventDefault();
      start();
    };
    window.addEventListener('keydown', onKey);
    // A click on the title's Go is the space bar.
    titleGo.handler = (input) => {
      if (input?.type === 'go') start();
    };
  });
  const until = (promise) => Promise.race([pressed, promise]);
  const wait = (ms) => until(sleep(ms));
  let facing = 'front';
  const turn = (where) => {
    if (started || where === facing) return;
    facing = where;
    look(where);
  };
  const category = offlineLines && !offlineLines.title?.length ? 'welcome' : 'title';
  const variants = offlineLines ? offlineLines[category] ?? [] : lines.title?.variants ?? lines.welcome?.variants ?? [];
  let last = -1;
  const nextLine = () => {
    if (!variants.length) return null;
    let variant = Math.floor(Math.random() * variants.length);
    if (variant === last) variant = (variant + 1) % variants.length;
    last = variant;
    return { text: variants[variant], meta: offlineLines ? { category, variant } : { category } };
  };
  const say = async (text, meta) => {
    if (showSubtitles) factory.setSubtitle(text);
    factory.setSpeaking(true);
    await until(robot.say(text, meta).catch(() => {}));
    factory.setSpeaking(false);
    factory.setSubtitle(null);
  };
  const QUIET_MOVES = ['cheerful1', 'curious1', 'attentive1', 'welcoming1'];
  const DUCK_GAGS = ['waddle', 'slide_in', 'wave'];
  const events = [
    async () => {
      const line = nextLine();
      if (line?.text) await say(line.text, line.meta);
    },
    async () => {
      turn('screen');
      await until(factory.duck(DUCK_GAGS[Math.floor(Math.random() * DUCK_GAGS.length)]));
      await wait(1200);
      turn('front');
    },
    async () => {
      robot.emote(QUIET_MOVES[Math.floor(Math.random() * QUIET_MOVES.length)]).catch(() => {});
    },
  ];
  (async () => {
    await wait(700);
    for (let i = 0; !started; i += 1) {
      if (settingsOpen()) {
        await wait(500);
        continue;
      }
      await events[i % events.length]();
      await wait(8000 + Math.random() * 5000);
    }
  })();
  await pressed;
  factory.setSubtitle(null);
  factory.setSpeaking(false);
  factory.showTitle(false);
  if (facing !== 'front') stopped.then(() => look('front'));
}

async function main() {
  robot = await chooseRobot().catch(() => apiRobot);
  // The page is closed or left: the robot's microphone must not stay open behind it.
  window.addEventListener('pagehide', () => robot.muteOnLeave?.());
  const config = await robot.getConfig().catch(() => ({ robot: 'mock' }));
  // The settings of this browser (web/settings.js); the address may override them for this session.
  const { settings: saved } = loadSettings();
  const langs = Array.isArray(config.langs) && config.langs.length ? config.langs : [config.lang ?? 'fr'];
  const session = sessionSettings(saved, location.search, langs);
  const lang = pickLanguage({ asked: session.lang, server: config.lang, langs });
  const muted = new URLSearchParams(location.search).has('mute');
  const offline = session.offlineVoiceLang === lang && robot.useOfflineSpeech?.(lang, { muted }) === true;
  const offlineVoices = config.offlineVoices && robot.offlineStatus && robot.offlineDownload
    ? { ...config.offlineVoices, status: robot.offlineStatus, download: robot.offlineDownload } : null;
  // The server follows the page: the guide's situations and persona.
  if (!offline && config.lang && lang !== config.lang) await robot.setLang(lang).catch(() => {});
  const content = await loadContent(lang);
  const languageNames = loadLanguageNames(langs);
  const page = content.guide?.page ?? {};
  const screen = content.screen ?? {};
  document.documentElement.lang = lang;
  document.title = screen.title || document.title;

  // Sound: played by the page, on the screen's loudspeakers. Browsers start it at the first key or click.
  const musicPlayer = createMusic();
  const sfx = createSfx();
  const choir = createChoirPlayer(); // the duck choir of the finale: the voices of the ducks, not the music
  const music = {
    on: store.get('music') ?? content.settings.music !== false,
    toggle() {
      this.on = !this.on;
      store.set('music', this.on);
      musicPlayer.setEnabled(this.on);
      choir.setAccompaniment(this.on); // the choir's instrumental backing is music too
    },
  };
  musicPlayer.setVolume(content.settings.musicVolume ?? 0.35);
  musicPlayer.setEnabled(music.on);
  choir.setAccompaniment(music.on);
  // `?mute=1`: a silent page, for tests at night (no music, no effect, the page's voice muted).
  if (muted) {
    musicPlayer.setEnabled(false);
    sfx.setEnabled(false);
    choir.setEnabled(false);
    const NativeAudio = window.Audio;
    window.Audio = function MutedAudio(...args) {
      const audio = new NativeAudio(...args);
      audio.muted = true;
      return audio;
    };
  }
  let unlocked = false;
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    musicPlayer.unlock();
    sfx.unlock();
    choir.unlock();
  };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });

  // The picks come with their key and label in this language (web/content.js).
  const picks = content.picks;
  const factory = createFactory(document.getElementById('factory'), {
    picks,
    scenes: content.scenes,
    toys: content.toys,
    texts: screen,
    sound: { music: musicPlayer, sfx, choir },
    choirPiece: content.settings.choirPiece,
  });
  // The conversation connection indicator does not apply to cached speech.
  if (!offline) {
    factory.setRobotStatus(config.robot);
    robot.onStatus?.((state) => factory.setRobotStatus(state));
  }
  // With the guide voice (the conversation app) nothing is sent ahead, and he chooses his own
  // words. Only he can hear a child (io.listen).
  const guideVoice = config.voice === 'guide';
  const canListen = guideVoice && !offline;
  const showSubtitles = !guideVoice || offline;
  const fileNames = !session.names.length && Array.isArray(config.players) ? config.players : [];
  const names = session.names.length ? session.names : fileNames;
  const players = names.length || session.players;
  const canPlayByVoice = canListen && Boolean(robot.canPlayByVoice);
  const voicePlay = playMode({ play: session.play, players, canListen: canPlayByVoice }) === 'voice';
  content.settings = { ...content.settings, players, play: session.play, playMode: voicePlay ? 'voice' : 'keys' };
  const screenSide = session.screen ?? undefined;
  const alone = content.settings.players === 1 && !names[0];
  if (!offline) robot.start?.({ lang, players: names, texts: content.guide, categories: content.lines, solo: alone, voicePlay });

  let currentTurn = null;
  const factoryForEngine = Object.create(factory);
  factoryForEngine.setTurn = (n) => {
    currentTurn = n;
    // A child playing alone, without a name, has no number: nothing is shown.
    factory.setTurn(alone ? null : n, names[n - 1]);
  };
  // The sleigh's lane, from the engine, until the picks go away at the end of the flight.
  let flightLane = null;
  factoryForEngine.flightLane = (id) => {
    flightLane = id;
    return factory.flightLane(id);
  };
  // The sleigh's crane: the places offered and the one it is above, while a present is aimed.
  // A present shown on the crane arms it: the next picks shown are its places.
  let crane = null;
  let craneArmed = false;
  factoryForEngine.sleighPiece = (...args) => {
    craneArmed = true;
    return factory.sleighPiece(...args);
  };
  factoryForEngine.setPicks = (ids) => {
    if (!ids) flightLane = null;
    crane = ids && craneArmed ? { allowed: [...ids], aimed: null } : null;
    if (ids) craneArmed = false;
    return factory.setPicks(ids);
  };
  factoryForEngine.sleighAim = (id) => {
    if (crane) crane.aimed = id;
    return factory.sleighAim(id);
  };
  // What the machine shows on each pick now (`{ red: "big", … }`: the gear sizes), so that a child
  // may name it by voice (« le grand »); also told to the app (robot.setShown).
  const shownWords = { ...content.toyWords, ...content.gearWords };
  let shown = null;
  const setShown = (next) => {
    if (next === shown) return;
    shown = next;
    if (voicePlay) robot.setShown?.(shownNames(shown, shownWords))?.catch?.(() => {});
  };
  factoryForEngine.machineOffer = (peg, offer) => {
    setShown(offer && typeof offer === 'object' ? offer : null);
    return factory.machineOffer(peg, offer);
  };
  // The concert's page of carols, while it is shown: a child may name a carol by voice (« Jingle
  // Bells », « Vive le vent »), and the guide is told their names.
  let carolPage = false;
  factoryForEngine.showCarols = (page) => {
    carolPage = Boolean(page);
    return factory.showCarols(page);
  };
  const carolLabels = () => (content.scenes?.find((s) => Array.isArray(s.carols))?.carols ?? [])
    .map((id) => content.carols?.[id]?.label)
    .filter(Boolean);
  factoryForEngine.reset = () => {
    setShown(null);
    return factory.reset();
  };
  // By voice, the Go button shows the magic word the guide asks for (pack.json, the first of `go`).
  const sayGo = String(content.go?.[0] ?? '');
  const goLabel = voicePlay && sayGo ? sayGo[0].toUpperCase() + sayGo.slice(1) : null;
  // Go both validates and continues: the screen always shows the same key.
  // A scene played without the voice (`voice: false` in scenes.json) keeps the plain "Go".
  const noVoice = () => content.scenes?.find((s) => s.id === factory.scene)?.voice === false;
  factoryForEngine.setPrompt = (kind) => {
    const k = kind === 'next' ? 'go' : kind;
    return factory.setPrompt(k, k === 'go' && !noVoice() ? goLabel ?? undefined : undefined);
  };

  const mic = createMicPolicy({ mic: (on) => robot.mic(on), setListening: (on) => factory.setListening(on, 'voice'), voice: voicePlay });
  const queue = createInputQueue({ onWaiting: (on) => mic.setWaiting(on) });
  if (voicePlay) {
    robot.onAction?.((action) => {
      if (queue.waiting) return queue.offer(actionToInput(action, { picks, scenes: content.scenes, shown: shownNames(shown, shownWords), carols: content.carols, onCarols: carolPage }));
      queue.stir();
      return null;
    });
  }
  // A child talking to the robot is someone playing: the wait starts its silence again, so that no
  // reminder cuts in while a child is still answering (the game never judges a voice by its timing).
  if (!offline) robot.onSpeech?.(() => queue.stir());
  const onVisibility = () => mic.setHidden(document.visibilityState === 'hidden');
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();

  // With the guide voice, a gesture travels with the line that follows it.
  let pendingGesture = null;
  const turn = (where) => {
    if (!guideVoice) return;
    Promise.resolve(robot.look(where, screenSide)).catch(() => {});
  };
  if (!guideVoice) robot.prewarm(knownTexts(content)).catch(() => {});

  // On the title screen the game takes no key; a click on its Go goes to the title, not to the engine.
  let onTitle = false;
  const titleGo = { handler: null };
  const showTitle = async () => {
    onTitle = true;
    try {
      await titleScreen({
        factory,
        lines: content.lines,
        offlineLines: offline ? content.offlineLines : null,
        guideVoice,
        showSubtitles,
        look: turn,
        screen,
        languages: { lang, langs, names: languageNames },
        music,
        titleGo,
        settings: {
          current: { ...session, lang, players, names },
          canListen: guideVoice && Boolean(robot.canPlayByVoice),
          screenSide: session.screen ?? config.screenSide ?? 'left',
          offlineVoices,
        },
      });
    } finally {
      onTitle = false;
    }
  };
  const nextInput = createInputs(picks, { factory, talkKey: canListen ? 'p' : null, queue, mic, onTitle: () => onTitle, titleGo, flightLane: () => flightLane, crane: () => crane });

  await showTitle();

  const abort = new AbortController();
  window.addEventListener('pagehide', () => abort.abort());

  const io = {
    factory: factoryForEngine,
    offlineSpeech: offline,
    async say(text, meta = {}) {
      const name = names[currentTurn - 1];
      // Alone and without a name there is no turn to announce.
      if (meta.category === 'turn' && alone) return;
      if (!offline && meta.category === 'turn' && name) {
        text = fillText(page.turnByName, { prenom: name });
        meta = { category: 'turn', detail: fillText(page.turnOf, { prenom: name }) };
      }
      // By voice, a line that asks the children something tells the guide what to have them say.
      const ask = voicePlay ? voiceDetail(meta.category, { page, go: content.go, shown, toyWords: shownWords, carols: carolLabels() }) : null;
      if (ask) meta = { ...meta, detail: [meta.detail, ask].filter(Boolean).join('. ') };
      if (pendingGesture && Date.now() - pendingGesture.at < 2000) meta = { ...meta, gesture: pendingGesture.move };
      pendingGesture = null;
      if (showSubtitles) factory.setSubtitle(text);
      factory.setSpeaking(true);
      try {
        await mic.speaking(() => robot.say(text, meta));
      } catch (error) {
        console.warn('say failed', error);
      } finally {
        factory.setSpeaking(false);
        factory.setSubtitle(null);
      }
    },
    async emote(move) {
      if (guideVoice && !offline) pendingGesture = { move, at: Date.now() };
      else robot.emote(move).catch((error) => console.warn('emote failed', error));
    },
    look: turn,
    nextInput,
    quiet: (on) => mic.setQuiet(on),
    title: () => showTitle(),
    ...(canListen ? { listen: (options) => (document.hidden ? Promise.resolve({ heard: false }) : robot.listen(options)) } : {}),
    sleep,
    random: Math.random,
    signal: abort.signal,
    store,
  };

  // `?autoplay=1` plays by itself (random accepted inputs, the Story from the menu) and `?fast=1`
  // does not wait for the voice: for tests, with `?mute=1`.
  const params = new URLSearchParams(location.search);
  if (params.has('fast')) {
    io.say = async (text) => {
      factory.setSubtitle(text);
      await sleep(350);
      factory.setSubtitle(null);
    };
  }
  if (params.has('autoplay')) {
    const candidates = [{ type: 'go' }, ...picks.map((p) => ({ type: 'pick', id: p.id })), { type: 'mode', key: params.get('autoplay') || '1' }];
    const goTo = factory.goTo.bind(factory);
    factoryForEngine.goTo = (id) => {
      console.info('[autoplay] scene', id);
      return goTo(id);
    };
    io.nextInput = async ({ timeoutMs, verdict } = {}) => {
      if (!timeoutMs) return null;
      // The flight's slingshot: the factory pulls the sleigh back as a child would, sometimes not
      // far enough (the little hop), and lets go.
      if (verdict?.({ type: 'pull', power: 1 }) === 'ok' && verdict({ type: 'go' }) !== 'ok') {
        const power = await factory.pullSling(Math.random() < 0.35 ? 0.3 : 1);
        return { type: 'pull', power };
      }
      await sleep(Math.min(timeoutMs, 450));
      const ok = candidates.filter((x) => !verdict || verdict(x) === 'ok');
      return ok.length ? ok[Math.floor(Math.random() * ok.length)] : null;
    };
  }

  await runGame(io, content);
}

main().catch((error) => {
  console.error(error);
  document.body.dataset.error = String(error?.message ?? error);
  window.startupFailed?.(error); // web/index.html: a few reloads, then a reload button on the splash
});
