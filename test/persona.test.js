import { test } from "node:test";
import assert from "node:assert/strict";
import { instructions, fr as texts } from "./fixtures/guide.js";
import { personaInstructions, playerNames } from "../web/persona.js";

const fr = { instructions, texts };

test("first names replace the rule about numbered assistants, as before the packs", () => {
  assert.equal(personaInstructions(fr, []), fr.instructions);
  const names = ["Alpha", "Bravo $&"];
  // The French rule (the first names replace the numbered line).
  const rule = `- Tes assistants d'aujourd'hui s'appellent : ${names.join(", ")}. Appelle-les par leur prénom, jamais par un numéro.`;
  const before = fr.instructions.replace(/^- Les enfants sont tes assistants.*$/m, () => rule);
  assert.equal(personaInstructions(fr, names), before);
  assert.notEqual(before, fr.instructions);
  // No such line: the rule is added at the end.
  assert.match(personaInstructions({ ...fr, instructions: "Rien.\n" }, names), /^Rien\.\n- Tes assistants .*\n$/);
});

test("the players panel gives names only when every player has one", () => {
  assert.deepEqual(playerNames([" Alpha ", "Bravo"]), ["Alpha", "Bravo"]);
  assert.deepEqual(playerNames(["Alpha", ""]), [], "« Assistant 2 » is not a name: numbered assistants for all");
  assert.deepEqual(playerNames([]), []);
  assert.deepEqual(playerNames(null), []);
});

test("a lone child without a name: never numbered, and his name is never asked", async () => {
  const { withVoicePlay } = await import("../web/persona.js");
  const solo = personaInstructions(fr, [], { solo: true });
  assert.ok(solo.includes(texts.soloRule));
  assert.ok(!solo.includes(texts.numberedRule), "the numbered line is replaced");
  // By voice the paragraph comes last, with its sentence about the other rules in place.
  const voice = withVoicePlay(solo, texts);
  assert.ok(voice.includes(texts.voicePlayRules) && !voice.includes("{regles}"));
  assert.equal(withVoicePlay(solo, {}), solo, "a pack without the paragraph: unchanged");
});

test("the names rule takes {prenoms} or {prenom}", () => {
  const rule = (token) => ({ instructions: "A\n- numbered\nB", texts: { numberedRule: "- numbered", namesRule: `- Names: ${token}.` } });
  assert.equal(personaInstructions(rule("{prenoms}"), ["Alpha", "Bravo"]), "A\n- Names: Alpha, Bravo.\nB");
  assert.equal(personaInstructions(rule("{prenom}"), ["Alpha"]), "A\n- Names: Alpha.\nB");
});
