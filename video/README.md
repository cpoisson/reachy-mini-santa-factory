# Santa's Toy Factory: promo

A 49 s, 1920x1080 @ 30 fps promo of the game, in English or in French, made with
[fframes](https://github.com/dmtrKovalenko/fframes) 1.4.2 and rendered with the Skia (Metal) backend,
on the model of the Potion Lab promo. No voice: the music carries the cut. The story: a clumsy
duck, five games, a wish, friends.

- Every picture of the game is real footage, filmed from the running game in headless Chrome,
  muted, on a virtual clock (`capture/`).
- The music is the game's own: the notes of `web/factory/tunes.js` (public-domain carols) and the
  instruments of `web/factory/music.js`, rendered offline to a WAV (`music/render.mjs`).
- The language is a parameter of the capture and of the cut: the game's texts come from
  `content/<lang>/pack.json`, the captions from `src/lib.rs` (`EN`, `FR`).

| file | what |
| --- | --- |
| `src/lib.rs` | the cut: the music's grid and every shot as named constants, the captions in each language, the overlays, the audio |
| `src/draw.rs` | easing, sticker text, the workshop tags, sparkles, snow, confetti |
| `src/main.rs` | the command line (`fframes::cli`), reads `PROMO_LANG` and `footage/<lang>/` at start-up |
| `media/` | Archivo (OFL: `FONT-LICENSE-OFL.txt`); `music.wav` is built there (not in git) |
| `capture/shots.mjs` | the shots: what the factory does and where the camera goes, in no language |
| `capture/shoot.mjs` | films them into `footage/<lang>/<shot>.mp4` (not in git), or `--probe` contact sheets |
| `capture/clock.js`, `boot.js`, `cdp.mjs` | the virtual clock and silenced audio, the factory with the French texts, the Chrome driver |
| `music/render.mjs` | the music: Silent Night (two bars), Jingle Bells and its last two bars once more, -16 LUFS, peaks checked |

## Cut

The Silent Night intro (two bars) plays over the snowy house at night; Jingle Bells starts on
the rink (5.45 s), and every cut after it falls on a bar or a half bar. The elastic snaps and the
camera flashes on a first beat.

| scene | seconds | footage | caption (en / fr) |
| --- | --- | --- | --- |
| House | 0-3.6 | the factory-house in the snow at night, the camera comes down towards the rink | the title: "Santa's Toy Factory" / "La Fabrique à jouets du Père Noël" |
| Rink | 3.6-9.1 | Micro Duck skates in and belly-slides into the snowman, whose hat lands on him | "Oops!" / "Oups !" |
| Menu | 9.1-10.9 | the storybook menu: the story and the five games | "Five games and a story" / "Cinq jeux et une histoire" |
| Door | 10.9-13.6 | the door opens, the camera rides through its warm glow into the hall | |
| Mail | 13.6-17.3 | a letter goes into a sack, the sacks shuffle, the right one opens | "Find the letter" / "Retrouve la lettre" |
| Machine | 17.3-20.9 | the machine smokes and shakes, the silly toy pops out | "Invent your toy" / "Invente ton jouet" |
| Wrap | 20.9-24.5 | Micro Duck in his paper wheel, three parcels land, the one with antlers bursts open on a reindeer | "Spot the odd parcel" / "Trouve le paquet bizarre" |
| Sleigh | 24.5-27.3 | a present is aimed and dropped into the sleigh's load bay, the row is strapped | "Pack the sleigh" / "Range les cadeaux" |
| Sling | 27.3-31.8 | the sleigh is pulled back on its garland elastic, which snaps (29.1 s): out through the arch, up over the village under the northern lights | "Pull… and let go!" / "Tire… et lâche !" |
| Lanes | 31.8-34.5 | the flight over the village: a lane change past a cloud, a present into a chimney, its fireworks | "Deliver the presents" / "Livre les cadeaux" |
| Wish | 34.5-36.4 | Micro Duck's letter to Santa | "He wished for friends" / "Il rêvait d'avoir des amis" |
| Friends | 36.4-40.9 | ten ducks of ten colours come out of Santa's sack (filmed at twice the game's pace) | |
| Hug | 40.9-42.7 | the hug | |
| Photo | 42.7-45.5 | everyone squeezes, the flash (43.6 s), the framed group picture | "Merry Christmas" / "Joyeux Noël" |
| Card | 45.5-48.8 | the cast dances in front of the house | the title, "with Reachy Mini", "a real little robot, the foreman" / "avec Reachy Mini", "un vrai petit robot, chef d'atelier" |

Reachy Mini is not drawn in the game: he is the real robot beside the screen. The end card says so.

## Make it

```sh
# 1. the game, from the repository root, without the robot (the capture page is muted)
ROBOT=mock PORT=4344 node server/index.js
# 2. from this folder: the footage (about 5 minutes) and the music
node capture/shoot.mjs --lang en  # or: node capture/shoot.mjs friends --lang fr --probe
node music/render.mjs
# 3. the video (PROMO_LANG: en by default, or fr)
cargo run --release -- timeline                        # scenes, durations, audio
cargo run --release -- strip Friends -n 12             # contact sheet, writes strip.png
cargo run --release -- inspect --pops                  # missing media, clipped text, pops
cargo run --release -- audio analyze                   # loudness per scene
cargo run --release -- preview 27s                     # real-time window with sound
cargo run --release -- render -o out-en.mp4            # the final video
PROMO_LANG=fr cargo run --release -- render -o out-fr.mp4
```

Each language needs its own footage (`footage/en/`, `footage/fr/`): the menu, the letter and the
signs of the workshops are in the picture.

`capture/cdp.mjs` uses Google Chrome from `/Applications` (set `CHROME` to use another one).
