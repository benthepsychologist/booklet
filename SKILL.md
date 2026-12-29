---
name: booklet
description: "Create a valid, well-made booklet (a *.booklet.md file in the open Booklet format for learning and reflection activities) from a plain request such as a journal, a study set, a quiz or a habit tracker, or a report or briefing to be read, with numbers, charts, diagrams and formulas and perhaps a few questions at the end, in English, Spanish or French. Use when asked to make, extend, translate or check a booklet or a booklet module."
---

# Making a booklet

**Skill version: 0.21.0**. It matches SPEC.md's v0.21, the current format.

A **booklet** is one Markdown file, named `<slug>.booklet.md`, that holds a
person's work *and* the design of the activities they do in it. The design is
ordinary Markdown that a person reads and edits in any text editor. What the
person answered is kept in a records section at the end of the same file, which
a renderer writes and a person leaves alone. A renderer (the Booklet page,
`booklet.html`) draws the activities from the file, and saves the person's
answers back into it. A booklet can also be opened in Obsidian with the Booklet plugin. This skill turns a plain request into such a file with
nothing else to hand. `SPEC.md` in the Booklet repository is the full format.
You should not need it, but section 13 points at it for anything this skill does
not cover.

**Hard rules.** Break one and the file is invalid, or it looks valid and
misbehaves:

1. Activities, modules, questions and menus are addressed by **id**. Ids are
   permanent, and hold only letters, digits and dashes. A question's options and
   anchors are addressed by position (section 6).
2. A booklet's design is **callout lines and prose**. A booklet with nothing
   answered yet holds JSON only in a widget's data and in a data block, both
   fenced and both explained below. The app's own record of what was answered is
   JSON too, and only a renderer writes it.
3. A module is fenced (`> [!module|id] Title` … `> [!module|id end]`),
   and holds **one activity, or several**, each opened by its own
   `> [!activity|id …] Title` line. Every activity is written the same way.
4. **Tabs are a tab line, pages a page line, and `***` splits a long page.** A
   tab (`> [!tab] Name`) is an area of an activity or a module meant to be very
   different from the rest. A tab holds pages: with no page line it is one page,
   and page lines (`> [!page|id] Title`) give it more, as a tree. A `***` rule
   only splits a long page into sections for a long form or a long reading. A
   short activity needs none of these.
5. **One language per file.** Nothing here is written per-language; a
   translation, if one is wanted, is a sibling file (section 9).
6. You write the design only. **Never write answers, kept entries, names or
   emails.** Those live in the records section, which only the renderer
   writes, wrapped in `%% … %%` so Obsidian's Reading view hides it.
7. It is a **learning format, not a clinical tool** (see section 2).

---

## 1. What is in the file

Booklet > modules > activities > (tabs, by a tab line) > (pages, by a page line) > (sections, by a rule) > booklet lines and prose.

- A **module** is what a person adds or removes as a unit — the whole fence,
  `> [!module|id] Title` to `> [!module|id end]`.
- An **activity** is one thing a person does and keeps. `repeat` after its id
  keeps each completion as a dated entry; `repeat daily` keeps one entry per
  day, replacing today's on a second finalize; with neither, the activity is
  answered once and edited in place, with one current answer and no history.
- **Tabs** split an activity into areas meant to be very different: a
  dashboard, a form, a reading. `> [!tab] Name` starts a tab that runs to the next
  tab line or the end of the activity; what comes before the first tab line is the
  activity's opening, shown above the tabs. A module's opening can declare tabs
  too, and its activities join them with `tab:` (section 5).
- **Pages** are for organizing information, inside a tab. A tab with no page line
  is one page. A page line, `> [!page|id parent:x icon:name] Title`, starts a named
  page; `parent:` puts it under another page of the same tab, so a tab can hold a
  wiki, a tree of pages (section 5). A page keeps no answers, only words and
  questions that belong to the activity. The reader moves through the pages with
  Back, Up and Next.
- **Sections** (`***`) split one long page, for a long form or a long reading.
  Any thematic break inside an activity, a tab or a page splits it; a page with
  no break is one section. A section has no name and no menu; the reader turns
  sections with Back, a counter and Next.
  ⚠️ Write `***` on its own line, not `---`: a bare `---` right under a line of
  text is read by Markdown as that line's heading instead.
- **Booklet lines** (`> [!kind|id …] Title`) are everything Booklet needs to
  know about: an activity, a question, a widget. Everything else — headings,
  paragraphs, lists, a citation mark — is ordinary Markdown, read as prose.

The file has three parts, in order:

| Part | Holds | Who writes it |
| --- | --- | --- |
| **Front matter** (`---` on line 1) | `booklet: "0.21"`, `id`, `title`, `lang`, `version`, a `description` if the first paragraph is not the right sentence for a search result, `media-from` if the booklet names remote audio or video, and `submit` if the booklet's answers are to be sent somewhere (section 4) | you |
| **Design** (everything above the records, and anything written after them) | the readable prose, and every `> [!…]` line and its fenced data | you; the renderer never rewrites your design, and leaves design written after the records where it is |
| **Records** (inside `%% … %%`, at the end) | what was answered, fenced and grouped by module | a renderer only; a fresh file has none at all |

**Never invent or edit:** kept entries or answers, a `sync` record, a module's
`notice` terms nobody gave you, a kind or engine not listed here. When changing
an existing booklet, edit only the design (above the records section, or below it if the
file has some there: leave it where it is), keep every id exactly as it was, and
never touch anything inside `%% … %%`.

---

## 2. Scope and safety

Booklet is a **consumer format for learning, study, habits and reflection.
It is not a clinical tool.**

- **Do not write** diagnosis, screening, symptom or mood scores, treatment or
  therapy exercises, medication advice, safety plans or crisis handling.
- **Do not ask for** identifying information (full name, address, phone,
  school or employer, ID numbers, date of birth) or health information
  (symptoms, conditions, diagnoses, medication, weight or other body
  measures).
- **Open questions about the day are fine** ("What went well?", "What was
  hard?"). Mood ratings, feelings checklists and symptom questions are not.
- **Keep the tone plain and kind.** Short sentences, second person. No
  scores, streaks, grades or shaming. Skipping is always allowed, and the
  opening line of prose says so.
- **Wellness habits** (water, sleep, walking) are fine as a plain log of what
  happened, counts included ("How many glasses today?"). Do not set targets,
  prescribe amounts or give health advice; if an amount matters, say it is
  worth asking a professional.
- **Study content must be correct.** Keep readings short, write them
  yourself (do not paste copyrighted text), and say in your reply if anything
  is uncertain.
- **If the request is clinical** (for example "a symptom tracker for my
  clients" or "a CBT worksheet for panic attacks"), do not build it. Say
  plainly that Booklet is not a clinical tool, and offer a non-clinical
  version (a general reflection journal, a study set about the topic, a habit
  log) for the requester to choose.

---

## 3. Procedure

**Step 1. Ask the few questions that matter**, in one message. If you cannot
ask (no one will answer, or none comes), use the defaults and list them as
assumptions in your reply.

| Ask | Default |
| --- | --- |
| Who is it for (age, level)? | an adult or older teen, plain language; a language learner is a beginner to intermediate |
| Which one language should it be written in? | the one the request asks for, else the one it is written in; for a language learner, the language being learned; Spanish is neutral `es` unless Argentina is named |
| What should be **kept** (answered each time) and what just **read**? | questions are kept; readings stay readings |
| How long, and how often? | 5 to 10 minutes; once a day for journals and trackers |

If the requester may want **another language later**, write only the one
asked for now, and tell them a translation is a sibling file (section 9).

**Step 2. Decide the structure, top down: modules, then activities, then
pages, then booklet lines.**

| Decision | Rule |
| --- | --- |
| How many **modules**? | One, unless the parts are independent and a person might want one without the other (a journal and a separate tracker). |
| How many **activities**? | One per thing done in one sitting and kept as one entry. Parts done at different times (a daily log and a weekly review) are separate activities. |
| Which **flag**? | `repeat` for anything with a dated history. `repeat daily` for once a day, replacing today's entry on a second finalize. No flag for reading, or for a question with one current answer and no history. |
| Tabs, pages, or neither? | Neither, for most: one scrolling page, enough for up to about seven lines. Tabs only for areas meant to be very different (a dashboard, a form, a reading). Page lines only for a wiki, a tree of pages to read in a tab. A break (`***`) only to split a long form or a long reading, 2 to 4 sections. |
| Which **lines**? | Open with a line or two of plain prose: what to do, roughly how long, and that anything can be skipped. On a page that asks questions, 3 to 6 of them, mostly `text` (section 6). |

A **quiz** has no scoring, but a `choice` or `multi` may mark its correct
option or options with `[x]` (section 6): once the reader has answered, they see
whether they were right (a `multi` has a Check button), and nothing is scored or
stored. The correct option is visible to anyone who opens the file as text, so
use `[x]` for study material, never for anything that has to stay hidden.
Put the explanation of the right answer in a folded `> [!solution]-` callout
directly under the question (section 6), or in ordinary prose on the next page.
A **matching** quiz lists the
options in prose (a word bank, in a different order from the questions), then
asks one `text` question per item. A **review** asks the person to recall or
explain in their own words, and what they would look at again. A **tracker**
is a `repeat daily` activity with a few short questions. For **language
learners**, use simple words and short sentences, and give an example answer
in the help text under the question.

**Step 3. Write the file**, from the skeleton in section 4, as
`<slug>.booklet.md` (slug: the title in lowercase ASCII words joined by
hyphens, accents dropped: `registro-de-agua`).

**Step 4. Validate** (section 11) and fix until clean.

**Step 5. Reply** with: the file path; the structure in a line (modules,
activities, pages); the assumptions you made; the lint result; and how to
open it (load the file in the Booklet renderer, `booklet.html`, or open it in Obsidian with the
Booklet plugin, https://community.obsidian.md/plugins/booklet).

---

## 4. The file skeleton

Copy this and change the words. It lints clean as it stands, so the ids and the
language are real ones; give them your own.

````markdown
---
booklet: "0.21"
id: "local/my-booklet"
title: "My booklet"
lang: en
version: "0.1"
status: draft
---

# My booklet

One or two plain sentences: what this booklet is for.

> [!module|my-module] My booklet

One or two sentences about this module. The first paragraph is also the blurb on the module's card.

> [!activity|my-activity] My first activity

One or two sentences of plain prose: what to do, and that skipping is fine.

> [!text|my-question] Your first question

> [!module|my-module end]
````

Write one booklet line for each question (section 6) where `my-question` stands.

- **`booklet`** is the format marker. Write it in quotes, `booklet: "0.21"`:
  unquoted, a YAML tool reads `0.10` as the number 0.1. A tool that writes
  booklets should ask the linter for the marker (`python3 lint-booklet.py
  --marker` prints the whole line) and not hard-code it. A file marked with
  another `0.x` version still opens, by the renderer's rules and with no word
  about the marker (it reports only what it cannot read), but write the current
  marker.
- **`start: home`** (optional, in the front matter). A booklet that is one
  activity or one module opens straight into it. Add `start: home` to keep the
  home screen.
- **`status: draft`** is right for anything an AI wrote. The linter does not
  check this field for an ordinary booklet — it is a convention, not an
  enforced rule — but the `booklet-registry` repository, where modules are
  published, offers only `approved` modules, so a draft stays out until a
  person changes it to `approved` after reviewing.
- **`id`** is `local/<booklet-slug>` (or `<namespace>/<slug>` if the
  requester has one). It names the booklet across any future translation or
  version; it is not the module's own callout id (section 5).
- **`lang`** is the one language the file you are writing is in: `en`, `es`,
  `es-AR` or `fr`. There is no `languages` list: a module is written in one
  language. (In a booklet that holds several modules, `lang` only sets the
  language of the renderer's own menus and defaults; it says nothing about the
  modules.)
- **Module end line.** Write `> [!module|my-module end]` with no title. Any words
  after `end]` are for whoever edits the file and are never shown.
  **Write nothing for the reader after it** and before the next module,
  activity, data or records line: a paragraph, a heading, a callout or a
  question there is out of bounds, so it is never drawn, and the linter warns.
  Put it in an activity.
- **Notes for whoever edits the file** go in an HTML comment (`<!-- … -->`),
  which is never drawn.
- **`media-from`** (optional, in the front matter) **declares** the origins a
  booklet's remote audio and video come from (section 7). It is a declaration,
  never a permission: the reader, or the reader's host, decides what is allowed,
  and a booklet with no remote media needs none. Each value is an `https:`
  **origin** and nothing more: the scheme, the host and, if it is not the usual
  one, a port. No path, query, fragment, user name or wildcard, and no scheme but
  `https:`. Write one origin, or a YAML list of them (a list keeps the front
  matter flat):

  ```yaml
  media-from: https://media.example.org
  ```

  ```yaml
  media-from:
    - https://media.example.org
    - https://cdn.example.net:8443
  ```

  The origin is that of the address **as written**, and a redirect does not widen
  it: if `https://media.example.org/a.mp3` answers with a redirect to another
  host, only the first host is declared. So write the address that serves the
  file directly (a CDN address), not one that redirects. A malformed value is
  reported when the booklet opens and ignored, and the other origins of a list
  still count.
- **`submit`** (optional, in the front matter, format 0.21) **names** the submit
  endpoint a host may send the reader's answers to. It holds a **name** and
  never an address: 1 to 40 characters from `a-z`, `0-9` and `-`, lower case.
  Write it only when someone has told you the name of an endpoint their host
  lists; never make a name up, and never write a URL, an email address or any
  other text there. Nothing in the booklet changes when it is present, and a
  renderer that sends nothing ignores it.

  ```yaml
  submit: class-feedback
  ```

  The name means nothing in the file by itself: the host's registry decides
  which names exist and where each leads, and a page built for it shows a
  Submit button only for a name it lists. The reader is shown the endpoint's own
  name, owner and address (from the registry, not from the booklet) before
  anything is sent. The linter reports a malformed name as an error, and cannot
  say whether a host lists it.
- **Images.** An image is linked, never embedded. A renderer fetches one only
  from a place its own host declares, or from an origin its host or reader has
  allowed, never from an address the file names unasked. The
  reference renderer draws an image for a booklet opened from the store its host
  declares, or from its default folder (`modules/` beside the renderer, on a page
  that declares no store); the path is read relative to the booklet's own name
  there. It shows any other booklet's images as the alt text and the address as
  text. The linter
  warns on a remote address, and on a relative path the renderer would refuse
  (section 7).

### Where each title and opening shows

| You write | It shows |
| --- | --- |
| the front matter's `title` | as the booklet's name: its home screen, its row in a list of booklets, the saved file's name |
| `# Title` and the prose above the first module or activity line | as the booklet's opening, on the home screen under the title (a `# Title` that repeats the title is drawn once) |
| the module's title, the words after `]` on its opening line | on the module's card, and as the heading of its own screen |
| prose inside the module before its first activity | as the module's opening, on the module's own screen above its activities; its first paragraph is also the card's blurb |
| the activity's title | on the activity's card on its module's screen, and as the heading of its own page |
| the activity's first paragraph | on its card, under the title |

A module that holds one activity is named by the module's title, and the
activity's own title is not drawn. If the module will hold only that activity,
give both the same words. A booklet of one
module opens straight into the module, so the home screen, and the booklet's
opening with it, shows when the reader presses Back. Write the booklet's opening
for a reader who has not opened the module yet.

**Headings.** Headings never decide modules, activities, pages or answers. A
heading is ordinary reading, and a `##` there does not turn the text into a
module. A heading is drawn as a heading, and the renderer reads it in two more
ways: it starts a cell in a row, and a heading link can open it. Nothing is folded
by a heading: only a callout the author folds with `-` is folded.

---

## 5. Modules and activities

```markdown
> [!module|my-module] The module's title

Optional: prose here, before the first activity, is the module's opening.
It is drawn on the module's own screen above its activities (its first
paragraph large) and nowhere else, and its first paragraph is the module's blurb.

> [!activity|my-activity] The activity's title
```

- The **module's id** (after `|`) is letters, digits and dashes only —
  `daily-journal`, not `daily_journal` or `Daily Journal`. It is unique
  within the file and across a person's whole collection: adding a module
  whose id already exists replaces the old one.
- **A module may carry its notice**, the terms it is shared under, inside its
  fence before its first activity: a `> [!notice]` callout whose lines are
  `key: value` for `license`, `copyright`, `source` and `version` (any may be
  left out; nothing else goes in it, and it takes no id). A file that holds one
  module and no callout is covered by its front matter's `license`, `copyright`
  and `source` (never `version`: the file's version is the file's), so a module
  file needs no change. Never invent terms nobody gave you; copy a module's own
  notice, do not write one.
- The **module's title** is the words after the id, on the same line. Where it
  shows is in section 4.
- **A bare activity needs no module fence at all.** A file with no
  `> [!module|…]` line is bare activities only — fine for a one-off
  worksheet with a single activity.
- **Several activities that belong together** (a study week) share one
  module fence; each still opens with its own `> [!activity|…]` line.
- **An activity's id** is a short name (`walk-notes`, `learn`): lowercase
  letters, digits, dashes; unique **within its module** (two modules may each
  have an `intro`, and neither sees the other's; the same holds for question,
  menu and block ids). The id is the **first word** after the bar, so any word
  will do, and no id is reserved (not even `home`).
- **Flags** (after the id, space-separated): `repeat` (kept as a dated
  entry), `repeat daily` (one entry per day), `hidden` (kept in the file, not
  offered). With none of these, the activity is answered once and edited in
  place. `daily` needs `repeat`.
- **Kept entries, folded: `entries:folded`** on a `repeat` activity's line says
  the list of its kept entries starts folded, closed until the reader opens it:
  `> [!activity|log repeat entries:folded] Log a moment`. `entries:` takes only
  `folded`; on an activity that is not `repeat` it does nothing and the linter
  warns. It changes nothing that is kept, only how the list starts.
- **A picture for a card: `icon:`** on a module or activity line names a
  picture from Booklet's icon set: `> [!activity|log repeat icon:notebook-pen]
  Log a moment`. Without it a leading emoji in the title is the picture, and
  without that the card's number. A name outside the set is an error in the
  linter, so choose one from the list below and never invent one. A module's own
  `icon:` goes on its opening line, never on its end line, and is drawn large
  beside its title: `> [!module|loop icon:refresh-cw] Mapping the loop`.
- **A card's status line: the lines under the activity line, or `status:off`.**
  A card shows a title, a picture, a blurb (the activity's first paragraph) and
  a status line. The renderer works the status line out ("2 questions · Not
  started"). To say your own words there, write them on `>` lines directly under
  the activity line: `> [!activity|tides] Tides` then `> Half an hour a day`, and leave a blank line after them (the status text is the `>` lines and no others;
  the blurb is the first paragraph after the blank line).
  To show none, write `status:off` on the line: `> [!activity|tides status:off]
  Tides`. `status:` takes only `off`, and the `>` lines are not the blurb (the
  blurb is the first paragraph, after a blank line).
- **`parent:` belongs to a page line (below), not an activity line.** An
  activity does not sit under another: a wiki is one activity whose pages are
  page lines. The linter refuses `parent:` on an activity line, as any setting a
  kind does not take.
- **A link to a whole module**, one that may not be in this booklet, is
  `[[week-2.booklet]]` or `[Week 2](week-2.booklet.md)`: the module's id is the
  file's name before `.booklet`. Add a label after a bar,
  `[[week-2.booklet|Week 2]]`; without one the link shows the bare id. A renderer
  opens it if the booklet holds it and shows it as not here otherwise. Use
  `[[#Heading]]` to move within a file.

The icon names, all of them:

<!-- icons:start -->
`activity` `anchor` `archive` `arrow-left` `arrow-right` `award` `badge-check` `bed` `book`
`book-open` `bookmark` `box` `brain` `briefcase` `bug` `calendar` `calendar-clock` `camera`
`chart-column` `chart-line` `chart-pie` `check` `chevron-down` `chevron-left` `chevron-right`
`chevron-up` `circle` `circle-alert` `circle-check` `circle-dashed` `circle-dot` `circle-help`
`clipboard-list` `clock` `cloud` `code` `coffee` `cog` `coins` `compass` `contrast` `database`
`download` `droplet` `ear` `ellipsis` `external-link` `eye` `feather` `fence` `file-text` `flag`
`flame` `flask-conical` `folder` `folder-open` `footprints` `gauge` `gavel` `gift` `git-compare`
`glasses` `globe` `graduation-cap` `hammer` `hand` `hand-heart` `handshake` `hash` `heart`
`hourglass` `house` `image` `inbox` `info` `key` `landmark` `layers` `layout-grid` `leaf`
`life-buoy` `lightbulb` `link` `list` `list-checks` `list-ordered` `list-tree` `lock` `mail` `map`
`map-pin` `menu` `message-circle` `messages-square` `mic` `microscope` `milestone` `minus` `moon`
`mountain` `music` `notebook` `notebook-pen` `octagon-alert` `package` `package-plus` `palette`
`pause` `pen-line` `pencil` `phone` `piggy-bank` `play` `plus` `puzzle` `quote` `refresh-cw`
`repeat` `rocket` `rotate-ccw` `route` `ruler` `scale` `scissors` `search` `send` `settings`
`shapes` `shield` `ship-wheel` `shuffle` `signpost` `sliders-horizontal` `smile` `sparkles` `sprout`
`square-check` `star` `stethoscope` `sticky-note` `sun` `sunrise` `table` `target` `telescope`
`tent` `thumbs-up` `timer` `traffic-cone` `trees` `triangle-alert` `trophy` `umbrella` `user`
`users` `wallet` `waves` `wind` `wrench` `x` `zap`
<!-- icons:end -->

**Pages: a wiki inside a tab.** A page line, `> [!page|id parent:x icon:name]
Title`, starts a named page in the tab it stands in, and runs to the next page,
tab, activity, module, data or records line. Pages are for organizing
information; they keep nothing, so a page may hold prose, images and questions
(the activity keeps the answers, once, whichever page a question is on), but a
page is never started or finished, and a page needs no `repeat`.

- **A tab with no page line is one page.** The words before a tab's first page
  line are its **first page**, named by the tab (or by the activity, when it has no
  tab line); give them the introduction to the tree, or leave them empty and the
  tab opens on its first named page.
- **Pages with no `parent:` stand side by side**; `parent:<id>` puts a page under
  another page of the **same tab** (a page's parent is never in another tab). The
  reading order goes down each branch before the next one. A parent that is not a
  page of the tab, or a loop, puts the page at the top and the linter warns.
- **A page's id is optional.** The id is the one after the bar, else the title made
  into an id (`Choosing a place` is `choosing-a-place`; a title that is no letters,
  such as an emoji, gives `page-` and its place). A first word with a colon is a
  setting, so `> [!page|parent:map] Choosing a place` is a page under `map` with
  no written id. **Write an id on a page that has children**, so renaming its title
  does not cut them loose. Two pages of one tab with one id are an error.
- **A page takes `parent:` and `icon:` only** (no `hidden`, `status:`, `repeat` or
  `tab:`), and it has no status line: `>` lines straight under a page line are the
  page's first prose.
- **A page line goes inside a tab or an activity.** It is an error in the
  activity's opening when the activity has tabs (that opening is shown above every
  tab), in a module's opening, outside every activity, in a group, in a row, and
  it means nothing in a data section.
- **Links to a page are heading links**: `[[#The two axes]]` opens the page whose
  title reads those words. A page needs no id for that.
- **An activity that keeps entries (`repeat`) cannot be a page**: a page keeps
  nothing. Such activities stay activities; group them with a module's tabs.

A check-in with a wiki tab, a quiz tab and a tab of what was kept. The wiki tab
opens on its own words, then has two top pages with pages under them; one page is
in two sections (`***`); the quiz tab is two named pages, with nothing before them,
so it opens on the first. The activity's opening is shown above every tab:

````markdown
---
booklet: "0.21"
id: "local/check-in"
title: A short check-in
description: A few minutes to look over the garden, with notes on what each word means.
lang: en
version: "0.1"
---

> [!module|check-in-m icon:leaf] A short check-in

> [!activity|check-in repeat daily entries:folded icon:leaf] Check in

Look, name, keep. Skip anything you like.

> [!tab|wiki] Learn

How the pages of this tab fit together: the garden map first, then the grid. These
words are the tab's first page.

> [!page|map icon:footprints] The garden map

Where each bed is and what grows there. See also [[#The two axes]].

> [!page|parent:map] Choosing a place

Pick one bed and stay with it.

> [!page|parent:map] Words for what you see

Dry, damp, shaded, bright.

> [!page|grid icon:layout-grid] The quick-reference grid

A plant can be placed on two lines at once.

> [!page|parent:grid] The two axes

How much sun, and how much water.

***

The second section of the same page.

> [!page|parent:grid] More than one at once

Several ideas can share one row.

> [!tab|quiz] Check in

> [!page] Your beds

> [!scale|dry] How dry does the soil feel?

1. Wet
2. Damp
3. Dry

> [!page] Your notes

> [!text|noticed] What did you notice?

> [!tab|kept] Past check-ins

```booklet query
from: check-in
limit: 7 days
as: list
```

> [!module|check-in-m end]
````

Here "Your beds" and "Your notes" are pages with no written id (`your-beds`,
`your-notes`), and every `parent:` names a page of its own tab. `entries:folded` starts the kept-entries list closed; `description:` is the
sentence a search result shows, instead of the first paragraph.

An activity with sections (`***` splits a page; the answers of all its sections
are kept together as one entry):

```markdown
> [!activity|rd-tides repeat] Read and check

> [!text|noticed] What surprised you?

***

> [!choice|biggest] When are the biggest tides?
- [ ] At the quarter moons
- [ ] Near the new and the full moon
```

Everything from the activity line up to the next `***`, page line, tab line,
activity line or module-close line is section one; everything after the `***` is
section two, and so on. A section has no name, no id and no menu: the reader moves
through the sections with Back, a counter and Next at the foot, and Next on the
last one goes on to the next page, or the next activity. A heading on a page is
just a heading.

An activity with tabs, for areas meant to be very different (a tab is
presentation too: the answers of every tab are kept together as one entry):

```markdown
> [!activity|budget] My budget

Everything here stays on this device.

> [!tab] This month

> [!number|spent] Spent so far

> [!tab|learn] Why a budget helps

A budget is a plan, not a judgement.
```

- **A tab's id** is the one after the bar, else its name as an id (`This month`
  is `this-month`; accents go, and letters outside a to z go as punctuation does,
  so for a name in Greek or Chinese write the id: `> [!tab|nihongo] 日本語`). Two
  tabs of one activity with one id are an error in the linter; give each its own
  name, or an id.
- **What comes before the first tab line** (here, "Everything here stays…") is the
  activity's opening, shown above the tab bar on every tab.
- **Use tabs only for areas that differ in kind.** Steps of one task are not
  tabs; a long form is sections, a short one neither.
- **A module's tabs**: tab lines in the module's opening (before its first
  activity) declare them, and an activity joins one with `tab:<id>` on its line;
  with no `tab:` it is in the first. Prose after a tab line in the opening is
  shown above that tab's activities. A `tab:` naming no tab of its module is an
  error in the linter. A module of one activity has no screen of its own, so it
  has no tabs to show: put tabs inside the activity instead (the linter warns).

```markdown
> [!module|money] Money

> [!tab] This month

> [!tab|learn] Learn

> [!activity|spending tab:this-month] Spending

> [!activity|why-budget tab:learn] Why a budget helps
```

**One at a time: steps are groups.** A reader may take the part on show (an
activity, a tab, or one `***` section of either) one step at a time when it
holds two or more `> [!group] Title` callouts: each group is a step, drawn
open. A question in no group is never a step, so to offer steps, put each
question (or each set to take together) in a group; a group holds anything the
activity's text can (section 7). What comes before the first group
(instructions, a key to a scale, a heading, a callout, a picture) is drawn whole
above every step, so it is there at each one, however long; what comes between
two groups goes with the group after. All at once, it reads top to bottom as
written, and nothing is held in view.

---

## 6. Booklet lines: the questions

A booklet line is `> [!kind|id …] Title`. The **title is the question
itself**. **Help text**, if you want some, is a continuation line right under
the question line, each starting with `>`, no blank line between; a renderer
shows it under the prompt.

```markdown
> [!text|noticed] What did you notice?
> One thing is enough: a sound, a colour, a smell.
```

| kind | Use it for | Needs under it |
| --- | --- | --- |
| `text` | a written answer | nothing; `long` after the id for a bigger box |
| `lines` | repeated one-line notes | nothing; stores under its own id, like any other question — an activity may have more than one |
| `choice` | pick one | a task list, `- [ ] Option`; `[x]` marks the correct one, `open` after the id lets the reader add their own, and a nested bullet under an option is that option's reply |
| `multi` | pick any number | a task list; `[x]` marks each correct one, `open` after the id lets the reader add their own, and a nested bullet under an option is that option's reply |
| `scale` | a numbered scale | a numbered list of anchors, starting at whatever number you want the scale to start at (usually `0.`) |
| `matrix` | several items on one shared scale | a bulleted list of items, then a numbered list of anchors |
| `number` | a number | nothing; `min:`, `max:`, `step:` after the id |
| `date` | a date | nothing |
| `widget` | a drawing engine (a body map or a grid) | an embed of the widget's data — section 9, and never invent one |
| `listen` | one piece of audio or video the reader listens to or watches, and where they stopped | `>` lines directly under the line holding one audio or video embed (or a link); `left:` after the id — see below |

```markdown
> [!choice|biggest] When are the biggest tides?
- [ ] At the quarter moons
- [ ] Near the new and the full moon
```
```markdown
> [!multi|outside open] What did you do outside today? Add your own.
- [ ] Walked
- [ ] Gardened
```
```markdown
> [!choice|where] Where are you right now?
- [ ] Calm
  - That is the settling system at work.
- [ ] Wound up
  - That is the activating, unpleasant family.
```

**A reply for an option** is a bullet nested under it, indented two spaces (one
space is not enough). A second nested bullet is a second line of the reply, and
a blank line between options or replies ends the list, so leave none. When
the reader picks the option, its reply shows under the options (for a `multi`,
each picked option's reply, in order; with `[x]` marks, once Check is pressed). It is inline Markdown, one or two
sentences, and it is content: never stored, never counted as an option, and
never part of the option's own text. Give an option no reply by writing none.
Only a `choice` or `multi` takes replies, and `[x]` and a following
`[!solution]-` work with them as before.
```markdown
> [!scale|clarity] How clear was the reading?

0. Not clear
1. A little clear
2. Fairly clear
3. Clear
```
```markdown
> [!matrix|topics] How sure are you of each topic?

- Spring tides
- Neap tides
- Tidal range

0. Not yet
1. Getting there
2. Sure
```
```markdown
> [!number|sleep min:0 max:24] Hours slept
```

**A `listen` asks the reader to listen to, or watch, one piece of media, and
remembers where they stopped.** The `>` lines directly under the line hold the
media: one audio or video embed (section 7, "Audio and video"). Any other `>`
lines are help text. Here is an invented episode of a podcast with one question
about it, the transcript in a folded note beside it:

```markdown
> [!listen|ep1] Episode 1: Why the tide turns
> ![Episode 1, about 20 minutes](media/harbour-notes-ep1.m4a "Harbour Notes, episode 1")
> Listen at your own pace. You can stop and come back.

> [!note]- Transcript
> Welcome to Harbour Notes. Today: why the sea rises and falls twice a day…

> [!text|ep1-heard] What one idea from the episode would you tell a friend?
> A sentence is enough, or skip it.
```

- **One question, one piece of media.** More than one embed under a `listen` is a
  mistake. Where the media is a page of a video service (a link, never an embed),
  put that link under the line in place of the embed: `> [Watch the lecture](https://video.example.org/watch/overview)`.
  A link keeps only `done`, which the reader ticks.
- **Its answer** is `{ "pos": 754, "done": true }`, in the records like any
  once-answered question; you never write it. `pos` is where playback stopped, in
  whole seconds. `pos` is optional, so `{ "done": true }` alone is valid, and so
  is a `pos` with no `done`.
- **`done`** becomes true when playback ends, and when the reader pauses or stops
  within `left:` seconds of the end. `left:` is a whole number of seconds after
  the id (`> [!listen|v1 left:60] …`), and the only setting; it defaults to `120`,
  and any other value is ignored and is a mistake. A pause counts only once the
  position is past half of the media's length, so a pause at the start of a short
  clip is not done. When playback ends, `pos` is reset (to `0`, or taken out) and
  read as the start. The reader may tick or clear `done` by hand, and a renderer
  never clears it. A `listen` counts as answered when `done` is true.
- **Not in a `repeat` activity.** A `listen` is answered once, so put it in an
  activity with no `repeat`; in a `repeat` activity it is a mistake and is drawn
  as a plain question.
- **Privacy.** `pos` and `done` are in the file. They say what the reader listened
  to and how far, and they travel with a booklet that is shared back, to a teacher
  or a clinician for instance. Anyone who hands out a booklet with a `listen`
  should say so to the person who answers it.
- **Continue.** A reader may offer to take the person to the first `listen` not
  done, or the first question not answered, after their place. A writer does
  nothing for it.
- Without a Booklet reader, Obsidian shows a `listen` as a titled callout with the
  embed inside it.

**A hint and a solution** are callouts that belong to the question straight
above them. Fold both with `-`, and put them directly under their question, with
no prose in between.

- `> [!hint]- Hint` helps *before* the reader answers. It opens only when the
  reader asks.
- `> [!solution]- Solution` explains *after* the reader has answered. Under a
  `choice` or `multi` with an `[x]` it opens by itself once the reader answers
  (for a `multi`, when the reader presses Check). Under a `choice` with no `[x]`
  it opens by itself on a pick, in a neutral tone. Under any other question it
  opens when the reader asks.

```markdown
> [!choice|biggest] When are the biggest tides?
- [ ] At the quarter moons
- [x] Near the new and the full moon

> [!hint]- Hint
> Think about when the sun and the moon pull in the same direction.

> [!solution]- Solution
> At the new and the full moon the sun and the moon line up, so their pulls add together.
```

**A copy button** puts text on the reader's clipboard: a lead-in you write, then
the questions you name with what the reader typed or picked, in the order you list
them. It is how a reader takes a written answer and its model answer to a tool of
their own, such as a chat that will mark it. Write `> [!copy|id of:a,b,c] Button
label`, with the lead-in on the `>` lines under it. Each word in `of:` is a question
id in the same activity (its words, then the reader's answer), a question id and
`/solution` or `/hint` (that question's folded solution or hint), or the id of a fenced
block with a `^id` (its text). Write the words with no spaces after the commas. The
copy button copies and nothing else: it writes nothing to the file and sends
nothing. If the reader has typed nothing, it still copies, and the answer reads
`(no answer typed)`. Only `text`, `lines`, `choice`, `multi`, `scale`, `number` and
`date` questions can be copied. Put the line inside an activity, never in the records.

```markdown
> [!text|why-twice long] Why does the tide come in twice a day?

> [!solution]- Model answer
> The moon pulls on the water on both sides of the earth, so the sea bulges twice.

> [!copy|ask-tutor of:why-twice,why-twice/solution] Copy for my tutor
> Please mark my answer against the model answer. Say what I got right.
```

**A list used by several questions is written once, as a menu.** Put a
`menu` line and its bulleted list inside the module whose questions use it, or
under a `> [!data]` line for every module to use, and name it on each question
with `menu:<id>`. The question has no list of its own; `open` still works. The menu
itself is never shown.

```markdown
> [!menu|places]
- Park
- Garden
- Library

> [!multi|morning menu:places open] This morning I went to…

> [!choice|evening menu:places] This evening I went to…
```

- **A numbered list that does not start at `1.` needs a blank line above it**,
  as a `scale` that starts at `0.` does. Markdown only lets a list starting at
  `1.` interrupt a paragraph directly; any other number is swallowed into the
  question's title without the blank line. A task list or a bulleted list never
  needs one.
- **A reply is under its option, and only there.** A nested bullet under a
  `scale`'s anchor, a `matrix`'s item or a menu's entry is not a reply (the
  linter warns), and an option that comes from `menu:` has none. Keep an
  option's reply to its own nested bullet; do not put the option's words on a
  second line.
- **A `choice`'s options are identified by position, not text.** The second
  option is always the second option; if you ever add or remove one, treat
  the question as a new one with a new id, since existing answers point at a
  position.
- **The renderer folds nothing on its own, and a question is folded only
  where its author folds the group it is in.** A folded group
  (`> [!group]- A couple more, if you want them`) is how to write optional
  questions, folded shut until opened; a reader who would rather not click has
  one switch that opens every such fold on the page, and a fold that holds an
  answer is drawn open. Keep the questions that matter open, and fold only what
  a reader may skip. Extra reading folds the same way.
- **No question takes its options from another activity's answers.** There is
  no kind that draws a list of options pulled live from a different activity's
  answers, or a tick-list of what was done. (A `booklet query` can show another
  activity's kept entries: section 7.) If a request needs such a list, say so
  plainly and offer a plain `text` or `lines` question instead, in the same
  activity.
- **A `matrix`'s answer is one anchor number per item, by position.** Items
  are identified by position like a `choice`'s options, and a matrix's
  anchor numbers must not repeat. Give it a title that reads as the stem
  ("How sure are you of each topic?") and one short phrase per item.
- **A question can be asked once for each pick of another,** with
  `each:<id>` after its id: name a `choice`, a `multi` or a widget in the same
  activity (or a data block, to ask it of each row: section 7), and write the follow-up after it
  (`> [!text|tool-why each:tools] What was it for?`). One level only: a
  follow-up is never itself a source. The reference renderer, `booklet.html`,
  draws the follow-up once for each pick, its title once and each pick as a
  subheading, and keeps its answers as pairs.
- **A reader's own words can come back.** In an activity that keeps entries
  (`repeat`), a `choice` or `multi` with `open` offers the reader's own options
  from earlier entries again. `earlier:<n>` after the id sets how many, written
  in digits (`earlier:0` offers none). On a `lines` question, `earlier:<n>`
  offers earlier lines, and a body widget offers words written for any place. A
  `grid-select` cell's words and a `text` answer never come back.

---

## 7. Reading: prose, headings, quotes and citations

Everything that is not a booklet line is ordinary Markdown, read exactly as
written: `# `/`## ` headings, paragraphs, **bold**, lists, and a blank line
between paragraphs for a new one. Section 4 says what a heading does.

- **A pull-quote or a note set apart** is an Obsidian-style callout:
  `> [!note] …`, `> [!tip] …`, `> [!warning] …`, or Booklet's own `diff`
  (where a guide differs from this reading), `law` (a rule as it stands) or
  `opinion` (an author's view). Any callout kind written with `-` folds shut
  until opened, which is fine for background material nobody has to read. Only
  Markdown goes in these: a question or a `booklet query` in a note or a tip is
  drawn as text (the linter warns).
- **A group is a titled container**, `> [!group] Title`, folded with
  `> [!group]- Title`. In an activity it holds anything the activity's text can,
  questions included, and two or more groups in a part are its steps when the
  reader takes it one at a time (section 5). Its body is quoted once, so a question in it gets a
  second `>`, and what goes under the question gets the group's one:

  ```markdown
  > [!group] Your week
  > Think of the last seven days.
  >
  > > [!choice|busy] How busy was it?
  > - [ ] Quiet
  > - [ ] Busy
  >
  > > [!hint]-
  > > Count the evenings you were out.
  ```

  A group cannot hold a `module`, `activity`, `tab`, `page`, `row`, `data` or `records`
  line (the linter refuses it), and a `***` in it is a rule, not a break between sections.
  Outside an activity (in an opening) a group holds Markdown only. A question
  in a folded group is still answered and kept; the fold opens once it holds an
  answer.

  In an activity a callout of any other kind (a note, a tip) holds the same
  things, written the same way. **Use a group for a question or a query view all
  the same:** the web page reads them only in a group, and draws them in any
  other callout as text or code.
- **A citation is an ordinary footnote** — `[^id]` in the text, and its
  definition anywhere in the file:

  ```markdown
  Most harbours see two high tides a day.[^atlas-12]

  [^atlas-12]: *The Harbour Tide Atlas*, 2nd edition (2019), p. 12: "The tide rises and falls twice in each lunar day." Verified 2026-09-20.
  ```

  Write the note as *Title* (italic), then optionally an edition or detail,
  then the page, then the quote **in quotation marks, copied word for word**,
  then optionally `Verified YYYY-MM-DD.` if a person actually checked it.
  The renderer reads that shape into a numbered mark and a side panel — there is
  no separate registry to write.
  **Never invent a citation.** Cite only a document the requester gave you,
  quoted exactly; leave off `Verified` unless someone actually checked it.
  With no document to hand, write plain reading with no citations at all.
  If they gave a reference and no quote, write the note as that reference, as
  given, with no quote and no `Verified`, and never make a quote up: the
  panel shows it as a plain reference, its words as written, with no check. Put nothing else in a note (`*` stays as typed).
- **A link to another activity** is an ordinary heading link: `[[#Log a moment]]` (or `[[#Log a moment|go on]]`) or `[Log a moment](#log-a-moment)`. It opens the first place in its own module whose heading or title reads those words (a heading, an activity's title, a tab's name, a question's prompt or a callout's title), on the right tab and page (a module's tab name opens the module's screen on that tab); the linter warns when nothing in the link's own module reads those words. A link in the booklet's opening belongs to no module, so it opens the first place in the whole booklet, in file order, that reads those words.
- **Showing what was kept** — a `booklet query` block, in the prose of one
  activity, shows what the reader kept in another activity **of the same
  module**. Put it in the activity's own text, or in a group in the activity
  (it is drawn there, folded or not). Outside every activity (in an opening) a
  callout holds Markdown only, a group too: a query view in one is drawn as
  code, and the linter warns. It is read-only and takes no answer. The kind goes on the fence
  line and every setting is a `key: value` line:

  ````markdown
  ```booklet query
  from: log
  fields: situation, ease
  limit: 3
  empty: Nothing logged yet.
  ```
  ````

  `from:` is required: an activity that is `repeat` or `repeat daily` (its
  kept entries, newest first), or one question's id (its answers).
  `fields:`, `limit:` (the newest that many, or `limit: 7 days` for the entries of the past 7 days, today and the 6 dates before it) and `empty:` are optional.
  `summary: on` turns the kept entries into summary rows, drawn by any `as:`, and a tracker that wants "how did the week go" writes `from:`, `limit: 7 days`, `summary: on` and `as: tiles`.
  Any other value of `limit:` or `summary:` is an error. The reference renderer draws a span of days but does not draw summaries yet (it shows a line saying so), so write `summary: on` only when it was asked for. Never point it at another
  module, and never write anything else in the block. In Obsidian without a
  plugin it shows as a plain code block, so say in the prose above it what it
  will show.
- **A report page from data** — numbers that something else already worked out
  (counts, due dates, a status per item) go in a `booklet data` block: JSON,
  an object with `rows` (objects whose values are a string, number, `true`, `false`, a
  list of those, or child rows, see the dashboard bullet below) and optionally `fields` (each key's label, which is also the
  column order), or just the list of rows, with a `^id` on the line after the
  fence. Put it inside the
  module, in the module's own data section at the end (`> [!data|<module-slug>]`,
  the way records are tagged by module), or in the shared data section
  (`> [!data]`). A `booklet query` then draws it
  with `as:` set to `table` (the default), `list`, `tiles`, `cards`, `bars` or `line` (`cards` draws a card per row: its `label` is the title, its other fields the lines). **Write the rows
  already ordered and counted: nothing is added up or computed when the page
  is drawn.** A reader may sort and filter what is on screen; the file never
  says how.

  **Name the fields for the part they play, and the query is two lines.** A row
  has seven roles: `label` (its name), `value` (its main figure), `note` (a
  quieter second line), `badge` (a short word, drawn as a pill; a list is
  several pills), `tone` (`good`, `warn` or `bad`), `link` (where the row
  leads: `#Heading`, a module file such as `week-2.booklet.md`, or a web address, as a link in prose) and `icon` (the row's picture, a name from the
  icon set). `table`, `list`, `tiles` and `cards` draw the last two; `bars` and `line` do not. Cards over kept entries (a query whose `from:` is an activity) use only `link` and `icon`: the other five roles are not used there, and the linter warns. A tile strip that leads to pages is
  rows of `label`, `link` and `icon` (`link` `#Home visits`, `icon` `house`). Each is read from the
  field of the same name, and the label falls back to the first field, so rows
  written with those names need only `from:` and `as:`. If the fields are
  already named something else, a line such as `label: bucket` points a role at
  one. Every view reads the same roles, and `fields:` always means the other
  fields to show.

  ````markdown
  ```booklet query
  from: status
  as: tiles
  ```

  ```booklet query
  from: jobs
  as: list
  group: when
  fields: where
  limit: 10
  ```

  ```booklet query
  from: jobs
  as: table
  fields: task, when, where
  ```

  ```booklet data
  { "fields": { "task": "Job", "when": "When", "where": "Where" },
    "rows": [ { "task": "Mend the gate", "when": "This week", "where": "Fence" } ] }
  ```
  ^jobs
  ````

  `tiles` draw a big value over a label, or, when no row has a value, a
  short pill each (a status strip). `list` draws each row on one line: badge, label, the other
  fields, the value at the right, the note beneath. `group:` gathers rows under
  a field's value, in the order they first appear. `parent:` names the field
  holding the `id` of the row this one sits under. All text is plain: no
  Markdown or HTML in a value.
- **A chart from data** — the same data block can be drawn as a chart. `as: bars`
  draws one bar per row (`label:` names the field that names the bar, `value:`
  the field that gives its length, optional `tone`); `as: line` draws the rows,
  in order, as points left to right (`label:` names the field along the bottom,
  `fields:` one or more number fields, each its own line). Write the rows in the
  order they should appear; the chart adds nothing up. A value that is not a
  number draws nothing (a gap in a line). Every chart can show its numbers as a
  table, and a number or scale question of a repeat activity works as a line too
  (`from:` the activity, `label: date`). One of each:

  ````markdown
  ```booklet query
  from: by-bucket
  as: bars
  label: bucket
  value: count
  ```

  ```booklet query
  from: sleep-log
  as: line
  label: date
  fields: hours
  ```
  ````
- **A dashboard: rows from a file, rows that open** — when another program or
  agent writes the numbers and rewrites them often, keep them in a JSON file
  beside the booklet and let the booklet say how to draw them. The booklet stays a
  few kilobytes of Markdown; the file is the generator's. Four things make it work.

  **1. A data block that names a file.** The fence line is `booklet data`, then the
  file's name, then optionally a **key path** (keys joined by dots) to the list of
  rows inside it. The fence is left empty, or holds only `fields` (labels for the
  columns), `idFormat` and `idPattern` (point 4). Several blocks may name one file, which is read once. The file name
  follows the image-path rule: letters, digits, `_`, `.`, `/` and `-`, at most 200
  characters, relative, no part that begins with a dot (so no `..`), ending
  `.json`.

  **2. Rows that hold rows.** A row's value may be a list of objects, or one object.
  Those are its **child rows**. `table`, `list` and `cards` draw them nested, and any
  row with more to show than its line opens in place: first the rest of its fields
  (long text keeps its line breaks), then its children. The roles (`label`, `value`
  and the rest) read the field of the same name at every depth, so give a column the
  same field name at every level. Flat rows still nest with `id` and `parent`.
  Every row that something is said about needs an `id`, unique in the block.

  **3. Locking and editing.** A field's label in `fields` may be an object,
  `{ "label": "Stage", "edit": "choice", "options": ["todo", "done"] }`, where
  `edit` is `text`, `long`, `number`, `date` or `choice` (and `choice` needs
  `options`). **A reader changes a data block only where the booklet says so**: a
  field marked `edit`, a query with `add` or a query with `delete` (point 4). A
  block that marks nothing is read-only, written in its fence or read from a file
  alike. A field whose value is a list is read-only too. A query's `readonly` line (bare,
  or `readonly: title, due`) locks what that view draws, so a roundup can read the
  same fields a working table edits. An edit is kept as an entry, so a field
  marked `edit` changes only in a `repeat` activity: in any other activity, and in
  `repeat daily`, it is drawn read-only. A question asked for each row is written
  `> [!choice|decision each:requests] Your call` (`each:` then a data block's id):
  it is drawn in each row's open part, or in a column when a query's `fields:`
  names its id, and is asked of the rows that carry a field of that name (of
  every row when none does). It may sit in any activity: an ordinary one keeps
  its answers in `answers`, a `repeat` one as kept entries. The reference
  renderer draws the editing, the questions and `readonly` as they are written here.
  A host applies the kept entries (`docs/hosting.md`); a booklet never does.

  **4. Adding and removing rows (format 0.20).** Write `add` and `delete`, each alone
  on a line (never `add: yes`), in a query over a data block. Only `table`, `cards`
  and `list` draw them, and only in a `repeat` activity: on `tiles`, `bars` and
  `line`, in `repeat daily` and in an activity that keeps no entries they are not
  drawn, and the linter warns. `add` offers **Add a row** (and **Add under this row**
  inside a row that opens), and `delete` offers **Remove** with a confirmation. A
  bare `readonly` locks both. **The add form asks only for the fields marked `edit`**:
  a field with no `edit` is left out of the new row, so mark `edit` on every field a
  new row needs.

  The block says how a new row's id is made with `"idFormat": "j-{field:title}-{time}"`
  beside `fields`, in the fence or in the file's object. Its parts are `{n}`, `{n:3}`,
  `{time}`, `{date}`, `{epoch}`, `{uuid}`, `{field:NAME}` (the slug of the new row's
  value, accents dropped: "Café" is `cafe`) and `{parent}`. Use at most one number
  part, and put it beside a hyphen or a letter, never touching a text part or digits
  (`{parent}{n}` is not valid). Give the format a part that tells rows apart (a
  number, a time, a UUID or a field), or every add after the first clashes. A
  `{field:NAME}` part needs that field marked `edit`, or its slug is always empty
  and every add is refused. With no `idFormat`, the form has an id box, and
  `"idPattern": "^[a-z0-9-]+$"` checks what the reader types there (it is ignored
  beside an `idFormat`). **Ids are compared as text**, so `5` and `"5"` are one id:
  keep every row's id unique as text.

  Each act is kept first as an entry, `{"$add":[{"in": data block id, "pick": id, "under": parent id,
  "row": values}],"ts": …}` or `{"$delete":[{"in": data block id, "pick": id, "was": the whole row}],"ts": …}`,
  and a host applies it. `in` is required: an act with none is neither applied nor
  drawn. Like any kept entry, these are the reader's to write, never yours
  (section 1, point 6). The reference renderer (0.20.2) builds the controls for data
  written in the booklet, in a `booklet data` fence, and writes the change into the
  fence; for a block that reads a JSON file it draws no controls and says why, and
  keeps those entries as written. The Obsidian plugin builds them for both.

  ````markdown
  > [!module|desk] Garden desk

  > [!activity|work repeat] The beds

  ```booklet query
  from: beds
  as: table
  fields: title, stage, due
  add
  delete
  ```

  ```booklet query
  from: orders
  as: list
  label: title
  note: headline
  fields: asked
  ```

  > [!choice|decision each:orders] Your call
  - [ ] Order it
  - [ ] Leave it

  ```booklet data garden-desk.json beds
  { "fields": { "title": { "label": "Bed", "edit": "text" }, "stage": "Stage", "due": { "label": "Due", "edit": "date" } },
    "idFormat": "g-{field:title}-{time}" }
  ```
  ^beds

  ```booklet data garden-desk.json shop.orders
  ```
  ^orders

  > [!module|desk end]
  ````

  ```json garden-desk.json
  { "beds": [
      { "id": "b-north", "title": "North bed", "stage": "sown", "due": "2026-11-20",
        "about": "Carrots and leeks.\n\nThe soil was turned in October.",
        "tasks": [
          { "id": "t-thin", "title": "Thin the carrots", "stage": "todo", "due": "2026-11-20" },
          { "id": "t-cover", "title": "Cover with fleece", "stage": "done", "due": "2026-11-12" } ] },
      { "id": "b-south", "title": "South bed", "stage": "resting", "due": "" } ],
    "shop": { "orders": [
      { "id": "o-seed", "title": "Garlic bulbs", "headline": "Two bags, about twelve pounds", "asked": "2026-11-05", "decision": [] } ] } }
  ```

  The linter reads the file when it sits beside the booklet: a name it will not
  read, a path with nothing at it, a file that is not JSON, an `edit` that is not one
  of the five, a `choice` with no `options` are errors; a missing file, a
  `fields:` name no row carries, rows with no `id` and a question nothing draws are
  warnings. A booklet opened from a file on disk draws a quiet box where each file
  block's rows would be, because a renderer reads the file only for a booklet it
  opened from its host's store or default folder. It nests, but never groups: `group:` is not drawn on a nested view.
- **An image** is reference style, with its address at the end of the file:
  `![The harbour at low water][harbour]` and, near the other data,
  `[harbour]: images/harbour.jpg`. Use a relative path the requester gave you.
  Never embed the data, never invent an address, and avoid an `https` address:
  the linter warns on one, and a renderer fetches an image only from a place its
  host declares, or an origin its host or reader has allowed (section 4). Write the path with only letters, digits, `_`, `.`,
  `/` and `-` (at most 200 characters), no empty part and no part that begins
  with a dot (so no `..` and no `./`), no leading `/`, and an extension of
  `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp` or `.gif`; other paths are never read. An empty alt
  text (`![](images/rule.svg)`) marks a decorative image.
- **Audio and video** are embedded with the image syntax, and the **extension of
  the target says the kind**, in any case. The same three forms as an image:
  inline with an optional caption, reference style, and Obsidian's file embed.

  ```markdown
  ![Lecture 3, part 1](media/lecture-3a.mp3 "Week 3")

  ![Lecture 3, part 1][lec-3a]

  ![[lecture-3a.mp3]]

  [lec-3a]: media/lecture-3a.mp3
  ```

  | kind | write these (every reader should play them) | allowed, may not play everywhere |
  | --- | --- | --- |
  | audio | `.mp3`, `.m4a`, `.ogg`, `.opus`, `.wav` | `.flac`, `.3gp` |
  | video | `.mp4`, `.webm` | `.mov`, `.mkv`, `.ogv` |

  `.webm` is **video** (a video player also plays a file with sound only). The alt
  text names the media for a screen reader and is what shows where the media
  cannot play; the quoted title is its caption. An embed whose extension is in
  neither this table nor the image list is not media: a reader shows the alt text
  and the address as text.
  - **Keep media beside the booklet and write a relative path**, under the rules
    an image's path has (letters, digits, `_`, `.`, `/` and `-`; at most 200
    characters; no leading `/`; no empty part and no part that begins with a dot,
    so no `..`; an extension from the table). Use a file the requester gave you,
    and never invent a path or an address.
  - **`![[name.ext]]`** is read, outside Obsidian, as a relative path from the
    booklet's folder, so write the path: Obsidian finds a bare name anywhere in its
    vault, which is Obsidian's behaviour and not the format's. A bare name that
    does not resolve beside the file is a mistake. `![[picture.png]]` is accepted
    for an image too. Obsidian's size suffix (`![[x.png|300]]`) is kept as written
    and means nothing in the format. `![[#^id]]` stays a block embed, never a file.
  - **A remote (`https:`) address may be written, and nothing is requested for it
    unasked.** A reader may request it only for an origin its host or the reader
    has allowed, and only once the reader presses play. Permission is never read
    from the file: `media-from` (section 4) names where media lives, and only the
    reader or the host allows. Where the origin is not allowed, the reader shows
    the alt text and the address as a link in its place. An `http:` address, one
    starting `//`, `data:` and every other scheme are never used. Prefer the
    address that serves the file directly over one that redirects.
  - **An extensionless remote address in image syntax is a mistake**, for
    instance a video service's page written as `![Lecture](https://video.example.org/watch/overview)`.
    A reader draws it as a link. Write a plain link, `[Watch the lecture](https://video.example.org/watch/overview)`,
    and under a `listen` put that link in place of the embed (section 6).
  - **Nothing plays by itself.** A reader loads no media until the reader presses
    play, and autoplay, loop, muted and a start time are not part of the format:
    a file cannot ask for any of them.
  - **A bare embed stores nothing.** Where the reader's place or completion
    matters, use a `listen` question (section 6).
  - **A transcript** is an ordinary folded callout directly after the embed:
    `> [!note]- Transcript`, then the text. It is what a reader who cannot hear the
    media reads instead. Write one beside every local video (a local video with no
    transcript is a mistake worth a warning). A caption file beside a video is not
    part of this version.
  - **Raw HTML media and frames are not part of the format:** `<audio>`, `<video>`,
    `<source>`, `<track>`, `<iframe>`, `<frame>`, `<object>`, `<embed>`, `<script>`.
    Never write them.
  - The reference renderer does not yet play audio or video, does not read
    `![[name.ext]]` or `media-from`, and draws the kind `listen` (section 6) as an
    unknown kind, keeping any answer as written. What the format says holds
    regardless.

- **A report** (something written to be read, with numbers and perhaps a few
  questions at the end) has its own section, 8.

---

## 8. Reports and reading booklets

A **report** is a booklet made to be read: a briefing, a status page, a study
guide, with numbers, charts, diagrams and formulas and perhaps a few questions
at the end. It is still a learning format, not a clinical tool (section 2). It
needs only front matter and Markdown: with no activity line, the whole file is
one activity named by its title. Notes to yourself go in `<!-- … -->`; they are
not drawn. Section 12 ends with a whole report.

**Choose the shape.** A report reads top to bottom, open: the renderer folds
nothing on its own, and its headings are drawn as headings. Fold only what a
reader may skip, with a `-` callout (`> [!group]- The detail`); a reader who
would rather not click has one switch that opens every such fold on the page. A
reader may take a `***` section of two or more groups one group at a time.

- **One activity, the questions last.** The answer for every report. The
  booklet opens straight into it and nothing is blank. Split a long one into
  sections (`***`), which the reader turns with Back and Next; put the questions and
  the data views together at the end (or in the sections that need them).
- **Two activities** only when the reader really needs two separate things (a
  report to read and a log to keep with `repeat`, say), never just to split the
  reading. The booklet then opens on the module's screen with a card for each
  activity. A card shows its activity's title and, under it, the activity's
  first paragraph (the line right under its title, read as inline Markdown), so
  open each activity with one sentence that says what it is for, and title
  each for what the reader does ("Read the briefing", "Give your view"). An
  activity with no paragraph first shows its title alone.

**Lead with the answer.** The first page says the verdict in one sentence,
then the headline numbers as tiles, then the detail. A folded callout shows only
its title until it is opened, so title it for what is inside.

**Data: which view for what.** Rows are written already ordered and counted;
the page adds nothing up (the queries and roles are in section 7).

| Data | `as:` | Reads |
| --- | --- | --- |
| headline figures | `tiles` | `label`, `value`, `note`, `tone` |
| status words | `tiles`, rows with no `value` | `label`, `tone` (a strip of pills) |
| status rows | `list` | `label`, `badge`, `tone`, `value`, `note`, `fields:` |
| a comparison | `table` | `fields:` (the columns) |
| categories | `bars` | `label`, `value` |
| a series over time | `line` | `label:` (along the bottom), `fields:` |

- **A value may be text**, shown as written: `"$38,500"`, `"8%"`. In tiles,
  lists and tables a number shows bare (`38500`), so write money and percentages
  as text there.
- **Bars and lines need real numbers.** Text such as `"15,000"` draws nothing
  (the linter warns). They show the number with thousands separators and no
  unit, so say the unit in the label (`"Hire (USD)"`); for a line, in the
  field's label in the data block's `fields` (`"Revenue ($)"`), which names it.

A module's data goes in its own data section, after the module's end line:

````markdown
> [!module|reminders end]

> [!data|reminders] Data

```booklet data
[ { "label": "SMS only ($ a month)", "value": 17820 },
  { "label": "Add email ($ a month)", "value": 12960, "tone": "good" } ]
```
^cost
````

A page draws one with a `booklet query` block (`from: cost`, `as: bars`).

**Diagrams.** A `mermaid` fence in the prose is drawn. To keep long diagram
source out of the prose, put the fence in the data section, put `^id` on the
line after it, and place it with `![[#^id]]` on a line of its own. Prefer the
fence in the prose when in doubt: it draws everywhere. `flowchart`,
`sequenceDiagram`, `pie`, `timeline`, `stateDiagram-v2`, `classDiagram` and
`erDiagram` draw well; `gantt` and `journey` draw cramped, and `mindmap` is not
drawn (its source shows). A diagram with an image, a link, a style or a `click`
could make the page ask for an address, so it is not drawn and its source shows
instead.

**Formulas.** `$…$` is inline and `$$…$$` is a display formula. Ordinary TeX
works: fractions, sums, roots, Greek letters, `\text{…}`, `cases`, matrices,
`aligned`. TeX it cannot read, and `\href`, shows as code. A `$` opens a formula
when a non-space follows it, and the formula ends at the next `$` that follows a
non-space and is not followed by a digit. So "costs $5 and $10" and "$38,500 of
$60,000" stay prices, but "$5 a month ($)" turns into a formula. **Write every
price in prose as `\$5`**: it is always a dollar sign. This holds in a
title, a help line, an option and an anchor too, because the words on a
booklet line are inline Markdown (below). In a data value, write a plain `$`.

**Marks on a booklet line.** The words on or under a booklet line (a title,
a question's help text, an option, a scale's anchor, a matrix's item) are
inline Markdown, as the prose around them is: `*emphasis*`, `**bold**`,
`` `code` ``, `[a link](https://example.org)` and `$math$` all draw, so a
maths question can say `> [!choice|bigger] Which is bigger, $\frac{2}{3}$ or
$\frac{3}{5}$?`. A button or a card shows a link as its words only. Data
values are plain text.

**Sources and numbers.** Citations are footnotes (section 7). Numbers are
written in, never computed: say where each came from, and state any assumption
behind a worked figure ("assumes one reminder per visit").

**A report on the web.** A booklet can also be published as a plain web page
with the compiler (`node compile/compile.js report.booklet.md`;
`compile/README.md`). The page shows the prose, callouts, folds, tables,
formulas, notes and images, and also the data views (table, list, cards, tiles,
bars and a line chart, the last two drawn with their numbers in a table after
them), figures, the booklet's theme, and diagrams, which are drawn when the
machine that builds the page has a browser for Playwright (without one a diagram
stays as its source in a code block, with a note to tidy). A booklet that shows
several activities becomes a contents page and a page for each. Pick-one and
pick-any questions answer like a quiz (right or not quite, the reply under an
option) and forget the pick: the page saves nothing. Every other kind of
question (scale, matrix, number, date, text, lines, and one with `open`) is shown
read-only and listed in the build report. A query over kept entries or answers is
drawn empty with a note to tidy, since the compiler never reads them. The page
never shows a file's records. So a report can use views and a quiz-style check;
leave anything that needs a saved answer for the booklet itself.

---

## 9. Widgets, languages, and the file name

**Widgets.** A `widget` line draws with data for one of the renderer's two
engines — `svg-regions` (clickable figures) and `grid-select` (a grid of
words) — embedded right in the file. `readonly` after the id shows the widget
without letting the reader operate it, and `describe` adds each cell's or
region's `note` beneath it:

````markdown
> [!widget|grid] Effort and impact
> ![[#^effort-impact]]

```booklet widget
{ "engine": "grid-select",
  "axes": { "top": "more effort", "bottom": "less effort", "left": "less payoff", "right": "more payoff" },
  "cells": [ { "id": "quickwin", "label": "Quick win", "note": "Cheap and worth it." } ],
  "items": [ { "id": "reply", "cell": "quickwin", "label": "Send the one-line reply" } ] }
```
^effort-impact
````

**Do not invent a widget or an engine.** Copy one whole, unchanged in shape,
from an existing module in the `booklet-registry` repository's `modules/`
(they carry their own widgets inline) — only the wording inside it is yours to
translate or reword, never its `engine` or its structure. A new engine is a
change to the renderer, not to a booklet. Without a widget file to copy,
build the activity from `text`/`choice`/etc. instead.

**Languages.** Every booklet is written in exactly one:

| Tag | Language | Notes |
| --- | --- | --- |
| `en` | English | |
| `es` | Spanish, neutral Latin American | use `tú` |
| `es-AR` | Argentine Spanish | use `vos` throughout, not `tú` |
| `fr` | French | use `vous`; a space before `? ! : ;` |

- **A translation is a sibling file**, `<slug>.<lang>.booklet.md`, with the
  same `id`, the same module and activity ids, and the same number of entries
  in every list (a `choice`'s or `multi`'s options, a `scale`'s anchors, a
  `matrix`'s items and anchors, a menu's entries, and an option's reply), **in the same order**, so
  answers carry across the sibling files unchanged. Write each
  language as a native speaker would, not word for word: natural phrasing,
  local examples, the language's own punctuation (`¿…?`, `¡…!`).
- **Flag your non-native writing.** In your reply, if you wrote in a
  language other than the one the request was written in, say so and name
  it as needing a native speaker's check; leave `status: draft`.
- Region spellings are `es-AR`, `fr-CA` (lowercase language, uppercase
  region). Another well-formed language (`de`, `pt-BR`, …) is allowed, with a
  warning that the renderer's own buttons will be in English around it.
- **A module for the `booklet-registry` repository is one language too**,
  like any other booklet.

**File name.** `<slug>.booklet.md`, from the booklet's title, dropped-accent
lowercase words joined by hyphens. A reader also accepts a plain `.md`.

---

## 10. Layout and look (optional)

- **Rows.** `> [!row]` … `> [!row|end]` lays what is between them side by side when there is room: each heading at the shallowest level inside starts a cell. Use it for two or three short things that belong together (two tables, a question beside its note). Never inside another row, and never across a page break (`***`), an activity line or a module fence.
- **Widget colours** are colour names: `"color": "warm"` (red), `"green"`, `"amber"`, `"slate"`, `"teal"`, `"blue"` or `"purple"`, never hex colours (they are no colour), so a widget reads in every theme.
- **A theme block** (`booklet theme`, one per file, outside any module, lines of `key: value`: `base`, `paper`, `ink`, `accent`, `good`, `warn`, `bad`, `font`, `density`, `style`) is only for a booklet that has a reason to look different. `style: teaching` (soft tiles with pictures, the default) or `style: briefing` (solid tiles with icons, for reading at a glance) is the booklet's look, and holds whatever colours the reader picks. Ask for none by default. Never put CSS in it; the linter reports any value that is not a hex colour or one of the listed words.

---

## 11. Validation

**With the linter:** `python3 lint-booklet.py <slug>.booklet.md`. It prints
`ERROR` and `warn` lines (in line order, so you can fix a file from the top down) and a summary, and exits 1 on any error. Done means
**0 errors**. A clean file prints `1 booklet file checked · 0 errors · 0 warnings`:
`status: draft` draws no warning. A warning you do get names something real
(a remote image, a language with no strings, a chart that would draw nothing).

**The linter also checks media and `listen`.** For audio and video it reports a remote address
with no media extension written as an embed (an error: it is a link), a `data:` or
`javascript:` address (an error), an `http:` address or one that starts `//` (a warning),
an extension that may not play everywhere, such as `.flac` or `.mov` (a warning), a local
path a renderer will not read (a warning), a bare `![[name.ext]]` with no such file beside
the booklet (a warning), and a local video with no folded `> [!note]- Transcript` straight
after it (a warning). For `media-from:` it reports any value that is not an `https:` origin
(scheme, host and optional port, nothing after), as one value, a list or a comma list. For `submit:`
it reports any value that is not a name (an address, an empty value, capital letters, more than 40
characters, any character but `a-z`, `0-9` and `-`) as an error, and a name no host lists is not a finding. For a
`listen` it reports a `left:` that is not a whole number of seconds in digits, a setting the
kind does not take, a missing id, a `listen` inside a `repeat` activity, and more than one
audio or video embed under one `listen` (all errors). It also reports raw `<audio>`,
`<video>`, `<iframe>` and other media or framing HTML (an error). A clean run still says
nothing about what only a writer knows, so keep the media and `listen` items of the list below.

| Mistake | The linter says | Fix |
| --- | --- | --- |
| no `lang:` | `front matter has no `lang:` — a v0.21 file is written in one language; add `lang: en` (or es, es-AR, fr …)` | add it, such as `lang: en` |
| a language with no interface strings | `warn front matter `lang: de`: the renderer's interface has no strings for this language …` | fine if intended; the renderer's buttons are then in English |
| a setting a kind does not take | `a number line takes no `mx:` setting (it takes `min:`, `max:`, `step:`, `each:`)` | write the setting the kind takes (`max:5`); `open` is only for `choice` and `multi` |
| `daily` alone, or a `min:` that is not a number | `` `daily` needs `repeat` `` / `` `min:abc` must be a number `` | write `repeat daily`; use a number |
| a kind the format does not define | `warn `sticker` is not a kind this format defines …` | use a kind from section 6, or leave the id and settings off for a plain reading callout |
| region spelled wrong | `'fr-ca' is not spelled the way a tag is: lowercase language, uppercase region (es-AR)` | `fr-CA` |
| a module opened twice | `'x' opens before 'y' (line N) is closed` | close the first module before opening another |
| a module never closed | `the module 'x' is opened and never closed` | add its `> [!module|x end]` line |
| closing the wrong module | `this closes 'y', but 'x' is open` | close the one that is actually open |
| an id reused | `the id 'x' is also used on line N` | rename one: activity, question, menu and block ids are unique within their module, and module ids within the file |
| an id with bad characters | `the id 'my id!' may hold only letters, digits and dashes` | rename it |
| a question with no id | `this text question has no id, so its answer would have nowhere to go` | add one, `[!text|id] …` |
| an activity or module line with no id | `an activity line needs an id; write `> [!activity|my-id] Title`` / `a module line needs an id` | add the id; a kept entry is stored under the activity's id, so one made up from the title is lost when the title changes |
| a `choice`/`multi` with no options | `this choice question 'x' has no options under it, so it is not drawn` (it adds "the bullets under it are plain bullets" if you wrote `- Red`) | add a task list, `- [ ] Option` (plain bullets are a menu's form) |
| a nested bullet under a `scale` anchor, a `matrix` item or a menu entry | `warn a scale takes no replies` / `a nested bullet under a matrix item is read as another item, not as a reply` / `...under a menu entry...` | a reply belongs under an option of a `choice` or `multi`; elsewhere, write it as prose or drop it |
| a `scale` with no numbered list, or a repeated number | `this scale question 'x' has no anchors under it` / `repeats anchor number 1` | write `1. Low`, `2. High`; the number is the stored answer, so use each once |
| a widget with no data | `the widget 'x' names no data block (write ![[#^its-id]] under the line)` | add the embed line and the fenced `booklet widget` block |
| a widget block that is not valid JSON | `the `booklet widget` block is not valid JSON (…, its line N)` | fix the comma or quote at that position |
| a widget with a `<script>` in a figure | `the widget ^x has script (event handler onclick) in a figure — a figure is a drawing, never a program` | remove it; a figure is markup, never a program |
| a numbered list not starting at 1 | `a numbered list that does not start at 1 needs a blank line above it, or Markdown reads it as part of the question's title` | add the blank line |
| a `>` embed pointing at nothing | `![[#^x]] points at no block in this file` | fix the id, or add the fenced block |
| an embed pointing at the wrong fence | `^x is not a widget block` | point the embed at the actual `booklet widget` fence |
| a data block with no `^id`, a value a row cannot hold, or no rows | `a data block needs a ^id` / `has a value in 'x' that a row cannot hold` / `holds no list of rows` | add the id; a value is a string, number, `true`, `false`, a list of those, a list of rows or one row (not a list inside a list, nor a list that mixes rows with plain values); write `rows` |
| a data file name or key path a renderer will not read, or a file that cannot be used | `the data file name 'x' is not one a renderer reads …` / `the key path 'x' is keys joined by dots …` / `x.json is not valid JSON` / `x.json holds nothing at the key path 'a.b'` / `warn no file named x.json is beside this booklet` | follow the image-path rule and end in `.json`; join keys with dots; fix the file or the path; a missing file is only a warning |
| a data block that names a file, with rows in its fence | `names a file, so its fence is empty or holds only `fields`` | move the rows into the file |
| a field object with a bad `edit`, no `label`, or `choice` with no `options` | `` `edit` must be one of text, long, number, date, choice `` / `a field written as an object needs a `label`` / `` `edit: choice` needs `options` `` | write one of the five kinds, a `label`, and the words to pick from |
| `readonly` or `fields:` naming something that is not there | `warn the query's `readonly: x` names a field the rows never carry` / `warn the query's `fields: x` names a question that is not asked for each row` | fix the name, or give the question `each:` and the block's id |
| a question asked for each row that is not wired up | `warn each:x asks the question … of every row, because no row carries a field named …` / `warn … no query in this activity draws ^x` | name the field in the rows, or add a query over the block in the same activity |
| an editable field in an activity that keeps no entries | `warn the field(s) 'x' of ^y can be edited, and this activity keeps no entries …` | make the activity `repeat`, or lock the field with `readonly` |
| `add` or `delete` written with a value | `the query's `add` is written bare (`add` alone on its line), and not `add: yes`; the value is ignored` | write `add` (or `delete`) alone on its line |
| `add` or `delete` where it is not drawn | `warn the query's `as: bars` does not draw `add`` / `warn the query's `add` is not drawn: this activity is `repeat daily` …` / `… this activity keeps no entries (it is not `repeat`) …` | use `table`, `cards` or `list`, in a `repeat` activity that is not `repeat daily` |
| an id format that cannot work | `the id format "j-{n}{n}" has more than one number part …` / `warn … has no part that tells rows apart …` / `warn … uses `{field:note}`, and the block has no field `note`` | one number part, beside a hyphen or a letter; add `{n}`, `{time}`, `{uuid}` or a field; name a field the block has and marks `edit` |
| `idPattern` beside an `idFormat` | `warn `idPattern` is not used when an `idFormat` is declared …` | keep the one you mean |
| a kept `$add` or `$delete` with no `in`, or one naming no block (in a file you were handed) | `the `$add` pair has no `in`, the id of the data block it is for` / `warn … `in` names ^x, and the booklet has no data block with that id …` | leave the records as they are and tell the person; you never write entries |
| a query with a bad `as:`, `limit:` or `summary:` | `the query's `as: x` is not one of cards, table, list, tiles, bars, line` / `must be a positive whole number, or a number of days` / `must be `on`` | use one of the six views; a whole number from 1 or `7 days`; `summary: on` |
| a query with a setting it does not take | `a query has no setting 'x' (it takes from, as, fields, …)` | use the listed keys; a warning `does not draw` means the view ignores that key |
| a query with a bad `from:` | `the query's `from: x` names no activity, question or data block in this file` (or `is in another module`, or `keeps no entries`) | name an activity that is `repeat`, a question, or a `booklet data` block, in the same module |
| anything a reader would see after a module's end line, before the next module, activity, data or records line | `warn line N: this stands after the end of the module 'x', outside every module and activity, so it is not drawn …` | move it into an activity |
| a query view inside a callout outside every activity (in a module's opening or the booklet's; a group too) | `warn line N: a query view inside a callout (here a `[!note]`) is not read: a callout outside every activity holds Markdown only, so a renderer draws the `booklet query` block as code …` | put the query in an activity |
| a question or another Booklet line inside a callout outside every activity | `warn line N: a `[!text]` line inside a `[!note]` is drawn as text, not read: a callout holds Booklet lines only in an activity …` | put it in an activity, or outside the callout |
| a question, a query or another Booklet line in a callout in a data section | `warn line N: this is inside a `[!group]` in a data section, which is not drawn …` | put it in a group in an activity |
| a `module`, `activity`, `tab`, `page`, `row`, `data` or `records` line inside a group | `line N: a `[!tab]` line cannot go inside a group, so a renderer ignores it …` | move it out of the group |
| a `menu:` naming no menu | `` `menu:x` names no menu in this file`` | write the `> [!menu|x]` line and its bulleted list, or fix the id |
| a `menu:` and a list of its own | `the question 'x' has both `menu:y` and a list of its own` | keep one |
| a notice with a key it does not have, two in one module, or one outside a fence or after the first activity | `a notice has license, copyright, source, version, not 'x'` / `has two notices` / `a notice belongs inside a module's fence, before the module's first activity` | write only those four keys, one callout, right under the module line |
| a data section for a module that is not in the file | `this data section names the module 'x', which the file has not opened` | use the module's id, or a plain `> [!data]` line |
| an unquoted `booklet: 0.10` | `warn … write it in quotes, `booklet: "0.10"`` | write the marker in quotes |
| a matrix with no items or anchors, or repeated anchor numbers | `the matrix 'x' has no items` / `has no anchors` / `repeats anchor number N` | write the bulleted items, then the numbered anchors, each number once |
| records outside `%% … %%` | `warn the records section is not inside `%%` … `%%`` | put `%%` above `> [!records]` and another after the last record |
| a records line naming a module the file lacks | `warn the records line names 'x', which is no module of this file` | name the module these records belong to; if that module is gone, delete them |
| something in the records region that is not a record: prose, a callout, a data line or other block, an entry with no `ts`, an `entries` block with no `items` | `warn … inside the records region is not a record, so it is kept as written and not read` / `has no `ts`` | keep only record blocks there; give each entry a `ts` |
| an `answers`, `entries` or `draft` block outside the records | `warn … outside the records region is not read` | move it under the `> [!records]` line, inside `%%` |
| a `> [!` line the pattern cannot read | `warn this `> [!` line cannot be read … it ends the callout above it` | write `> [!kind|id words] Title` (the kind is letters, digits and dashes) |
| two tabs with one id, in one activity or one module's opening | `this tab's id is 'x', the same as the tab on line N …` | give each tab its own name, or an id (`> [!tab|other-id] Name`) |
| a tab line outside every activity and module opening | `a tab line belongs inside an activity, or in a module's opening …` | move it under an activity line, or into the module's opening |
| a `tab:` naming no tab of the module | `` `tab:x` names no tab of the module 'm' `` | name a tab the module's opening declares, or declare it |
| tab lines in the opening of a module of one activity | `warn the module 'm' has one activity, so it has no screen of its own to show tabs on …` | put that prose in the module's opening with no tab line, or the tabs inside the activity |
| a tab line in a data section | `warn a tab line in a data section is not read …` | put the tab in an activity, or in a module's opening |
| a page line outside an activity, in a module's opening, in a group, or inside a row | `line N: a page line belongs inside an activity …` / `a page line cannot go inside a row …` | put it in a tab, or anywhere in an activity with no tab line |
| a page line before an activity's first tab line | `a page line before the activity's first tab line stands in the activity's opening …` | put it below a tab line, or move the tab line above it |
| two pages of one tab with one id, written or made from the titles | `this page's id is 'x', the same as the page on line N …` | give each page its own title, or an id (`> [!page|other-id] Title`) |
| a page's `parent:` naming no page of its tab, or a loop | `warn `parent:x` is not a page of this tab …` / `loops back to 'y' …` | name a page of the same tab, or none |
| a setting a page does not take | `a page line takes no `hidden` setting (it takes `icon:`, `parent:`)` | delete it |
| a fold marker on a page line, or a page with no title | `warn a fold marker … means nothing on a page line` / `this page has no title` | delete the marker, write the title |
| `parent:` on an activity line | `error: an activity line takes no `parent:` setting …` | make the wiki one activity and the others page lines, `> [!page|id parent:x] Title` |
| `entries:` with a value other than `folded`, or on an activity that is not `repeat` | `` `entries:open` is not a setting a line takes (only `entries:folded` …) `` / `warn … keeps none` | write `entries:folded` on a `repeat` activity, or delete it |
| an empty `description:` or one that starts a multi-line value | `warn front matter `description:` is empty or starts a multi-line value …` | write one sentence on the key's own line, or delete the key |
| text after the records region | `warn line N: this comes after the records region. It is read as design (it holds …)` | a save leaves it there; write it above the records to keep the design in one place |
| `---` straight under a line of text | `warn `---` straight under text makes that line a heading, not a page break` | write `***`, or leave a blank line above |
| `---` straight under a line of text in a group | `warn `---` straight under text in a group makes that line a heading …` | for a rule, leave a blank line above (a group has no page break) |
| a hint or solution not folded, or not directly under its question | `warn a hint that is not folded is drawn open …` / `is not directly under a question` | write `> [!hint]-`, straight under the question, with nothing between |
| a copy line with no `of:`, or an empty place between commas | `a copy line needs `of:` with the ids it copies` / `has an empty place between two commas` | write `of:` with the ids, separated by commas with no spaces |
| a word in a copy line's `of:` that names nothing, or something that cannot be copied | `` `x` in `of:` names no question of this activity and no block of this module `` / `is a matrix question …` / `has no solution folded …` / `is a question of another activity …` | name a text, lines, choice, multi, scale, number or date question of the same activity, its folded `/solution` or `/hint`, or a fenced block with a `^id` |
| a copy line outside an activity, or in the records section | `a copy line belongs inside an activity …` / `a `> [!copy]` line cannot go in the records section` | put it inside an activity |
| `[x]` in a menu | `warn a menu cannot mark a right answer` | give the question its own task list (`- [x] Mars`) in place of `menu:`, or drop the `[x]` |
| a price in prose that reads as a formula | `warn `$5 a month ($` reads as a formula` | write `\$5` |
| tiles over a data block with no `value:` | `warn the query's `as: tiles` has no `value:` …` | add `value: count` (the field that holds the number) |
| an unknown `icon:` name | `` `icon:compas` is not a name in Booklet's icon set … did you mean `compass`? `` | use a name from the set |
| `status:` with a value other than `off` | `` `status:hidden` is not a setting a line takes (only `status:off`, which hides the card's status line) `` | write `status:off`, or delete it |
| `status:off` with `>` lines under the line | `warn `status:off` hides the card's status line, so the `>` lines under this activity line are not drawn` | delete one of them |
| a `>` line under an activity line that is block syntax (a nested callout, `> #`, `> - `, `> 1. `, a fence) | `warn a `>` line under this activity line is block syntax …` | write the status text as one plain line |
| text straight under an activity line (and its `>` lines) with no blank line | `warn text straight under the activity line … is read by Markdown and Obsidian as part of the callout` | leave a blank line after the activity line and its `>` lines |

**Without the linter**, also check by hand:

- [ ] Front matter opens on line 1 with `booklet: "0.21"`, `id`, `title`, `lang`, `version`.
- [ ] Every module fence opened is closed, once, by the same id.
- [ ] Module ids are unique across the file; activity, question, menu and block ids are unique within their module; all hold only letters, digits and dashes.
- [ ] Every question has an id; every `choice`/`multi` has a task list under it; a numbered list that does not start at `1.` has a blank line above it.
- [ ] No answers, kept entries, names or `sync` values written anywhere; nothing inside `%% … %%` touched.
- [ ] The tone is kind, skipping is mentioned, and nothing here is a clinical exercise (section 2).
- [ ] Every audio or video embed has a media extension from the table in section 7 (`.webm` is video), and a relative path beside the booklet: no bare `![[name]]` that does not resolve there, no `|300` that is meant to do anything.
- [ ] No extensionless remote address in image syntax (a video service's page is a plain link), and no raw `<audio>`, `<video>`, `<iframe>` or other HTML media.
- [ ] `media-from`, if present, holds `https:` origins only (scheme, host, optional port, no path), as one value or a list, and nothing in the file treats it as a permission.
- [ ] A field marked `edit`, and a query's `add` or `delete`, sit in a `repeat` activity that is not `repeat daily`; `add` and `delete` stand alone on their lines in a `table`, `cards` or `list` query; a block that offers `add` marks `edit` on every field a new row needs, and its `idFormat` has one part that tells rows apart (or it has no `idFormat`, and perhaps an `idPattern`); no two rows share an id, read as text.
- [ ] Every word in a copy line's `of:` is a question of the same activity, a `question/solution` or `question/hint` that is folded straight under its question, or a block with a `^id`; the line sits in an activity.
- [ ] `submit`, if present, holds a name (1 to 40 of `a-z`, `0-9` and `-`) that someone gave you, never an address, and nothing else in the file names where answers go.
- [ ] A `listen` holds one embed or one link, takes only `left:` (whole seconds), sits in an activity with no `repeat`, and no answer for it is written.
- [ ] Every local video has a folded `> [!note]- Transcript` beside it.
- [ ] A booklet with a `listen` is handed out with a word that `pos` and `done` travel with it when it is shared back.

---

## 12. Worked examples

Each of these lints with 0 errors and 0 warnings, and loads in the renderer.
Imitate their shape.

### A one-activity journal, in English

````markdown
---
booklet: "0.21"
id: "local/after-a-walk"
title: "After a walk"
lang: en
version: "0.1"
status: draft
---

# After a walk

A journal for the minutes after a walk.

> [!module|after-a-walk] After a walk

Write down what you noticed, and anything worth keeping.

> [!activity|aw-notes repeat] After a walk

Write while it is fresh. Short answers are fine, and skipping any of these is fine too.

> [!text|noticed] What did you notice?
> One thing is enough: a sound, a colour, a smell.

> [!lines|lines] Worth keeping
> A few words each.

> [!text|where] Where did you go?
> A street, a park, a loop.

> [!module|after-a-walk end]
````

### A module with two activities, one of them in sections

````markdown
---
booklet: "0.21"
id: "local/tides-study-week"
title: "Tides: a study week"
lang: en
version: "0.1"
status: draft
---

# Tides: a study week

A short reading about tides, a self-check, and an end-of-week review.

> [!module|tides-week] Tides

Why the sea rises and falls twice a day.

> [!activity|tw-learn repeat] Read and check

Read this first, then check yourself on the next page. Skip anything you like.

## What makes a tide

The Moon's gravity pulls the ocean towards it, so the water bulges on the side of the Earth facing the Moon.

A second bulge forms on the far side, where the Moon's pull is weakest. As the Earth turns, most coasts pass through both bulges, which gives two high tides a day.

- **Spring tide** — An extra-large tide, when the Sun and Moon line up.
- **Neap tide** — A smaller tide, when the Sun and Moon pull at right angles.

***

## Check yourself

Answer from memory first.

> [!text|cause] What pulls on the sea to make tides?
> One or two words.

> [!text|twice] Why are there two high tides a day, not one?
> Your own words; a guess is fine.

> [!text|spring] When are tides at their biggest?
> Think about where the Sun and Moon are.

> [!activity|tw-review repeat] End-of-week review

Two questions, once the week is done.

> [!text|clear] What is clear to you now?
> A sentence or two.

> [!text|unclear] What would you like to look at again?
> Leave it blank if nothing.

> [!module|tides-week end]
````

### A Spanish-only booklet, once a day

````markdown
---
booklet: "0.21"
id: "local/mi-rato-de-lectura"
title: "Mi rato de lectura"
lang: es
version: "0.1"
status: draft
---

# Mi rato de lectura

Unas líneas cada día sobre lo que estás leyendo.

> [!module|rato-de-lectura] Registro de lectura

Qué leíste hoy y qué te quedó.

> [!activity|rl-dia repeat daily] Registro de lectura

Escribe poco: una línea por pregunta alcanza. Si vuelves más tarde hoy, retomas lo que ya guardaste.

> [!text|que] ¿Qué leíste hoy?
> El título y hasta dónde llegaste.

> [!text|frase] Una frase que te gustó
> Cópiala tal cual, o cuéntala con tus palabras.

> [!text|pienso] ¿Qué te quedó dando vueltas?
> Una idea, una pregunta, un personaje.

> [!module|rato-de-lectura end]
````

### A report with a chart, a formula and a diagram, questions last

````markdown
---
booklet: "0.21"
id: "local/reminders-report"
title: "Reminders: SMS or email?"
lang: en
version: "0.1"
status: draft
---

# Reminders: SMS or email?

A short briefing on appointment reminders, with one question at the end.

> [!module|reminders] Reminders: SMS or email?

Whether to add email to SMS reminders. The figures are invented for the example.

> [!activity|brief] Reminders: SMS or email?

## The answer

Add email to SMS: in the one trial we have, no-shows fell from 11% to 8%.[^trial]

```booklet query
from: headline
as: tiles
```

***

## The detail

A no-show costs about \$90, and the clinic books 1,800 visits a month. The figures come from the trial report; nothing here is computed, and the cost assumes one reminder per visit.

$$\text{monthly cost} = \text{visits} \times \text{no-show rate} \times \$90$$

```booklet query
from: cost
as: bars
```

```mermaid
flowchart LR
  A[Booked] --> B[SMS and email]
  B --> C{Confirms?}
  C -- yes --> D[Attends]
  C -- no --> E[Slot released]
```

***

## Your view

> [!choice|option] Which option would you choose?

- [ ] SMS only
- [ ] Add email

> [!module|reminders end]

> [!data|reminders] Data

```booklet data
[ { "label": "No-shows with SMS only", "value": "11%" },
  { "label": "No-shows with email added", "value": "8%", "tone": "good" },
  { "label": "Saved a month", "value": "$4,860", "note": "invented figures" } ]
```
^headline

```booklet data
[ { "label": "SMS only ($ a month)", "value": 17820 },
  { "label": "Add email ($ a month)", "value": 12960, "tone": "good" } ]
```
^cost

[^trial]: Northfield Health reminder trial, internal report, 2024.
````

---

## 13. If you have the booklet-registry repository

A module offered from the `booklet-registry` repository is written exactly the
same way as any other booklet above — one v0.21 file, one language, its
widgets embedded inline — the only difference is that a person there decides
whether to publish it. Lint it the same way:

```sh
python3 lint-booklet.py my-module.booklet.md
```

For anything this document does not cover, such as how a renderer writes the
records back, `SPEC.md` is the authority. If someone
hands you a file this renderer and validator refuse to open, say so plainly
rather than guessing at what it might have once been.
