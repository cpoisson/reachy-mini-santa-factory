import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";

export const hashText = (text) => createHash("sha1").update(text.trim()).digest("hex");

// Duration of a PCM WAV from its header: walks the chunks to find fmt and data.
export function wavDurationMs(buf) {
  if (buf.length < 12 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("not a WAV file");
  }
  let pos = 12;
  let byteRate = 0;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    let size = buf.readUInt32LE(pos + 4);
    if (id === "fmt ") byteRate = buf.readUInt32LE(pos + 16);
    if (id === "data") {
      if (!byteRate) throw new Error("WAV data before fmt");
      // Streamed WAVs may carry a bogus size: clamp to what is there.
      size = Math.min(size, buf.length - pos - 8);
      return Math.round((size / byteRate) * 1000);
    }
    pos += 8 + size + (size % 2);
  }
  throw new Error("WAV has no data chunk");
}

// Recorded lines: voices/<SHA-1 of the trimmed text>.wav, in Reachy's voice. Nothing is synthesised:
// a line with no recording has no audio.
export function createVoices({ voicesDir }) {
  async function exists(path) {
    try {
      return (await stat(path)).isFile();
    } catch {
      return false;
    }
  }

  return {
    // The recorded clip of a line, or null when there is none.
    async find(text) {
      if (!voicesDir) return null;
      const hash = hashText(text);
      const path = join(voicesDir, `${hash}.wav`);
      if (!(await exists(path))) return null;
      const bytes = await readFile(path);
      return { hash, name: `${hash}.wav`, bytes, durationMs: wavDurationMs(bytes) };
    },
    // Serves /voices/<hash>.wav for the page.
    async pathFor(hash) {
      if (!voicesDir || !/^[0-9a-f]{40}$/.test(hash)) return null;
      const p = join(voicesDir, `${hash}.wav`);
      return (await exists(p)) ? p : null;
    },
  };
}
