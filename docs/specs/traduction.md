---
type: Specification
title: Translating the game
description: "Translators' guide: one folder per language in content/, the files to copy from content/fr, what must not change, the foreman's tone, the choice of keys and the check."
tags: [translation, language, content, foreman]
spec_status: draft
generated: { by: claude/opus-5.5, at: 2026-12-10T23:07:12Z }
---

# Translating the game

A language is a folder `content/<code>/`, named with the language's two-letter code (`en`, `es`,
`de`, `pt`). No code is written: copy the files of `content/fr/` and translate the texts. The
game's data (colors, scenes, toys and their parts, line categories and their emotions, settings) is
in `content/*.json`, shared by all languages: do not touch it.

What children see and hear is written in each language of the game, French first. French words
quoted in this guide (`À annoncer`, `Idée`, example phrases) are the French pack's own text, kept
as is, with an English gloss in parentheses where a reader needs it.

## The files

| File | What it contains |
|---|---|
| `pack.json` | the language's name written in the language itself (`name`: "Deutsch", "Português"), shown as is in the settings; for each color the key (`key`), the name on screen (`label`), the spoken name (`spoken`), the other words a child can say for it by voice (`words`: its symbol, its place left, middle or right, the other forms of the color; one word alone, never for two colors) and the short phrase the foreman asks for by voice (`say`: its place, "à gauche" (on the left), at least two syllables) (`picks`); the words that say Go by voice (`go`), the first being the magic word asked for ("abracadabra", at least three syllables); what a child can say for each part the machine shows (`toyWords`, by part id from `content/toys.json`: the first is the name the foreman says, "le nounours" (the teddy), then the others, "nounours", "ours" (bear), "peluche" (plush); never one word for two parts shown together, nor a word of a color); numbers in words (`numbers`, from zero to twenty at least); name and tagline of the menu's games (`modes`); the words for the toys' parts and the models that make up their twenty-seven names (`toyNames`, see `contract.md`, "Route C"); texts on screen and in the decor (`screen`), including those of the settings screen |
| `lines.json` | the foreman's lines, by category, several variants each |
| `guide.json` | what the game says to the conversation model: the situation of each category, "À annoncer" (To announce), "Idée" (Idea), the gesture and head messages, the details sent by the page (`page`), the voice-game paragraph |
| `instructions.txt` | the foreman's personality, given to the conversation app |
| `greeting.txt` | his first sentence |

## What does not change

- The JSON keys and the `id`s (`red`, `head`, `mail_good`, `story`...): only the texts are
  translated.
- The placeholders in braces: `{numero}`, `{jouet}`, `{piece}`, `{nombre}` in the lines, `{texte}`,
  `{prenom}`, `{prenoms}`, `{couleurs}`... in `guide.json`. The same as in French, in the place that
  fits in the sentence.
- The `[USINE]` marker in `instructions.txt` and `guide.json`, as is in all languages.
- The instructions must quote "À annoncer" and "Idée" with the words chosen in `guide.json`
  (`announce`, `idea`), and the word "Silence" of the gesture messages.
- `numberedRule` is the exact beginning of the instructions line that talks about numbered elves:
  when the children's first names are known, this line is replaced by `namesRule`. `soloRule`
  replaces it when a single child plays without a name: it also says that the foreman does not know
  the child's first name and never asks for it.
- `voicePlay` is the paragraph added at the end of the instructions when playing by voice. The names
  of the tools (`game_pick`, `game_go`, `game_menu`), the refusals (`not_now`, `unknown`) and
  `[USINE]` stay as is (`check-content` checks it). It lifts only one rule of the instructions, "no
  question": here, the foreman may ask the child what they want to do. That sentence is separate,
  in `voicePlayRules`, and also says that all the other rules still apply, the ones that protect
  children first; `voicePlay` keeps `{regles}` in its place, before the first "- " line
  (`check-content` checks it).
- `page.turnByName` replaces the `turn` line when the child's first name is known; `page.voiceRound`
  is added to the detail at the start of a round, by voice.
- By voice, the robot's microphone hears very short words badly ("oui" (yes), "go", "rouge" (red)
  alone): the foreman always asks for a short phrase. `page.voiceGo` (with `{go}`, the magic word),
  `page.voicePick` (the three color `say`s, as is) and `page.voiceShown` (with `{red}`, `{green}`,
  `{yellow}`: the first `toyWords` name of each part shown) are added to the messages of the lines
  that wait for an answer; `voicePlay` asks for the magic word as is (`check-content` checks all of
  this).
- `back_to_title`: nobody has played for three reminders; the foreman goes back to the welcome
  screen and says that the Go button brings it back.
- The settings screen is read by a parent, from a distance: short texts. `playAutoHint` is followed
  by the name of a way to play ("Selon le nombre de joueurs :" (Depending on the number of players:)
  then "À la voix" (By voice)); `playVoiceHint` and `playKeysHint` tell a parent in one line what
  each way to play does, and when the robot's microphone is open. `playersNote` says where the names
  go, and that other robot applications open in this browser may read them.
- The decor texts (`decorHub`, `decorSacks`, `decorModels`...): "Hub" is a wink and may stay as is;
  `decorSacks` is the label of the letter sacks, in simple Christmas words.

## The tone

The tone and the reactions to attempts follow [personnalite.md](personnalite.md#how-he-speaks).
A joke is rewritten in each language to be funny there: translate the intent, not the words. Short
sentences for children aged four to ten:

- at most 14 words per line, counting `{jouet}` as the longest toy name;
- at most one exclamation mark;
- no digits (write numbers in words), no abbreviations, no parentheses or brackets, no ellipses, no
  emojis, no words in capitals;
- no question: nobody can answer;
- at least three variants per category, five for `mail_good`, `mail_bad`, `machine_good`,
  `sleigh_where`, `sleigh_side`, `sleigh_fit`, `sleigh_row`, `flight_star`, `wrap_perfect`,
  `idle` and `turn`;
- toy names are built from their parts (`toyNames`) and keep their article ("un ours à pois à
  roulettes", a polka-dot bear on wheels): each language chooses its models so that the
  twenty-seven names and the wished parts (`{piece}`) sound right in the lines, which the script
  checks one by one.

## The keys

A color's key is the initial of the color in the language (in French `r v j`). It must be a
lowercase letter, different for each color, and a letter of the name on screen. It cannot be `p`
(held down, it opens the microphone); Space, Enter, Escape and the menu digits are not letters. If
two colors have the same initial, take another letter of the name for one of them. The arrows `←`
`↓` `→` work in all languages.

The settings open with Tab in all languages: there is no key to translate for them.

## Reviewing the connected guide's answers

```sh
node scripts/review-dialogue.mjs fr   # no argument: all five languages
```

The script exports fictional cases as JSON and contacts neither the robot, nor the model, nor the
microphone. For each case, use the `persona` of the indicated `mode` and send the `message` as is
to the model under evaluation. Keep `check` for the review: do not give it to the model. Also try
the `greeting` separately. Start from an empty conversation for each try and redo each case at
least twice.

Review each answer in its language: is the requested action clear, are the facts and the words to
say exact, does the sentence sound natural out loud? Also check that the guide blames the child for
nothing and does not invent what the game has not shown. Note the language, the case, the engine,
the answer and the proposed correction. No real names or children's voices in the tries. The export
validates the preparation of the messages; another model may help with the review, without
replacing a try with the connected engine or a listen to the final voice.

## Check and try

```
node scripts/check-content.mjs        # all languages
node scripts/check-content.mjs en     # one only
```

A new language is also added to `content/langs.json`, the list the page reads in the Reachy Mini
application: `node scripts/check-content.mjs --write-langs` writes it.

The check lists each missing file, each missing or extra text, and each rule not respected. Then,
to see the game in the language:

```
GAME_LANG=en npm run start:mock
```

or, on a server already running, `http://localhost:4321/?lang=en` (for this address only; the
language is kept in the settings, Tab key on the welcome screen).
