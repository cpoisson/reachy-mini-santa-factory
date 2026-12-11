// The four badges Micro Duck earns in the Story (docs/specs/story.md), one per workshop, and the
// mystery letter he carries: drawn as SVG in a 100 × 100 box, for the tray of the HUD.
//   stamp  (mail, Madame Tampon): he kept his eyes open
//   bolt   (machine, Boulon):     he waited for the right moment
//   ribbon (wrap, the penguins):  he followed the beat
//   bell   (sleigh, Comète):      he did it gently

import { DUCK_FOOT, sealSvgPath } from "./seals.js";

export const BADGE_IDS = ["stamp", "bolt", "ribbon", "bell"];

const disc = (fill, ring) => `<circle cx="50" cy="50" r="45" fill="${fill}" stroke="${ring}" stroke-width="7"/><circle cx="50" cy="50" r="38.5" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="1.5"/>`;
const hex = (r) => Array.from({ length: 6 }, (_, i) => `${(50 + r * Math.cos((i * Math.PI) / 3)).toFixed(1)},${(51 + r * Math.sin((i * Math.PI) / 3)).toFixed(1)}`).join(" ");

const ART = {
  // a postage stamp with its perforated edge, a white heart in the middle
  stamp: `${disc("#fff6e0", "#b8222b")}<g transform="rotate(-8 50 50)"><rect x="27" y="21" width="46" height="58" rx="3" fill="#e5343a"/><rect x="27" y="21" width="46" height="58" rx="3" fill="none" stroke="#fff6e0" stroke-width="5" stroke-dasharray="0.1 7.3" stroke-linecap="round"/><rect x="33.5" y="27.5" width="33" height="45" rx="2" fill="none" stroke="#fff" stroke-width="2.2"/><path transform="translate(37.5 38) scale(0.25)" d="${sealSvgPath("heart")}" fill="#fff"/></g>`,
  // a golden hex bolt, seen from above
  bolt: `${disc("#fff6e0", "#b9822c")}<polygon points="${hex(29)}" fill="#f2c14a" stroke="#8a5a12" stroke-width="4" stroke-linejoin="round"/><polygon points="${hex(21)}" fill="none" stroke="#fff3c2" stroke-width="2.5" stroke-linejoin="round" opacity="0.8"/><circle cx="50" cy="51" r="11.5" fill="#8a5a12"/><circle cx="50" cy="51" r="7" fill="#5c3a08"/><path d="M41 44 A12 12 0 0 1 55 40" fill="none" stroke="#fff3c2" stroke-width="2.5" stroke-linecap="round"/>`,
  // a green bow of ribbon
  ribbon: `${disc("#fff6e0", "#1f7a43")}<g fill="#2fa35a" stroke="#17603a" stroke-width="3.2" stroke-linejoin="round"><path d="M46 55 L31 82 L41.5 76 L46.5 86 L53 58 Z"/><path d="M54 55 L69 82 L58.5 76 L53.5 86 L47 58 Z"/><path d="M50 49 C36 26 16 28 17 46 C18 64 38 62 50 49 Z"/><path d="M50 49 C64 26 84 28 83 46 C82 64 62 62 50 49 Z"/><circle cx="50" cy="49" r="8.5" fill="#39b868"/></g><path d="M24 43 C26 36 33 34 38 38" fill="none" stroke="#b9f0cb" stroke-width="2.5" stroke-linecap="round"/><path d="M62 38 C67 34 74 36 76 43" fill="none" stroke="#b9f0cb" stroke-width="2.5" stroke-linecap="round"/>`,
  // a silver sleigh bell on night blue
  bell: `${disc("#27407a", "#8fb3e8")}<circle cx="50" cy="26" r="6.5" fill="none" stroke="#f4f7fb" stroke-width="4"/><circle cx="50" cy="56" r="25" fill="#eef2f8" stroke="#9aa9c2" stroke-width="3.5"/><path d="M29 60 H71" stroke="#43506b" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="60" r="6.5" fill="#43506b"/><path d="M50 66 V78" stroke="#43506b" stroke-width="4.5" stroke-linecap="round"/><path d="M34 46 A20 20 0 0 1 48 35" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
};

export function badgeSvg(id) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${ART[id] ?? ART.stamp}</svg>`;
}

// The mystery letter: a cream envelope, a red wax seal with a duck foot on it.
export function mysteryLetterSvg() {
  return `<svg viewBox="0 0 100 74" aria-hidden="true"><rect x="3" y="3" width="94" height="68" rx="6" fill="#fff3d6" stroke="#c9a567" stroke-width="4"/><path d="M6 7 L50 42 L94 7" fill="none" stroke="#c9a567" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="44" r="19" fill="#c9262c"/><circle cx="50" cy="44" r="15.5" fill="#e5343a"/><path transform="translate(38.5 32.5) scale(0.23)" d="${DUCK_FOOT}" fill="#ffd0a0"/></svg>`;
}
