# Releasing the robot app

The game reaches robots as a Reachy Mini app, installed from a Hugging Face Space. This repository's `main`
goes to a private staging Space; its latest release tag goes to the public Space.

| Space | Visibility | Takes |
|---|---|---|
| [cpoisson/reachy_mini_santa_factory_staging](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory_staging) | private | `main` |
| [cpoisson/reachy_mini_santa_factory](https://huggingface.co/spaces/cpoisson/reachy_mini_santa_factory) | public | the latest tag `v<version>` |

The app's Python code is in `app/`: its movements, its voice, and
[SafeShell](https://github.com/cpoisson/reachy-mini-safeshell), which keeps the head off the body shell.
`app/scripts/deploy.sh` takes the app and the game (`web/`, `content/`) from the same commit on GitHub, puts them
together in a temporary folder and uploads it. Your checkout is not used and does not change. Run it with
`hf auth login` done.

## 1. Test main on staging

```sh
app/scripts/deploy.sh staging
```

On the robot, install the app from the staging Space and play it end to end: the menu, the Story, the choir,
by voice and with the keys. The robot needs a Hugging Face login that can read the private Space.

The staging app has the same package name as the public one: on the test robot it replaces the installed
app. Other robots are not affected. Its version is a pre-release of the next patch, for example
`0.8.3.dev202612172130` after `v0.8.2`: the robot offers it as an update over the public release, and
offers the next public release over it, so no reinstall is needed either way.

## 2. Tag the tested commit

On GitHub, tag the commit of `main` that passed on staging, as a release or from the command line:

```sh
git tag v0.8.3 <commit>
git push origin v0.8.3
```

`0.8.2` → `0.8.3` for fixes, `0.9.0` for new games or features. The tag's version becomes the app's version.

## 3. Deploy the tag to prod

```sh
app/scripts/deploy.sh prod
```

It deploys the highest `v*` tag. The commit on the Space is named `Release v<version>: <commit>`.

## Rolling back

Delete the faulty tag on GitHub (or tag a fix higher), then deploy prod again: the script mirrors the tags
of GitHub, so it takes the previous one.

```sh
git push origin :refs/tags/v0.8.3
app/scripts/deploy.sh prod
```

This works back to the first tag that holds `app/` (#203). `v0.8.2` and earlier do not: to go back to one of them,
revert the Space to its commit on Hugging Face.
