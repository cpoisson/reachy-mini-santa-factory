// The settings screen, over the title screen: language, players, way of playing, side of the screen.
// Opened by the gear button of the title screen or by SETTINGS_KEY. The mouse and the keyboard both
// work: Tab moves, the arrows move inside a row of choices, Entrée validates, Échap cancels.
// It reports changes; web/main.js saves them (web/settings.js) and reloads the page.

import { MAX_PLAYERS, MAX_NAME, normalizePlayers, resizePlayers } from './players.js';
import { changedSettings, playMode } from './settings.js';

// Use the language of the open settings screen until Apply reloads the page.
const OFFLINE_TEXT = {
  de: {
    title: 'Offline-Stimme', checking: 'Wird geprüft…', missing: 'Nicht installiert',
    downloading: 'Wird heruntergeladen…', ready: 'Verfügbar', error: 'Sprachpaket konnte nicht geprüft oder geladen werden',
    download: 'Herunterladen', retry: 'Erneut versuchen', enable: 'Offline-Stimme verwenden (Tastaturspiel)',
    names: 'Optionale Namen bleiben in diesem Browser, wo andere Roboter-Apps sie lesen können.',
  },
  en: {
    title: 'Offline speech', checking: 'Checking…', missing: 'Not installed', downloading: 'Downloading…',
    ready: 'Available', error: 'Could not check or download the voice pack', download: 'Download', retry: 'Retry',
    enable: 'Use offline speech (keyboard play)', names: 'Optional names stay in this browser, where other robot apps can read them.',
  },
  es: {
    title: 'Voz sin conexión', checking: 'Comprobando…', missing: 'No instalado',
    downloading: 'Descargando…', ready: 'Disponible', error: 'No se pudo comprobar ni descargar el paquete de voz',
    download: 'Descargar', retry: 'Reintentar', enable: 'Usar voz sin conexión (juego con teclado)',
    names: 'Los nombres son opcionales y se guardan en este navegador, donde otras aplicaciones del robot pueden leerlos.',
  },
  fr: {
    title: 'Voix hors ligne', checking: 'Vérification…', missing: 'Non installé',
    downloading: 'Téléchargement…', ready: 'Disponible', error: 'Impossible de vérifier ou de télécharger le pack vocal',
    download: 'Télécharger', retry: 'Réessayer', enable: 'Utiliser la voix hors ligne (jeu au clavier)',
    names: 'Noms facultatifs. Ils restent dans ce navigateur, où les autres applications du robot peuvent les lire.',
  },
  pt: {
    title: 'Voz offline', checking: 'A verificar…', missing: 'Não instalado',
    downloading: 'A descarregar…', ready: 'Disponível', error: 'Não foi possível verificar ou descarregar o pacote de voz',
    download: 'Descarregar', retry: 'Tentar novamente', enable: 'Usar voz offline (jogar com o teclado)',
    names: 'Os nomes são opcionais e ficam neste navegador, onde outras aplicações do robô os podem ler.',
  },
};

/** The key that opens the settings on the title screen: the same in every language, never a game key. */
export const SETTINGS_KEY_NAME = 'Tab';

export const settingsOpen = () => Boolean(document.querySelector('.settings-panel'));

/** A gear, drawn in the current text colour. */
export function gearIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('gear');
  svg.innerHTML =
    '<circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="3.6" stroke-dasharray="2.83 2.83"/>' +
    '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2.4"/>' +
    '<circle cx="12" cy="12" r="2" fill="currentColor"/>';
  return svg;
}

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};

let uid = 0;

/**
 * Opens the screen. `current`: the settings in use ({ lang, players, names, play, screen }).
 * `texts`: the pack's screen texts. `langs`: [{ code, name }]. `canListen`: the robot can hear a child
 * (else « À la voix » is greyed). `showScreen`: the guide voice is in use (else no screen row).
 * `screenSide`: the side in use when `current.screen` is null. `offlineVoices`: optional app capability
 * with `languages`, `version`, `status(lang)` and `download(lang)`. `safeShell`: optional, reads or sets
 * the app's SafeShell; it is not a setting of this browser, and validating applies it without a reload.
 * Resolves with `{ settings }` (changed), `{ forget: true }` (forget names), or null (cancel or no change).
 */
export function openSettings(current, { texts = {}, langs = [], canListen = false, showScreen = false, screenSide = 'left', offlineVoices = null, safeShell = null } = {}) {
  const id = `settings-${++uid}`;
  let players = Math.min(MAX_PLAYERS, Math.max(1, current.players || 1));
  let names = resizePlayers(current.names ?? [], players);

  const panel = el('div', 'settings-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', `${id}-title`);
  const box = el('form', 'settings-box');
  box.noValidate = true;
  const title = el('h2', 'settings-title');
  title.id = `${id}-title`;
  title.append(gearIcon(), texts.settings ?? '');

  // A row: its name on the left, its controls on the right.
  const row = (label, ...content) => {
    const section = el('section', 'settings-row');
    const name = el('h3', 'settings-label', label);
    name.id = `${id}-${++uid}`;
    const body = el('div', 'settings-body');
    body.setAttribute('role', 'group');
    body.setAttribute('aria-labelledby', name.id);
    body.append(...content);
    section.append(name, body);
    return section;
  };
  // A row of big choices: radio buttons drawn as tiles.
  const choices = (name, options, selected, cls = '') => {
    const group = el('div', `settings-choices ${cls}`.trim());
    for (const option of options) {
      const tile = el('label', 'settings-choice');
      const input = el('input');
      input.type = 'radio';
      input.name = `${id}-${name}`;
      input.value = option.value;
      input.checked = option.value === selected;
      input.disabled = Boolean(option.disabled);
      const words = el('span', 'settings-choice-text');
      words.append(el('b', 'settings-choice-name', option.label));
      if (option.hint != null) {
        const hint = el('span', 'settings-choice-hint', option.hint);
        words.append(hint);
        option.hintEl = hint;
      }
      tile.append(input, words);
      group.append(tile);
    }
    return group;
  };
  const chosen = (name) => box.querySelector(`input[name="${id}-${name}"]:checked`)?.value ?? null;

  // 1. Language: each one named in its own language.
  const langChoices = choices('lang', langs.map((l) => ({ value: l.code, label: l.name })), current.lang, 'settings-choices--lang');
  const selectedLang = () => chosen('lang') ?? current.lang;
  const offlineTexts = OFFLINE_TEXT[current.lang] ?? OFFLINE_TEXT.en;
  const offeredLanguages = offlineVoices?.languages ?? [];
  const offersOffline = offeredLanguages.length > 0;
  const offersSelected = () => offeredLanguages.includes(selectedLang());
  const status = el('p', 'settings-note');
  status.setAttribute('role', 'status');
  const download = el('button', 'settings-btn settings-btn--offline', offlineTexts.download);
  download.type = 'button';
  const optIn = el('label', 'settings-switch');
  const offlineBox = el('input');
  offlineBox.type = 'checkbox';
  optIn.append(offlineBox, el('span', 'settings-switch-track'), el('span', null, offlineTexts.enable));
  const offlineRow = row(offlineTexts.title, status, download, optIn);
  let optedInLang = current.offlineVoiceLang;
  const offlineSelected = () => offersSelected() && optedInLang === selectedLang();
  const packStates = new Map();
  let closed = false;

  // 2. Players: how many, then the names, folded away.
  const count = el('output', 'settings-count');
  const minus = el('button', 'settings-step', '−');
  const plus = el('button', 'settings-step', '+');
  minus.type = plus.type = 'button';
  minus.setAttribute('aria-label', '−');
  plus.setAttribute('aria-label', '+');
  const stepper = el('div', 'settings-stepper');
  stepper.append(minus, count, plus);
  const toggle = el('label', 'settings-switch');
  const toggleBox = el('input');
  toggleBox.type = 'checkbox';
  toggleBox.checked = names.some(Boolean);
  toggle.append(toggleBox, el('span', 'settings-switch-track'), el('span', null, texts.playersNames ?? ''));
  const top = el('div', 'settings-players');
  top.append(stepper, toggle);
  const list = el('div', 'settings-names');
  const forget = el('button', 'settings-btn settings-btn--forget', texts.playersForget);
  forget.type = 'button';
  const namesBox = el('div', 'settings-names-box');
  const namesNote = el('p', 'settings-note', texts.playersNote);
  namesBox.append(list, namesNote, forget);

  // 3. Way of playing: automatic, by voice, by keys. By voice only when the robot can hear.
  const modeLabel = (mode) => (mode === 'voice' ? texts.playVoice : texts.playKeys);
  const play = canListen ? current.play : current.play === 'voice' ? 'auto' : current.play;
  const playOptions = [
    { value: 'auto', label: texts.playAuto, hint: '' },
    { value: 'voice', label: texts.playVoice, hint: texts.playVoiceHint, disabled: !canListen },
    { value: 'keys', label: texts.playKeys, hint: texts.playKeysHint },
  ];
  const playChoices = choices('play', playOptions, play, 'settings-choices--play');
  // A « voice » chosen elsewhere stays chosen until another choice is made here.
  let playTouched = false;
  playChoices.addEventListener('change', () => { playTouched = true; });
  const autoHint = playOptions[0].hintEl;
  const playNote = el('p', 'settings-note', texts.playNoVoice);
  const voiceChoice = playChoices.querySelector('input[value="voice"]');
  function renderPlay() {
    const listening = canListen && !offlineSelected();
    voiceChoice.disabled = !listening;
    playNote.hidden = listening;
    autoHint.textContent = `${texts.playAutoHint ?? ''} ${modeLabel(playMode({ play: 'auto', players, canListen: listening }))}`.trim();
    namesNote.textContent = (offlineSelected() ? offlineTexts.names : texts.playersNote) ?? '';
  }
  function renderOffline() {
    const selected = offersSelected();
    const state = packStates.get(selectedLang()) ?? 'checking';
    offlineRow.hidden = !selected;
    status.textContent = offlineTexts[state];
    const focusOptIn = selected && state === 'ready' && document.activeElement === download;
    download.hidden = state === 'ready';
    download.setAttribute('aria-disabled', String(state === 'checking' || state === 'downloading'));
    download.textContent = state === 'error' ? offlineTexts.retry : offlineTexts.download;
    offlineBox.checked = offlineSelected();
    offlineBox.disabled = !offlineBox.checked && state !== 'ready';
    if (focusOptIn) offlineBox.focus();
    renderPlay();
  }
  async function checkPack(install = false) {
    const lang = selectedLang();
    const state = packStates.get(lang);
    if (!offersSelected() || state === 'checking' || state === 'downloading' || (install && state === 'ready')) return;
    packStates.set(lang, install ? 'downloading' : 'checking');
    renderOffline();
    let result = 'error';
    try {
      const pack = await (install ? offlineVoices.download : offlineVoices.status)(lang);
      if (pack?.supported === true) {
        if (pack.ready === true && pack.version === offlineVoices.version) result = 'ready';
        else if (pack.ready === false && !install) result = 'missing';
      }
    } catch { /* a failed check or install can be retried */ }
    packStates.set(lang, result);
    if (!closed && lang === selectedLang()) renderOffline();
  }
  if (offersOffline) {
    langChoices.addEventListener('change', () => {
      renderOffline();
      void checkPack();
    });
    download.addEventListener('click', () => checkPack(true));
    offlineBox.addEventListener('change', () => {
      optedInLang = offlineBox.checked ? selectedLang() : null;
      renderOffline();
    });
    renderOffline();
  }

  // 4. Side of the screen, only with the guide voice (he turns his head towards it).
  const shownSide = current.screen ?? screenSide;
  const screenChoices = showScreen
    ? choices('screen', [
        { value: 'left', label: texts.screenLeft },
        { value: 'right', label: texts.screenRight },
      ], shownSide)
    : null;

  // 5. SafeShell, in the app: shown once the app has told its state.
  const safeSwitch = el('label', 'settings-switch');
  const safeBox = el('input');
  safeBox.type = 'checkbox';
  safeSwitch.append(safeBox, el('span', 'settings-switch-track'), el('span', null, texts.safeShell ?? ''));
  const safeRow = row('SafeShell', safeSwitch);
  safeRow.hidden = true;
  let safeWas = null;
  safeShell?.().then((state) => {
    safeWas = safeBox.checked = state.enabled;
    safeBox.disabled = !state.available;
    safeRow.hidden = false;
  }).catch(() => {});

  const actions = el('div', 'settings-actions');
  const cancel = el('button', 'settings-btn', texts.cancel);
  cancel.type = 'button';
  const ok = el('button', 'settings-btn settings-btn--ok', texts.ok);
  ok.type = 'submit';
  actions.append(cancel, ok);

  box.append(
    title,
    ...(langs.length > 1 ? [row(texts.language, langChoices)] : []),
    row(texts.players, top, namesBox),
    ...(offersOffline ? [offlineRow] : []),
    row(texts.play, playChoices, playNote),
    ...(screenChoices ? [row(texts.screenSide, screenChoices)] : []),
    safeRow,
    actions,
  );
  panel.append(box);

  const read = () => [...list.querySelectorAll('input')].map((input) => input.value);
  function render() {
    count.value = String(players);
    count.textContent = String(players);
    minus.disabled = players <= 1;
    plus.disabled = players >= MAX_PLAYERS;
    namesBox.hidden = !toggleBox.checked;
    list.replaceChildren(...names.map((name, i) => {
      const input = el('input', 'settings-name');
      input.type = 'text';
      input.maxLength = MAX_NAME;
      input.value = name;
      input.placeholder = `${texts.assistant ?? ''} ${i + 1}`.trim();
      input.setAttribute('aria-label', input.placeholder);
      input.autocomplete = 'off';
      input.spellcheck = false;
      return input;
    }));
    renderPlay();
  }
  const resize = (delta) => {
    names = resizePlayers(read(), players + delta);
    players = names.length;
    render();
  };
  minus.addEventListener('click', () => resize(-1));
  plus.addEventListener('click', () => resize(1));
  toggleBox.addEventListener('change', () => {
    names = resizePlayers(read(), players);
    render();
    if (toggleBox.checked) list.querySelector('input')?.focus();
  });
  render();

  return new Promise((resolve) => {
    const before = document.activeElement;
    const close = (result) => {
      closed = true;
      panel.remove();
      before?.focus?.();
      resolve(result);
    };
    box.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (ok.disabled) return;
      if (safeWas !== null && safeBox.checked !== safeWas) {
        ok.disabled = true;
        try {
          safeWas = (await safeShell(safeBox.checked)).enabled;
        } catch {
          // Not applied: the screen stays open, on what the app last said.
          safeBox.checked = safeWas;
          ok.disabled = false;
          return;
        }
        if (closed) return;
      }
      const typed = toggleBox.checked ? normalizePlayers(read()) ?? [] : [];
      const side = chosen('screen');
      const settings = changedSettings(current, {
        lang: selectedLang(),
        offlineVoiceLang: optedInLang,
        players,
        names: typed,
        play: playTouched ? chosen('play') ?? current.play : current.play,
        screen: side && side !== shownSide ? side : current.screen,
      });
      close(settings ? { settings } : null);
    });
    cancel.addEventListener('click', () => close(null));
    forget.addEventListener('click', () => close({ forget: true }));
    panel.addEventListener('keydown', (event) => {
      event.stopPropagation(); // typing a name must not pick a toy or start the game
      if (event.key === 'Escape') {
        event.preventDefault();
        close(null);
      } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
        // On a choice, the switch or a name: Entrée validates. On a button, it presses that button.
        event.preventDefault();
        box.requestSubmit();
      } else if (event.key === 'Tab') {
        // Tab stays inside the screen.
        const focusable = [...box.querySelectorAll('button, input')].filter(
          (node) => !node.disabled && node.offsetParent !== null && (node.type !== 'radio' || node.checked || !box.querySelector(`input[name="${node.name}"]:checked:not(:disabled)`)),
        );
        const first = focusable[0];
        const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    document.body.append(panel);
    (box.querySelector('input:checked:not(:disabled)') ?? ok).focus();
    if (offersOffline) void checkPack();
  });
}
