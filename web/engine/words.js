// Words, so the speech synthesis never has to read digits and every language composes its own toy
// names. The words come from the language pack (content/<lang>/pack.json).

/** `value` in words, `words[value]`; a number outside the list stays as digits. */
export function numberWords(value, words = []) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && typeof words[n] === "string" ? words[n] : String(value);
}

const tidy = (text) => text.replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").trim();

/** Fills `{head}`, `{body}`, `{feet}`… of a template with the words of `vars`; an unknown slot gives nothing. */
function compose(template, vars) {
  return tidy(String(template).replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? ""));
}

/**
 * The name of a toy in words, from its parts (`toy` = `{ head, body, feet }`, pick ids) and the
 * `toyNames` of the pack:
 *
 *   { toy: "{head} {body} {feet}",          // or one template per head pick: { red: "…", … }
 *     wish: { head: "{head}", body: "un jouet {body}", feet: "un jouet {feet}" },
 *     parts: { head: { red: "un ours", … }, body: { red: "à pois", … }, feet: { red: "à roulettes", … } } }
 *
 * French gives "un ours à pois à roulettes". A template keyed by the head lets a language agree its
 * words with the head's gender. With no template, the part words are joined by spaces.
 */
export function toyName(toy, names = {}) {
  const parts = names?.parts ?? {};
  const vars = {};
  for (const [slot, pick] of Object.entries(toy ?? {})) {
    const word = parts[slot]?.[pick];
    if (typeof word === "string") vars[slot] = word;
  }
  const template = typeof names?.toy === "object" && names.toy !== null ? names.toy[toy?.head] : names?.toy;
  if (typeof template === "string") return compose(template, vars);
  return tidy(Object.values(vars).join(" "));
}

/**
 * One wished part in words, for the order letter (`{piece}`): the `wish` template of its slot
 * ("un jouet {body}" gives "un jouet à pois"), or the part's own words.
 */
export function partName(slot, pick, names = {}) {
  const word = names?.parts?.[slot]?.[pick];
  if (typeof word !== "string") return "";
  const template = names?.wish?.[slot];
  return typeof template === "string" ? compose(template, { [slot]: word }) : word;
}
