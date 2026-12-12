// Micro Duck's portrait for the Elf of the month frame, painted from his 3D model (#138): the real
// duck, dressed as in the game (elf hat, red scarf), seen from the front, head and shoulders, in a
// flat warm light, with a dark ink outline so that he reads as a painting. Rendered once, off
// screen, then composited on the portrait's red starry ground with the medal. If the model cannot
// be loaded, the painted duck of textures.js stays.

import * as THREE from "three";
import { createDuck } from "./duck.js";
import { loadDuck } from "./models.js";
import { PORTRAIT, paintPortraitGround, paintPortraitMedal } from "./textures.js";

// What the picture shows, in the duck's units (he stands on y = 0, about 3.3 tall with his hat):
// from his scarf (y 1.33 to 1.55) to above his pompom.
const VIEW = { bottom: 1.36, top: 3.36 };
const SCARF_Y = 1.52; // the medal, on the top of the scarf
const INK = "#3a1c16";

/** Paints the model over the painted duck of `texture` (duckPortraitTexture()), once. */
export function paintDuckPortrait(texture) {
  if (texture.userData.painting) return texture.userData.painting;
  texture.userData.painting = render()
    .then((shot) => {
      if (!shot) return false;
      compose(texture.image, shot);
      texture.needsUpdate = true;
      return true;
    })
    .catch((err) => {
      console.warn("[factory] Micro Duck portrait:", err); // the painted duck stays
      return false;
    });
  return texture.userData.painting;
}

// The duck alone on a transparent ground, at the canvas's size, or null without his model.
async function render() {
  const W = PORTRAIT.w * PORTRAIT.scale, H = PORTRAIT.h * PORTRAIT.scale;
  const model = await loadDuck();
  if (!model) return null;
  const duck = createDuck({ model });
  duck.setHat(true);
  for (let i = 0; i < 20 && !duck.model; i++) await new Promise((f) => setTimeout(f, 0)); // dressed on the next tick
  if (!duck.model) return null;
  // the hat's tip and the scarf's tail at rest
  duck.update(0);
  const scene = new THREE.Scene();
  scene.add(duck.group);
  // flat and warm: a strong warm sky light, a soft key from the front left, a little fill
  scene.add(new THREE.HemisphereLight("#fff1dc", "#9a6a50", 1.3));
  const key = new THREE.DirectionalLight("#fff0d8", 2.4);
  key.position.set(-2, 3, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight("#ffd2b0", 0.5);
  fill.position.set(3, 0.5, 4);
  scene.add(fill);
  const span = VIEW.top - VIEW.bottom;
  const half = (span * (PORTRAIT.w / PORTRAIT.h)) / 2;
  const cam = new THREE.OrthographicCamera(-half, half, VIEW.top, VIEW.bottom, 0.1, 50);
  cam.position.set(0, 0, 10);
  const canvas = document.createElement("canvas");
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  try {
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.render(scene, cam);
    const shot = document.createElement("canvas");
    shot.width = W;
    shot.height = H;
    shot.getContext("2d").drawImage(canvas, 0, 0);
    return shot;
  } finally {
    r.dispose();
    r.forceContextLoss();
    scene.traverse((o) => o.geometry?.dispose?.());
  }
}

// The ground, the duck with his ink outline and a soft shadow, the medal on his chest.
function compose(canvas, shot) {
  const g = canvas.getContext("2d");
  const w = PORTRAIT.w, h = PORTRAIT.h, k = PORTRAIT.scale;
  g.setTransform(k, 0, 0, k, 0, 0);
  paintPortraitGround(g, w, h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // his silhouette in ink, for the outline and the shadow
  const ink = document.createElement("canvas");
  ink.width = shot.width;
  ink.height = shot.height;
  const ig = ink.getContext("2d");
  ig.drawImage(shot, 0, 0);
  ig.globalCompositeOperation = "source-in";
  ig.fillStyle = INK;
  ig.fillRect(0, 0, ink.width, ink.height);
  g.save();
  g.globalAlpha = 0.35;
  g.filter = `blur(${6 * k}px)`;
  g.drawImage(ink, 5 * k, 7 * k);
  g.restore();
  const t = 3 * k;
  for (let a = 0; a < 16; a++) g.drawImage(ink, Math.cos((a / 16) * Math.PI * 2) * t, Math.sin((a / 16) * Math.PI * 2) * t);
  g.drawImage(shot, 0, 0);
  g.setTransform(k, 0, 0, k, 0, 0);
  // the medal on his scarf, its ribbon round his neck
  const k2 = 0.7, my = ((VIEW.top - SCARF_Y) / (VIEW.top - VIEW.bottom)) * h;
  paintPortraitMedal(g, w / 2, my - 77 * k2, k2);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
