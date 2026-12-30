# Contributing to Booklet

This repo is the **engine**: the reference renderer (`booklet.html`), the format
spec (`SPEC.md`), the validator (`lint-booklet.py`), `SKILL.md` for agents, the
docs, and a small handful of demonstration booklets in `examples/`. The
modules people can add live in a separate repo,
[`booklet-registry`](https://github.com/benthepsychologist/booklet-registry);
its `CONTRIBUTING.md` covers adding one.

The TypeScript that reads, models and edits a booklet for the Obsidian plugin
lives here too, in `engine/`: the plugin installs it from this repo at one
commit. It imports nothing from outside its own folder. What turns a reading into a
page is in `web/`, which the compiler draws with; `booklet.html` holds its own copy
of that code, so a change to one is made in the other.

## How a change goes in

1. Branch off `main` (`feat/…`, `fix/…`).
2. Run `npm ci` (once) and `npm run build` (the checks of `engine/`, `web/` and
   the compiler need them), then `test/run.sh`
   and `python3 lint-booklet.py`, and try `booklet.html` in a browser (a `file://`
   open is enough).
3. Open a pull request. CI's `check` must pass. Squash-merge.

**Tests read `test/fixtures/`, never a registry module.** A test must not
pass or fail because a module was added or removed elsewhere.

## Interface strings

Strings shown to a reader are written in English, Spanish and French
(`en|es|fr`), in the renderer's own tables. See `SPEC.md` §9 for the format's
one-language-per-file rule.

## Licence

Apache-2.0 (`LICENSE`), including contributions.
