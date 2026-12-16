# Releasing the robot app

The game reaches robots as a Reachy Mini app, installed from a Hugging Face Space. This repository's `main`
goes to a private staging Space; its latest release tag goes to the public Space.

| Space | Visibility | Takes |
|---|---|---|
| [cpoisson/reachy_mini_santa_factory_staging](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory_staging) | private | `main` |
| [cpoisson/reachy_mini_santa_factory](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory) | public | the latest tag `v<version>` |

The deployment repository, `reachy-mini-santa-factory-space`, checked out next to this one, holds the app's
Python code and `scripts/deploy.sh`. The script fetches this repository, copies the chosen ref's `web/` and
`content/` into a temporary copy of the app, and uploads it. Neither repository changes. Run it with a clean
tree and `hf auth login` done.

## 1. Test main on staging

```sh
scripts/deploy.sh staging
```

On the robot, install the app from the staging Space and play it end to end: the menu, the Story, the choir,
by voice and with the keys. The robot needs a Hugging Face login that can read the private Space.

The staging app has the same package name as the public one: on the test robot it replaces the installed
app. Other robots are not affected. Reinstall from the public Space after the test if needed.

## 2. Tag the tested commit

On GitHub, tag the commit of `main` that passed on staging, as a release or from the command line:

```sh
git tag v0.7.3 <commit>
git push origin v0.7.3
```

`0.7.3` → `0.7.4` for fixes, `0.8.0` for new games or features. The tag's version becomes the app's version.

## 3. Deploy the tag to prod

```sh
scripts/deploy.sh prod
```

It deploys the highest `v*` tag. The commit on the Space is named `Release v<version>: game <commit>, app
<commit>`.

## Rolling back

Delete the faulty tag on GitHub (or tag a fix higher), then deploy prod again: the script mirrors the tags
of GitHub, so it takes the previous one.

```sh
git push origin :refs/tags/v0.7.4
scripts/deploy.sh prod
```
