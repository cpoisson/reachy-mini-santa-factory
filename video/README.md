# Santa's Toy Factory: promo

The hero promo of the game: 69.0 s, 1920x1080 @ 30 fps, in English. It is made with
[fframes](https://github.com/dmtrKovalenko/fframes) 1.4.2 and rendered with the Skia (Metal)
backend. Reachy Mini, the foreman, sits at his desk on Christmas Eve with the game playing on his
TV. The camera dives into the TV and cuts back to him reacting.

- **The desk** (`desk/`) is a three.js set built with the game's own builders. It is rendered frame
  by frame in headless Chrome. Reachy is animated by hand: the head turns between the TV and the
  camera, the antennas wiggle with his voice and sway on their own.
- **The game** on the TV and full screen is real footage. It is filmed from the running game, muted,
  on a virtual clock (`capture/`).
- **The voice** is Reachy's script for the video (the owner's words: who he is, the mission, the game in one sweep, an invitation to play), seven lines with gaps the music carries, in his conversation voice: Qwen3-TTS
  CustomVoice, speaker Aiden (#94). They are rendered offline (`voice/render.py`); the workshops' line is cut in three at its pauses (`voice/split.py`, which also transcribes every line, to check it).
- **The music** is the game's own: the notes of `web/factory/tunes.js` and the instruments of
  `web/factory/music.js`, rendered offline (`music/render.mjs`).
- **The choir** is the game's duck choir, with the voices the game renders. The capture records
  them next to the choir shot and never plays them.
- **The sound** never plays anywhere. It is mixed to one file (`music/mix.mjs`) and checked with
  numbers.
- **Words** on the picture: only the title, "A game for Reachy Mini" and the credit for the Reachy
  Mini model (Pollen Robotics, CC BY-NC-SA 4.0).

| file | what |
| --- | --- |
| `cut.mjs` | the timeline: every scene, what the TV shows, the voice cues; writes `src/cut.rs` |
| `src/lib.rs` | the edit: the scenes from `cut.rs`, the zoom out of the TV, the title and the end card |
| `desk/desk.js`, `desk/index.html` | the desk set; `window.deskFrame(state)` renders one frame |
| `desk/film.mjs` | films the desk scenes into `footage/en/desk-<name>.mp4`; Reachy's acting is here |
| `desk/shoot.mjs` | one still of the set (`wide`, `close`, or `--q cam=...`) |
| `capture/shots.mjs`, `shoot.mjs` | the game's shots, filmed into `footage/en/<shot>.mp4`; the choir's voices into `choir-choir.wav` |
| `voice/render.py` | Reachy's lines, into `voice/out/` (not in git) |
| `music/render.mjs` | the intro, Jingle Bells, silence for the choir, the end card's tag: `media/music.wav` |
| `music/mix.mjs`, `loud.mjs` | music, choir and voice into `media/soundtrack.wav`, -16 LUFS, true peak under -1.5 dBTP |

## Cut

| scene | seconds | what |
| --- | --- | --- |
| wake | 0-8.7 | the dark room lights up, the TV comes on, Reachy wakes, facing us; the title; "Hey, I'm Reachy, Santa's factory foreman!", "Little elves, I need you to get every present delivered on time for Christmas!" |
| push1, rink | 8.7-15.5 | he turns to the TV and the camera dives in: Micro Duck's slide on the rink, into the snowman; "Micro Duck is already here, helping. Let's join him!" |
| mail, machine, wrap | 15.5-29.1 | the sacks ("Sort the letters,"), the gear machine and its toy ("build the toys,"), the odd parcel ("wrap the parcels…") |
| sleigh, lanes | 29.1-38.2 | the load bay, the flight |
| watch, launch | 38.2-45.5 | over his shoulder, into the TV: the doors open, the pull, the sleigh flies on the release ("…then fly the sleigh, a present down every chimney!") |
| friends, hug, photo | 45.5-54.5 | the ten ducks ("And when the job's done, the ducks sing for you."), the hug, the photo |
| solo, tutti | 54.5-63.8 | the duck choir: the soloist sings the first phrase, the whole choir answers (a cut of six exact bars) |
| card | 63.8-69.0 | Reachy beside his TV, the choir singing on it: "Santa's counting on you. Come and play!"; "A game for Reachy Mini" |

Reachy is on screen only when he speaks (and for his turn to the TV): his head at the robot's
standard rest height (the SDK's rest pose), in a matte finish like the set's.

## Make it

```sh
# 1. the game, from the repository root, without the robot (the capture page is muted)
ROBOT=mock PORT=4344 node server/index.js
# 2. from this folder: the game's footage, the frames for the desk's window, the voice
node capture/shoot.mjs rink mail machine wrap sleigh lanes launch friends hug photo choir --lang en
node capture/stills.mjs outside sling-full --lang en --out desk/frames
uv run --with mlx-audio==0.6.10 --with soundfile --with librosa python voice/render.py
uv run --with faster-whisper --with soundfile --with librosa python voice/split.py
# 3. the timeline, the desk scenes, the sound
node cut.mjs
node desk/film.mjs
INTRO_BARS=6 TAG_AT=63.93 END=69.03 node music/render.mjs   # cut.mjs: the intro, the card's start + 0.1 s, the end
node music/mix.mjs
# 4. the video
cargo run --release -- timeline
cargo run --release -- render -o out-en.mp4
```

Check without listening: `ffmpeg -i out-en.mp4 -filter_complex ebur128=peak=true -f null -` for the
loudness, and a contact sheet (`ffmpeg -i out-en.mp4 -vf "fps=1,scale=384:-1,tile=8x8" -frames:v 1
probe/contact.jpg`) for the picture.

`capture/cdp.mjs` uses Google Chrome from `/Applications` (set `CHROME` to use another one).
