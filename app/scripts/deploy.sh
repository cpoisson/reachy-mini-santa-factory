#!/usr/bin/env bash
# Deploy the robot app, with the game in it, to one of its Hugging Face Spaces:
#
#   app/scripts/deploy.sh staging         # main           -> cpoisson/reachy_mini_santa_factory_staging (private)
#   app/scripts/deploy.sh staging <ref>   # another ref, such as origin/<branch>, staging only
#   app/scripts/deploy.sh prod            # latest v* tag  -> cpoisson/reachy_mini_santa_factory (public)
#
# Run it yourself, logged in with `hf auth login`. It fetches GitHub and works on a temporary copy of the
# chosen ref: the files of this checkout are neither read nor changed. It copies web/ and content/ into the
# app (sync_game.sh), and uploads app/ except the patterns of publish_files.txt. Every file not in the
# upload is deleted from the Space.
# Staging gets a pre-release of the next patch (e.g. 0.8.3.dev202612172130 after v0.8.2) and says
# "(staging)" in its title; prod takes the tag's version. pyproject.toml's own version is not used.
set -euo pipefail

target="${1:-}"
ref="${2:-}"
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

case "$target" in
  staging) space="cpoisson/reachy_mini_santa_factory_staging" ;;
  prod) space="cpoisson/reachy_mini_santa_factory" ;;
  *) echo "usage: $0 staging [<ref>] | prod" >&2; exit 2 ;;
esac
if [[ "$target" == prod && -n "$ref" ]]; then
  echo "error: prod deploys only the latest release tag" >&2
  exit 2
fi

git fetch --quiet --tags --prune --prune-tags origin
latest="$(git tag -l 'v[0-9]*' --sort=-v:refname | head -1)"
if [[ "$target" == staging ]]; then
  ref="${ref:-origin/main}"
else
  ref="$latest"
  [[ -n "$ref" ]] || { echo "error: no release tag v*" >&2; exit 1; }
fi
sha="$(git rev-parse --short "$ref^{commit}")"
if ! git cat-file -e "$sha:app/pyproject.toml" 2>/dev/null; then
  echo "error: $ref ($sha) has no app/: it is older than the app's move to this repository" >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git archive "$sha" app web content | tar -x -C "$work"
app="$work/app"
"$app/scripts/sync_game.sh" >/dev/null
mv "$app/space.gitattributes" "$app/.gitattributes"

if [[ "$target" == staging ]]; then
  sed -i.bak -e '1,/^---$/!b' -e 's/^title: \(.*\)$/title: \1 (staging)/' "$app/README.md"
  grep -q '^title: .*(staging)$' "$app/README.md" || { echo "error: README.md has no title to mark" >&2; exit 1; }
  # A pre-release of the next patch (0.8.3.dev<UTC minute> after v0.8.2): above the public release, so a
  # robot offers it over prod, and below the next one, so prod is offered again after the test.
  latest="${latest:-v0.0.0}"
  IFS=. read -r major minor patch <<<"${latest#v}"
  version="$major.$minor.$((patch + 1)).dev$(date -u +%Y%m%d%H%M)"
  message="Staging $version: $ref $sha"
else
  version="${ref#v}"
  message="Release $ref: $sha"
fi
sed -i.bak -e "s/^version = \".*\"$/version = \"$version\"/" "$app/pyproject.toml"
grep -qx "version = \"$version\"" "$app/pyproject.toml" || { echo "error: pyproject.toml has no version to set" >&2; exit 1; }
rm -f "$app"/*.bak

excludes=()
while IFS= read -r pattern; do
  [[ -z "$pattern" || "$pattern" == \#* ]] && continue
  excludes+=(--exclude "$pattern")
done < "$app/scripts/publish_files.txt"

echo "$message -> $space"
if [[ "$target" == staging ]]; then
  hf repos create "$space" --repo-type space --space-sdk static --private --exist-ok >/dev/null
fi
hf upload "$space" "$app" . \
  --repo-type space \
  "${excludes[@]}" \
  --delete '*' \
  --commit-message "$message"
