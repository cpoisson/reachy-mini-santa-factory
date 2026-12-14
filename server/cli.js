// `npm run emote -- laughing1`: plays a gesture on the robot without the game
// (and without the server).
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createBridge } from "./bridge.js";
import { createRobot } from "./robot.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [command, ...rest] = process.argv.slice(2);
const arg = rest.join(" ").trim();
if (command !== "emote" || !arg) {
  console.error("usage: npm run emote -- <move>");
  process.exit(2);
}

const robot = createRobot({ baseUrl: process.env.ROBOT_URL ?? "http://reachy-mini.local:8000" });
const bridge = createBridge({ robot, mode: process.env.ROBOT === "mock" ? "mock" : "live" });
await bridge.start({ wake: false });
if (bridge.robotState !== "live") {
  console.error("Robot not reachable.");
  process.exit(1);
}

const moves = JSON.parse(await readFile(join(root, "content", "emotions.json"), "utf8")).moves;
if (!moves.includes(arg)) {
  console.error(`unknown move "${arg}". Valid: ${moves.join(", ")}`);
  process.exit(2);
}
bridge.emote(arg);
console.log(`emote: ${arg}`);
await new Promise((r) => setTimeout(r, 4500)); // the move request is fire-and-forget
