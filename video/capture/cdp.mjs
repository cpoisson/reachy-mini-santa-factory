// A small Chrome DevTools Protocol driver for the captures: headless Chrome, muted, 1920x1080,
// the virtual clock of clock.js injected before the page loads. No dependency.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const CLOCK = readFileSync(new URL("./clock.js", import.meta.url), "utf8");

export async function openPage({ width = 1920, height = 1080, port = 9333 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), "santa-capture-"));
  const chrome = spawn(CHROME, [
    "--headless=new", "--mute-audio", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
    "--autoplay-policy=user-gesture-required", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist",
    `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let wsUrl = null;
  for (let i = 0; i < 100 && !wsUrl; i++) {
    await new Promise((r) => setTimeout(r, 100));
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      wsUrl = list.find((t) => t.type === "page")?.webSocketDebuggerUrl ?? null;
    } catch {}
  }
  if (!wsUrl) throw new Error("chrome did not start");
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  let id = 0;
  const pending = new Map();
  const logs = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method === "Runtime.consoleAPICalled" && ["warning", "error"].includes(msg.params.type)) {
      logs.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
    } else if (msg.method === "Runtime.exceptionThrown") {
      logs.push(msg.params.exceptionDetails?.exception?.description ?? "exception");
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK });

  const page = {
    logs,
    send,
    async eval(expr) {
      const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(url) {
      const loaded = new Promise((r) => {
        const prev = ws.onmessage;
        ws.onmessage = (m) => {
          prev(m);
          if (JSON.parse(m.data).method === "Page.loadEventFired") (ws.onmessage = prev), r();
        };
      });
      await send("Page.navigate", { url });
      await loaded;
    },
    advance: (ms) => page.eval(`__clock.advance(${ms})`),
    async shot(file, { format = "png", quality = 92 } = {}) {
      const r = await send("Page.captureScreenshot", { format, ...(format === "jpeg" ? { quality } : {}), captureBeyondViewport: false });
      writeFileSync(file, Buffer.from(r.data, "base64"));
    },
    async close() {
      try {
        await send("Browser.close");
      } catch {}
      chrome.kill();
      await new Promise((r) => (chrome.exitCode !== null ? r() : chrome.once("exit", r)));
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
  return page;
}
