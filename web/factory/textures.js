// Every texture of the factory is drawn here on a canvas: no image file.

import * as THREE from "three";
import { drawSeal, drawDuckFoot } from "./seals.js";

export const FONT = `"Arial Rounded MT Bold", "Chalkboard SE", "Trebuchet MS", "Verdana", sans-serif`;
export const FONT_FUN = `"Chalkboard SE", "Marker Felt", "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`;

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

export function canvasTexture(w, h, draw, o = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (o.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...o.repeat);
  }
  return t;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export function fitText(g, text, maxW, size, weight = "bold", font = FONT) {
  let s = size;
  g.font = `${weight} ${s}px ${font}`;
  while (s > 10 && g.measureText(text).width > maxW) {
    s -= 2;
    g.font = `${weight} ${s}px ${font}`;
  }
  return s;
}

// A small smiling face drawn on a canvas (used on paper, baubles, the toy box).
export function drawSmiley(g, x, y, r, ink = "#3a2414", cheeks = "rgba(255,120,140,0.55)") {
  g.save();
  g.fillStyle = ink;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(x + s * r * 0.36, y - r * 0.18, r * 0.12, r * 0.16, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (cheeks) {
    g.fillStyle = cheeks;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + s * r * 0.55, y + r * 0.12, r * 0.15, r * 0.1, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = ink;
  g.lineWidth = r * 0.12;
  g.lineCap = "round";
  g.beginPath();
  g.arc(x, y + r * 0.02, r * 0.38, Math.PI * 0.15, Math.PI * 0.85);
  g.stroke();
  g.restore();
}

export const glowTexture = () =>
  cached("glow", () =>
    canvasTexture(128, 128, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, "rgba(255,255,255,1)");
      r.addColorStop(0.25, "rgba(255,255,255,0.55)");
      r.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
    }),
  );

// White disc, coloured ring, coloured seal: the badge of a pick on bags, hoppers, chimneys.
export function badgeTexture(pick) {
  return cached(`badge:${pick.id}`, () =>
    canvasTexture(256, 256, (g, w) => {
      g.beginPath();
      g.arc(w / 2, w / 2, w * 0.47, 0, Math.PI * 2);
      g.fillStyle = "#fffaf0";
      g.fill();
      g.lineWidth = w * 0.06;
      g.strokeStyle = pick.color;
      g.stroke();
      drawSeal(g, pick.seal, w / 2, w / 2 + 2, w * 0.62, pick.color, "rgba(0,0,0,0.18)", 6);
    }),
  );
}

export function labelTexture(text, o = {}) {
  const w = o.w ?? 512, h = o.h ?? 128;
  return cached(`label:${text}:${JSON.stringify(o)}`, () =>
    canvasTexture(w, h, (g) => {
      const pad = h * 0.08;
      roundRect(g, pad, pad, w - 2 * pad, h - 2 * pad, h * 0.22);
      g.fillStyle = o.bg ?? "#fff4dc";
      g.fill();
      if (o.border !== false) {
        g.lineWidth = h * 0.06;
        g.strokeStyle = o.border ?? "#b2452e";
        g.stroke();
      }
      const size = fitText(g, text, w - 4 * pad, h * (o.size ?? 0.52), "bold", o.font ?? FONT);
      g.fillStyle = o.fg ?? "#5a2a12";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, h / 2 + size * 0.06);
    }),
  );
}

// The front of the toy box: yellow, a big smile, rosy cheeks, painted stars and dots.
export function toyBoxFaceTexture() {
  return cached("boxface", () =>
    canvasTexture(1440, 800, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, "#ffd84d");
      grd.addColorStop(1, "#ffc21f");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      // painted border
      g.lineWidth = 26;
      g.strokeStyle = "#ef4a3c";
      roundRect(g, 40, 40, w - 80, h - 80, 60);
      g.stroke();
      g.setLineDash([2, 44]);
      g.lineCap = "round";
      g.lineWidth = 16;
      g.strokeStyle = "#fff6d0";
      roundRect(g, 76, 76, w - 152, h - 152, 40);
      g.stroke();
      g.setLineDash([]);
      // stars and hearts around
      const deco = [
        [170, 170, "star", "#2fa35a"], [1270, 170, "star", "#2fa35a"], [160, 560, "heart", "#e5343a"],
        [1280, 560, "heart", "#e5343a"], [300, 380, "tree", "#2fa35a"], [1140, 380, "tree", "#2fa35a"],
      ];
      for (const [x, y, s, c] of deco) drawSeal(g, s, x, y, 90, c, "#fff6d0", 10);
      // cheeks (the eyes are 3D)
      g.fillStyle = "rgba(255, 110, 130, 0.55)";
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(w / 2 + s * 330, h * 0.38, 95, 55, 0, 0, Math.PI * 2);
        g.fill();
      }
      // the smile
      g.strokeStyle = "#7a2d12";
      g.lineWidth = 34;
      g.lineCap = "round";
      g.beginPath();
      g.arc(w / 2, h * 0.08, 340, Math.PI * 0.3, Math.PI * 0.7);
      g.stroke();
      g.fillStyle = "#e5343a";
      g.beginPath();
      g.arc(w / 2, h * 0.08 + 300, 70, 0, Math.PI);
      g.fill();
    }),
  );
}

export function wallpaperTexture() {
  return cached("wallpaper", () =>
    canvasTexture(
      256,
      256,
      (g, w, h) => {
        g.fillStyle = "#f7e2b7";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#f1d197";
        g.fillRect(0, 0, w / 4, h);
        g.fillRect(w / 2, 0, w / 4, h);
        drawSeal(g, "star", w * 0.375, h * 0.25, 34, "#e9b64a");
        drawSeal(g, "heart", w * 0.875, h * 0.75, 30, "#ea8a78");
        drawSeal(g, "tree", w * 0.375, h * 0.75, 32, "#8cc79a");
        drawSeal(g, "star", w * 0.875, h * 0.25, 26, "#e9b64a");
      },
      { repeat: [10, 3] },
    ),
  );
}

export function woodTexture(repeat = [6, 6]) {
  return cached(`wood:${repeat}`, () =>
    canvasTexture(
      256,
      256,
      (g, w, h) => {
        const cols = ["#c98b52", "#bd7f47", "#d29659", "#c4864d"];
        for (let i = 0; i < 4; i++) {
          g.fillStyle = cols[i];
          g.fillRect(0, (i * h) / 4, w, h / 4);
          g.fillStyle = "rgba(90, 45, 15, 0.35)";
          g.fillRect(0, (i * h) / 4, w, 3);
          g.fillRect(((i * 97) % w), (i * h) / 4, 3, h / 4);
          g.strokeStyle = "rgba(120, 70, 30, 0.18)";
          g.lineWidth = 2;
          for (let k = 0; k < 3; k++) {
            g.beginPath();
            const y = (i * h) / 4 + 12 + k * 18;
            g.moveTo(0, y);
            g.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y + 2);
            g.stroke();
          }
        }
      },
      { repeat },
    ),
  );
}

export function snowTexture() {
  return cached("snow", () =>
    canvasTexture(
      256,
      256,
      (g, w, h) => {
        g.fillStyle = "#f4f8ff";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
          g.fillStyle = Math.random() < 0.5 ? "rgba(190, 210, 240, 0.35)" : "rgba(255,255,255,0.9)";
          g.beginPath();
          g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 0, Math.PI * 2);
          g.fill();
        }
      },
      { repeat: [30, 30] },
    ),
  );
}

// Wrapping paper: the colour of a pick, its seal and small smiling faces.
export function paperTexture(pick) {
  return cached(`paper:${pick.id}`, () =>
    canvasTexture(
      256,
      256,
      (g, w, h) => {
        g.fillStyle = pick.color;
        g.fillRect(0, 0, w, h);
        const light = "rgba(255,255,255,0.85)";
        drawSeal(g, pick.seal, w * 0.25, h * 0.25, 70, light);
        drawSeal(g, pick.seal, w * 0.75, h * 0.75, 70, light);
        g.fillStyle = "rgba(255,255,255,0.9)";
        for (const [x, y] of [[w * 0.75, h * 0.25], [w * 0.25, h * 0.75]]) {
          g.beginPath();
          g.arc(x, y, 34, 0, Math.PI * 2);
          g.fill();
          drawSmiley(g, x, y, 30, "#3a2414", null);
        }
      },
      { repeat: [2, 2] },
    ),
  );
}

// A smiling bauble: the face sits at u = 0.25, the +z side of a SphereGeometry.
export function baubleTexture(color) {
  return cached(`bauble:${color}`, () =>
    canvasTexture(256, 128, (g, w, h) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,0.35)";
      g.fillRect(0, h * 0.18, w, 6);
      g.fillRect(0, h * 0.8, w, 6);
      drawSmiley(g, w * 0.25, h * 0.52, 30, "#2a1a10", "rgba(255,170,190,0.8)");
    }),
  );
}

// Front of a present to load: a colour, a ribbon and `n` big dots (its size).
export function dotsTexture(n, color) {
  return cached(`dots:${n}:${color}`, () =>
    canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff3c4";
      g.fillRect(w * 0.44, 0, w * 0.12, h);
      g.fillRect(0, h * 0.44, w, h * 0.12);
      const pos = n === 1 ? [[0.5, 0.5]] : n === 2 ? [[0.3, 0.3], [0.7, 0.7]] : [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]];
      for (const [x, y] of pos) {
        g.beginPath();
        g.arc(x * w, y * h, 34, 0, Math.PI * 2);
        g.fillStyle = "#ffffff";
        g.fill();
        g.lineWidth = 8;
        g.strokeStyle = "#3a2414";
        g.stroke();
      }
    }),
  );
}

export function envelopeTexture() {
  return cached("envelope", () =>
    canvasTexture(256, 176, (g, w, h) => {
      g.fillStyle = "#fff6e4";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#e1c79e";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(4, 4);
      g.lineTo(w / 2, h * 0.58);
      g.lineTo(w - 4, 4);
      g.moveTo(4, h - 4);
      g.lineTo(w * 0.4, h * 0.5);
      g.moveTo(w - 4, h - 4);
      g.lineTo(w * 0.6, h * 0.5);
      g.stroke();
      g.strokeStyle = "#c9a878";
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
    }),
  );
}

// The toys, drawn flat for the order letter.
export function drawToy(g, id, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.lineJoin = "round";
  g.lineCap = "round";
  g.lineWidth = 4;
  g.strokeStyle = "#3a2414";
  const fillStroke = (c) => {
    g.fillStyle = c;
    g.fill();
    g.stroke();
  };
  const circle = (cx, cy, r, c) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    fillStroke(c);
  };
  const rect = (rx, ry, rw, rh, c, r = 6) => {
    g.beginPath();
    g.roundRect(rx, ry, rw, rh, r);
    fillStroke(c);
  };
  switch (id) {
    case "train":
      rect(-44, -14, 56, 30, "#e5343a");
      rect(4, -34, 30, 50, "#2fa35a");
      rect(-34, -32, 14, 18, "#3a3a3a", 3);
      circle(-28, 22, 11, "#ffd21e");
      circle(0, 22, 11, "#ffd21e");
      circle(26, 22, 11, "#ffd21e");
      break;
    case "teddy":
    case "teddy_with_propeller":
      circle(-24, -30, 12, "#b9773f");
      circle(24, -30, 12, "#b9773f");
      circle(0, 16, 30, "#c8884c");
      circle(0, -14, 26, "#c8884c");
      circle(0, -6, 10, "#f1d3a8");
      circle(-9, -18, 3.5, "#3a2414");
      circle(9, -18, 3.5, "#3a2414");
      if (id === "teddy_with_propeller") {
        g.beginPath();
        g.moveTo(0, -40);
        g.lineTo(0, -52);
        g.stroke();
        g.beginPath();
        g.ellipse(-18, -54, 18, 5, 0, 0, Math.PI * 2);
        fillStroke("#e5343a");
        g.beginPath();
        g.ellipse(18, -54, 18, 5, 0, 0, Math.PI * 2);
        fillStroke("#ffd21e");
      }
      break;
    case "robot":
      rect(-22, -44, 44, 34, "#9fb6c8");
      rect(-28, -6, 56, 46, "#6f8ea8");
      circle(-9, -28, 6, "#ffd21e");
      circle(9, -28, 6, "#ffd21e");
      rect(-12, 8, 24, 14, "#e5343a", 3);
      g.beginPath();
      g.moveTo(0, -44);
      g.lineTo(0, -54);
      g.stroke();
      circle(0, -56, 5, "#e5343a");
      break;
    case "rocket":
      g.beginPath();
      g.moveTo(0, -50);
      g.quadraticCurveTo(22, -26, 18, 24);
      g.lineTo(-18, 24);
      g.quadraticCurveTo(-22, -26, 0, -50);
      fillStroke("#f4f1ea");
      g.beginPath();
      g.moveTo(-18, 6);
      g.lineTo(-32, 34);
      g.lineTo(-16, 24);
      fillStroke("#e5343a");
      g.beginPath();
      g.moveTo(18, 6);
      g.lineTo(32, 34);
      g.lineTo(16, 24);
      fillStroke("#e5343a");
      circle(0, -12, 9, "#5ab4e5");
      g.beginPath();
      g.moveTo(-10, 26);
      g.lineTo(0, 46);
      g.lineTo(10, 26);
      fillStroke("#ffb21e");
      break;
    case "drum":
      g.beginPath();
      g.ellipse(0, 18, 36, 12, 0, 0, Math.PI * 2);
      fillStroke("#c33");
      rect(-36, -18, 72, 36, "#e5343a", 2);
      g.beginPath();
      g.ellipse(0, -18, 36, 12, 0, 0, Math.PI * 2);
      fillStroke("#fff3dc");
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        g.moveTo(-36 + i * 18, -10);
        g.lineTo(-27 + i * 18, 26);
      }
      g.strokeStyle = "#ffd21e";
      g.stroke();
      break;
    case "kite":
      g.beginPath();
      g.moveTo(0, -48);
      g.lineTo(30, -8);
      g.lineTo(0, 30);
      g.lineTo(-30, -8);
      g.closePath();
      fillStroke("#2fa35a");
      g.beginPath();
      g.moveTo(0, -48);
      g.lineTo(0, 30);
      g.moveTo(-30, -8);
      g.lineTo(30, -8);
      g.stroke();
      g.beginPath();
      g.moveTo(0, 30);
      g.bezierCurveTo(-14, 40, 14, 46, 0, 56);
      g.stroke();
      circle(-6, 40, 5, "#e5343a");
      circle(6, 50, 5, "#ffd21e");
      break;
    case "car":
      g.beginPath();
      g.moveTo(-44, 14);
      g.lineTo(-44, -4);
      g.lineTo(-24, -8);
      g.lineTo(-12, -28);
      g.lineTo(18, -28);
      g.lineTo(30, -8);
      g.lineTo(44, -4);
      g.lineTo(44, 14);
      g.closePath();
      fillStroke("#e5343a");
      rect(-8, -24, 22, 14, "#bfe4ff", 3);
      circle(-24, 16, 11, "#3a3a3a");
      circle(24, 16, 11, "#3a3a3a");
      break;
    case "doll":
      g.beginPath();
      g.moveTo(-26, 44);
      g.lineTo(0, -6);
      g.lineTo(26, 44);
      g.closePath();
      fillStroke("#e5343a");
      circle(0, -20, 20, "#f6d3b0");
      g.beginPath();
      g.arc(0, -24, 22, Math.PI, 0);
      fillStroke("#ffd21e");
      circle(-7, -18, 3, "#3a2414");
      circle(7, -18, 3, "#3a2414");
      break;
    case "giant_rubber_duck":
      circle(0, 14, 32, "#ffd21e");
      circle(18, -20, 20, "#ffd21e");
      g.beginPath();
      g.ellipse(40, -16, 12, 6, 0, 0, Math.PI * 2);
      fillStroke("#ff8a1e");
      circle(22, -24, 4, "#3a2414");
      break;
    case "sock_with_wheels":
      g.beginPath();
      g.moveTo(-18, -48);
      g.lineTo(10, -48);
      g.lineTo(10, 0);
      g.quadraticCurveTo(40, 4, 38, 20);
      g.lineTo(-18, 20);
      g.closePath();
      fillStroke("#2fa35a");
      rect(-18, -48, 28, 12, "#fff3dc", 3);
      circle(-8, 28, 9, "#3a3a3a");
      circle(26, 28, 9, "#3a3a3a");
      break;
    case "square_ball":
      rect(-30, -30, 60, 60, "#e5343a", 10);
      g.beginPath();
      g.moveTo(-30, 0);
      g.lineTo(30, 0);
      g.moveTo(0, -30);
      g.lineTo(0, 30);
      g.strokeStyle = "#fff3dc";
      g.lineWidth = 8;
      g.stroke();
      break;
    default:
      rect(-30, -24, 60, 50, "#e5343a");
      g.fillStyle = "#ffd21e";
      g.fillRect(-6, -24, 12, 50);
  }
  g.restore();
}

// The order letter of the machine: the toy wanted and the three seals, in order.
export function orderTexture(toyId, steps, pickById) {
  return canvasTexture(384, 448, (g, w, h) => {
    g.fillStyle = "#fffaf0";
    roundRect(g, 8, 8, w - 16, h - 16, 24);
    g.fill();
    g.lineWidth = 10;
    g.strokeStyle = "#e5343a";
    g.stroke();
    g.setLineDash([16, 14]);
    g.lineWidth = 6;
    g.strokeStyle = "#2fa35a";
    roundRect(g, 26, 26, w - 52, h - 52, 16);
    g.stroke();
    g.setLineDash([]);
    drawToy(g, toyId, w / 2, h * 0.38, 190);
    const n = steps.length;
    steps.forEach((id, i) => {
      const p = pickById(id);
      if (!p) return;
      const x = w / 2 + (i - (n - 1) / 2) * 104;
      const y = h * 0.8;
      g.beginPath();
      g.arc(x, y, 42, 0, Math.PI * 2);
      g.fillStyle = p.color;
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = "#fff";
      g.stroke();
      drawSeal(g, p.seal, x, y + 2, 52, "#fff");
    });
  });
}

// The Hub: the big board of the night's deliveries.
export function hubTexture(title, subtitle, picks) {
  return cached(`hub:${title}:${subtitle}`, () =>
    canvasTexture(1024, 640, (g, w, h) => {
      g.fillStyle = "#1f4d3a";
      roundRect(g, 0, 0, w, h, 40);
      g.fill();
      g.lineWidth = 22;
      g.strokeStyle = "#b5733c";
      g.stroke();
      g.fillStyle = "#ffd21e";
      g.textAlign = "center";
      fitText(g, title, w * 0.8, 120, "bold", FONT_FUN);
      g.fillText(title, w / 2, 130);
      g.fillStyle = "#f5f1e6";
      fitText(g, subtitle, w * 0.85, 46);
      g.fillText(subtitle, w / 2, 195);
      const rows = 4;
      for (let i = 0; i < rows; i++) {
        const y = 270 + i * 88;
        const p = picks[i % picks.length];
        g.fillStyle = "rgba(255,255,255,0.1)";
        roundRect(g, 70, y - 34, w - 140, 70, 18);
        g.fill();
        if (p) {
          g.beginPath();
          g.arc(120, y, 26, 0, Math.PI * 2);
          g.fillStyle = p.color;
          g.fill();
          drawSeal(g, p.seal, 120, y + 1, 32, "#fff");
        }
        drawSmiley(g, 200, y, 28, "#f5f1e6", null);
        g.fillStyle = "rgba(255,255,255,0.75)";
        for (let k = 0; k < 5; k++) {
          roundRect(g, 260 + k * 110, y - 8, 80 - (k % 2) * 30, 16, 8);
          g.fill();
        }
        g.strokeStyle = "#7fe08e";
        g.lineWidth = 12;
        g.beginPath();
        g.moveTo(w - 160, y);
        g.lineTo(w - 136, y + 22);
        g.lineTo(w - 96, y - 22);
        g.stroke();
      }
    }),
  );
}

// The front grille of the small golden machine.
export function grilleTexture() {
  return cached("grille", () =>
    canvasTexture(256, 128, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, w, h);
      grd.addColorStop(0, "#f7d77a");
      grd.addColorStop(1, "#c99a2e");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(90, 60, 10, 0.55)";
      for (let y = 10; y < h - 6; y += 12)
        for (let x = 10 + ((y / 12) % 2) * 6; x < w - 6; x += 12) {
          g.beginPath();
          g.arc(x, y, 3.2, 0, Math.PI * 2);
          g.fill();
        }
    }),
  );
}

export function stripesTexture(a, b, n = 6) {
  return cached(`stripes:${a}:${b}:${n}`, () =>
    canvasTexture(128, 128, (g, w, h) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? b : a;
        g.fillRect((i * w) / n, 0, w / n + 1, h);
      }
    }),
  );
}

// Night sky: dark blue at the top, a soft glow at the horizon.
export function skyTexture() {
  return cached("sky", () =>
    canvasTexture(16, 512, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, "#0b1433");
      grd.addColorStop(0.42, "#1c2f66");
      grd.addColorStop(0.5, "#4c5f9e");
      grd.addColorStop(0.53, "#7c86b8");
      grd.addColorStop(1, "#7c86b8");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    }),
  );
}

export function moonTexture() {
  return cached("moon", () =>
    canvasTexture(256, 256, (g, w) => {
      const r = g.createRadialGradient(w / 2, w / 2, w * 0.2, w / 2, w / 2, w / 2);
      r.addColorStop(0, "rgba(255,248,220,1)");
      r.addColorStop(0.62, "rgba(255,244,205,1)");
      r.addColorStop(0.66, "rgba(255,240,200,0.35)");
      r.addColorStop(1, "rgba(255,240,200,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, w, w);
      drawSmiley(g, w / 2, w / 2 + 6, 52, "rgba(150,120,70,0.55)", "rgba(255,170,150,0.35)");
    }),
  );
}

// Micro Duck's mystery letter: a cream envelope closed with a red wax seal stamped with a duck foot.
export function duckLetterTexture() {
  return canvasTexture(256, 180, (g, w, h) => {
    g.fillStyle = "#fff3d6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#e2c48e";
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.beginPath();
    g.moveTo(6, 8);
    g.lineTo(w / 2, h * 0.58);
    g.lineTo(w - 6, 8);
    g.stroke();
    g.fillStyle = "#c9262c";
    g.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = i % 2 ? 46 : 52;
      g.lineTo(w / 2 + Math.cos(a) * r, h * 0.58 + Math.sin(a) * r);
    }
    g.fill();
    g.fillStyle = "#e5343a";
    g.beginPath();
    g.arc(w / 2, h * 0.58, 40, 0, Math.PI * 2);
    g.fill();
    drawDuckFoot(g, w / 2, h * 0.58, 58, "#ffd0a0");
  });
}
