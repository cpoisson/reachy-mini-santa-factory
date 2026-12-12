// Renders Reachy's desk (index.html) to PNG, 1920x1080, in headless Chrome, muted:
//   node desk/shoot.mjs [wide|close ...] [--q key=value&...]   (from video/)
// Writes desk/out/desk-<shot>.png (not in git); the wide shot is also desk/out/desk-still.png.
//
// The TV and the window show real frames of the game, filmed first (once) from the running game:
//   ROBOT=mock PORT=4344 node server/index.js          (repository root)
//   node capture/stills.mjs outside sling-full --lang en --out desk/frames   (from video/)
// The page is served here by a small static server on the repository root.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, copyFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { openPage } from "../capture/cdp.mjs";

const here = new URL("./", import.meta.url).pathname;
const repo = normalize(join(here, "../.."));
for (const f of ["outside", "sling-full"])
  if (!existsSync(`${here}frames/${f}.png`)) throw new Error(`missing desk/frames/${f}.png: run capture/stills.mjs first (see the top of this file)`);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png", ".glb": "model/gltf-binary", ".json": "application/json" };
const server = createServer((req, res) => {
  const path = normalize(join(repo, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!path.startsWith(repo) || !existsSync(path)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(readFileSync(path));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const args = process.argv.slice(2);
const qAt = args.indexOf("--q");
const extra = qAt >= 0 ? `&${args[qAt + 1]}` : "";
const shots = args.filter((a, i) => !a.startsWith("--") && (qAt < 0 || i !== qAt + 1));
mkdirSync(`${here}out`, { recursive: true });

const page = await openPage({ port: Number(process.env.CDP_PORT) || 9334 });
try {
  for (const shot of shots.length ? shots : ["wide", "close"]) {
    await page.goto(`http://127.0.0.1:${port}/video/desk/index.html?shot=${shot}${extra}`);
    for (let i = 0; i < 100 && !(await page.eval("!!window.deskReady")); i++) await new Promise((r) => setTimeout(r, 100));
    const info = await page.eval("window.deskReady");
    const file = `${here}out/desk-${shot}.png`;
    await page.shot(file);
    if (shot === "wide") copyFileSync(file, `${here}out/desk-still.png`);
    console.log(file);
    if (process.env.DESK_INFO) console.log(JSON.stringify(info));
  }
  if (page.logs.length) console.log("page warnings:\n" + [...new Set(page.logs)].slice(0, 20).join("\n"));
} finally {
  await page.close();
  server.close();
}
