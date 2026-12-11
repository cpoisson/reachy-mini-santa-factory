// Drawings of the start menu: the picture in the storybook (the factory house at night, Micro Duck
// in front of it) and one icon per workshop. Plain SVG strings, no text in them.

// Micro Duck, small: the rounded head with its big lens, the elf hat, the red collar, the legs.
const duck = `
<g class="f-art-duck">
  <ellipse cx="0" cy="62" rx="30" ry="6" fill="#0d1838" opacity="0.35"/>
  <rect x="-14" y="30" width="9" height="28" rx="3" fill="#efe6d4" stroke="#3a2a20" stroke-width="2.5"/>
  <rect x="5" y="30" width="9" height="28" rx="3" fill="#efe6d4" stroke="#3a2a20" stroke-width="2.5"/>
  <path d="M-22 58h20v6h-20zM2 58h20v6H2z" fill="#f3c26a" stroke="#3a2a20" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="-17" y="8" width="34" height="26" rx="7" fill="#f6efe2" stroke="#3a2a20" stroke-width="2.5"/>
  <ellipse cx="0" cy="6" rx="15" ry="6" fill="#d8343a" stroke="#3a2a20" stroke-width="2.5"/>
  <path d="M-30 -2c0-22 16-32 34-32s30 10 30 26c0 8-6 12-14 12h-40c-6 0-10-2-10-6z" fill="#f8f1e4" stroke="#3a2a20" stroke-width="2.5"/>
  <circle cx="10" cy="-14" r="11" fill="#d9b25a" stroke="#3a2a20" stroke-width="2.5"/>
  <circle cx="10" cy="-14" r="5.5" fill="#2a2a38"/>
  <circle cx="7" cy="-17" r="2" fill="#fff"/>
  <path d="M-16 -30c4-16 18-24 34-20c-6 4-10 10-10 18z" fill="#2fa35a" stroke="#3a2a20" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M-18 -30c10-4 22-4 30 0" fill="none" stroke="#e8f4ea" stroke-width="5" stroke-linecap="round"/>
  <circle cx="20" cy="-52" r="5" fill="#ffd21e" stroke="#3a2a20" stroke-width="2"/>
</g>`;

const fir = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -60l22 30h-10l16 22h-12l18 24h-68l18-24h-12l16-22h-10z" fill="#1f5a42"/><path d="M0 -60l10 14h-20zM-6 -30h12l-6 -6zM-8 -8h16" stroke="#eef4ff" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.9"/><rect x="-5" y="16" width="10" height="10" fill="#5a3826"/></g>`;

export const storyArt = `
<svg viewBox="0 0 400 440" aria-hidden="true">
  <defs>
    <linearGradient id="f-art-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1640"/><stop offset="1" stop-color="#2a4a92"/></linearGradient>
    <radialGradient id="f-art-moon" cx="0.5" cy="0.5" r="0.5"><stop offset="0.55" stop-color="#fff8dc"/><stop offset="1" stop-color="#fff8dc" stop-opacity="0"/></radialGradient>
    <clipPath id="f-art-clip"><rect x="0" y="0" width="400" height="440" rx="18"/></clipPath>
  </defs>
  <g clip-path="url(#f-art-clip)">
    <rect width="400" height="440" fill="url(#f-art-sky)"/>
    <circle cx="320" cy="70" r="42" fill="url(#f-art-moon)"/>
    <g fill="#fff6dc">
      <circle cx="40" cy="40" r="2.5"/><circle cx="96" cy="84" r="2"/><circle cx="160" cy="30" r="2.5"/><circle cx="250" cy="56" r="2"/>
      <circle cx="370" cy="150" r="2"/><circle cx="24" cy="150" r="2"/><circle cx="210" cy="110" r="1.6"/><circle cx="62" cy="200" r="1.6"/>
    </g>
    ${fir(44, 330, 1.0)}${fir(366, 334, 1.1)}${fir(330, 346, 0.7)}
    <!-- the house -->
    <path d="M60 330V196L200 92l140 104v134z" fill="#efe4d0"/>
    <path d="M40 206L200 84l160 122" fill="none" stroke="#f4f8ff" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M60 196L200 92l140 104" fill="none" stroke="#4a2c1c" stroke-width="7" stroke-linejoin="round"/>
    <g stroke="#4a2c1c" stroke-width="7" fill="none">
      <path d="M60 252h280M60 196v134M340 196v134M128 150v180M272 150v180"/>
      <path d="M60 252l68-56M340 252l-68-56"/>
    </g>
    <circle cx="200" cy="168" r="26" fill="#fff6e0" stroke="#c9963a" stroke-width="6"/>
    <path d="M200 168v-16M200 168l10 6" stroke="#3a2414" stroke-width="4" stroke-linecap="round"/>
    <g fill="#ffd77a" stroke="#4a2c1c" stroke-width="5">
      <rect x="80" y="208" width="34" height="32" rx="3"/><rect x="286" y="208" width="34" height="32" rx="3"/>
      <rect x="80" y="268" width="34" height="38" rx="3"/><rect x="286" y="268" width="34" height="38" rx="3"/>
    </g>
    <path d="M166 330v-50a34 34 0 0 1 68 0v50z" fill="#b8222b" stroke="#d9d2c4" stroke-width="7"/>
    <path d="M200 252v78" stroke="#7a1218" stroke-width="3"/>
    <circle cx="200" cy="226" r="13" fill="none" stroke="#2a6a42" stroke-width="7"/>
    <path d="M200 60l6 14 15 1-12 9 4 15-13-8-13 8 4-15-12-9 15-1z" fill="#ffd21e" stroke="#c98a14" stroke-width="2"/>
    <!-- snow -->
    <path d="M0 340c60-16 120-14 200-4s150 8 200-6v110H0z" fill="#e8eefc"/>
    <path d="M0 372c80-10 160-4 240 2s120 0 160-8" fill="none" stroke="#c7d2ee" stroke-width="4"/>
    <g transform="translate(298 334) scale(1.25)">${duck}</g>
  </g>
</svg>`;

// One icon per workshop, white on the bauble.
export const workshopIcons = {
  mail: `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="14" y="26" width="72" height="50" rx="7" fill="#fff"/><path d="M16 30l34 26 34-26" fill="none" stroke="var(--b)" stroke-width="6" stroke-linejoin="round"/><circle cx="50" cy="60" r="8" fill="var(--b)"/><circle cx="50" cy="60" r="4" fill="#fff"/></svg>`,
  machine: `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#fff" d="M44 12h12l2 10a29 29 0 0 1 8 3.4l8.6-5.6 8.5 8.5-5.6 8.6A29 29 0 0 1 81 46l10 2v12l-10 2a29 29 0 0 1-3.4 8l5.6 8.6-8.5 8.5-8.6-5.6A29 29 0 0 1 58 85l-2 10H44l-2-10a29 29 0 0 1-8-3.4l-8.6 5.6-8.5-8.5 5.6-8.6A29 29 0 0 1 19 62l-10-2V48l10-2a29 29 0 0 1 3.4-8l-5.6-8.6 8.5-8.5 8.6 5.6A29 29 0 0 1 42 22z" transform="translate(0 -4) scale(1 0.98)"/><circle cx="50" cy="50" r="13" fill="var(--b)"/></svg>`,
  wrap: `<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="18" y="42" width="64" height="44" rx="5" fill="#fff"/><rect x="13" y="32" width="74" height="14" rx="4" fill="#fff"/><rect x="45" y="32" width="10" height="54" fill="var(--b)"/><path d="M50 32c-6-14-24-18-24-6 0 6 12 6 24 6zM50 32c6-14 24-18 24-6 0 6-12 6-24 6z" fill="#fff" stroke="var(--b)" stroke-width="4" stroke-linejoin="round"/></svg>`,
  sleigh: `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M12 78h64c10 0 14-6 14-12" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M24 78v-10M62 78v-10" stroke="#fff" stroke-width="6"/><path d="M14 36c0-8 12-8 12 0v8h30l10-18c4-6 16-4 14 6l-8 32c-1 4-4 6-8 6H24c-6 0-10-4-10-10z" fill="#fff"/><circle cx="42" cy="34" r="12" fill="#fff" stroke="var(--b)" stroke-width="4"/></svg>`,
  flight: `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M8 62c14-4 26-4 38 0M14 76c12-4 22-4 32 0M22 48c8-2 16-2 24 0" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.8"/><path d="M68 18l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>`,
};
