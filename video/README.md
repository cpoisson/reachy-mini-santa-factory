# Santa's Toy Factory: promo

A 45 s, 1920x1080 @ 30 fps promo of the game, in French, made with
[fframes](https://github.com/dmtrKovalenko/fframes) 1.4.2 and rendered with the Skia (Metal) backend,
on the model of the Potion Lab promo. No voice: the music carries the cut.

- Every picture of the game is real footage, filmed from the running game in headless Chrome,
  muted, on a virtual clock (`capture/`).
- The music is the game's own: the notes of `web/factory/tunes.js` (public-domain carols) and the
  instruments of `web/factory/music.js`, rendered offline to a WAV (`music/render.mjs`).

| file | what |
| --- | --- |
| `src/lib.rs` | the cut: the music's grid and every shot as named constants, the overlays, the audio |
| `src/draw.rs` | easing, sticker text, the workshop tags, sparkles, snow, confetti |
| `src/main.rs` | the command line (`fframes::cli`), reads `footage/` at start-up |
| `media/` | Archivo (OFL: `FONT-LICENSE-OFL.txt`); `music.wav` is built there (not in git) |
| `capture/shots.mjs` | the shots: what the factory does and where the camera goes, on the music's grid |
| `capture/shoot.mjs` | films them into `footage/<shot>.mp4` (not in git), or `--probe` contact sheets |
| `capture/clock.js`, `boot.js`, `cdp.mjs` | the virtual clock and silenced audio, the factory with the French texts, the Chrome driver |
| `music/render.mjs` | the music: Silent Night (two bars) then Jingle Bells, -16 LUFS, peaks checked |

## Cut

| scene | seconds | footage | on screen |
| --- | --- | --- | --- |
| Intro | 0-12.7 | one take: the box in the snow, Micro Duck slides in, the door opens on the first note of Jingle Bells (5.45 s), the camera rides into the mail room | the title, "Le courrier" |
| Machine | 12.7-16.4 | three parts, the lever, a teddy bear | "La machine à cadeaux" |
| Wrap | 16.4-20.0 | three papers and a bow | "L'emballage" |
| Sleigh | 20.0-23.6 | presents loaded, Comète | "Le traîneau" |
| Midnight | 23.6-30.9 | Micro Duck's letter, then midnight (27.3 s): the spark, the take-off through the roof | "La lettre de Micro Duck", "Minuit !" |
| Round | 30.9-34.5 | over the village, a present into a chimney | "La grande tournée" |
| Hat | 34.5-38.2 | Santa's hat comes down on Micro Duck | "Un vrai lutin !" |
| Noel | 38.2-41.8 | the whole cast in front of the box | "Joyeux Noël" |
| Card | 41.8-45 | Reachy Mini in the crowd | the title, "avec Reachy Mini" |

## Make it

```sh
# 1. the game, from the repository root, without the robot (the capture page is muted)
ROBOT=mock PORT=4344 node server/index.js
# 2. from this folder: the footage (about 2 minutes) and the music
node capture/shoot.mjs            # or: node capture/shoot.mjs hat --probe
node music/render.mjs
# 3. the video
cargo run --release -- timeline                        # scenes, durations, audio
cargo run --release -- strip Midnight -n 12            # contact sheet, writes strip.png
cargo run --release -- inspect --pops                  # missing media, clipped text, pops
cargo run --release -- audio analyze                   # loudness per scene
cargo run --release -- preview 23s                     # real-time window with sound
cargo run --release -- render -o out.mp4               # the final video
```

`capture/cdp.mjs` uses Google Chrome from `/Applications` (set `CHROME` to use another one).
