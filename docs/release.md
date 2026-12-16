# Releasing the robot app

The game reaches robots as a Reachy Mini app, installed from a Hugging Face Space. The app lives in its own
repository, `reachy-mini-santa-factory-space`, checked out next to this one. Every release goes to a private
staging Space first, then to the public Space from a release tag.

| Space | Visibility | Takes |
|---|---|---|
| [cpoisson/reachy_mini_santa_factory_staging](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory_staging) | private | any commit of the app |
| [cpoisson/reachy_mini_santa_factory](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory) | public | only a release tag `v<version>` |

All commands below run in the app repository, on `main`, with a clean tree and `hf auth login` done.

## 1. Sync the game

Copy the page and the content of this repository's `main` into the app:

```sh
git -C ../reachy-mini-santa-factory pull --ff-only
scripts/sync_game.sh ../reachy-mini-santa-factory
git add src profiles
git commit -m "chore(game): sync <what changed> (#<issue>)"
```

Only `web/` and `content/` are copied, never `local/`, `server/` or `docs/`. The sync replaces the whole
`static/` folder.

## 2. Bump the version

Raise `version` in `pyproject.toml` (`0.7.3` → `0.7.4` for fixes, `0.8.0` for new games or features) and
commit it. The release tag is named after this version.

## 3. Test on staging

```sh
scripts/upload_staging.sh
```

It uploads the current commit (not the working tree) to the staging Space, with "(staging)" in its title.
Then, on the robot, install the app from the staging Space and play it end to end: the menu, the Story, the
choir, by voice and with the keys. The robot needs a Hugging Face login that can read the private Space.

The staging app has the same package name as the public one: on the test robot it replaces the installed
app. Other robots are not affected. Reinstall from the public Space after the test if needed.

Fix, commit and upload to staging again until the test passes.

## 4. Release

Tag the tested commit and upload it to the public Space:

```sh
git tag v0.7.4
scripts/upload_private.sh
```

`scripts/upload_private.sh` refuses to upload unless `HEAD` carries the tag `v` + the version of
`pyproject.toml`. Robots update from the public Space; the release commit there is named
"Release v<version>".

## Rolling back

Release tags start at `v0.7.3`. Check out the previous tag and upload it:

```sh
git checkout v0.7.3
scripts/upload_private.sh
git checkout main
```
