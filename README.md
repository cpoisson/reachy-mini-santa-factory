# Santa's Toy Factory

A Christmas game for children, hosted by Reachy Mini.

![The toy factory on a snowy night, Reachy Mini skating on the rink](docs/img/title.jpg)

Five languages: English, French, Spanish, German, Portuguese. Install it on a Reachy Mini, or in its
simulator, from its Hugging Face Space:
[cpoisson/reachy_mini_santa_factory](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory).

## Seven games

![The menu: the storybook and a garland of baubles, one per game](docs/img/menu.jpg)

| Key | Game | |
|---|---|---|
| `1` | Story mode | Every workshop, one after another. |
| `2` | The mail | Follow the letter as the sacks shuffle. |
| `3` | The machine | Fit each gear, and out pops a toy. |
| `4` | The wrapping | Spot the odd parcel. |
| `5` | The sleigh | Pack the presents, row by row. |
| `6` | The round | Slingshot into the sky, a present down each chimney. |
| `7` | The choir | Pick a carol. The ducks sing it. |

The menu shows no numbers; the keys still work. A child plays with three colours and Go: say them,
press the colour's letter (`r` `g` `y` in English, `r` `v` `j` in French) or `←` `↓` `→` and Space,
or click. `Escape` goes back to the menu.

The title screen appears at startup, including on the first launch. Open settings with its gear
button or `Tab`. Cancelling or applying unchanged settings closes the dialog without saving or
reloading. Applying changes saves the settings in this browser and reloads the page.

### Offline voice pilot

In a compatible version of the Reachy Mini app, select French in the title-screen settings,
then download the offline voice pack and enable offline speech. The download needs internet once,
but no Hugging Face login. The 12 clips stay on the robot. Play with a keyboard or mouse: Reachy
plays a clip where one exists, and the game shows the text and continues silently otherwise.
The connected conversation guide remains the default. Older robot apps and the standalone server
do not expose the download option.

## Run it from this repository

Node 22 or later, no dependencies to install.

```sh
npm run start:mock      # no robot: the page plays the recorded lines, if any
npm start               # Reachy speaks through the conversation app running on the robot
npm run start:recorded  # the recorded lines of voices/, played by the robot, with no app on it
npm test
```

Then open `http://localhost:4321` full screen. `GAME_LANG` picks the language (`fr` by default;
`de`, `en`, `es`, `pt`), `PORT` the port, `ROBOT_URL` the robot. With `npm start`, start Pollen's
conversation app on the robot first.

Page options for tests: `?mute=1` (silent), `?fast=1` (does not wait for the voice), `?autoplay=1`
(plays by itself).

The Reachy Mini app is in `app/` (Python 3.12). To test it:

```sh
app/scripts/sync_game.sh                       # copies the game into the app
cd app && python -m pip install -e . pytest pytest-asyncio
python -m pytest tests/test_moves.py
```

How the parts fit together: [docs/specs/contract.md](docs/specs/contract.md).

## Licence

MIT for the game. The app in `app/` is a fork of Pollen Robotics' conversation app, Apache-2.0 (`app/NOTICE`). three.js (MIT) is vendored in `web/vendor/`. The 3D models in `web/assets/` have
their own licences, listed in `web/assets/README.md`: Reachy Mini and Micro Duck are Pollen
Robotics', CC BY-NC-SA 4.0. Not affiliated with Pollen Robotics or Hugging Face.
