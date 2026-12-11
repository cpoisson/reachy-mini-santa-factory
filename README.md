# Santa's Toy Factory

Reachy Mini is the cheerful foreman of Santa's robotic toy factory. On a large screen next to him,
children aged 4 to 10 visit the factory in a 3D snowy decor: they sort the mail, run the present
machine, wrap, load the sleigh and fly off to deliver the presents. Micro Duck, his clumsy
apprentice, gets in the way.

Work in progress for Christmas 2026. The game is a sibling of
[Doctor Zinzibus's Potion Lab](https://github.com/cpoisson/reachy-mini-potion-lab) and keeps its
structure: see [docs/specs/contract.md](docs/specs/contract.md).

## The story

It is Christmas Eve and the sleigh leaves at midnight. Micro Duck, the apprentice, has a scarf but
no elf hat yet. From the door in the snow to the sky above the village, everything he does to help
goes a little wrong, and turns into something good.

| Key | Scene | Game |
|---|---|---|
| `1` | The Story | every scene in order, about ten minutes |
| `2` | The mail | each letter goes to the bag with the same seal |
| `3` | The machine | three parts in order, then Go pulls the lever |
| `4` | Wrapping | three parcels, one is wrapped wrong: say where it is |
| `5` | The sleigh | left or right, and the sleigh must stay level |
| `6` | The round | everyone taps Go to take off, then a present for each chimney |

Every game is played with three colours and Go: the letter of the colour (`r` `v` `j` in French) or
`←` `↓` `→`, the space bar, or a click on the buttons and on the objects of the scene. `Escape` goes
back to the menu, `Tab` on the title screen opens the settings (language, players, names).

## Run it from this repository

Node 22 or later, no dependencies to install.

```sh
npm run start:mock   # no robot: the page plays the voices
npm start            # Reachy speaks through the conversation app running on the robot
npm run start:tts    # the computer's voice, played by the robot, with no app on the robot
npm test
```

Then open `http://localhost:4321` full screen. `GAME_LANG=en` picks the language (`fr` by default;
`de`, `en`, `es`, `fr`, `pt`), `PORT` the port, `ROBOT_URL` the robot.

With `npm start`, start Pollen's conversation app on the robot first: the game gives it the
foreman's personality and tells it what happens on screen; Reachy answers in his own words.

Page options for tests: `?mute=1` (a silent page), `?fast=1` (does not wait for the voice),
`?autoplay=1` (plays by itself).

## Licence

MIT for the code. three.js (MIT) is vendored in `web/vendor/`. The 3D models in `web/assets/` have
their own licences, listed in `web/assets/README.md`. Not affiliated with Pollen Robotics or Hugging Face.
