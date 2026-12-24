#!/usr/bin/env bash
# Copy the browser side of the game (reachy-mini-santa-factory) into the app's static/ folder.
#
#   scripts/sync_game.sh <path to the game repository, reachy-mini-santa-factory> [destination]
#
# Copies <game>/web/* (the page, its modules, vendor/ with three.js, assets/ with the 3D models,
# factory/, styles/) to the destination (default: src/reachy_mini_santa_factory/static/) and
# <game>/content/ (the language packs, the picks, the scenes) to <destination>/content/. The page
# uses relative paths and an import map, so it works the same at the root of http://<robot>:7860/
# and under /static/, where the desktop app's panel reaches it. Only web/ and content/ are read:
# never local/ (first names), server/ or docs/.
# The destination holds nothing but this copy: what the game no longer has is removed, content/
# included. It also rewrites the app's fallback persona (the locked profile) from the French pack.
# Then commit, and reinstall the app on the robot.
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "usage: $0 <path to the game repository, reachy-mini-santa-factory> [destination]" >&2
  exit 2
fi

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
game="$(cd "$1" && pwd)"
dest="${2:-$repo_root/src/reachy_mini_santa_factory/static}"
profile="$repo_root/profiles/_reachy_mini_santa_factory_locked_profile/profile.md"

for required in \
  "$game/web/index.html" "$game/web/main.js" "$game/web/vendor/three.module.min.js" \
  "$game/web/assets/microduck.glb" "$game/web/factory/factory.js" "$game/web/styles/factory.css" \
  "$game/content/emotions.json" "$game/content/fr/instructions.txt" "$game/content/fr/greeting.txt"; do
  if [[ ! -f "$required" ]]; then
    echo "error: $required not found; is $game the game repository?" >&2
    exit 1
  fi
done
mkdir -p "$dest"

# The page and its modules. Tests, the developers' demo pages and macOS litter stay behind.
rsync -a --delete --exclude '/content/' --exclude '*.test.js' --exclude '*demo.html' --exclude '.DS_Store' \
  "$game/web/" "$dest/"
# The game's content, replaced as a whole so a removed file does not linger.
rsync -a --delete --exclude '.DS_Store' "$game/content/" "$dest/content/"

# The page must keep its relative paths and its import map: it is served under /static/ as well as at the root.
if ! grep -q 'type="importmap"' "$dest/index.html" || grep -qE '(src|href)="/' "$dest/index.html"; then
  echo "error: index.html lost its import map or uses absolute paths; it must work under /static/" >&2
  exit 1
fi

# The fallback persona (used when the page has not sent its own): the French pack. No dance tool: the game
# makes the foreman's gestures, the model and the idle policy keep to small ones (#196).
greeting="$(tr '\n' ' ' <"$dest/content/fr/greeting.txt" | sed -e 's/[[:space:]]*$//' -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
{
  printf '%s\n' '+++' 'schema_version = 1' 'voice = "Aiden"' 'default_tools = [' \
    '  "play_emotion",' '  "stop_emotion",' '  "move_head",' '  "idle_do_nothing",' ']'
  printf 'greeting = "%s"\n' "$greeting"
  printf '%s\n\n' '+++'
  cat "$dest/content/fr/instructions.txt"
} >"$profile"

echo "Synced $game/web and $game/content into $dest"
