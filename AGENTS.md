# AGENTS.md — operating Booklet

Booklet is a content-neutral format and renderer for portable activity files. A
booklet is one Markdown file carrying both a person's writing and the
module/widget design that renders it. This repository holds the reviewed
format, reference renderer, validator, and examples. The modules live in the
separate `booklet-registry` repository.

## Prime directive

**Keep the engine separate from content.** `booklet.html` may know how to draw
engines and interface controls; it must not compile in an activity, professional
practice, clinical vocabulary, or module namespace. The renderer starts empty
and adds modules only from the `booklet-registry` repository, and booklet files
carry their modules and widgets whole.

**Two libraries ride inside `booklet.html`, asleep** (mermaid for diagrams, Temml
for math: `<script type="text/plain" id="lib-…">` blocks at the end of the file,
a few very long lines). Do not edit them by hand: replace one by downloading the
pinned build again, updating the version, URL and sha256 in the comment above it,
and `NOTICE`; `test/figures.test.js` checks the hash. Search the file with
`grep -a`, or the huge lines swamp the output.

## Licensing and ownership

- The renderer, format, validator, and modules without a
  `copyright`/`license`/`source` declaration are Apache-2.0.
- A module's own front matter (`copyright`, `license`, `source`) controls that
  module's prose and travels with the file (a one-module file's `copyright`, `license` and `source` are its notice, or a `> [!notice]` callout in its fence), since a v0.21 module is the
  unit that travels whole (`SPEC.md` §2, `CONTRIBUTING.md`). Do not remove or
  relocate it.
- Modules are not kept in this repo; they live in `booklet-registry`, and a
  change to one is a pull request there. (The `btp-*` modules were once
  generated from `benthepsychologist-corpus`; that publisher has been off since
  2026-09-14, and the registry copies are now the ones maintained.)
- Namespace owners control their own ids. Never replace another contributor's
  module or widget by reusing its id.

## Work loop

1. Read `README.md` for the architecture, `SPEC.md` for the format, and
   `CONTRIBUTING.md` before changing the renderer or the format. `SKILL.md` is the
   instruction file handed to an AI agent that makes booklets; when the format
   changes, change it too, since `test/skill.test.js` lints and loads its
   examples and the booklets agents built from it alone.
2. Create a feature branch off `main` for the change — never commit to `main`
   directly.
3. Add or change modules in `booklet-registry`, not here.
4. Run `test/run.sh`, after `npm ci` once and `npm run build`. It runs the generic engine fixtures, every
   `test/*.test.js`, the validator, and the type check and tests of `engine/`
   (the TypeScript the Obsidian plugin installs from here; a change to the format
   is made in its tables, `engine/core/linter-tables.ts`, as well as in the
   validator). Update `STATUS.md` on the branch when
   capabilities, versions, inventory, or known gaps change.
5. After any change to the renderer's scripts (the theme-boot script, the main script or a vendored library), run `node test/csp-hash.js --write booklet.html`: the renderer carries its own Content-Security-Policy as a meta tag, naming those scripts by sha256, and `test/run.sh` and CI fail on a stale one.
   After any change to `art/`, run `node test/art-sprite.js --write booklet.html` (the picture sprite is generated from that folder, and so is the list of icon names in `lint-booklet.py` between its `# icons:start` and `# icons:end` lines; `--check` is in `test/run.sh`). The renderer also carries two font families as `data:` fonts, so its policy allows `font-src data:` and nothing more.
   **The compiler, `compile/`, is a fifth part** (beside the renderer, the format, the validator and the submit build): a Node build step that turns a booklet into a plain web page (`compile/README.md`). It reads the format only through the engine and draws with `web/`, both built by `npm run build`, never with a pattern of its own, and never reads a file's records; `test/compile-guard.test.js` fails when a name it uses is one they do not export. `web/` and `booklet.html` each hold the drawing: a change to the words, the themes, the fonts, the icons, the formula library, the Markdown, the query views or the safety screens is made in both, and `test/web-page.test.js` fails when they differ. After a change that alters what a page holds, run `node test/compile-golden.test.js --write` and commit the pages it rewrites.
6. Open a pull request. `.github/workflows/ci.yml` runs the same checks; a
   merge to `main` publishes at once (`CONTRIBUTING.md`).

## Format disciplines

1. **Stable ids are addresses, and an id belongs to its module.** Modules,
   activities, questions, and widgets are linked by id; file order is not
   identity. From v0.9 an id is unique within its module (a module's scope is its fence and its `> [!data|module-id]` section; module ids are unique within the
   file), a reference is found in its own module and then the data section and
   never in another module's fence, and records are tied to a module by the id on
   its records line. Inside the renderer an activity is known by its address,
   `module-id/activity-id` (just the id for an activity outside every fence), and
   the file's own ids never change.
2. **One broken record block costs one block.** Keep each record object in its
   own fenced JSON block and parse independently.
3. **Modules carry what they need.** A module using a widget carries that widget;
   a registry entry (in `booklet-registry`) advertises the engines required
   before download.
4. **The file owns the work.** Browser-local caching is a convenience of one
   renderer, not part of the format and not a substitute for the `.md` file.
5. **No hidden execution in modules.** Modules and widgets are text and data,
   never JavaScript. Code belongs in a reviewed renderer engine.
6. **Preserve fault isolation and backwards reading.** A new feature must not
   make an unknown module, widget, or malformed fence abandon the rest of a
   readable booklet.
7. **A format version is text, never a number.** `0.10` is not the number 0.1.
   Read the marker as text, compare versions as two whole numbers (major, minor)
   with `versionOf` in the renderer (it reads "0.10" as [0, 10]) and never `+FORMAT_VERSION`, and write it
   quoted (`booklet: "0.21"`) so a YAML tool does not turn it into 0.1. A file
   marked with another `0.x` version opens by the current rules and says nothing about its marker (the renderer lags the format by design:
   no patch each release, and nothing in it names a marker to say);
   the renderer never changes the marker a file came with.
8. **A wording-only change to `SPEC.md` is a patch.** When the spec's words change
   and nothing a file may say does, the spec's title, the renderer and the skill take
   a third number (v0.20.1). The marker and `FORMAT_VERSION` stay as they are, no file
   is re-marked, and the registry needs no release. Any change to what a file may say
   bumps the minor (v0.21) and re-marks every file this repository holds that carries the current marker (not the fixtures that exist to carry another).

## Code that sends a reader's work never goes in `booklet.html`

Nothing a reader writes is uploaded, and the published renderer holds no code that could send it. The renderer reads from a host and never writes to one: it holds no `window.Booklet` object and no other way for a page's script to receive what a reader types (`docs/hosting.md`). **The one sending code this repository holds is `submit/`, the source of the submit build** (`booklet-submit.html`; `docs/hosting.md`, "The submit build"), which is never the published file and never goes on bookletmd.org. A host builds it with a registry file of named endpoints, and a booklet only names one of them, by name, in its front matter (`submit`, `SPEC.md` section 2): a booklet never carries an address. It sends once, a POST of the reader's answers to that endpoint's address, only when the reader presses Submit and then Send, and the page's policy names every endpoint's origin and no other. `test/submit-build.test.js` and `test/submit-browser.js` check it, and nothing in `submit/` may reach `booklet.html` or the two checks below. Do not add a `fetch`, a `postMessage`, a `BroadcastChannel`, a form or any other way of sending to `booklet.html`, and do not loosen `test/guard.test.js` or `test/pledge-browser.js` to let one through. `test/guard.test.js` and `test/pledge-browser.js` check that `window.Booklet` is not defined and that the published file asks for nothing but its declared reads. Loosening either check needs Ben's say-so. A release's notes carry the `sha256` of `booklet.html` (`sha256sum booklet.html`, or `shasum -a 256 booklet.html` on a Mac) so a host's copy can be checked.

## Design rules for views

These bind anyone extending the format or the renderer's views.

1. A view is a way to draw rows. It reads the shared roles and takes no key of its own.
2. A new role must mean the same thing in every view that draws it, and two real pages must need it.
3. A look that styling, density, or the shaping of rows by whatever wrote the file can give is never a new view or key.
4. A reader may open, close, sort and filter what is on screen, and none of it is ever put in the file. Anything that changes the file or sends something elsewhere is not a view's business. A view may offer the reader an act (`edit`, `add`, `delete`); the act is kept as an entry, and what changes the data is whatever applies the entry.

## The renderer's one routing rule

A link carries a name from what the host declared, never an address. `#/open/<name>` is the page's `booklet-store` meta tag plus a name that passed `linkName()` (with no tag, on a page served over http or https, `modules/` beside the renderer plus that name: `defaultStore()`, 0.15), and `#/module/<id>` is an id the registry's own list holds. Nothing in a link, a booklet or the browser's storage may declare a store, or name a host as one the renderer trusts. The two things of this kind a booklet may declare are the origin its media is hosted on (`media-from`) and the name of a submit endpoint (`submit`, a name and never an address, looked up in a registry only the host holds; `SPEC.md` section 2), and the rule for both is that **the file declares; the reader or the host allows**: a declaration is not a permission and is not needed, only the host or the reader allows an origin (on its own list, for one booklet, or for one piece of media, and never in the file), and nothing is requested for one unasked. The reference renderer loads no remote media and no remote image through v0.21, whatever a file declares. A booklet from the default folder is only read: it is never the store's (`hostName()`), and it draws its images from that folder by the declared store's rule (`imageFolder()`; `test/storeimages-browser.js`). Opening is a read through the ordinary parser: it adds no write, sends nothing, and never replaces a booklet the reader keeps. `test/openlink.test.js`, `test/openlink-browser.js` and, for the default folder, `test/modulesfolder.test.js` and `test/modulesfolder-browser.js` pin it.

`test/guard.test.js` pins the key list and the view list, so adding either is a deliberate change made in the renderer, the linter and the spec table together.
