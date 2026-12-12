# Cuts a line of Reachy's into pieces, each said on its own shot (cut.mjs: craft-1, craft-2, ...),
# in the pause before the words that start each piece, found by their timestamps in a transcript
# (faster-whisper, local, offline). Reads and writes voice/out/; nothing is played.
#   uv run --with faster-whisper --with soundfile --with librosa python voice/split.py   (from video/)
# Also prints a transcript of every line, to check the voice says the script.
import json, os
import numpy as np, soundfile as sf, librosa
from faster_whisper import WhisperModel

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
SPLITS = {"craft": ["build", "wrap"]}  # a line: the first word of each piece after the first

m = WhisperModel("medium", device="cpu", compute_type="int8")
for lid, starts in SPLITS.items():
    a, sr = sf.read(os.path.join(OUT, f"{lid}.wav"), dtype="float32")
    segs, _ = m.transcribe(librosa.resample(a, orig_sr=sr, target_sr=16000), language="en", word_timestamps=True)
    words = [w for s in segs for w in s.words]
    cuts = []
    for st in starts:
        i = next(k for k, w in enumerate(words) if w.word.strip(" ,.…").lower() == st)
        # the transcript's word starts come late (a word's first sounds are before them): cut at the
        # quietest 20 ms between the middle of the word before and 120 ms before the word's start
        w0, w1 = int((words[i - 1].start + words[i - 1].end) / 2 * sr), int((words[i].start - 0.12) * sr)
        fr = int(0.02 * sr)
        rms = [np.sqrt(np.mean(a[x:x + fr] ** 2)) for x in range(w0, w1 - fr, fr // 4)]
        cuts.append(w0 + int(np.argmin(rms)) * (fr // 4) + fr // 2)
    n = int(0.01 * sr)
    for k, (x0, x1) in enumerate(zip([0] + cuts, cuts + [len(a)])):
        p = a[x0:x1].copy()
        p[:n] *= np.linspace(0, 1, n)
        p[-n:] *= np.linspace(1, 0, n)
        sf.write(os.path.join(OUT, f"{lid}-{k + 1}.wav"), p, sr, subtype="PCM_16")
for lid in [r["id"] for r in json.load(open(os.path.join(OUT, "lines.json")))["lines"]] + [f"craft-{k}" for k in (1, 2, 3)]:
    a, sr = sf.read(os.path.join(OUT, f"{lid}.wav"), dtype="float32")
    segs, _ = m.transcribe(librosa.resample(a, orig_sr=sr, target_sr=16000), language="en")
    print(f"{lid:8} {len(a) / sr:5.2f} s | " + "".join(s.text for s in segs).strip(), flush=True)
