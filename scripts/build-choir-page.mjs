// Builds the duck choir's page (#161): a self-contained static folder, relative paths only, that works from any subfolder of a static site, with web/choir.html as its
// index.html, every module it imports (followed from web/choir-page.js), the duck model, the five
// carols, the language packs' labels, a credits note and the licence files.
//
//   node scripts/build-choir-page.mjs [out]   (default: dist/microduck-xmas-choir; copy that folder as is into any subfolder of a static site)

import { readFile, writeFile, mkdir, cp, rm } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WEB = join(ROOT, "web");
const OUT = resolve(process.argv[2] ?? join(ROOT, "dist/microduck-xmas-choir"));
const MAP = { three: "vendor/three.module.min.js", "three/addons/": "vendor/addons/" };
const LANGS = ["fr", "en", "de", "es", "pt"];

/** The page's modules, from its entry: every static import, relative or through the import map. */
async function modules(entry) {
  const seen = new Set(), todo = [entry];
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const src = await readFile(file, "utf8");
    for (const [, a, b] of src.matchAll(/(?:import|export)\s[^"'`;]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']/g)) {
      const name = a ?? b;
      if (!name) continue;
      let path = null;
      if (name.startsWith(".")) path = resolve(dirname(file), name);
      else if (MAP[name]) path = join(WEB, MAP[name]);
      else {
        const pre = Object.keys(MAP).find((k) => k.endsWith("/") && name.startsWith(k));
        if (pre) path = join(WEB, MAP[pre], name.slice(pre.length));
      }
      if (!path) throw new Error(`${relative(ROOT, file)}: cannot resolve "${name}"`);
      todo.push(path);
    }
  }
  return [...seen];
}

const files = [
  ...(await modules(join(WEB, "choir-page.js"))),
  ...["microduck.glb", "README.md", ...(await import("../web/factory/choir-pieces.js").then((m) => Object.values(m.CHOIR_PIECES)))].map((f) => join(WEB, "assets", f)),
  join(WEB, "vendor/LICENSE-three.txt"),
  join(WEB, "factory/chorale/LICENSE-APACHE"),
];

await rm(OUT, { recursive: true, force: true });
for (const f of files) {
  const to = join(OUT, relative(WEB, f));
  await mkdir(dirname(to), { recursive: true });
  await cp(f, to);
}
await cp(join(WEB, "choir.html"), join(OUT, "index.html"));
// only what the page reads of each language pack: the choir's name and the carols' names
for (const lang of LANGS) {
  const pack = JSON.parse(await readFile(join(ROOT, "content", lang, "pack.json"), "utf8"));
  await mkdir(join(OUT, "content", lang), { recursive: true });
  await writeFile(join(OUT, "content", lang, "pack.json"), JSON.stringify({ modes: { choir: pack.modes?.choir }, carols: pack.carols }, null, 2) + "\n");
}
await cp(join(ROOT, "LICENSE"), join(OUT, "LICENSE"));
await writeFile(
  join(OUT, "CREDITS.md"),
  `# Micro Duck Choir

Pick one of the five carols from the song bar. After a brief breath, Micro carries the opening
melody while individual ducks add soft harmonies with gentle stereo separation, then the whole
choir answers in four parts. Voices and festive instrumental accompaniment are synthesised in
the browser. The music-note button toggles accompaniment and the speaker button mutes the mix
during playback; the song and duck acting continue. The song bar returns when the carol ends.
The permanent Santa’s Toy Factory link opens the
[Reachy Mini app](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory), where the choir originated.

- The page's code: MIT (\`LICENSE\`). three.js: MIT (\`vendor/LICENSE-three.txt\`).
- \`assets/microduck.glb\`: adapted from the Micro Duck meshes of
  https://github.com/pollen-robotics/microduck_rl, copyright Pollen Robotics, CC BY-NC-SA 4.0
  (\`assets/README.md\`).
- \`factory/chorale/\`: a JavaScript port of the duck chorale of
  https://github.com/pollen-robotics/microduck, copyright Pollen Robotics, Apache 2.0
  (\`factory/chorale/LICENSE-APACHE\`).
- The carols are in the public domain; the four-part MIDI arrangements in \`assets/\` are the game's own.
`,
);
// relative paths only: the folder works wherever it is copied
for (const f of files.filter((f) => /\.(js|css)$/.test(f) && !f.includes("vendor"))) {
  const src = await readFile(join(OUT, relative(WEB, f)), "utf8");
  if (/(?:from\s*|import\(|url\()\s*["']?\/(?!\/)/.test(src)) throw new Error(`${relative(WEB, f)}: an absolute path`);
}
console.log(`${files.length + LANGS.length + 3} files in ${relative(process.cwd(), OUT) || OUT}`);
