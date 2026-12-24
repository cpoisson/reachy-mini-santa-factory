#!/usr/bin/env bash
# Deploy the app to one of its Hugging Face Spaces, with the game taken from GitHub
# (cpoisson/reachy-mini-santa-factory):
#
#   scripts/deploy.sh staging   # the game's main      -> cpoisson/reachy_mini_santa_factory_staging (private)
#   scripts/deploy.sh staging <ref>   # another ref of the game (a branch to test), staging only
#   scripts/deploy.sh prod      # the game's latest v* tag -> cpoisson/reachy_mini_santa_factory (public)
#
# Run it yourself, logged in with `hf auth login`, from a clean checkout of this repository: the app's
# Python code is the current commit. The game repository is expected next to this one
# (../reachy-mini-santa-factory), or at $GAME. The script fetches it, copies the chosen ref's web/ and
# content/ into a temporary copy of this commit (scripts/sync_game.sh), and uploads that copy except the
# patterns of scripts/publish_files.txt. Every file not in the upload is deleted from the Space.
# Staging gets a pre-release of the next patch (e.g. 0.8.3.dev202612172130 after v0.8.2) and says
# "(staging)" in its title; prod takes the tag's version. pyproject.toml's own version is not used. Nothing in this repository changes.
set -euo pipefail

target="${1:-}"
game_ref="${2:-}"
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
game="$(cd "${GAME:-$repo_root/../reachy-mini-santa-factory}" && pwd)"
cd "$repo_root"

case "$target" in
  staging) space="cpoisson/reachy_mini_santa_factory_staging" ;;
  prod) space="cpoisson/reachy_mini_santa_factory" ;;
  *) echo "usage: $0 staging [<game ref>] | prod" >&2; exit 2 ;;
esac
if [[ "$target" == prod && -n "$game_ref" ]]; then
  echo "error: prod deploys only the latest release tag" >&2
  exit 2
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "error: uncommitted changes; commit them first so the Space matches a commit" >&2
  exit 1
fi

git -C "$game" fetch --quiet --tags --prune --prune-tags origin
if [[ "$target" == staging ]]; then
  ref="${game_ref:-origin/main}"
else
  ref="$(git -C "$game" tag -l 'v[0-9]*' --sort=-v:refname | head -1)"
  [[ -n "$ref" ]] || { echo "error: the game has no release tag v*" >&2; exit 1; }
fi
game_sha="$(git -C "$game" rev-parse --short "$ref^{commit}")"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir "$work/app" "$work/game"
git archive HEAD | tar -x -C "$work/app"
git -C "$game" archive "$ref" web content | tar -x -C "$work/game"
"$work/app/scripts/sync_game.sh" "$work/game" >/dev/null

if [[ "$target" == staging ]]; then
  sed -i.bak -e '1,/^---$/!b' -e 's/^title: \(.*\)$/title: \1 (staging)/' "$work/app/README.md"
  grep -q '^title: .*(staging)$' "$work/app/README.md" || { echo "error: README.md has no title to mark" >&2; exit 1; }
  # A pre-release of the next patch (0.8.3.dev<UTC minute> after v0.8.2): above the public release, so a
  # robot offers it over prod, and below the next one, so prod is offered again after the test.
  latest="$(git -C "$game" tag -l 'v[0-9]*' --sort=-v:refname | head -1)"
  latest="${latest:-v0.0.0}"
  IFS=. read -r major minor patch <<<"${latest#v}"
  version="$major.$minor.$((patch + 1)).dev$(date -u +%Y%m%d%H%M)"
  sed -i.bak -e "s/^version = \".*\"$/version = \"$version\"/" "$work/app/pyproject.toml"
  grep -qx "version = \"$version\"" "$work/app/pyproject.toml" || { echo "error: pyproject.toml has no version to set" >&2; exit 1; }
  message="Staging $version: game ${game_ref:-main} $game_sha, app $(git rev-parse --short HEAD)"
else
  sed -i.bak -e "s/^version = \".*\"$/version = \"${ref#v}\"/" "$work/app/pyproject.toml"
  grep -qx "version = \"${ref#v}\"" "$work/app/pyproject.toml" || { echo "error: pyproject.toml has no version to set" >&2; exit 1; }
  message="Release $ref: game $game_sha, app $(git rev-parse --short HEAD)"
fi
rm -f "$work/app"/*.bak

excludes=()
while IFS= read -r pattern; do
  [[ -z "$pattern" || "$pattern" == \#* ]] && continue
  excludes+=(--exclude "$pattern")
done < scripts/publish_files.txt

echo "$message -> $space"
if [[ "$target" == staging ]]; then
  hf repos create "$space" --repo-type space --space-sdk static --private --exist-ok >/dev/null
fi
hf upload "$space" "$work/app" . \
  --repo-type space \
  "${excludes[@]}" \
  --delete '*' \
  --commit-message "$message"
