import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createVoices, hashText, wavDurationMs } from "./voices.js";
import { makeWav } from "./fixtures.js";

test("hash is SHA-1 of the trimmed text", () => {
  assert.equal(hashText("  Bonjour "), "f30ecbf5b1cb85c631fdec0b39678550973cfcbc");
  assert.equal(hashText("Bonjour"), hashText(" Bonjour\n"));
});

test("wavDurationMs reads the header", () => {
  assert.equal(wavDurationMs(makeWav(1500)), 1500);
  assert.throws(() => wavDurationMs(Buffer.from("nope")));
});

test("a recorded line is found by its trimmed text, with its duration", async () => {
  const dir = await mkdtemp(join(tmpdir(), "voices-"));
  await writeFile(join(dir, `${hashText("Coucou")}.wav`), makeWav(2000));
  const voices = createVoices({ voicesDir: dir });
  const clip = await voices.find(" Coucou ");
  assert.equal(clip.name, `${hashText("Coucou")}.wav`);
  assert.equal(clip.durationMs, 2000);
  assert.equal(await voices.pathFor(clip.hash), join(dir, clip.name));
});

test("a line with no recording has none", async () => {
  const dir = await mkdtemp(join(tmpdir(), "voices-"));
  const voices = createVoices({ voicesDir: dir });
  assert.equal(await voices.find("Salut"), null);
  assert.equal(await voices.pathFor(hashText("Salut")), null);
  assert.equal(await createVoices({ voicesDir: join(dir, "missing") }).find("Salut"), null);
});

test("pathFor refuses anything but a hash", async () => {
  const voices = createVoices({ voicesDir: tmpdir() });
  assert.equal(await voices.pathFor("../../etc/passwd"), null);
});
