---
title: Santa's Toy Factory
emoji: 🎄
colorFrom: red
colorTo: yellow
sdk: static
pinned: false
license: apache-2.0
short_description: A Christmas game for children, played with Reachy Mini
tags:
  - reachy_mini
  - reachy_mini_python_app
reachy_mini_makers:
  - hf: cpoisson
    discord: "1136235482225848387"
    linkedin: https://www.linkedin.com/in/poissoncharles
---

# Santa's Toy Factory

Reachy Mini is the cheerful foreman of Santa's robotic toy factory. On a large screen next to him, children
aged 4 to 10 visit the factory in a 3D snowy decor: they sort the mail, run the present machine, wrap, load
the sleigh and fly off to deliver the presents. Micro Duck, his clumsy apprentice, gets in the way. Nothing
ever fails: a wrong try becomes a gag, and the game goes on.

The game speaks French, English, Spanish, German and Portuguese. It is a Reachy Mini app: the foreman's
voice and gestures come from the robot, the factory from the page the app serves.

## The games

One menu, seven games. They are played with three colours (red heart, green tree, yellow star) and Go.

| Key | Game | What happens |
|---|---|---|
| `1` | The story | Every workshop in order, about ten minutes. |
| `2` | The mail | Follow the letter as the sacks shuffle. |
| `3` | The machine | Fit each gear, and out pops a toy. |
| `4` | The wrapping | Spot the odd parcel. |
| `5` | The sleigh | Pack the presents, row by row. |
| `6` | The round | Slingshot into the sky, a present down each chimney. Keyboard or mouse only. |
| `7` | The choir | Pick a carol. The ducks sing it. |

## What you need

- A Reachy Mini logged in to a Hugging Face account: the foreman's voice comes from the voice service that
  Pollen Robotics runs on Hugging Face. Pollen's own setup does it (**Set up a new Reachy** in the Reachy Mini
  app on your phone). If you set the robot up another way, log in from the robot's dashboard.
- A computer with a keyboard or a mouse on the same home network as the robot, and a large screen beside the robot.

## Install and play

1. In the robot's dashboard, search for "Santa's Toy Factory" among the apps, install it and start it. You can
   also install it from its Space, `https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory`. The first
   start downloads about 150 MB: keep the robot online and wait a few minutes.
2. Open `http://reachy-mini.local:7860/` in a browser, full screen on the large screen. The panel of the Reachy
   Mini Control desktop app shows the same page. Open the game in one place at a time.
3. Open the settings with the gear button on the title screen, or with Tab: language, number of players, names
   or nicknames if you want them, the way of playing, and which side of the robot the screen is on.

### Voice, keyboard or mouse

A child can say a colour, say "go", press a key or click a button.

By voice, the child says a colour or "go", or names a workshop, and the foreman does it. He listens only
once he has finished speaking, because children love to interrupt him. This is the default for one or two
children; with three or more the default is the keyboard, and the microphone stays off unless an adult holds `p`.

| Key | Effect |
|---|---|
| the letter of a colour | choose it (`r` `g` `y` in English, `r` `v` `j` in French), or `←` `↓` `→` |
| Space | Go |
| `1` to `7` | pick a game in the menu |
| Esc | back to the menu; on the menu, back to the title screen |
| Tab, on the title screen | open the settings |
| `p`, held | open the foreman's microphone (30 seconds at most) |

### Offline speech

Open the game's settings, choose a language, and download its offline voice pack. Once the pack shows
as available, enable offline voice and apply the settings. The download is anonymous and needs
internet once; the robot keeps the clips locally. Keep the screen on the same local network as
Reachy. A line with no clip shows its subtitle and plays no voice. Offline
play uses keyboard or mouse and does not send game lines or player names to the conversation service.
Switch offline voice off in settings to return to the connected guide.

The packs come from one fixed revision of the
[voice dataset](https://huggingface.co/datasets/cpoisson/santa-factory-voices), set in
`src/reachy_mini_santa_factory/offline_voices.py`.
The app checks the files against the manifest before using them. An interrupted or invalid download
does not activate a partial pack. No recorded voices are included in the Python package.

### If the dot stays orange

A small dot turns green when the foreman is ready. While it is orange the game plays without him: check that
the app is running and the robot is online, wait for the first download to finish, then reload the page. If it
stays orange, restart the app from the dashboard.

### Uninstalling

Press "Forget the players" in the settings, then remove the app from the robot's dashboard.

## Privacy

Best played with a grown-up nearby, Santa's rules. The robot moves its head, body and antennas: keep small
fingers away from the moving parts, and the robot on a stable table.

[En français](PRIVACY.fr.md)

### What leaves the house

When the foreman listens, the robot's microphone audio and the transcript of what is said go over the internet
to the voice service that Pollen Robotics runs on Hugging Face, which answers in the foreman's voice. What the
game tells the foreman about the screen goes there too.

### The microphone

By voice, it is open while the game waits for a child, not while the foreman speaks, and closed while the page
is hidden. After about three minutes without anyone playing, the game goes back to its title screen and stops
listening. With the keyboard it is off, except while an adult holds `p` (30 seconds at most).

### The camera

The robot keeps its camera on, but this app takes no picture: no image is analysed, sent or stored.

### First names

The names you type are kept in this browser and sent to the robot and to that service for the current game;
the app keeps them in memory only and never writes them on the robot. Other robot apps opened in the same
browser can read them, because robot apps share the robot's address: use nicknames if you prefer. "Forget the
players", in the settings, erases them.

### Your network

Play only on a home network you trust. Any device on it can reach the robot's app without a password, and so
change what the foreman says to the children, turn on the robot's microphone and read what is said. Open the
game in one place at a time: not in a browser and in the desktop app's panel together.

## Under the hood

The page and the robot talk over one WebSocket.

- The page is in `src/reachy_mini_santa_factory/static/`: vanilla JavaScript, no build step, three.js vendored,
  MIT. It is a copy of the game's `web/` and `content/` made by `scripts/sync_game.sh`; the source, with its
  tests and a server to run it without a robot, is on GitHub:
  [cpoisson/reachy-mini-santa-factory](https://github.com/cpoisson/reachy-mini-santa-factory). The app serves
  that folder at `/` and at `/static/` on port 7860. The page uses relative paths and an import map, so it works
  at both.
- A page can ask the robot, over JSON-RPC at `/rpc`: `conversation.say`, `conversation.interrupt`,
  `conversation.mic`, `conversation.status`, `game.persona`, `game.emote`, `game.look`, `game.stop`,
  `game.config`, `game.safeshell`, `game.options`, `game.offline.*`, `language.set`, `game.voice` and
  `game.action_result` (`src/reachy_mini_santa_factory/game_routes.py`). The conversation app's other methods (history, settings,
  personalities, voices, tools, memory, camera, accessories) are not registered while the profile is locked, and
  no conversation history is kept.
- Voice can act on the page (`src/reachy_mini_santa_factory/game_voice.py`): `game.voice {enabled: true,
  max_open_seconds?}` gives the model three tools, in memory only:
  `game_pick {pick?, name?}` (`red`, `green` or `yellow`; the seal names heart, tree and star, and the colour words of
  the five languages, are accepted), `game_go {}` and `game_menu {game?}` (a mode `story`, `mail`, `machine`,
  `wrap`, `sleigh`, `flight` or `choir`, or 1 to 7; on the choir's page of carols, a carol's name; no argument goes
  back to the menu). Each call reaches the page as a
  `game.action {call_id, type, id?}` notification (`type`: `pick` with the pick id, `go`, `mode` with the mode
  id, or `menu`); the page answers `game.action_result {id: call_id, ok, reason?}` within 1.5 s, and the model
  gets "ok" or the refusal. The microphone stays open 30 seconds by default and 120 at most; the game page asks
  for 120 and reopens it every 100 s. `game.voice {enabled: false}` removes the tools and restores the 30 s limit.
- The persona is `profiles/_reachy_mini_santa_factory_locked_profile/profile.md` (rewritten from the French
  pack by the sync); the page sends its own, in the chosen language, when it loads.

## Licences

This app is not affiliated with Pollen Robotics. It is a fork of Pollen Robotics' open-source
[Reachy Mini conversation app](https://github.com/pollen-robotics/reachy_mini_conversation_app) (version 1.3.0),
locked to the foreman's personality. Pollen's code is under the Apache License 2.0 (`LICENSE`); the game and the
code written for it are under the MIT License (`LICENSE-MIT`). `NOTICE` lists which files are which.

The 3D models of Micro Duck and Reachy Mini in `static/assets/` are adaptations of Pollen Robotics' CAD meshes
(decimated and converted to glTF) and are shared under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): attribution to Pollen Robotics (sources:
[microduck_rl](https://github.com/pollen-robotics/microduck_rl) and
[reachy_mini](https://github.com/pollen-robotics/reachy_mini)), non-commercial use, adaptations under the same
licence, whatever the licence of the rest of this repository. Details in `static/assets/README.md`.
