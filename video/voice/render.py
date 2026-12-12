# Reachy's lines for the promo, in his conversation voice (Qwen3-TTS CustomVoice, speaker Aiden,
# #94), rendered offline to WAV files: nothing is played.
#   uv run --with mlx-audio==0.6.10 --with soundfile --with librosa python voice/render.py   (from video/)
#   ONLY=arrival SEEDS=7,11,23,31,42,57 uv run ... python voice/render.py   (one line again, the others kept)
# Writes voice/out/<id>.wav (24 kHz mono, not in git) and voice/out/lines.json (text, seconds, median
# pitch). Each line is rendered with a few seeds; the take whose median pitch is closest to the
# others' is kept, so the voice stays the same from line to line. The opening's three lines are the
# video's own; the others are the English pack's (content/en/lines.json), picked by key and index.
import json, os, sys
import numpy as np, soundfile as sf, librosa, mlx.core as mx
from mlx_audio.tts.utils import load_model

HERE = os.path.dirname(os.path.abspath(__file__))
EN = json.load(open(os.path.join(HERE, "../../content/en/lines.json")))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

# The opening is the video's own (the owner's words, not in the game's pack): (id, text, None)
OPENING = {
    "hello": "Hey, I'm Reachy, Santa's factory foreman!",
    "mission": "Little elves, I need you to get every present delivered on time for Christmas!",
    "join": "Micro Duck is already here, helping. Let's join him!",
}
LINES = [  # (id, key, index) in the order of the cut; key None: the opening's own text
    ("hello", None, None),
    ("mission", None, None),
    ("join", None, None),
    # the game's first two lines, no longer in the cut: ("arrival", "arrival", 0), ("welcome", "welcome", 1)
    ("mail", "mail_good", 2),         # Found it!
    ("wrap", "wrap_odd_reindeer", 0), # A little reindeer. With that red nose, hide-and-seek is hopeless.
    ("takeoff", "takeoff", 0),        # Midnight strikes. Up we go, hold on to your hats.
    ("photo", "photo", 0),            # Family picture. Squeeze in close. Yes, the ducks too.
    ("bravo", "choir_bravo", 0),      # Bravo, choir! Even my antennas danced.
]
STYLE = ("A cheerful, playful toy-factory foreman talking warmly to young children: "
         "bright and lively, a little theatrical, smiling as he speaks, not too fast.")
SEEDS = [int(x) for x in os.environ.get("SEEDS", "7,11,23").split(",")]
# ONLY: render these lines again and keep the others' takes, aiming at the pitch they were picked by
ONLY = [x for x in os.environ.get("ONLY", "").split(",") if x]
PREV = json.load(open(os.path.join(OUT, "lines.json"))) if ONLY else None
if ONLY:
    LINES = [l for l in LINES if l[0] in ONLY]

model = load_model("mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-bf16")
sr = model.sample_rate
takes = {}
for lid, key, i in LINES:
    text = OPENING[lid] if key is None else EN[key][i]
    takes[lid] = []
    for seed in SEEDS:
        mx.random.seed(seed)
        res = list(model.generate_custom_voice(text=text, speaker="Aiden", language="English", instruct=STYLE))
        audio = np.concatenate([np.array(r.audio) for r in res]).astype(np.float32)
        f0, voiced, _ = librosa.pyin(audio, fmin=70, fmax=400, sr=sr)
        pitch = float(np.nanmedian(f0[voiced])) if np.any(voiced) else 0.0
        takes[lid].append((seed, audio, pitch))
        print(lid, seed, f"{len(audio) / sr:.2f} s", f"{pitch:.0f} Hz", flush=True)

# the voice's pitch: the median of every take; each line keeps its take nearest to it
target = PREV["target_hz"] if ONLY else float(np.median([p for t in takes.values() for (_, _, p) in t if p > 0]))
rows = [r for r in PREV["lines"] if r["id"] not in ONLY] if ONLY else []
for lid, key, i in LINES:
    seed, audio, pitch = min(takes[lid], key=lambda t: abs(t[2] - target))
    # trim the silence around the words, and a short fade at both ends
    idx = np.where(np.abs(audio) > 0.01)[0]
    a = audio[max(0, idx[0] - int(0.03 * sr)): idx[-1] + int(0.12 * sr)] if len(idx) else audio
    n = int(0.01 * sr)
    a[:n] *= np.linspace(0, 1, n)
    a[-n:] *= np.linspace(1, 0, n)
    sf.write(os.path.join(OUT, f"{lid}.wav"), a, sr, subtype="PCM_16")
    rows.append(dict(id=lid, text=OPENING[lid] if key is None else EN[key][i], seconds=round(len(a) / sr, 3), seed=seed, pitch_hz=round(pitch)))
order = [l for l in (r["id"] for r in PREV["lines"])] if ONLY else []
rows.sort(key=lambda r: order.index(r["id"]) if r["id"] in order else len(order))
json.dump(dict(target_hz=round(target), lines=rows), open(os.path.join(OUT, "lines.json"), "w"), indent=1)
print("target", round(target), "Hz")
