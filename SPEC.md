# The booklet format, v0.21

**A booklet is one Markdown file that a person can read and edit in any text editor, that Obsidian shows as a normal note, and that the Booklet renderer, or a Booklet plugin inside Obsidian, turns into activities with questions, widgets and reading.** The prose is the document. Booklet's own elements are single callout lines. Data, and anything a reader answers, lives in fenced blocks. Before anyone has answered, the only JSON in a booklet is the data of its widgets and data blocks.

> **Status: v0.21, draft.** This format is young and will change. Nothing before v1.0 is stable, and
> nobody keeps older files working. This spec, the renderer, the skill, the tests and the file marker
> are all v0.21. Section 2 says how the marker works.
>
> **This document may describe things the reference renderer does not do yet.** Each one is marked where
> it is described, in the words "The reference renderer does not do this yet", and all of them are
> listed in section 13.

**Why it looks like this, in short.** A booklet's design is Markdown, so a person can edit it by hand. It uses constructs that already exist and already render somewhere real: GitHub's task lists and callouts, Obsidian's callouts and block embeds, CommonMark's footnotes. What Booklet needs and no existing convention supplies (a question's kind, a module's boundary) is one small vocabulary of callout lines, `> [!kind|id] Title`. There is one new grammar to learn. [`docs/why-markdown.md`](docs/why-markdown.md) says what was surveyed and why each choice was made.

---

**Contents**
1. [What a booklet is made of](#1-what-a-booklet-is-made-of)
2. [The file: name and front matter](#2-the-file-name-and-front-matter)
3. [Structure: activities and pages, with every heading left free](#3-structure-activities-and-pages-with-every-heading-left-free)
4. [Booklet lines: one grammar for everything](#4-booklet-lines-one-grammar-for-everything)
5. [Questions](#5-questions)
6. [Reading: callouts, hints, citations, images, audio, video and figures](#6-reading-callouts-hints-citations-images-audio-video-and-figures)
7. [Widgets and other data](#7-widgets-and-other-data)
8. [Records: what a reader answered](#8-records-what-a-reader-answered)
9. [Languages](#9-languages)
10. [Obsidian and GitHub: what to expect](#10-obsidian-and-github-what-to-expect)
11. [A complete booklet](#11-a-complete-booklet)
12. [Conformance](#12-conformance)
13. [What's not built yet](#13-whats-not-built-yet)

---

## 1. What a booklet is made of

Four things, and nothing else:

- **Front matter**: a few flat keys at the top, the way Obsidian, Hugo and Jekyll write them.
- **Prose**: ordinary Markdown. Headings at every level, paragraphs, lists, emphasis, links, tables, footnotes, `$math$`, and fenced code, all free for writing.
- **Booklet lines**: a callout line, `> [!kind|id] Title`, marks anything Booklet needs to know about: an activity, a question, a widget, a menu.
- **Fences**: data and records in fenced code blocks, by convention at the end of the file. No code in the prose; data below, referenced from above.

The rule that decides every detail below: **a booklet is answerable only in Booklet's renderer or a Booklet plugin, so everywhere else it only has to read well.** Simple and clean to write; breaks nothing in Obsidian; breaks nothing too badly on GitHub.

---

## 2. The file: name and front matter

**Name.** `<slug>.booklet.md`, and for a translation `<slug>.<lang>.booklet.md`, for example `tides.booklet.md` and `tides.es.booklet.md`. Obsidian shows the note as `tides.booklet`, which is fine. A reader decides what a file is from its contents, never its name.

**Front matter.** Flat keys only, because Obsidian's Properties editor treats nested values as second-class and may rewrite the block when a property is edited. A renderer must accept any key order and any quoting.

```yaml
---
booklet: "0.21"
id: example/tides
title: How tides work
description: Why the sea rises twice a day, and a short check.
lang: en
version: "0.1"
copyright: Example Press, 2026
license: CC-BY-4.0
---
```

- `booklet` is the format version the file uses: `0.21` for this document. The marker rule is below.
- `id` names this booklet across its translations and versions.
- `lang` is the language of the page around the content: the renderer's own words and defaults. In a module's own file it is also the language the module is written in (section 9).
- **The front matter's `id` is the booklet's own name, not an id in the sense of section 4.** It may hold slashes (`example/tides`), and it is not one of the ids a question, an activity or a module carries, so the rule for those (letters, digits and dashes, unique in the file) does not apply to it.
- `title` is the booklet's own name: the one name its home screen, its row in a list of booklets and the name of the file a renderer saves all show. A module file's own `title` names the module and never the booklet, so adding a module leaves the booklet's name alone. A renderer may let a reader rename the booklet, which rewrites this one line, with the new name as a quoted string.
- `description` is optional: one sentence of plain words (never Markdown) that says what the booklet is, for whoever or whatever shows a description of the file: a search result, a link preview, the blurb of the booklet's card in a list. Without it, a reader uses the booklet's first paragraph, the one drawn larger in its opening (section 3), or, where the booklet has no opening, the first paragraph of its first activity (the activity's blurb, section 3). Write it for a booklet whose description should differ from its first paragraph. It is written on the key's own line, since front matter keys are flat (above); a quoted string is fine. It is the file's, not an activity's or a module's, and it changes nothing about how the booklet is drawn or answered. A tool that makes a web page from a booklet may use it as the page's description. A reader that shows no description ignores it. The linter warns on an empty `description:` and on one that starts a multi-line value.
- **The marker is written in quotes: `booklet: "0.21"`.** Unquoted, a YAML reader (Obsidian's properties panel, GitHub) takes `0.10` for the number 0.1 and may write it back that way, so the linter warns on any unquoted marker whose minor ends in 0.
  - A reader reads the marker as text and compares versions as two whole numbers, major and minor, so 0.10 is later than 0.9. `booklet: 0.21`, `"0.21"` and `'0.21'` are all this format. `booklet: 0.1` is the earlier version 0.1, not 0.10.
  - A tool that writes booklets writes the current marker. `lint-booklet.py --marker` prints the line.
  - A reader never changes a file's marker. It saves a file back with the marker the file came with, and a booklet it makes itself says `"0.21"`.
- **Another marker.** A file with no marker, or one that is not a `0.x` version (`1.0`, `2`, words), is not a booklet for this version. A file marked with another `0.x` version, earlier or later, is opened by this version's rules.
  - A reader lags the format by design. It opens any `0.x` file by its own rules and says nothing about the marker. It reports only what it cannot read, one thing at a time, like any other problem: an unknown kind, a setting a kind does not take, a query key it does not have, a block it does not define.
  - It makes no promise about what such a file draws.
  - A rule that refuses a file (a module opened and not closed, an id used twice in a module) refuses it whatever the marker.
  - A module file with another `0.x` marker may be added to a booklet, and says nothing about its marker either.
  - A third number (v0.20.1) is a patch to this wording or to the renderer. It changes no file, and files go on saying `"0.21"`.
- `start` is optional and has one value, `start: home`. Any other value is an error in the linter, and a renderer reports it and ignores it.
  - Without `start`, a booklet that holds exactly one activity opens straight into that activity. A booklet that holds exactly one module, with several activities, opens on that module's own screen. Any other booklet opens on its home screen.
  - `start: home` keeps the home screen. Use it for a booklet still being built, or one whose home screen says something a reader should see first.
  - The back control from the activity or module leads to the home screen either way.
- `media-from` is optional: it **declares** where the booklet's hosted audio and video come from (section 6, "Audio and video"). It is a declaration, never a permission, and no reader needs it to load anything: the file declares, and only the reader or the reader's host allows (section 12). What it does is let a reader ask up front. A reader that has a way to ask opens it, when the booklet is opened, with the declared origins that are not already on the reader's own list of allowed origins, and opens nothing when every one is already there. A booklet that names no remote media has no need of it.

  ```yaml
  media-from: https://media.example.org
  ```

  ```yaml
  media-from:
    - https://media.example.org
    - https://cdn.example.net:8443
  ```

  - **Origins only.** Each value is an `https:` origin: the scheme, the host and, if it is not the usual one, a port, and nothing after it. A path, a query, a fragment, a user name, a wildcard, or any scheme other than `https:` makes that value malformed. The value is one origin, a YAML list of origins (a list of plain text values holds no nested key, so it keeps the front matter flat), or several origins in one value separated by commas.
  - **An origin is the origin of the address as written.** A redirect does not widen it: if the address as written is on an origin and the server answers with a redirect to another host, the declaration, and an allow, still name only the first. A reader cannot control the hops of a redirect, so a booklet should write the address that serves the file directly.
  - **A reader's own list may say more than the file.** What a reader allows is its own: it may allow a whole origin or an origin with a path prefix (`https://media.example.org/u01/`). The file cannot write a path prefix. A reader's list needs no declaration in any file (section 12).
  - **When it is malformed.** A value that is not an origin is reported in the opening notice, among the file's problems, and ignored; the other origins of a list still count. An empty value declares nothing. The linter reports a malformed `media-from` as an error, as it does a `start` it does not know.
  - A reader that does not know the key keeps it as written, like any other key (below).
- `submit` is optional: it **names**, by a short name, the submit endpoint a host may send the reader's answers to (`submit: class-feedback`). It is a name and never an address, and it changes nothing about how the booklet is drawn or answered. "Submit: naming an endpoint", at the end of this section, says what it holds and what it does. A reader that sends nothing ignores it.
- `copyright`, `license` and `source` live in front matter — the file is the unit that travels (section 3), so the front matter travels with it. In a file that holds one module and no notice callout, they are that module's notice (section 3). `version` is the file's own and is never a module's notice.
- Reserved by Obsidian and therefore never used for anything else: `tags`, `aliases`, `cssclasses`.
- **Any other key is kept as written and ignored.** A reader that does not know a key neither reports it nor drops it: it is still there when the file is saved.

### Submit: naming an endpoint

**What it is.** A booklet may say which **submit endpoint** the reader's answers may be sent to. A submit endpoint is a named address that receives a reader's answers: a questionnaire service, a researcher's own collector. The key holds that endpoint's **name** and nothing else:

```yaml
submit: class-feedback
```

**A booklet never carries an address, and no address is ever taken from a booklet.** The name is a request, not a permission and not a route: it means nothing in the file itself. Which names exist, and where each leads, belongs to whoever serves the reader, in a registry (below).

- **The name.** 1 to 40 characters from `a-z`, `0-9` and `-`, lower case only. It is written on the key's own line, and quotes are optional as for any front matter value (`submit: "class-feedback"` is the same name). An address, an empty value, capital letters, a longer name or any other character make the value malformed. The linter reports a malformed name as an error. A well-formed name is never a finding, whether any host lists it or not: the linter holds no registry.
- **The registry: a file of named endpoints.** A host that wants answers sent gives a **registry file** to the build of a page that can send (`docs/hosting.md`, "The submit build"). It is JSON with this shape, and no older shape is read:

  ```json
  {"format": 1, "endpoints": [
    {"name": "class-feedback", "address": "https://forms.example.org/submit",
     "owner": "Example Lab", "description": "End-of-course feedback, received by the lab"}]}
  ```

  - The top level holds `format`, the number `1`, and `endpoints`, a list, and no other key. The list may be empty, which is what the file looks like after its last endpoint is removed.
  - Each entry holds exactly four keys, `name`, `address`, `owner` and `description`, in any order. All four are required and no other key is allowed.
  - `name` follows the rule above, and is unique in the file. Choose it once and keep it: changing it stops every booklet that names it from being offered Submit.
  - `address` is an absolute `https` address with no query, no fragment and no user name or password, and no space at either end. Plain `http` is allowed only for this machine (`127.0.0.1`, `localhost`, `[::1]`), for testing.
  - `owner` is who answers for what arrives at the address: a person or an organisation, as a plain name. It is shown to the reader. It is not empty, is at most 200 characters, is one line and has no space at either end.
  - `description` is one line that says what the endpoint is for, under the same limits as `owner`.
  - A file that breaks any of this is refused whole, with one plain line for each problem, before a page is built.
- **What a page that can send does.** It shows a **Submit** button for an open booklet whose `submit` names an endpoint of its registry, and for no other. A booklet that names no endpoint has no button and nothing is said. A booklet whose name the registry does not list, or whose value is not a name, has no button, and the page says so in one line where the reader can read it. When the reader presses Submit, the page shows the endpoint's name, owner and address, taken from the registry and never from the booklet (the booklet supplies the name and nothing else), the reader's answers as they gave them, and the exact text that would be sent. Only when the reader then presses Send does it make one request, a POST of that text to that address, with no cookies, no referrer and no redirect. Nothing the reader wrote is removed by a send.
- **What the page may reach.** The page's own policy names the origin of every endpoint in its registry, and no other. A booklet cannot add one.
- **Naming is open to anyone.** Anyone who writes a booklet may name any endpoint a host lists, as anyone may write a form's address into a web page. What an endpoint accepts is its own to decide.
- **The reference renderer** does not read the key and sends nothing. It keeps the key as written when it saves the file (section 13).

---

## 3. Structure: activities and pages, with every heading left free

**Headings never decide modules, activities, tabs, pages or answers.** Every heading level is free for prose. Structure comes from lines Booklet adds, never from heading depth. A reader does read a heading in two ways: it starts a cell in a row, and a heading link can open it.

**A booklet is a collection of modules, and it is natively one file.** A module is the unit that travels whole, and the unit inside which activities may refer to each other: a weekly report that reads the week's entries, or a dashboard that draws itself, only works if the activities it reads are guaranteed to arrive together, and the module is that guarantee. A renderer handed a folder assembles one file from it (below).

**A module is fenced: an opening line and a closing line, both required.**

```markdown
> [!module|week-1] Week 1

> [!activity|w1-words] Words

…

> [!module|week-1 end] End of Week 1
```

- A linter and a renderer refuse a file whose module is opened and not closed, closed and not opened, or whose fences overlap. Modules bleeding into each other is the failure this rule prevents.
- Within a module, an activity may read another's answers and entries by id. Across modules it may not: the linter reports a reference that crosses a module boundary (a query's `from:`, a `menu:`, an embed) as an error, and a renderer draws nothing for it and lists it with the file's other problems. The file still opens.
- **Bare activities and modules may share a file.** A bare activity sits outside any module fence, by convention before the first one. Bare activities together are one module with no name (section 4): they may read one another's answers and entries, and their records sit under the plain `> [!records]` line. A bare activity may have the id of a module. A file with no module fence is bare activities only: a worksheet needs no more.
- A module id is used once in a file, and stays unique across a person's collection; adding a module whose id is already present replaces it. Any other id a module uses is its own (section 4).
- **A module's opening.** Prose inside a module's fence before its first activity, other than its notice and its tab lines (below), is the module's opening: a renderer shows it on the module's own screen, above the module's activities, and nowhere else. A module with none opens on its title and its activities.
- **The booklet's opening.** Prose, and reading callouts, before the file's first module or activity line are the booklet's opening: a renderer shows them on the booklet's own home screen, under its title, the way a module's opening is shown on the module's screen (the first paragraph larger, the rest under it), and nowhere else. A booklet with none opens on its title and its cards. A leading heading that repeats the title above it (a `# Title` line, compared by its words without their marks) is drawn once, as the title. A file with no module and no activity line is one activity, and its prose is that activity's, so it has no opening. The same holds for a module: its opening does not repeat the module's title. Notes for whoever edits the file go in an HTML comment (`<!-- … -->`), which is never drawn. A question line before the file's first module or activity line belongs to no activity: a renderer reports it and draws it nowhere, and the linter reports an error. **Footnotes in the opening.** The opening is outside every module fence, so its marks (`[^id]`) are read against the footnotes written outside every fence (its own and those of the activities outside every module) and then the shared data section (section 4). A renderer numbers them from 1, in the order they stand in, and gives the opening a list of notes of its own, drawn as a module's notes are (section 6, "Citations"; section 7, "Printing"): at the foot of the home screen, the opening's screen, where it is printed and not shown on screen; a mark that no footnote answers is a broken mark, as it is in a module. A mark in a title is left out (section 4), here as everywhere.

**Out of bounds.** Anything a reader would see after a module's end line and before the next `module`, `activity`, `data` or records line belongs to no module and no activity. A reader never draws it, and always reports it, among the things it could not read (section 12); the linter warns at it. That is so whatever it is: a paragraph, a heading, a callout, a group, a question. A comment, blank lines, a `booklet theme` block, a widget or data block and a block placed by its `^id` are not text out of bounds, since none of them is drawn where it stands, and neither is a shared menu. An `activity` line there opens a bare activity, as anywhere else.

**Where data goes.** The blocks a module's activities refer to (widgets, figures, menus, image and media definitions, data blocks) sit in one of three places:

- **Inside the module's fence.** The block is that module's, and no other module can use it.
- **Under a `> [!data|week-1] Data for Week 1` line**, in a data section at the end of the file. The line belongs to the module whose id it carries, the way a records line does. A block under it is that module's too, as if it sat inside the fence, until the next `data`, `module` or `activity` line.
- **Under a plain `> [!data] Data` line**, at the end of the file. The block is shared: any module can use it.

A reference is looked up in the module's own fence, then the module's own data section, then the shared data section. It is never looked up in another module's fence or data section (section 4).

- A file may have several data sections. A data line takes an optional module id and no settings.
- A file that holds one module may keep all its data under a plain `> [!data]` line. Those blocks are that module's when the module is added to a booklet, and inside the file they are found either way.
- A tool that adds a module to a booklet puts the data it brings under the module's own `> [!data|module-id]` line. An update of the module replaces exactly its fence and that section.

### A module's notice

A module may state its terms where they travel with it, in a `notice` callout inside its fence:

```markdown
> [!module|check-in] A daily check-in

> [!notice]
> license: Free to copy and share, unmodified and with this notice intact.
> copyright: Example Press, 2026
> source: https://example.org/check-in
> version: 1.2

> [!activity|check-in-log repeat] Check in
```

- Each line is `key: value`, and the keys are `license`, `copyright`, `source` and `version`; any may be left out, and anything else in it is a linter error. A notice takes no id and no settings. A module has at most one, and it sits inside the module's fence before the module's first activity. A notice outside a module's fence, or after its first activity, is an error in the linter. A renderer ignores it and reports it. A notice's `version` is the module's, and need not look like the booklet's.
- **A file that holds one module and no notice callout is covered:** its front matter's `license`, `copyright` and `source` are that module's notice, so nobody has to rewrite a module file; either form may be used, and when both are present the callout wins. The front matter's `version` is the file's own and is never a module's notice: a module's own version is written in its notice callout.
- A tool that adds a module whose notice is only in its file's front matter writes it into the module's fence as a `> [!notice]` callout, so the notice is in the booklet's own file, and an update replaces it with the module's. A renderer keeps the callout exactly as written.
- A renderer shows a module's notice as a quiet disclosure, closed until opened, headed "About this module": the licence, the copyright, the source (a link only when it is an `http://` or `https://` address, otherwise plain text) and the version, on the module's own page and at the foot of a module that is one activity. A module with no notice shows nothing. Every value is text.

**Answers never travel inside a module.** A module used for months would drag hundreds of lines of JSON with it. Records sit in the records section at the end, opened by `> [!records] App record`, and grouped by module under `> [!records|week-1] Week 1`, so the right JSON is one search away. **The module id on a records line is what ties the record blocks under it to that module**, until the next records line: its `answers` are that module's, and the activity named on an `entries` or `draft` block is that module's activity. Record blocks under a plain `> [!records]` line, up to the next records line, belong to the bare activities, which are one module with no name, wherever that line stands, after a module's records line too; a records line that names a bare activity (`> [!records|inbox]`) is read the same when no module has that id. To take a module and its answers somewhere else, copy two sections.

**A booklet's parts in other files, and a manifest that lists them, are a draft** (section 13, "Drafts"). Nothing in this document depends on them: a booklet is one file.

**A link to a whole module.** `[[week-2.booklet]]` or `[Week 2](week-2.booklet.md)` in prose names the module `week-2`: the file's name before `.booklet`, which is the module's id. Such a link is for a module that may not be in this booklet, one in a registry or one the reader has not been given yet: a renderer opens the module if the booklet holds it, and otherwise shows the link as a module that is not here, asking the network for nothing until the reader acts. To move within a file, link to a heading (below).

**Navigating the file in an editor.** Every part opens with a line of one shape, so searching for `[!module|`, `[!activity|`, `[!data` or `[!records` walks the file.

**An activity starts at an activity line and runs to the next one.** A file with no activity line is one activity, named by the front matter title. So a one-page worksheet needs no structure at all.

```markdown
> [!activity|rd-tides] Why the sea rises twice a day

Prose, headings, questions…

> [!activity|rd-check repeat] Check yourself

…
```

The words after the id are the activity's **settings**:

| setting | what it means |
| --- | --- |
| *(none)* | answered once, edited in place |
| `repeat` | each completion is kept as a dated entry, with a history |
| `repeat daily` | one kept entry per day (a day: section 8); completing again replaces today's |

`hidden` may follow either (kept in the file, not offered). `daily` needs `repeat`.

**Kept entries, folded.** `entries:folded` on the line of a `repeat` activity says that the list of the activity's kept entries starts folded: closed until the reader opens it. It marks the activity and adds no feature: the entries are kept and shown as they are, the reader may open and close the list as often as they like, and which state the list is in is never stored. A renderer that draws the kept-entries list as a fold reads the mark; one that draws it another way, or has no such list, ignores the mark and keeps it as written. `entries:` takes the one value `folded`: any other value is reported and ignored, and is an error in the linter. On an activity that is not `repeat` it does nothing, and the linter warns.

**An activity does not sit under another.** `parent:` is a setting of a page line (below), and an activity line does not take it: a tree of pages sits inside one tab of one activity, and a module is never a wiki.

**A card's parts.** A renderer that draws modules, activities, pages and folded callouts as cards gives each up to four parts: a title, a picture, a blurb and a status line. Each part comes from the file, and one the file leaves out gets a default, the same everywhere. A renderer lays a list of cards out as it likes (the reference renderer draws it as a contents list, one row to a card); the parts are the file's, the layout is its look.

| part | where it comes from | default |
| --- | --- | --- |
| title | the words of its line. A leading emoji is taken out of the title and becomes the picture | the id |
| picture | the line's `icon:`, else a leading emoji in its title, else its number in its list (below) | its number |
| blurb | its first paragraph: an activity's is the first paragraph under its line, a module's the first paragraph before its first activity | none |
| status line | an activity's: the `>` lines directly under its activity line, joined into one line and read as inline Markdown. `status:off` on the line hides the status line, whatever is under it | a line the renderer works out from what the activity holds and how far the reader has got ("2 questions · Not started") |

```markdown
> [!activity|tides icon:waves] Tides
> Half an hour a day, for a week

The sea rises and falls twice a day. This paragraph is the blurb.

> [!activity|quiet status:off] A page with no status line
```

- **The blurb is always the first paragraph.** Lines directly under an activity line that start with `>` are not the blurb and not its prose: they are its status line, and are not drawn anywhere else. A paragraph after the line, with a blank line first, is the activity's own prose, and its first paragraph is the blurb. Leave that blank line: a line with no `>` straight under the `>` lines is, to Markdown and Obsidian, part of the callout (a lazy continuation, above), though a renderer takes it as the paragraph, so the linter warns. The status text is one line of inline Markdown: block syntax in it (a nested callout, a heading, a list item, a code fence) would show as written, and the linter warns. The reference renderer shows at most two lines of it.
- **A module's card** takes its title, blurb and picture from the module's own line, in the same way. A module of one activity is drawn as one card: the module's title (a module line with no title takes the booklet's title, else its id), and the module's blurb and `icon:` first, else the activity's; its status line is the activity's, which `status:off` and the lines under the activity line set. A module of several activities has a status line of its own, which the file does not set: "Not started", or "N of M started" counting the activities that hold a question or keep entries (none when none does). Callouts take no settings: a folded callout's card takes its title and picture from its title line.
- **The picture.** The line's `icon:` if it has one. Otherwise an emoji at the start of the title, which is then not repeated in the title. Otherwise the card's number in its list. `icon:` takes a name from Booklet's icon set, the Lucide 1.48 icons listed in the booklet repository's `art/icons/` (lucide.dev): `icon:compass`, `icon:notebook-pen`. The set may grow in a later version. A name outside it is reported and ignored, like a mistyped setting. Callouts take no settings, so a leading emoji is how a callout chooses a picture. A renderer may draw the picture as that icon or as an illustration of the same name; that is its look, not the file's. (The reference renderer's contents list writes a row's number before its title in every row, and keeps the small picture for an icon or an emoji, empty when a row has neither, so that every title starts at one left edge.)
- **`status:` takes one value, `off`.** Any other value is reported and ignored, as a number setting's wrong value is. `status:off` with status text under the line hides the status line, and the linter warns that the text is not drawn.
- **A tool that writes a booklet back keeps both**, the `status:off` on the activity line and the `>` lines under it, exactly as written, like every other word of the line.

**Tabs: areas of an activity meant to be very different.** A tab line, `> [!tab] Name` or `> [!tab|id] Name`, inside an activity starts a tab that runs to the next tab line or to the end of the activity: a dashboard, a form and a reading can be three tabs of one activity. What comes before the first tab line is the activity's opening, which a renderer shows above the tabs, on every tab. An activity with no tab line has no tabs. **A tab holds one or more pages** ("Pages: a tree inside a tab", below): a tab with no page line is one page, and its pages can be a tree.

````markdown
> [!activity|budget] This month's budget

What this is for, shown on every tab.

> [!tab] Spending

```booklet query
from: spent
```

> [!tab|plan] What to change

> [!text|change long] One thing to change next month
````

- **A tab's id** is the one written after the bar, else its name as an id: accents dropped, lowercase, each run of characters other than the letters a to z and the digits written as one dash, with no dash at either end, and at most 60 characters (`What to change` is `what-to-change`, `Écrire ça` is `ecrire-ca`). So a letter outside a to z that is not an accented one (Greek, Cyrillic, Chinese) goes as punctuation does: `Ωmega` is `mega`. A name that leaves nothing (`日本語`, an emoji) gives `tab-` and the tab's place among the activity's (or the module's) tabs: `tab-2` for the second. To keep such a name, write the id: `> [!tab|nihongo] 日本語`. Tab ids are unique among one activity's tabs. Two tabs with one id, written or made from their names, are an error in the linter; a renderer keeps both, gives the second a number (`plan-2`) and reports it. A tab's id is its own: it is not among the module's ids (section 4).
- Lines under the tab line (`> ` lines, as under any booklet line) are the tab's first prose.
- **A tab is presentation.** The activity keeps one id, one set of answers and one set of kept entries whichever tab a question is on, and which tab is showing is never stored. A renderer shows a tab bar for an activity of two or more tabs, opening on the first; one that has no tab bar shows the tabs one after another, each under its name.
- A tab line outside every activity and every module's opening (before the file's first module or activity line, say) is not read: the linter reports an error, and a renderer ignores it and reports it. A tab line in a data section ("Where data goes", above) is not read either, and the linter warns. A file with no activity line is one activity, and its tab lines are that activity's.

**A module's tabs.** The tabs above are an activity's. A module has tabs of its own, a different thing: they group whole activities on the module's screen. Tab lines in a module's opening (inside its fence, before its first activity) declare the module's tabs, in order, and their ids follow the rule above. An activity joins one with `tab:<id>` on its line; an activity with no `tab:` is in the first tab. A `tab:` that names no tab of its module is an error in the linter, and a renderer puts the activity in the first tab and reports it. A renderer lists the module's activities tab by tab on the module's screen, with what follows a tab line in the opening (its prose and reading callouts, up to the next tab line) above that tab's activities; the module's opening is what comes before its first tab line. A module of one activity has no screen of its own (its activity's screen is its screen), so tab lines in its opening have nothing to show on: a renderer draws neither them nor the prose after them, and the linter warns.

```markdown
> [!module|money] Money

> [!tab] This month

> [!tab|learn] Learn

> [!activity|spending tab:this-month] Spending

…

> [!activity|why-budget tab:learn] Why a budget helps

…

> [!module|money end] End of Money
```

**Links between activities** are ordinary heading links, which Obsidian resolves natively: `[[#Check yourself]]` or `[Check yourself](#check-yourself)`. A link opens the first place in the link's own module whose heading or title reads those words: a heading, an activity's title, a tab's name, a page's title, a question's prompt or a callout's title. A link to a tab's name opens that tab, and one to a module's tab (section 3, a module's tabs) opens the module's screen on that tab; a link to a heading in the opening of an activity with tabs, which is drawn above every tab, leaves the tab on show as it is. It is **looked for in the link's own module** (the bare activities together are one module), never in another module's fence; a link whose words only another module has is shown as plain text, like a link to words that are nowhere, and the linter warns. **A link written in the booklet's opening has no module of its own** (the opening belongs to no module, section 3), so it is looked for in the whole booklet: the first place in file order, in any module or among the activities outside every fence, whose heading or title reads those words is the one it opens, as the same link written inside that module would open it (the activity's screen, on the page holding the heading; a module's tab, the module's screen on that tab). A link in the opening to words nowhere in the booklet is plain words, and the linter warns. Reading another activity's *answers* is a module matter, above.

### Pages: a tree inside a tab

An activity holds tabs, a tab holds pages, and a long page may be split into `***` sections. **A tab with no page line is one page: its words.** A page line, `> [!page|id parent:x icon:name] Title`, gives a tab more pages, named, and a tree. A page keeps no answers: the activity has one id, one set of answers and one set of kept entries whichever tab or page a question is on, and which page is showing is never stored. A page is presentation, as a tab is.

````markdown
> [!activity|check-in repeat] Check in

Shown above every tab, and so above every page.

> [!tab|wiki] Learn

How the pages of this tab fit together. These words are the tab's first page.

> [!page|map icon:footprints] The garden map

Where each bed is and what grows there.

> [!page|parent:map] Choosing a place

> [!page|parent:map] Words for what you see

> [!page|grid] The quick-reference grid

First part of the page.

***

Second part of the page.

> [!page|parent:grid] The two axes

> [!page] Thoughts as headlines
````

Here "Learn" opens on its own words, then comes The garden map with two pages under it, then The quick-reference grid (two `***` sections) with one under it, then Thoughts as headlines.

**The page line.** A page starts at a page line and runs to the next page line, tab line, activity line, module line, or data or records line, or to the end of the file.

- It is written in the grammar of section 4: `> [!page|id parent:x icon:name] Title`. **It takes two settings, `parent:` and `icon:`**, and nothing else: a page keeps no answers, so it takes no `repeat`, and it takes no `hidden`, `status:`, `tab:` or `entries:`. A setting it does not take is an error in the linter, and a renderer ignores it and reports it (section 4). `icon:` names its picture, as on an activity (section 3, "A card's parts").
- **The title** is the words after the bracket, inline Markdown like every title (section 4). It is the page's name in a menu, on its card, in a trail and at the head of the page. A leading emoji is its picture (a card's parts, above).
- **The id is optional** and, when written, comes first. A page's id is the one written after the bar, else its title made into an id by the rule for a tab's id (section 3, "Tabs"): accents dropped, lowercase, each run of other characters one dash, at most 60 characters; a title that leaves nothing gives `page-` and the page's place among its tab's page lines. A written id that is not letters, digits and dashes is reported and replaced by the id made from the title. **Write an id on a page that has children**, so that renaming its title does not cut them loose.
- **A first word that holds `:` is a setting, and the line has no written id**, on every kind (section 4). So `> [!page|parent:map] Choosing a place` is a page with the id `choosing-a-place` under `map`.
- **`>` lines directly under a page line, and a list directly under it, are the page's first prose.** A page line has no status line and takes no list of its own. When `>` lines stand directly under it, they are the page's first paragraph, and so its blurb (a page's card, below).
- **A fold marker** (`> [!page]- Title`, section 4) means nothing on a page line, since a page is never folded: a renderer ignores it and the linter warns.
- **Headings never decide pages.** A page is made by its line, never by a heading.

**Where a page line may stand.** In an activity: in one of its tabs, or anywhere in an activity with no tab line. In a file with no activity line, which is one activity, the file's page lines are its pages. A page line is an error in the linter, and a renderer ignores it and reports it (as it does a tab line in the wrong place), in each of these places:

- **in an activity's opening**, which is what comes before its first tab line when it has tabs: that is shown above every tab, so it is no page of any one tab;
- **outside every activity**: in the booklet's opening, in a module's opening (so a module needs an activity line before its pages), or after a module's end line;
- **in a group, or inside an open row**: a page line is a line that makes structure, and a group cannot hold one (section 6) nor a row cross one (section 3, "Rows").

A page line inside another callout's body (`> > [!page|x] T` under a `[!note]`) is that body's text, not a page; the linter warns, as for any Booklet line there (section 6). A page line in a data section is not read and the linter warns, as for a tab line there; in the records region it is reported and kept as written (section 8).

**The shape of a tab's tree.**

- **The words before a tab's first page line are its first page.** It is named by the tab's name or, in an activity with no tab line, by the activity's title. It has no id, so no page can name it as a parent. When those words are empty (nothing but blank lines, comments and a lone `***`), there is no such page, and the tab's first page is its first named page.
- **Pages with no `parent:` stand side by side** after the first page, in the file's order: they are its siblings. So a page line is a named page break: the words before the first page line are the first page and each page line starts the next.
- **`parent:<id>` on a page names the page it sits under, in the same tab.** It means what `parent:` means on a list row (section 6): a page whose parent is not among its tab's pages sits at the top of the tab's tree, and the linter warns; a page that is its own ancestor is drawn once, at the top, and the linter warns; of two pages with one id the first is the parent. A page cannot have a parent in another tab: the tree sits inside one tab. Pages under one parent keep the file's order.
- **The reading order is depth first**: a page, then its first child, then that child's children, then its next sibling. A child written before its parent therefore reads after it, whatever the file order. A tree has no depth limit.
- **Ids are unique among one tab's pages.** Two pages with one id, written or made from their titles, are an error in the linter. A renderer keeps both and gives the later one a number (`grid`, `grid-2`); when that number is taken by a page that wrote it, the next free one is used: the first page to write an id keeps it, and every other page, in file order, takes the next free number (`g`, `g`, `g-2` become `g`, `g-3`, `g-2`: the third page keeps the id it wrote); each renumbering is reported. A `parent:` that names an id several pages wrote names the first. A page's id is its own: it is not among the module's ids (section 4), so a page may share an id with a question, an activity or a block without clashing, and two tabs may each have a page with one id.
- **A page that shows the others as cards**, such as a contents page, is written as a named page with the others under it (`parent:`).
- **In an activity with tabs**, the activity's opening is shown on every tab and so above every page; it is never a page.

**A page's card.** A page appears as a card under its parent. Its parts are the card's parts (section 3, "A card's parts"), read from the page line the way they are read from an activity line:

| part | where it comes from | default |
| --- | --- | --- |
| title | the page line's words; a leading emoji becomes the picture | the id |
| picture | `icon:`, else a leading emoji, else its number in its list | its number |
| blurb | the page's first paragraph; the `>` lines under the line are that paragraph when it has them | none |
| status line | none: a page is not started or finished, its activity is | none |

An activity's blurb stays its first paragraph under its line (section 3), and that paragraph may stand under a page line: an activity that begins with a page line takes the first paragraph of the first thing under its line that is not a page line.

**`***` splits a page into `***` sections.** A thematic break (`---`, `***` or `___`) inside a page, or inside an activity or a tab with no page line, but not inside a group (section 6), splits the page it stands in into `***` sections. The reader sees one section at a time and turns them with Back, a counter and Next. A page with no break is one section. A section has no name, no id and no menu entry, and which section is showing is never stored. A rule inside a group stays a drawn rule. An activity or a tab with breaks and no page line is one page in several sections. A page's title heads each of its sections. Whether a thematic-break line alone on a line inside a `$$` display-math block splits a page is open (section 13); keep such a line out of a `$$` block. The break `---` needs a blank line above it (below).

**Moving through pages.** Everything here is presentation: the file states none of it and none of it is stored.

- **What a tab opens on:** its first page.
- **Back** on a later section of a page goes to the section before. On the first section of a page with a parent it goes up to the parent ("Up: The quick-reference grid"). On the first section of a top page it goes to the top page before it, and on the tab's first page it leaves the activity, as it did: to the module's screen, or to the booklet's home. Back never goes to another tab, and tabs are not Back steps.
- **Next** on a section before the last goes to the next section. On the last section of a page it goes to the next page in reading order, named ("Next: More than one at once"). On the last section of the tab's last page it does what it did at the end of a tab and goes on to the next activity.
- **The counter** shows where the reader is among the sections of the page on show, between Back and Next. A page of one section shows none. The words are the renderer's: the Obsidian plugin writes "2 of 3" for a tab that holds a page line, and writes "Page 2 of 3" for a tab with no page line.
- **The trail.** On a page under another, a renderer may name the pages above it, from its top page down, each a link. What it names before them (the booklet, the module, the activity, the tab) is the renderer's.
- **Cards.** After a page's own words come the pages under it, as cards. A tab's first page made of the words before its first page line has none.
- **A menu of a tab's pages, its search, and a list of the pages that link to the one on show** are a renderer's to draw, and a renderer may draw none. The format defines no syntax for them.
- **Links.** A heading link, `[[#Words]]` or `[Words](#words)`, opens the first place in its scope whose heading or title reads those words (section 3, "Links between activities"). **A page's title joins that list.** A link to a page's title opens the page on its first section; a link to a heading opens the page, and the section, that holds it. A link to a heading in the opening of an activity with tabs leaves the tab on show as it is, and the page on show too. A link needs no page id, so every heading link in a file written for 0.16 keeps working when its activities become pages.
- **One at a time** (section 12) works on the section on show, and Next on its last step goes on to the next section.

**A link that opens a booklet at a place** (`#/open/<name>`, section 12) names a booklet, not a page. A link to a page would need its tab as well as its id, since page ids are unique only within a tab, and is not defined.

**`parent:` is not a setting of an activity line.** An activity does not sit under another and a module is never a wiki. `parent:` on an activity line is an error in the linter, as any setting a kind does not take is, and a reader reports it as a setting the kind does not take and ignores it. To keep a tree, make the activities one activity whose pages are page lines with the same ids, icons, titles and `parent:`. **An activity that keeps entries (`repeat`) cannot become a page**, since a page keeps nothing: it stays an activity, and a module's tabs (section 3, "A module's tabs") group such activities. An activity without `repeat` keeps neither entries nor a draft, and the answers to its questions are kept by question id in the module, where they stay when it becomes a page; any `entries` or `draft` record that names an activity the design no longer has is kept as written (section 8).

⚠️ `---` needs a blank line above it, or Markdown turns the line before it into a heading and the break vanishes. `***` has no such trap. Both are accepted.

### Rows: things side by side

A row asks for what is inside it to be laid side by side when there is room.

```markdown
> [!row]

### Overdue

```booklet query
from: overdue
```

### Due soon

```booklet query
from: due-soon
```

> [!row|end]
```

- A row opens with `> [!row]` and closes with `> [!row|end]`: the word after the bar is a setting, as `end` is on a module's closing line.
- **Each heading at the shallowest level inside the row starts a cell.** Anything before the first heading is a cell of its own. With no headings at all, each block is a cell.
- A renderer decides how many cells fit across, and puts them one under another, in file order, on a narrow screen. A file never states widths, columns or breakpoints.
- Anything may go in a cell: prose, questions, widgets, queries, figures.
- Rows do not nest, and a row does not cross a thematic break, a tab line, a page line, an activity line or a module fence.
- In an editor, on GitHub and in Obsidian a row reads top to bottom, with its two marker lines showing as small callouts.

---

## 4. Booklet lines: one grammar for everything

```markdown
> [!kind|id setting:value flag] Title
```

- **`kind`** says what the line is: an activity, a page, a question kind, a widget, a menu, a row, or a reading callout. Kinds are Booklet's own vocabulary, and the set is meant to grow (section 5). A kind is written with the same characters as an id (letters, digits and dashes), so `> [!2col]` is a callout; a `> [!` line whose kind has any other character, such as `> [!my_kind]` or `> [!café]`, is not a Booklet line, and a renderer reports it and leaves it as text.
- **A module's end line repeats its module's id** (`> [!module|week-1 end]`): the id is the first word, as on any line, and `end` is a setting. `> [!module|end]` opens a module whose id is `end`.
- **`id`** is required for anything that stores an answer or is referenced (activities, questions, widgets, menus). A page's is optional (section 3, "Pages: a tree inside a tab"). Letters, digits and dashes only, so every id is also valid wherever Obsidian wants one. Unique within its module (below). Reading callouts need none, and neither does a row (`> [!row]` … `> [!row|end]`, section 3), which is structure like a break between `***` sections. An activity or module line with none is an error in the linter, and a renderer reports it and names the activity from its title (a module by its place in the file), which a later rename of the title would change.
- **The first word after the bar is the id, for every kind that takes one, and every later word is a setting; except that a first word that holds `:` is a setting, and the line has no written id.** `> [!page|parent:map] Title` is a page with no written id and the setting `parent:map`. Ids never hold `:` (above), so nothing that is an id is lost by the exception; on a kind that needs an id (an activity, a question), a line written that way gets the report for a missing id in place of the report for an id that is not valid. A flag written first (`> [!activity|repeat]`) holds no `:` and is still read as the id. No id is reserved: an activity may be called `repeat`, `long`, `end` or `home`. **Kinds that take no id** are `row`, `notice`, `manifest`, `hint`, `solution` and Booklet's own reading kinds `group`, `diff`, `law` and `opinion`; all their words are settings, so `> [!row|end]` closes a row, and a word after the bar on a `hint` is a setting it does not take.
- **Settings** follow the id, separated by spaces: `menu:places`, `min:0`, `open`, `repeat`. A flag written before the id is read as the id, and the id after it is reported as a setting the kind does not take. A `key:value` setting written before the id is a setting, and the line has no written id (above).
- **The title** is the words a reader sees: the question, the activity name, the caption. **Every word on or under a booklet line that a reader sees is inline Markdown**, as the prose around it is: a title, a question's help text, an option, an option's reply, a scale's anchor, a matrix's item, a menu's entry. Emphasis, code, links and `$math$` are drawn wherever those words appear (the question, a card, a breadcrumb, a page's head, a tab, a menu, the stepper, a kept entry), so `> [!choice|bigger] Which is bigger, $\frac{2}{3}$ or $\frac{3}{5}$?` draws its formulas. A button, or a card that opens something, holds no link: there a link is drawn as its words. Elsewhere a heading link (`[[#Heading]]`, `[t](#heading)`) works as it does in prose, and is never drawn with its `#`. A display formula (`$$…$$`) in a title is drawn inline, and a footnote mark in one is left out. Where bare words are needed, the words are used without their marks: a label a screen reader speaks, the document's title, and the check that a reader's own option equals a listed one (section 5). Data values (section 7) are plain text, never read this way. A dollar sign written for a price is written `\$5` (section 10), in a title as in prose.
- **A fold marker** may follow the bracket, as in Obsidian: `> [!hint]- Hint` starts folded.

**An id belongs to its module.**

- An id is unique within its module: activity ids, question ids, widget-line ids, menu ids, block ids (`^id`) and footnote ids. Two modules in one file may use the same id for different things, and neither can see the other's. Module ids are unique within the file. A tab's id and a page's id are their own (section 3): neither is among the module's ids.
- Activities outside any module fence (bare activities) together count as one module with no name. Their ids are in one scope, the scope of a plain `> [!records]` line. That scope is not a module's, so a bare activity and a module may have the same id.
- A module's scope is its fence and its data section (`> [!data|module-id]`, section 3). The plain data section at the end of the file (`> [!data] Data`) is shared: a block there (a widget, a figure, a data block, a menu) may be used by any module, and its ids are unique among the blocks in that section.
- **A reference is looked up in its own module first (its fence, then its data section), then in the shared data section, and never in another module's fence or data section.** That holds for an embed `![[#^id]]`, a `menu:id`, a query's `from:` and a footnote mark `[^id]`.
- What a reader answered is tied to its module by the module id on a records line (section 8), so the same question id in two modules holds two answers.

**What comes after the line.**
- A **list** belongs to the line (a question's options, a menu's entries). It may follow directly or after one blank line; two blank lines end the question. **One exception, from Markdown itself:** only a numbered list that starts at `1.` may interrupt a paragraph, so a list starting at `0.` (or any other number) directly under the line is swallowed into the title. Put the blank line in; the reference linter requires it there and allows it everywhere else.
- **Lines starting with `>`** directly under a booklet line belong to it. Under a reading callout they are its prose. Under a **question** line they are its **help text**: a renderer shows them under the prompt (under a `listen` line they also hold the media it plays, section 5). Under an **activity** line they are the text of its card's status line (section 3, "A card's parts"). Under a **page** line they are the page's first prose (section 3, "Pages"). A question's prompt is its title. A `> [!hint]-` callout after a question is a different thing: a hint the reader opens (section 6).
- **A paragraph** after the line needs a blank line first, like any paragraph. Without one, Markdown folds it into the callout (a "lazy continuation").
- A **hint** or **solution** callout right after a question belongs to that question (section 6).

**What each kind takes.** Settings are the flags and the `key:value` words after the id. Each kind takes only the settings in this table, because a mistyped setting (`mx:5` for `max:5`) would otherwise vanish without a word. A setting a kind does not take is an error in the linter, and a renderer ignores it and reports it. `daily` needs `repeat`. The values of `min:`, `max:` and `step:` are numbers.

| kind | settings it takes |
| --- | --- |
| `module` | `end`, `icon:` |
| `activity` | `repeat`, `repeat daily`, `hidden`, `icon:`, `status:` (only `status:off`), `tab:<id>`, `entries:` (only `entries:folded`) |
| `row` | `end` |
| `text` | `long`, `each:<id>` |
| `lines` | `each:<id>`, `earlier:<n>` |
| `scale`, `matrix`, `date` | `each:<id>` |
| `page` | `icon:`, `parent:<id>` |
| `menu`, `hint`, `solution`, `data`, `records`, `manifest`, `notice`, `group`, `diff`, `law`, `opinion`, `tab` | none |
| `choice`, `multi` | `open`, `menu:<id>`, `each:<id>`, `earlier:<n>` |
| `number` | `min:`, `max:`, `step:` (numbers), `each:<id>` |
| `widget` | `readonly`, `describe`, `each:<id>`, `earlier:<n>` |
| `listen` | `left:<seconds>` |
| `copy` | `of:<ids>` |

`icon:` takes an icon name, `parent:` the id of another page in the same tab (section 3), `status:` the one value `off`, `entries:` the one value `folded`, `tab:` the id of one of its module's tabs (section 3), and `of:` the words a copy line copies, separated by commas with no spaces (section 6, "Copy"). None is written on a module's end line.

`each:` names a question or widget in the same activity, whose picks the question is asked for (section 5, "A question asked for each pick"). `earlier:` takes a whole number, written in digits only (`[0-9]+`): how many earlier words a question offers (section 5, "Words the reader wrote before"). Any other value of `earlier:` is ignored and reported, and the question offers its default. `left:` takes a whole number of seconds, written in digits only, and a `left:` of any other value is ignored and reported in the same way, and the question uses its default (section 5, "Listen").

**Unknown kinds.** A line with an id or settings whose kind is not in this table is an **unknown kind**. A renderer draws it as a callout, with a quiet line under its title saying that it does not know the kind, and reports it; the linter warns. A line with no id and no settings is a reading callout of whatever kind its author chose (`note`, `tip`, Booklet's `diff`, and so on, section 6), drawn with no notice, except a kind the format defines: `> [!page] Title` is a page line, not a reading callout (section 3). `group`, `diff`, `law` and `opinion`, Booklet's own reading kinds (section 6), are in the table above and take no settings. A line that starts `> [!` but cannot be read as a Booklet line is reported, and is read as text.

**Case.** Kinds, settings, query keys and `as:` are read without regard to case. Ids and values (theme values, tone names, and the words a person wrote) are exactly as written.

In Obsidian, an unknown kind renders as a note-style callout with the title, so every Booklet line is a visible, titled box there. The `|id` part is callout metadata, which Obsidian parses into `data-callout-metadata` for themes to style; it is not documented in Obsidian's own help, but it renders correctly.

---

## 5. Questions

**Principle: declare the kind on the question line; put plain lists under it. Nothing else.**

### Text and lines

```markdown
> [!text|noticed] What surprised you?

> [!text|reflection long] Write freely about the week.

> [!lines|wins] Three things that went well
```

`text` is a text answer; `long` asks for a bigger box. `lines` is repeated one-line entries.

### Choice: pick one, pick any

```markdown
> [!choice|biggest] When do the largest tides come?
- [ ] At the quarter moons
- [x] Near the new and the full moon

> [!multi|outside open] What did you do outside today? Add your own.
- [ ] Walked
- [ ] Gardened
- [ ] Sat in the sun
```

- `choice` takes one answer, `multi` any number. `open` lets the reader add options of their own.
- **The reader's own option.** With `open`, a field and an Add button sit under the options. An option the reader adds is stored in the answer as the words they wrote, a string, in the place a position would be: a `choice` holds the position or the string, a `multi` a list of positions and strings. Text equal to a listed option (ignoring case, and white space at either end) presses that option instead; an own option is never added twice, and nothing is ever written into the file's list of options. The own options the reader added before are offered again (below, "Words the reader wrote before"). A shared menu (`menu:id`) with `open` behaves the same. Words typed in the field and not yet added are added, exactly as Enter or Add would add them, when the field is left and when the page is closed or reloaded; on a `choice` they replace the pick.
- **`[x]` marks a correct option**, for study booklets. A worksheet with no right answer leaves every box `[ ]`. A renderer shows the reader whether they were right once they have answered: for a `choice`, as soon as they pick, the picked option is marked right or not, and the correct one is marked as the answer; for a `multi`, a Check button marks each option picked and right, picked and not right, or right and missed. Nothing is scored and nothing is stored: the answer is recorded as usual and the file never says whether it was right. An own option (`open`) is neither right nor wrong. A `choice` with more than one `[x]` has the first as its answer. **The correct option is visible to anyone who opens the file as text.** In Obsidian's Reading view, a click on a checkbox rewrites `[ ]` to `[x]` in the file — a real behavior, and the accepted trade-off: a booklet's own reader answers it in Booklet, never by clicking a checkbox in an Obsidian note, so the answer key is never at risk from ordinary use.
- **A reply for each option.** A bullet nested under an option is that option's **reply**. It is nested the way Markdown, and so Obsidian, nests it: written at least as far in as the option's own text starts (two spaces under `- [ ]`). A bullet indented less than that, one space for instance, is not a reply; it ends the option list.

  ```markdown
  > [!choice|where] Where are you right now?
  - [ ] Calm
    - That is the settling system at work.
  - [ ] Wound up
    - That is the activating, unpleasant family.
    - It is also useful.
  ```

  Each nested bullet is one line of the reply, so Wound up has a two-line reply here (a bullet nested deeper is one more line). A line that is no bullet, written deeper than the bullet above it, goes on with that line (they join with a space). Any other indented line ends the list. A blank line also ends the option list, between two options as between an option and its reply, and what follows is read as text: the linter warns.

  When the reader picks an option, its reply is shown under the options: for a `choice`, the picked option's; for a `multi`, each picked option's, in the options' order. Pick another and the reply changes; clear the pick and it goes. **A question that marks a correct answer (`[x]`) shows its replies with its marks:** a `choice` as soon as the reader picks, a `multi` once the reader has pressed Check. A reply would otherwise give the answer away. A reply is inline Markdown, like an option. It is **content, not an answer**: it is never stored, never sent, and never counted or shown as an option, so adding replies changes no answer and no position. An option with none shows none. An option's own text is its one line: a reply never joins it. Only the options of a `choice` or `multi` take replies; a nested bullet anywhere else is not a reply (the linter warns), and an option the reader adds with `open`, or one that comes from a shared menu, has none. `[x]` marks and a following `[!solution]-` work as before. In Obsidian and on GitHub a reply is a sub-bullet under its option, which is intended.
- **Options are identified by position, not by id.** The third option is the third option in every language file too, so a whole list carries one id. This is what removes per-item tags. A file that reorders options after people have answered breaks its own answers.

### Scale, number, date

```markdown
> [!scale|clarity] How clear was the reading?

0. Not clear
1. A little clear
2. Fairly clear
3. Clear
4. Very clear

> [!number|sleep min:0 max:24] Hours slept

> [!date|when] When did it happen?
```

A `scale` lists its anchors as a numbered list; **the number is the stored answer**, so a scale that starts at 0 is written from `0.`, with a blank line above it (section 4).

### Matrix: items and anchors

A matrix question is several items answered on one shared scale of anchors. It is written as a bulleted list of items, then a numbered list of anchors. It is deliberately not a table, so one stray space never breaks it:

```markdown
> [!matrix|topics] How sure are you of each topic?

- Spring tides
- Neap tides
- Tidal range

0. Not yet
1. Getting there
2. Sure
```

A blank line may separate the two lists (section 4), and the numbered list needs one above it when it starts at `0.`. The reader chooses one anchor per item. **The answer is stored as a list with one anchor number per item, by position** (`[1, 3]`; `null` for an item not yet answered), under the question's id. Like a `scale`'s, the number is the stored answer, so the anchors' own numbers are what is kept.

**How a question is drawn is the renderer's business, and it follows one rule.** A question's words keep a readable width, and its options sit beside them only when both fit, else under them. Which options may sit beside: those of a `choice`, `multi` or `scale` that are at most four, each at most 24 characters, on a question without `open`; any other list is always drawn under the words. A matrix is the same rule for a whole set of items, and it gets the content column's full width, as a table does: where each item's words, at a readable width (smaller than a single question's, since the anchors are shared), and the row of anchors fit side by side, the matrix is drawn as a grid of rows; where they do not (the column is narrower than the grid needs, as on a phone or in a narrow window), each item is drawn as a single-choice question of its own, with the anchors as its options, and the matrix's own words become the stem above them. This changes the drawing and nothing else. **Drawn as separate questions, the stem stays in view while its items are answered**: it is held at the top of the screen as the items scroll, whatever its length, and goes with the matrix's last item; an item the keyboard moves to is not left under it, its words with its answer, as far as the screen has room, and pressing an answer never moves the screen. A matrix with no words of its own has no stem. On a window too short to give its items room under a held stem (a phone on its side) a renderer may let the stem scroll with its items; the reference renderer does at 360 pixels tall or less. Drawn as a grid it is not held, since its words are above the rows; at the width where the grid becomes separate questions the stem starts to be held, and where they become a grid again it stops. The stored answer is the same list under the same key either way, so a window that is made narrower and wider again loses no answer. A reader who sees the items as separate questions may clear one by pressing its answer again, which stores `null` for that item, as an item not yet answered.

### Shared menus

A list used by several questions is written once, in the module whose questions use it (or in the data section, for every module to use), and named on the question line:

```markdown
> [!menu|places]
- Park
- Garden
- Library

> [!multi|morning menu:places] This morning I went to…

> [!multi|evening menu:places] This evening I went to…
```

### Widgets as questions

A widget the reader operates (the body map, a grid of cells) is a `widget` line whose body embeds the widget's data block (section 7). What the engine records is stored under the widget's id.

### Listen: media the reader has finished

A `listen` asks the reader to listen to, or watch, one piece of media, remembers where the reader stopped, and says whether the reader has finished it.

```markdown
> [!listen|u01-e1] Episode 1: Foundations
> ![Episode 1](https://media.example.org/u01/e1.m4a)

> [!listen|u01-v1 left:60] Lecture video: an overview
> [Watch the lecture](https://video.example.org/watch/overview)
```

- **One question, one piece of media.** The `>` lines directly under the line hold the media: one audio or video embed (section 6, "Audio and video"), local or remote. Where the media is a page of a video service, which is a link and never an embed, they hold that link in place of the embed, as the second example does. The title is the prompt, and any other `>` lines are help text (section 4). More than one embed under a `listen` is an error in the linter.
- **Its answer** is an object, `{ "pos": 754, "done": true }`, kept in `answers` like any once-answered question (section 8). `pos` is where playback stopped, in whole seconds, and a reader that plays the media may start there. `pos` is optional, so `{ "done": true }` alone is a valid answer, and so is a `pos` with no `done`. When playback reaches the end, `pos` is reset: a writer sets it to `0` or takes it out, and a reader reads either as the start.
- **`done` is true when the reader has finished.** It becomes true when playback reaches the end, and when playback is paused or stopped within `left:` seconds of the end. A pause counts only once the playback position is past half of the media's length, so a short clip, which is within `left:` seconds of its end from the first second, is not done by a pause at its start. Where the length is not known, only reaching the end counts.
- **`left:` is a number of whole seconds, and the only setting.** It defaults to `120`. Any other value is ignored and reported, and is an error in the linter (section 4).
- **The reader may set or clear `done` by hand at any time,** and a renderer never clears a `done` itself: not when the reader plays the media again from the start, not for any other reason.
- **A link instead of an embed** keeps only `done`, ticked by the reader. A renderer that cannot play the media still shows `done` as a box the reader can tick. So one kind answers "has the reader heard or watched this", whatever the media is.
- **Counting.** Wherever a renderer counts answered questions (a card's status line, section 3), a `listen` is answered when `done` is true ("3 of 4 done"). A `pos` with no `done` is not an answer.
- **Not in a `repeat` activity.** A `listen` there is an error in the linter, and a renderer draws it as a plain question. A `listen` is answered once, in `answers`.
- **Without a Booklet reader,** Obsidian shows a `listen` as a titled callout with the embed inside it.
- **`pos` and `done` are in the file.** They say what the reader listened to and how far, and they travel with a booklet that is shared back, to a teacher or a clinician for instance. Whoever hands out a booklet that holds a `listen` should say so to the person who answers it.

**Renderer notes (not the format).** The format says what a `listen` records; these are what a renderer's author is advised to do, and a renderer may differ.

- **When `pos` is written.** The file syncs between devices, so `pos` is never written continuously. While the media plays, a renderer keeps `pos` in a store of its own on the device, in whole seconds, and writes it into the file only when playback pauses or ends, when the reader leaves the page, and when the renderer quits. An incoming change to `pos` from another device never moves playback that is under way.
- **How a reader allows an origin.** A renderer asks once for an origin it has not been told to allow, in plain words ("This booklet plays audio and video from media.example.org. Allow?"): up front for the origins the file declares and the reader has not already allowed, and when the reader presses media on any other. It may offer three answers: for this piece of media only, for this booklet, and for every booklet. The words, and where a "yes" is kept, which is never in the file, are the renderer's own: the format fixes neither.
- **Continue.** A renderer may offer Continue (section 12).

**The reference renderer does not do this yet:** it does not know the kind `listen`, so it draws the line as an unknown kind (section 4) and keeps any answer as written (section 8).

### A question asked for each pick

`each:<id>` on a question line names another question or widget in the same activity, its **source**. The question is asked once for each pick in the source's answer, and its answer holds one answer per pick.

```markdown
> [!menu|rooms]
- Kitchen
- Garage
- Garden

> [!multi|tools] Which tools did you use today?
- [ ] Hammer
- [ ] Saw
- [ ] Drill

> [!multi|tool-where each:tools menu:rooms] Where did you use it?
```

With Saw and Drill picked, the reader sees the question once, then its rooms under each tool.

- **A source is a `choice`, a `multi`, a widget, or a data block ("A question asked for each row", below).** Their picks are identities that are added and taken away but never edited. The picks: a `choice`'s one answer; each member of a `multi`'s answer, an option's position or the reader's own option; each id in a `grid-select`'s answer, an item id or the reader's own `x|cell|word`; each region an `svg-regions` marked, by its `id`.
- **One level only.** A question with `each:` cannot be a source.
- **What does not hold.** An `each:` that names nothing in its activity (or, for a data block, in reach), names the question itself, names a question of another kind, or names a question that has `each:` of its own, is an error in the linter, and a renderer ignores the setting and reports it, as for any setting a line cannot take (section 4), and draws the question as its kind.
- **Where it is drawn:** where it is written, one copy per pick, in the order the source's answer holds them (the order they were picked), so a new pick adds a copy at the end and nothing already on screen moves. Nothing is drawn while nothing is picked.
- **The heading.** The question's title, help text, hint and solution once, then each pick as a subheading in its own words: the option's words, the item's or region's label, or the reader's own words (for `x|cell|word`, the word).
- **Everything else the question takes applies to every copy:** its options, its marks (`[x]`), `open`, `menu:`, `min:`, `max:`, `step:`, `earlier:`. The reader's own options added under one pick are offered under every pick, and again in later entries (below).
- **Any question kind or widget can follow.**
- **It should sit after its source,** in the same activity. One placed before its source is drawn the same way, and the linter warns about it. Several questions may follow one source, each drawn where it is written.
- **What is stored: a list of pairs,** `{ "pick": <the pick exactly as the source stores it>, "a": <the answer its kind stores> }`, where any answer is stored (section 8):

  ```json
  "tool-where": [ { "pick": 2, "a": [1, 3] }, { "pick": 3, "a": [2] } ]
  ```

  A pick keeps its type (a position is a number, the reader's own option a string), so a position `3` and an own option `"3"` stay apart, and so do an item id `warm` and an own word `x|soothing|warm`. A pick with no answer has no pair. The order of the pairs means nothing; views use the source's order.
- **A pick taken back.** Nothing is dropped. If the reader unpicks a tool, its pair stays as written and is not drawn; it comes back if the tool is picked again. A kept entry keeps it too. Every view shows and counts only the pairs whose pick the source holds in the same record (section 6), and a draft whose only answers are pairs for picks taken back counts as empty. A pick whose option or item the design has since removed keeps its pair; its copy is headed as the source shows that pick.

### A question asked for each row

`each:<id>` may also name a **data block** (section 7) in reach of the question, in place of another question. The block is then the question's **source**, its picks are its rows, and a pick is named by the row's `id`, at every depth of nested rows (section 6, "Rows that open"). The question is asked once for each row, and the answer holds one answer per row. **A row's pair is matched to the row by the id as text:** a row whose `id` is 5 and a pair whose `pick` is `"5"` (or the reverse) are one row, and a pick is stored as the id is written. This holds for an in-place pair (section 5, "Editing a field in place") as much as for a question.

````markdown
> [!activity|desk repeat] Orchard desk

```booklet query
from: requests
as: list
label: title
fields: asked
```

> [!choice|decision each:requests] Your call
- [ ] Yes
- [ ] No

> [!text|reply each:requests long] A word of reply
````

With a data block `requests` (a list of rows with an `id` and a `title`), each request opens to the choice and the box, and each answer is kept against that request.

- **Where it is drawn.** In the open part of each row it is asked of (section 6, "Rows that open"), in every view of the source in the activity. Naming its id in a query's `fields:` draws it in that column instead, and then not in the open part: `fields: asked, decision` puts the `decision` question in a column of that name. A name in `fields:` that is a question's id is the question, not a field of the rows. The question is drawn only where a view of its source is drawn in its activity; with none, it is drawn nowhere, and the linter warns.
- **Which rows it is asked of.** A row that carries a field with the question's id is asked the question. When no row of the source, at any depth, carries one, it is asked of every row, so "write a sentence for each of these words" needs no field at all. The field is read on its own row: a child row is asked only if it carries the field.
- **What the answer starts from, and whether it replaces or adds.** The field's shape tells. A **value** (a string, a number, `true`, `false` or nothing) is edited **in place**: the question starts from that value, and what the reader keeps is the value the field should have. A **list** is added to: the list is what the source already holds, drawn under the question as its history; the question starts empty, and each thing the reader keeps is one more item to add. A field that is a list of rows is not a value and not an answer: it is the row's children, and a question cannot be asked about it.
- **A choice starts from the option whose words match the field's value,** compared as an own option is compared (ignoring case, and spaces at either end); a value that matches no option starts with nothing picked.
- **A field named by a question is drawn as that question** in the open part, not again as a line. It may still play a role on the row's line: `title` can be the row's label and also a question.
- **What is stored: a list of pairs,** as for `each:` over picks, `{ "pick": the row's id, "a": the answer its kind stores }`, in an ordinary activity's `answers` and in a `repeat` activity's kept entries. For an in-place question a pair has one more key, `was`: the row's value of the field when the reader began to change it (a key the format already allows in a pair, section 8).

  ```json
  { "ts": "2026-11-06T10:42:00Z", "title": [ { "pick": "j-prune", "a": "Prune the apple trees early", "was": "Prune the apple trees" } ] }
  ```

- **In an ordinary activity** each row's answer is kept as it is typed, in `answers`, as any `each:` answer is. A pair has no `was` there, and Finalize and the display states below do not apply.
- **In a `repeat` activity,** what the reader types is a draft, and nothing is final until it is kept. A renderer may draw Finalize inside each row as well as at the foot of the page. A row's Finalize keeps one entry that holds that row's answers only, and leaves the rest of the draft as it was. A dashboard uses a `repeat` activity, so that the host that applies the entries has a moment that says the act is final. An entry is never removed by being applied: a host that applies entries leaves them in the file. In `repeat daily` (one entry a day) a row has no Finalize of its own: its answers stay in the draft and the page's Finalize keeps them as the day's entry, as for any answer.
- **A row the data no longer holds** keeps its pairs, undrawn, as a pick taken back does.

**The display states of an in-place question.** The renderer shows the newest kept answer against the value the data holds now:

| the data's value now | the question shows |
| --- | --- |
| equals what was sent | the value, with nothing marked |
| equals `was` | what was sent, marked as waiting |
| anything else | the value now, with what was sent beneath |

A draft being typed shows over all three, as drafts do. On a question that adds, the row's kept answers are listed under it, newest first, with their times. The third state is also what a refused act looks like: the data changed after the page was drawn, so `was` no longer matches, whatever applies the entries refuses, and nothing the reader wrote is removed. A renderer may draw an in-place question as its plain value until the reader chooses to change it.

**What applies an entry is outside the format.** The format says what is kept and what it means. Applying it is a host's work: it applies each entry once, an in-place act only when the data's value still equals `was`, an adding act as a new item, a `$add` act as a new row and a `$delete` act as a removed row (below, "Adding a row" and "Removing a row"), and lets the outcome reach the reader through the data. `docs/hosting.md` says how.

### Editing a field in place

A field of a data block can be marked editable (section 7, "Data: rows a generator wrote"), so that a reader changes a value where it is drawn, without a question.

- **How it works.** A field marked editable draws in the row's line, and in its open part, as its plain value. Pressing it turns the cell into a box that holds the value (a line, a larger box, a number, a date, or a list of options, by the field's `edit` kind). Enter, or leaving the cell, keeps the change as one act. Esc cancels. There is no Finalize to press.
- **What is kept.** One pair in a kept entry, keyed by the field's name: `{ "pick": the row's id, "a": the new value, "was": the value before }`, as for an in-place question above. The entry is that of the activity that holds the query drawing the field, and that activity must keep entries (`repeat`); in any other activity the field is drawn read-only, and the linter warns. The entry's `ts` is written to the whole second, as in the example above, and moved to the next second no entry of the activity has taken. A box left with the value it began with keeps nothing, and a `number` box emptied and kept is `"a": null`, with `was` the old value. A `number` box whose text is not a finite number keeps nothing: it stays open with the reader's text and says so in an alert ("That is not a number, so nothing is kept. Correct the number to keep it."), Esc leaves the value as it was, and leaving the screen with the box in that state keeps nothing and says so in a short notice. A kept change is announced politely ("Change kept."), and the mark that says an act is waiting is the button's description.
- **Where a field is drawn read-only.** An `edit` field is also drawn read-only in an activity that keeps one entry a day (`repeat daily`), because an act never merges into a day's entry and the page's Finalize never re-times or adds to an entry that holds acts. A field whose row value is a list is drawn as any view draws a list (comma separated) and is read-only: a list is added to, not edited in place. If a row leaves the data while its box is open, the reader's words are kept as an act at once, so nothing stays pending unseen.
- **An `edit` mark applies in the rows that carry the field,** as a question is asked only of the rows that carry its field: a row with no such key draws a plain cell.
- **A field with no `edit` is read-only.** Only a field the data block marks `edit` is changed in place. A query's `readonly` key (section 6) makes fields read-only in one view that other views leave editable.
- **A field that a question also names is the question.** When a question asked for each row has the field's id, the question is drawn and `edit` is not used.
- The display states above hold for an edited field as for an in-place question.

### Adding a row

A reader can add a row to a data block (section 7, "Data: rows a generator wrote"), and a query offers it with the key `add` (section 6). The row is a new act, kept like the others as an entry of the activity; the data is changed afterwards, by whatever applies the entry.

- **How it is offered.** A view whose query says `add` draws an **Add a row** button under the view, which adds a top row, and **Add under this row** inside a row that opens (section 6, "Rows that open"), which adds a child row of that row. A bare `readonly` on the query locks both, as it locks every field the view draws. Like an edited field, `add` needs the query's activity to keep entries (`repeat`); in any other activity, and in `repeat daily`, it is not drawn, and the linter warns.
- **The form.** Pressing the button opens a form: inline under the view, or inside the row for Add under this row. It has one box for each field the data block marks `edit` (the same boxes, by kind, as editing in place: a line, a larger box, a number, a date, or a list of the options), an id box only when the block declares no `idFormat` (section 7, "The id of a new row"), **Add** and **Cancel**. A field not marked `edit` is not asked for and is left out of the new row. Esc cancels. A `number` box whose text is not a finite number keeps nothing and says so in an alert, as editing does. A form with every box empty still adds a row if the id can be made: a row may be added with only an id.
- **The id is made when the reader presses Add,** by the block's `idFormat`, or is the text typed in the id box (trimmed at both ends: an id that is empty after that, or holds a line break, is refused). If it cannot be made or typed, nothing is kept and the form says why in words: a part of the id that comes from a field whose box is empty ("Give it a name first.", with the field's label in place of "name"), or whose text has no letter or digit an id can use ("'<label>' has no letters or digits an id can use. Type an id, or use another part."), an id format that makes an empty id ("That id format makes an empty id here."), an id that clashes with a row of the block or with an add still waiting ("A row with that id exists. Add a part to the id format that tells rows apart (a number, a time or a UUID)."), an id typed that does not follow the block's `idPattern`, an `idFormat` that is not valid. An id never changes after it is made. Section 7, "The id of a new row", says how the id is made.
- **What is kept.** One entry of the activity that holds the query, written first, under the reserved key `$add`: a list with one pair, `{ "in": the data block's id, "pick": the new row's id, "under": the parent row's id, "row": the values }`.

  ```json
  {"$add":[{"in":"plots","pick":"j-weed-the-beds-20261108104200","under":"p-orchard","row":{"title":"Weed the beds","stage":"planning"}}],"ts":"2026-11-08T10:42:00Z"}
  ```

  `in` is the id of the data block the act is for (the id after `^` that names the block, required): an activity may hold several data blocks, and the entry says which of them it changes. `pick` is the id as a string (as a number when the block's `idFormat` is a bare `{n}`). `under` is the id of the parent row, and is left out for a top row. `row` holds the values of the fields the form asked for, keyed by field name, in the order the data block declares its fields; the `id` is not in it. A box left empty is left out of `row`, so an empty form keeps `"row": {}`; a `number` box is kept as a number, a choice as its option's words. Exactly one pair, one entry for each Add. The `ts` is to the whole second and moved to the next free second, as for an edit. The entry is never removed, and the page's Finalize never re-times or adds to an entry that holds it.
- **What is drawn while it waits.** From the entries and the data. **The newest act on a pick of a block wins:** an add is waiting only if that block's data does not hold a row with its id **and** no later entry of the activity is a `$delete` with the same `in` and `pick`. A waiting add is drawn from its entry, only in the views of the block it names (`in`),  where it will land (after the last of its parent's rows, or of the top rows), with the fields it was given, and marked "sent, waiting". Once the data holds a row with that id it is drawn from the data, plain, and never twice, whether or not the host pruned the entry. An add that a later `$delete` of the same pick follows is a record only: it is not drawn (this is how a row the reader added and then removed stays gone, and how one that was refused can be dismissed), and `{n}` does not count it. A pending add under a parent the data no longer holds is not drawn. A row that is only waiting can be removed like any other (below, "Removing a row").
- **A row that has left the data keeps its pairs, undrawn,** as a pick taken back does (section 5, "A question asked for each pick").
- **What a host does.** It applies each `$add` entry once, in the order of their `ts`, and it remembers that it has, as it does for an edit: it never decides that an entry was applied from the data alone, because a row it added may since have been removed (`docs/hosting.md`). It does not apply an `$add` that a later `$delete` of the same `in` and `pick` follows (above). It changes only the data of the block `in` names (that block's file and key path, or its inline block); an entry with no `in`, or whose `in` names no data block in reach of the activity, is kept as written and neither applied nor drawn (the linter reports a missing `in` as an error, and one that names no block as a warning). Ids are read as text throughout: `pick`, `under` and the ids in the data are compared as text, so 5 and "5" are one id.
  - **Already in the data.** If that block's data holds a row with the `pick` as its `id`, at any depth, the entry has been applied: when every field of the entry's `row` equals the same field of that row (values compared as `was` is, in "Removing a row"), the host adds nothing and says nothing. When a field differs, the row is another one that has that id, and the host refuses with the clash message ("A row with that id exists. Add a part to the id format that tells rows apart (a number, a time or a UUID).") and writes nothing.
  - **Where it goes.** The new row is added, with `"id": pick` first and then the fields in the order of `row`, at the end of the list of rows it belongs to: the block's own list for a top row, or, under a parent, a list of the row whose `id` is `under`. The parent is found at any depth; none ("That row is gone."), or more than one ("More than one row has that id."), refuses. **Which of the parent's lists:** among the parent's fields whose value is a list whose items are all objects, prefer the list that has rows. If exactly one of them has at least one row, it takes the new row (empty lists beside it are ignored, so `"jobs": [...]` with `"tags": []` works). If none has a row and exactly one list is empty, that empty list takes it (the first child of `"jobs": []`). Otherwise refuse ("Cannot tell where the new row goes under this one."): two or more lists with rows, none with rows and two or more empty, or no list at all. A list of plain values is not a candidate, and an empty list is a candidate only in the second step. So a parent with `"jobs": []` takes its first child, a parent with `"jobs": []` and `"tags": []` refuses, and a parent whose child is one object, not a list, refuses.
  - **How it is written** is a layout rule of its own (below, "The layout of an added row"). Everything else in the data stays as it was, byte for byte.
  - **What stops it.** A refusal writes nothing, says why in words and leaves the entry. The data is also left alone, with a notice that says so, when the text read is not valid UTF-8 ("That file is not valid UTF-8, so it was not changed.", for a file and for an inline block alike), when the changed file would be larger than a reader reads (5 MB, section 7; for data written in the booklet, the changed file is the booklet itself, measured whole in bytes after the change), and when the host cannot write the block (section 7, "What the reader may change"). `docs/hosting.md` says how.
- **The layout of an added row.** The row is written in the layout of the row before it in its list, at that row's top level only: its indent, the spacing after each colon and comma, whether it is on one line or on several lines, and the line ending of the file (CRLF stays CRLF). Nested lines are not copied: the new row holds its own fields only, and a value that is a list is written on one line, with a comma and one space between its items and no space inside the brackets. Where rows share a line, the new row follows a comma and the same spacing as between the previous two rows (one space, if there is only one row). An empty list gets a plain layout: each row on its own lines, one level (two spaces) deeper than the line the list's key is on (at column 2 for a bare list at the root), one space after each colon, each key on its own line one level (two spaces) deeper than its row, and the closing bracket on its own line at the indent of the line the list's key is on (at the start of its line for a bare list at the root).
- **A refusal is told once.** The data is not changed by a refused act, and the outcome is not stored in the file: after the booklet is opened again, an add that was refused is drawn as "sent, waiting".

### Removing a row

A reader can remove a row from a data block, and a query offers it with the key `delete` (section 6). Removing is the reader's choice, kept in the entries like every other act; nothing is lost, because the entry holds the whole row.

- **How it is offered.** A view whose query says `delete` draws a **Remove** button on each row. A bare `readonly` locks it. Like `add`, it needs the query's activity to keep entries (`repeat`); in any other activity, and in `repeat daily`, it is not drawn, and the linter warns.
- **A confirmation first.** The first press changes the button to a question, "Remove this row and the N rows under it?" (or "Remove this row?" for a row with nothing under it), with **Remove** and **Cancel**. Esc cancels. Nothing is kept on the first press. The question is read out politely, as other alerts are.
- **What is kept.** One entry, written first, under the reserved key `$delete`: a list with one pair, `{ "in": the data block's id, "pick": the row's id, "was": the whole row }` (`in` as for `$add`). `was` is the row as it was in the data when the reader pressed Remove: its own fields, `id` included, and the rows under it, as parsed JSON.

  ```json
  {"$delete":[{"in":"plots","pick":"j-prune","was":{"id":"j-prune","title":"Prune the apple trees","stage":"growing","jobs":[{"id":"j-prune-1","title":"Buy shears"}]}}],"ts":"2026-11-08T10:43:10Z"}
  ```

  The entry is a complete record of what was removed, so a removed row can be added back from it. The rows under a row go with it. The entry is never removed, and the page's Finalize never re-times or adds to it. The `ts` is as for `$add`.
- **A row that is only waiting can be removed.** Remove is offered on a row drawn from its `$add` entry ("sent, waiting"). It keeps a `$delete` whose `was` is that pending row, `{ "id": the pick, …the entry's row }`, with the same `in`. A host finds no such row in the block's data, so the removal is applied already and nothing is changed; the newest act on the pick of that block is now a `$delete`, so the waiting row is not drawn again (above, "Adding a row"). This is how a reader dismisses a row they added and that someone else has since removed from the data.
- **What is drawn while it waits.** The row stays, marked "removing, waiting", until the data no longer holds it, and then it is gone. A removal the host refused leaves the row drawn with "You asked to remove this; it changed since." A refusal is told once, as for an add: after the booklet is opened again a refused removal is drawn as "removing, waiting".
- **A row that has left the data keeps its pairs, undrawn.** A `$delete` entry for a row is also the record that it was removed.
- **What a host does.** It applies each `$delete` entry once. It finds the row whose `id` is `pick` (ids are text, 5 and "5" are one id), at any depth. None: the row is already gone, nothing is removed and nothing is said (applied already). More than one: it refuses. If the row, as parsed JSON, is deeply equal to `was`, it removes it; if it is not, it refuses, "Changed since it was shown.", so that a removal never loses a change made after the reader drew the row. A refusal writes nothing, says why in words and leaves the entry. The same stops as for an add apply (not valid UTF-8, too large, a block it cannot write). `docs/hosting.md` says how.
  - **Deeply equal** means: object keys in any order, strings exactly, numbers by value (1 equals 1.0), and types strict (a number is never a string, `null` is not `0`). An integer that a host's JSON reader cannot hold exactly (beyond 2 to the power 53) is recorded in `was` with the digits the file has and compared by those digits; a host that cannot do that says so as a limit.
  - **What goes, exactly.** The row's own text and one comma. If a row follows it in its list, the comma after it goes; if it is the last row, the comma before it goes (it ended the previous row). When the row is alone on its lines (nothing else stands on its first or last line), its lines go with it, line endings included, except that when the comma before it goes, the previous row keeps its line ending, so that the closing bracket keeps its place. When siblings share a line, the row, its comma and the white space that separated it from the neighbour it was joined to go, and the other separator stays as it was. Removing the only row of a list leaves exactly `[]`, with nothing between the brackets. A child held as one object, not in a list, cannot be removed: the host refuses and says why in words, and the entry stays. Nothing else changes, byte for byte.

### Words the reader wrote before

**Some of a reader's own words come back.** In an activity that keeps entries, a renderer should offer these again, as unpressed buttons:

- **an own option** (`open`), after the question's options, and under every copy of a follow-up (`each:`);
- **a word written for a place in an `svg-regions` widget**, after the widget's words, under every place: a widget's words belong to the whole widget, not to one place;
- **an earlier line of a `lines` question**, under its lines, only when its line sets `earlier:<n>`.

A word written in a `grid-select` cell and a `text` answer are not offered again.

- **What an own word is:** a string in a `choice` or `multi` answer (under `each:`, in a pair's answer); a line of a `lines` answer with something other than white space in it; a string in an `svg-regions` row's `s` that is not a word id in the widget's `senses` and does not start with one of its `senses` group ids followed by a colon. Words are read only from an answer in its kind's shape (section 8). A word holding a comma (possible only by hand) is not offered in a widget, whose field splits words at commas.
- **Where they come from:** the activity's kept entries; and, while an answer is being written, its other places (a body widget's other places, a follow-up's other copies). No other draft. In a `repeat daily` activity, today's kept entry, which the draft will replace, is not a source. Under `each:`, only the pairs whose pick the source holds in the same record give words, as every view reads them; a pair whose pick's option the design has since removed still gives words. A row for a place the widget no longer lists still gives words, since they are the widget's.
- **How many, and in what order:** newest first: the answer being written, then the kept entries by the time in their `ts`; within one answer, in the source's order under `each:`, in the widget's order of places for `svg-regions` (rows for places it no longer lists after the rest), and within one place in the order written. At most 12 at each place, or the number the question's line sets with `earlier:`; `earlier:0` offers none.
- **Each word once:** a word is offered once at each place, and not where it is listed there or already in the answer at that place (that place's row, that copy's answer). Own options and lines are compared as an own option is compared with a listed one (above); a widget's words as section 7 compares them.
- **Taking one:** a tap adds the word as the same words typed and added there would be: to the answer, to that place's row, or as a new line, filling the empty line at the end. It never changes what the reader has typed, and Enter never takes an offered word. Nothing else is stored, and the entries a word came from are not changed.
- **Drawing:** a renderer draws a body widget's and a `lines` question's earlier words as a group of their own, named in the renderer's own words ("Earlier words"). It may draw a long word shortened to two lines, with its full words as the button's accessible name; a tap stores the full words.

### The kinds, in one table

| kind | answer stored | under the line |
| --- | --- | --- |
| `text` | a string | nothing (`long` for a big box) |
| `lines` | a list of strings | nothing |
| `choice` | the option's position, from 1; with `open`, or the reader's own string | a task list; `[x]` = correct; a nested bullet = that option's reply |
| `multi` | a list of positions, plus the reader's own strings with `open` | a task list; `[x]` = correct; a nested bullet = that option's reply |
| `scale` | the anchor's number | a numbered list |
| `number` | a number | nothing; `min:` `max:` `step:` |
| `date` | `YYYY-MM-DD` | nothing |
| `matrix` | one anchor number per item, by position | a bulleted list, then a numbered list |
| `widget` | whatever its engine records | an embed of the data block |
| `listen` | `{ "pos": seconds, "done": true or false }` | `>` lines holding one audio or video embed, or a link; `left:` |

A question asked for each pick (`each:`, above) stores a list of pairs instead, each pair holding one answer of its kind.

**How the vocabulary grows.** A new question kind is a new kind word, a documented shape for what follows the line, and an engine in the renderer. The grammar never changes. A renderer that meets a kind it doesn't know shows the line as a callout and what follows as lists, and says so, instead of failing (section 4, "Unknown kinds").

---

## 6. Reading: callouts, hints, citations, images, audio, video and figures

### Callouts

Reading set apart is an Obsidian callout, with `>` on every line of its body. Use Obsidian's built-in kinds where they fit (`note`, `tip`, `example`, `quote`, `question`, `warning`), and Booklet's three for guided reading: `diff` (where this differs from the reader's own guide), `law` (the rule as it stands), `opinion` (an author's view, not to be learned as a rule). Booklet's fourth kind is `group`, a titled container. All four take no id and no settings.

**A callout in an activity holds blocks.** In an activity (in its text, a tab's or a `***` section's) the body of a callout of any kind is read with one `>` less, as the activity's own text is read: prose, headings, images, tables, callouts, query views, and questions with their hints and solutions. So a Booklet line inside one is written with a second `>` (`> > [!choice|plan] Which one?`), and what is written under it at the top level is written under it with the callout's one `>`: its options `> - [ ] Walk`, its help text `> > Pick one.`, its hint `> > [!hint]-` with `> > ` on each line of its body. A line that makes structure (`module`, `activity`, `tab`, `row`, `data`, `records`) cannot go inside a callout that holds blocks: a renderer ignores it and reports it, and the linter refuses it. A `page` line cannot go inside a group; in any other callout it is that callout's text. A thematic break inside a callout is a rule drawn in it, not a break between `***` sections. A question in a callout is its activity's like any other: its id is one of the module's (section 4), and its answer is stored, kept and sent as any other's, so a callout adds nothing to the records. **A group is how an author makes steps**: taking a part of an activity one at a time (section 12), a reader moves through its groups, one step each. All at once, a callout is drawn where it stands, under its title, and it is a fold when written `> [!group]- Title`; its questions are live inside it, folded or open, and a folded one that holds an answer is drawn open.

**Outside every activity a callout holds Markdown only.** In a module's opening or the booklet's, a callout of any kind, a group among them, is a plain fold of Markdown. So a Booklet line or a `booklet query` block in one is not read: a renderer draws it as text or code, and the linter warns. To show a view or ask a question there, put it in an activity ("Queries", below). The reference renderer, the web page, does not yet read blocks in any callout but a group (section 13).

A renderer draws each kind in its own colour and picture. A kind the format does not define, written with an id or settings, is reported (section 4). The four kinds above are defined, so they never are.

```markdown
> [!diff] Your guide says the tide turns every six hours
> The guide rounds it off. High water comes a little later each day.[^atlas-12]

> [!group]- Background, if you want it
> Folded until opened. Anything an activity's text can hold goes inside.
>
> > [!choice|tide-turns] How often does the tide turn?
> - [ ] Every six hours, more or less
> - [ ] Twice a month
```

### Hints and solutions

A `hint` or `solution` callout directly after a question belongs to it. A hint helps before the reader answers. A solution explains after. Fold both with `-`.

```markdown
> [!choice|biggest] When do the largest tides come?
- [ ] At the quarter moons
- [x] Near the new and the full moon

> [!hint]- Hint
> Think about when the sun and the moon pull in the same direction.

> [!solution]- Solution
> At the new and the full moon the sun and the moon line up, so their pulls add together.
```

### Copy

A `copy` line draws one button. Pressing it puts one piece of text on the reader's clipboard: a lead-in the author wrote, then the questions the author names with what the reader typed or picked, and any text block the author wants beside them. The reader can paste it where they like, such as a chat with an AI model that will mark an answer, or a message to a tutor. It copies and nothing else. It writes nothing to the file or to the records, and sends nothing anywhere.

```markdown
> [!text|why-twice long] Why does the tide come in twice a day?

> [!solution]- Model answer
> The moon pulls on the water on the side of the earth facing it, and a little less on the far side, so there are two bulges.

> [!copy|ask-tutor of:why-twice,why-twice/solution] Copy for my tutor
> Please mark my answer against the model answer. Say what I got right and what I missed.
```

The line is `> [!copy|id of:a,b,c] Button label`.

- **The title is the button's label.** With no title a renderer uses its own word for "Copy".
- **The lines under it are the lead-in**: the first piece of the copied text. Blank lines at either end are left off; the rest is copied as written. A copy line with no lines under it has no lead-in.
- **The id is optional.** A copy line stores nothing and nothing refers to it, so `> [!copy|of:a,b] Label` is allowed (a first word that holds `:` is a setting, section 4). A written id is an ordinary id: letters, digits and dashes, unique in its module (section 4).
- **`of:` is required.** It lists, in the order they are to be copied, the words below, separated by commas with no spaces. A copy line without `of:`, or with an empty place between two commas, is an error. A word may be written twice and is then copied twice.
- **Where it stands.** In an activity, wherever a question may stand (its text, a tab, a page, a row, a group). Not in a module's opening, not before the file's first module or activity line, not in a data section (it is not read there) and not in the records section (an error: that section holds records only).

Each word in `of:` is one of three things:

| word | what it names | what is copied |
| --- | --- | --- |
| `id` | a question of the same activity | the question's words, then the answer |
| `id/solution`, `id/hint` | the question `id`'s own solution or hint | the callout's text |
| `id` | a fenced block with a `^id` | the block's text |

- **A question** is a `text`, `lines`, `choice`, `multi`, `scale`, `number` or `date` question in the copy line's own activity, found by the id it carries. Its place in the file does not matter, so a copy line may stand above or below the question. A `matrix`, a `widget`, a `listen` and a question asked for each pick of another (`each:`, section 5) cannot be copied. A question of another activity cannot be copied either: a copy line copies from its own activity.
- **A solution or a hint** is named by the question's id, a slash, and `solution` or `hint` (in lower case). It means the question's own folded callout of that kind (the first one folded with `-` straight under the question, as "Hints and solutions" above says), which takes no id of its own. A question with no such callout has nothing to copy under that word.
- **A block** is a fenced block with a block id on the line after it (section 7), of any language. It is found in the copy line's own module first (its fence and its data section), then in the shared data section, as every reference is (section 4). Its text is what is written between the fences.
- A word that names none of these, or names something that cannot be copied, is an error in the linter. A renderer leaves that word out of the copy and reports it, and leaves the line out if nothing is left.

**The copied text** is the pieces in this order: the lead-in, then each word's pieces in the order `of:` lists them. Every piece is separated from the next by one blank line, and the text has no blank line or space at its start or end. A piece is:

| from | the piece |
| --- | --- |
| the lead-in | the lead-in, as written |
| a question `id` | `Question: ` and the question's words, as written; then, as a piece of its own, `My answer: ` and the answer |
| `id/solution` | `Model answer: ` and the callout's text, as written |
| `id/hint` | `Hint: ` and the callout's text, as written |
| a block `id` | the id and a colon, a line break, and the block's text as written, without the blank lines at its start and end |

The callout's title is not copied, and neither are a question's help lines (the lines under its title): of a question only its title is copied. A solution or a hint whose body is empty is copied as its label with nothing after it (`Model answer:`). A question with no title is `Question:` and nothing after it. The labels are these fixed English words in every booklet, whatever its language, so the text reads the same whichever reader made it. Text that spans lines keeps its line breaks, and carries on under its label. A piece has no space or blank line at its end, which is what makes the separator exactly one blank line.

For the example above, with an answer typed, the clipboard gets:

```
Please mark my answer against the model answer. Say what I got right and what I missed.

Question: Why does the tide come in twice a day?

My answer: Because the moon pulls the sea towards it, and the sea on the far side is left behind.

Model answer: The moon pulls on the water on the side of the earth facing it, and a little less on the far side, so there are two bulges.
```

**The answer** is what the reader has typed or picked at the moment of the press, in the activity's current answers (in a `repeat` activity, the entry being written, not the entries kept):

| kind | the answer |
| --- | --- |
| `text`, `date` | as typed, less the blank lines and spaces at its start and end; inside it is left exactly as typed |
| `number` | the number, written as a number is (`12`, `3.5`) |
| `lines` | each line as the reader typed it, on a line of its own, a blank line inside kept; less the blank lines and spaces at the start and end of the whole answer |
| `choice` | the picked option's words, as written in the file; the reader's own option as they typed it (`open`, section 5) |
| `multi` | each picked option's words on a line of its own, in the order the answer holds them (section 8) |
| `scale` | the picked anchor's words |

- **An empty answer is copied all the same.** When the reader has typed or picked nothing (a text that is only spaces is nothing), the question and its model answer are still copied, and the answer reads `My answer: (no answer typed)`. Those words are fixed, as the labels are, and are the same for every kind. A copy line therefore never refuses to copy and never changes what it copies by what the reader has done, except for the answer.
- **An answer whose shape is not its kind's** (section 8) is copied as the JSON the file holds it as. A position or an anchor the question does not list is copied as its number.

A reader that does not know `copy` shows the line as it shows any kind it does not know (section 4): a titled callout, with the lead-in as its text, and nothing is copied. A reader that does may draw its button as it likes, so long as pressing it copies the text above, writes nothing to the file or the records, and sends nothing.

**The reference renderer** draws the title as one button and nothing else of the line: the lead-in and the pieces are not shown on the page. Pressing it asks the browser to put the text on the clipboard, and, if the browser refuses, copies from a text selection made for the purpose. It then says "Copied" in a line beside the button that a screen reader announces, or says that the copy did not work. The status line clears itself after a few seconds. The button is left out when a page is printed.

### Citations

A citation is an ordinary CommonMark footnote — the mark `[^id]` in the text, and its definition, `[^id]: …`, anywhere in the file. There is no separate sources registry: a source cited at two places is two footnotes.

```markdown
Most harbours see two high tides each lunar day.[^atlas-12]

[^atlas-12]: *The Harbour Tide Atlas*, 2nd edition (2019), p. 12: "The tide rises and falls twice in each lunar day." Verified 2026-09-20.
```

**A footnote's note, read into a citation.** The reference renderer reads a definition's text and, where it fits the pattern `*Title*, details, p. N: "quote" Verified YYYY-MM-DD.`, turns it into a source and a citation — title, edition, page, quote, and verified badge. This gives a reading module a numbered mark, side panel, hover preview and verified badge, with no separate registry to maintain. A note that doesn't fit the pattern is a plain reference: the panel shows its words as they were written, with no source, no quotation marks and no check, rather than failing or complaining that a source is missing. The pattern, piece by piece:

| piece | example | required? |
| --- | --- | --- |
| the source's title | `*The Harbour Tide Atlas*` (italic) | for a source to be shown at all |
| its edition or other detail | `2nd edition (2019)` | optional |
| the page or place | `p. 12`, `pp. 12–14`, `art. 14` | optional |
| the quote, in quotation marks | `"The tide rises and falls twice…"` | required for any citation |
| a verified date | `Verified 2026-09-20.` | optional; shows the ✓ badge |

A footnote is one paragraph: its first line and any indented lines straight after it.

**The definition line itself never shows.** It is stripped from the document's own prose at the point the file is read, so it is never rendered as a stray paragraph — the citation lives only in the numbered mark and its panel.

### Images

Reference style, with the address at the end of the file among the data, so the prose stays clean. GitHub and Obsidian both resolve it and hide the definition line.

```markdown
![The harbour at low water][harbour]

[harbour]: images/harbour.jpg
```

Images are linked, never embedded. A Booklet renderer fetches an image only from a place its own host declares, or from an origin the host or the reader has allowed ("Audio and video", below), never from an address a file names unasked. A remote address (`https:`, `http:`, or one that starts `//`) is never requested unasked: an `https:` one may be requested only for an origin the host or the reader has allowed, and the other two never; a relative path (`images/harbour.jpg`) may be looked up in a store its host declares, or in the folder the host serves beside the renderer (the reference renderer's default folder, below), and nowhere else; an address with any other scheme (`data:`, `javascript:`, `file:`) is never used. A renderer with a host that declares a store, or that reads its default folder, may show images from it (the reference renderer does, as described next); a renderer that does not show an image shows the alt text and the address as text, so a reader can see what was meant. The linter warns on an image with a remote address (`http:`, `https:` or `//`), reports an error for any other scheme, and warns on a relative path the reference renderer would never read (one that breaks the path rules below).

`![[picture.png]]`, Obsidian's file embed, is accepted for images too, so one embed rule covers every file kind ("Audio and video", below). Outside Obsidian a reader reads it as a relative path from the booklet's folder, under the path rules in the list below. **The reference renderer does not do this yet:** it does not read `![[picture.png]]` as an image.

**Renderer note: what the reference renderer does.** This paragraph is not the format; it says what the reference renderer does with the rule above. It draws an image only for a booklet it opened from the store its host declares (by a `#/open/<name>` link, by the host handing the booklet over with its store name, or from the "Your booklets" entry that came from one), or, on a page served over http or https that declares no store, from its default folder, `modules/` beside the renderer (by a link, or from the "Your booklets" entry that came from one, on the page whose folder it is), and only where the booklet still holds that store's or folder's own text (below, "the store" is whichever of the two the booklet came from). Each time it reads the store's file it keeps that file's text for the visit, and an image is drawn only if the part of the booklet it stands in is exactly the same text as that part of the store's file. A part is a module (its fence from the open line to the end line, with its data section) or the opening together with the activities outside every module (every line outside the front matter, the module fences and the data sections, blank lines aside, so renaming the booklet or adding a module does not change it). So an image is not drawn, and nothing is requested for it, in a module added afterwards, whether under a new id or under the id of one the store's file has (it then replaces that module in place), in a module removed and added again, in a copy kept from an older version of the file that the store has since changed and the reader has not yet read, or in a copy kept from another store or another default folder (the same name on a page whose store is elsewhere, or in the `modules/` of a renderer at another path of the same site). It shows the box instead. This is checked against the file read on each visit, so it holds on later visits and for copies kept before it existed, and a visit that could not read the file draws no image. It draws an image where it stands in a prose block (the text of a module's opening and of its activities). An image written inside a question's wording, an option or another label is not drawn: only its alt text shows, as plain words, with no box, reason or address, in every booklet. A booklet from a file, from the registry, handed over by a host on a page that declares no store, or from a default folder the page does not have, is not given images: each shows the box described above, and nothing is requested.

- **Where a path leads.** A relative path is read relative to the booklet's own name in the store: `images/a.svg` in `<store>/x.booklet.md` reads `<store>/images/a.svg`, and in `<store>/sub/x.booklet.md` reads `<store>/sub/images/a.svg`. In the default folder of a renderer at `/app/`, `images/a.svg` in `sub/x.booklet.md` reads `/app/modules/sub/images/a.svg`.
- **Paths it refuses without asking.** A path is used only if it is made of letters, digits, `_`, `.`, `/` and `-`, is at most 200 characters, starts with no `/`, has no empty part and no part that begins with a dot (so no `..`), and ends in `.svg`, `.png`, `.jpg`, `.jpeg`, `.webp` or `.gif` (in any case). Anything else (`..`, a leading `/`, a scheme, `%`, `?`, `#`, `\`, a space) is never requested.
- **How it reads one.** One plain read through the renderer's single reader: no method but GET, no body, no credentials, no redirect, the same size limit (5 MB) and time limit (15 seconds) as a booklet. The bytes must be what the extension says: for `.svg`, text that begins `<svg`, or `<?xml ... ?>` and then `<svg` (blank space, `<!-- comments -->` and a `<!DOCTYPE ...>` line may come between); for the others, the file's own signature (PNG, JPEG, GIF, WebP). The image is drawn from those bytes, not from the address, at its natural size and no wider than the column, and it prints. An SVG is always drawn as a picture and never inline, so it runs no script and loads nothing. One copy (or one failure) is kept for each address while the booklet is open, and it is dropped when the booklet closes and whenever the store's file is read again (opening it again, "Read the newer file", the host saying the file changed), so an image changed or added at the same path is read again.
- **Alt text.** An empty alt text (`![](images/a.svg)`) marks a decorative image: it is drawn with an empty `alt` and read by a screen reader as nothing.
- **When it cannot.** A missing file, one that is too large, one that is not the image its name says, one the store did not answer for, a file the browser cannot draw as an image (for example an SVG with no `xmlns`, or a truncated PNG), or a path it refuses, is drawn as the box, with the alt text, a short reason in place of "Image not shown", and the address beneath.

### Audio and video

Audio and video are embedded with the image syntax. The extension of the target says whether it is an image, audio or video.

```markdown
![Lecture 3, part 1](media/lecture-3a.mp3 "Week 3")

![Lecture 3, part 1][lec-3a]

![[lecture-3a.mp3]]

[lec-3a]: media/lecture-3a.mp3
```

- **Three forms, the same as images have:** inline, with an optional title; reference style, with the definition among the data as an image's is; and Obsidian's file embed, `![[name.ext]]`. An embed whose target starts with `#` (`![[#^id]]`) stays a block embed (section 7): it is a block in the file, never a file.
- **Alt text and title.** The alt text names the media for a screen reader and is what shows where the media cannot play. The title is its caption.
- **The extension decides,** in any case:

  | kind | portable: every reader should play it | allowed, may not play everywhere (the linter warns) |
  | --- | --- | --- |
  | audio | `.mp3`, `.m4a`, `.ogg`, `.opus`, `.wav` | `.flac`, `.3gp` |
  | video | `.mp4`, `.webm` | `.mov`, `.mkv`, `.ogv` |

  `.webm` is video: a video player also plays a file with sound only. An embed whose extension is in neither this table nor the image list (section 6, "Images") is not media, and a reader shows the alt text and the address as it does for an image it cannot draw.
- **A local file** is a relative path beside the booklet, read relative to the booklet's own file, under the path rules an image has: letters, digits, `_`, `.`, `/` and `-`, at most 200 characters, no leading `/`, no empty part and no part that begins with a dot (so no `..` and no `.obsidian/`), and an extension from the table above. Anything else (a scheme, `%`, `?`, `#`, `\`, a space) is never requested.
- **`![[name.ext]]`** is read, outside Obsidian, as a relative path from the booklet's folder, and so is `![[picture.png]]` (above). Obsidian finds such a file anywhere in the vault by its shortest unique name. That is Obsidian's behaviour, not the format's, so a booklet meant to travel writes a path. The linter, when it is given the booklet's folder, warns on a bare name that does not resolve beside the file. Obsidian's size suffix (`![[x.png|300]]`) is kept as written, a reader may honour it, and it means nothing in the format.
- **A remote address (`https:`) may be written. It is never requested unasked.** A reader may request it only for an origin the host or the reader has allowed, and only once the reader presses play. **Permission to load is never read from the file:** the file may name its origins (`media-from`, section 2), and only the reader or the host allows. A reader needs no declaration to load from an origin it has allowed, and a declaration allows nothing. A remote address on an origin that is not allowed is never requested; a reader shows the alt text and the address as a link in its place, as it does for any remote media it does not load, and may offer to allow the origin. An `http:` address, one that starts `//`, `data:` and every other scheme are never used.
- **A reader loads nothing until the reader presses play.** Autoplay, loop, muted and a start time are not part of the format, and a file cannot ask for any of them.
- **A bare embed stores nothing.** The position and the completion of a piece of media belong to the `listen` question (section 5), which owns its media.
- **No size limit in the format.** A host sets its own.

**Why a remote file is not requested unasked.** A remote file tells whoever serves it when, and from which address, a booklet was opened, so a booklet that a stranger sends could be used to find out who opened it. This is why the permission is never the file's: a booklet may name where its media lives, and nothing is asked of any place until the reader, or whoever set up the reader, says yes.

**A transcript** is an ordinary folded callout directly after the embed: `> [!note]- Transcript` and the text. The format gives it no kind and no key of its own, and a reader needs to know nothing about it. It is what a reader who cannot hear the media reads instead, and the linter warns on a local video with no transcript. A caption file beside a video is not part of this version.

**Not part of the format.**

- **Raw HTML media and frames:** `<audio>`, `<video>`, `<source>`, `<track>`, `<iframe>`, `<frame>`, `<object>`, `<embed>` and `<script>`. The linter reports an error. Nothing in a file runs script or frames another page. The reference renderer draws raw HTML as text (section 10); what Obsidian does with HTML is Obsidian's business.
- **A video service's page** (a video site's address). An address with no media extension is a link, never an embed. An extensionless remote address written in the image syntax is an error in the linter, and a reader draws it as a link. A renderer may offer a click-to-load player for such a link; the file cannot ask for one.

**The reference renderer does not do this yet:** it does not play audio or video, and it does not read `![[name.ext]]`. Through v0.21 it never loads remote media or a remote image, whatever a file declares: what it draws in place of the media is the box that section 6 describes for an image it will not draw, with the alt text and the address.

### Figures: diagrams placed by reference

A diagram is written once, in the data section, with an Obsidian block id on the line after its fence, and placed in the prose with Obsidian's own embed:

```markdown
Here is the cycle:

![[#^tide-cycle]]

…

```mermaid
graph LR; New --> Spring --> Quarter --> Neap --> Full
```
^tide-cycle
```

Obsidian draws the diagram natively at the embed. On GitHub the embed line shows as text and the diagram renders where the fence itself sits. A mermaid fence written directly in the prose works everywhere.

**A diagram that could make a renderer ask for an address is not drawn.** A renderer must not let a diagram library request an address a diagram's source names, and may refuse to draw such a diagram, showing its source instead.


### Queries: showing kept entries and data

A `booklet query` block, placed in an activity's prose, shows what the reader has kept elsewhere in the same module, or the rows of a data block (section 7). It takes no answer; the acts its keys `readonly`, `add` and `delete` offer on a data block are kept as entries (section 5), and the query itself changes nothing.

```booklet query
from: log
fields: situation, ease
limit: 3
empty: Nothing logged yet.
```

- `from:` (required) is an activity id or a question id in the same module. An activity must keep entries (`repeat` or `repeat daily`); the query shows its kept entries, newest first, each with its date and answers. A question shows that question's answers: each kept answer with its date if its activity keeps entries, or its one answer if not.
- `fields:` (optional, with an activity) names the questions to show, comma-separated, in that order. Without it, every question is shown.
- `limit:` (optional) shows only that many of the most recent entries; written as a span of days, `limit: 7 days`, it shows the entries of the past 7 days ("A span of days, and summaries", below).
- `summary:` (optional) takes one value, `on`, and turns the kept entries into summary rows (below).
- `empty:` (optional) is what shows while nothing is kept. Without it, the renderer shows its own short line.
- It reads kept entries and given answers only, never a draft in progress.
- **An entry that keeps an act on a data block** (`$add` or `$delete`, section 8) is a record of that act and no answer. Every view over kept entries leaves it out: no card, no row, no point, and no place in the list of the activity's kept entries ("Earlier entries"), and it does not use up a `limit`. It stays kept.
- A query never reads across modules. One whose `from:` names nothing, or something in another module, cannot be drawn: the linter reports an error, and a renderer draws nothing for it and reports it. The file still opens. The activities outside any module fence are one module for this rule.
- The kind, `query`, is on the fence line; the settings are the block's lines, `key: value`. Ids follow the rule in section 4 (letters, digits and dashes).
- In Obsidian without a Booklet plugin, and on GitHub, the block shows as a short code block.

A query can also draw a data block, and can say how.

```booklet query
from: short-list
as: list
group: why
```

- `from:` may name a data block (section 7) in the same module or in the file's data section.
- `as:` chooses the view. `cards` is the default for kept entries; `table` is the default for a data block. Every view draws every source.

**Roles.** A view draws a row from the parts its fields play. There are seven, and each is read from the field of the same name unless the query names another.

| role | what it is | read from |
| --- | --- | --- |
| `label` | the row's name | the field `label`, or else the first field |
| `value` | its main figure | the field `value` |
| `note` | a quieter second line | the field `note` |
| `badge` | a short word, drawn as a pill | the field `badge` |
| `tone` | `good`, `warn` or `bad` | the field `tone` |
| `link` | where the row leads | the field `link` |
| `icon` | the row's picture | the field `icon` |

So rows whose fields are already called `label`, `value` and so on need only `from:` and `as:`. A line such as `label: bucket` points a role at a field with another name. A role no row carries is simply not drawn.

**Tone.** A view's `tone` is `good`, `warn` or `bad`, exactly as written. A theme's `good`, `warn` and `bad` keys (section 7) set those same three colours, which a widget names `green`, `amber` and `warm` (section 7). A widget may also use the colour names `slate`, `teal`, `blue` and `purple`, which have no tone.

**Link and icon.** A `link` value is a link target written as prose writes one: `#Heading`, `week-2.booklet.md` or a web address. A view makes the row's label lead there, and a target it cannot follow is plain text. An `icon` value is an icon name (section 3); a name that is not one is not drawn. Both stay plain text in the data: a target is followed, never read as Markdown.

| `as:` | draws | reads |
| --- | --- | --- |
| `cards` | one card per row: a kept entry is a dated card; a data block's row is a card led by its label, its other fields as lines; a row with children opens to cards inside it | `label`, `value`, `note`, `badge`, `tone`, `fields`, `group`, `limit`, `parent`, `link`, `icon`, `readonly`, `add`, `delete` |
| `table` | one row per row, one column per field; a row with children opens to indented rows in the same columns | `fields`, `group`, `limit`, `parent`, `badge`, `tone`, `link`, `icon`, `readonly`, `add`, `delete` |
| `list` | one line per row: badge, label, the other fields, value; the note beneath | `label`, `value`, `note`, `badge`, `tone`, `fields`, `group`, `limit`, `parent`, `link`, `icon`, `readonly`, `add`, `delete` |
| `tiles` | one tile per row: a big value over a label | `label`, `value`, `note`, `tone`, `group`, `limit`, `link`, `icon`, `readonly` |
| `bars` | one bar per row: a label and a length | `label`, `value`, `tone`, `limit`, `readonly` |
| `line` | one line per field, across the rows in order | `label`, `value`, `fields`, `limit`, `readonly` |

- `fields:` **picks** among the fields the rows have, and names the **other fields to show**, in order: a table's columns, a list row's quieter extras, a line chart's lines, a card's questions. (It may also name a question asked for each row, below.) (A data block's own `fields`, section 7, **declares** them: each key, its label and their order.) Without `fields:` a table shows every field, a list shows every field that plays no role, and a line draws the `value`.
- A table shows the fields its data block declares, or else the keys of the first row, leaving out a field that holds child rows ("Rows that open", below). A list's extras, without `fields:`, never include the `id` field, the `group` field or the `parent` field.
- `label:` falls back to the first field only when the query gives no `label:` at all. A `label:` that names a field no row carries draws no label (the linter warns).
- `group:` names a field; rows that share its value are drawn together under that value, in the order the values first appear, with a count.
- `limit:` is a positive whole number, or a positive whole number of days such as `7 days` (anything else is ignored and reported; the linter reports an error). A number draws only the first rows, that many, and it is applied before grouping and before anything the reader filters. For kept entries those are the newest. A number of days keeps the entries of a span instead ("A span of days, and summaries", below).
- `from:` naming a single question makes that question the value.
- With `fields:` on kept entries, an entry that answers none of the named questions is not shown.
- `parent:` names the field that holds the `id` of the row this row sits under. `table`, `list` and `cards` read it: a view whose rows carry it is drawn nested, each row under its parent, opened and closed by the reader ("Rows that open", below). The default field is `parent`, so rows with `id` and `parent` fields nest with no key at all. A row whose parent is not among the rows is drawn at the top. A row that is its own ancestor (a cycle) is drawn once, at the top. When two rows share an `id`, the first is used. `limit` counts top-level rows; `group` is not drawn on a nested view. Rows that hold child rows (section 7) nest by the same rule, with no key.
- A `tone` of `good`, `warn` or `bad` colours the row's badge, or its value when it has no badge; a tile; a bar. Anything else is plain. A table's `tone` colours its badge column; a table with no badge column ignores `tone`. Tone is always also said in words to a screen reader.
- A `badge` that is a list is drawn as several pills.
- **Tiles with no value are pills.** When no row has a value, there is no big figure to draw, and each tile is a short pill holding its label: a strip of them reads as a status line.
- Every view also works on kept entries (`from:` an activity): each kept entry is a row, its questions are the fields, and its date is the field `date`. Over a data block, `cards` draws one card per row and reads the roles as every other view does: the `label` is its title (and where the row's `link` leads), the `note` the line under it, the `badge` pills, the `value` its figure, the `tone` its colour, the `icon` its picture, and every field that plays no role is a line under it, named by its label, as on a kept entry's card (`fields:` picks them and their order; the `id` and group fields are never lines). `group:` draws the cards under group headings. Over kept entries a card is titled by its date and its lines are the questions: of the roles, kept-entry cards draw `link` and `icon` and no other, and the view takes `fields`, `limit` and `group`. By design, `label`, `value`, `note`, `badge` and `tone` are not used on cards over kept entries (a card's title is its date and its lines are the questions, so there is no place for a value or a badge); the linter warns, and `list` and `table` draw them.
- **A question asked for each pick** (`each:`, section 5) is one field per pick, labelled "<title> · <pick's words>", in the source's order, for the picks its rows hold. That one rule covers a card's lines, a kept entry's card, a table's columns, a list's extras, a `line` view's lines and a summary's rows (below). `fields: tool-where` names all of those fields at once. A pair whose pick the source does not hold in the same record is not shown. A follow-up named alone in `from:` gives one row per pick and value; the format has not yet said what that row holds (its label and its value), so it waits for a booklet that needs it (section 13). **The reference renderer does not do this yet:** for a follow-up named alone in `from:`, `table`, `list` and `cards` give one row per entry, with one field per pick, and `tiles`, `bars` and `line` draw only a line saying the view does not draw it yet.
- **An answer whose shape is not its kind's** (section 8) is left out of its row.
- **A question asked for each row** (`each:` over a data block, section 5, "A question asked for each row") is drawn in the row's open part. Naming its id in a query's `fields:` draws it in that column (a table's column, a list's extra, a card's line) instead. A name in `fields:` that is a question's id is the question, and a question is asked only of rows that carry a field with its id (of every row when none does).
- `readonly` makes what a view draws read-only. Written bare (`readonly` alone on its line, or `readonly:` with nothing after it), every field the view draws is read-only. Written `readonly: title, due`, just those fields are. Every view reads it, as the three that nest read `parent:`, and it is off by default. It lives on the query and not in the data, so two views of the same rows can differ: a table whose fields can be edited and a roundup beside it that cannot. It changes nothing in the file.
- `add` and `delete` offer the reader a row to add and a row to remove (section 5, "Adding a row" and "Removing a row"). Each is written bare: `add` alone on its line, or `add:` with nothing after it, like a bare `readonly`; anything written after the key is ignored and reported, and the linter reports an error. `table`, `cards` and `list` read them, the three views that draw rows that open; on `tiles`, `bars` and `line` they do nothing, and the linter warns. `add` draws an **Add a row** button under the view and **Add under this row** inside a row that opens; `delete` draws **Remove** on each row. A bare `readonly` locks both, as it locks every field the view draws; `readonly: a, b`, a list of fields, does not. Like an edited field, both need the query's activity to keep entries (`repeat`); in any other activity, and in `repeat daily`, they are not drawn, and the linter warns. They are off by default and live on the query, so two views of the same rows can differ. Over kept entries they do nothing (the linter warns): they act on the rows of a data block. The data is changed by whatever applies the entries they keep, never by the view.
- Values are plain text: nothing in a data block is read as Markdown or HTML. A line break and a blank line in a value are kept, so a long text is drawn in its paragraphs.
- A query that sets a key its view does not read is not an error; the linter says so.

```booklet query
from: by-bucket
as: bars
label: bucket
value: count
```

```booklet query
from: sleep-log
as: line
fields: hours
```

- **Bars.** Each row is one bar: its label names it and its value is its length. Bars are drawn across the page, one under another, in row order, and always start at zero.
- **Line.** The rows, in order, are the points from left to right, and the label is written along the bottom. `fields:` names one or more number fields, each drawn as its own line and named by its field label; without it the value is drawn.
- A value that is not a number draws nothing: no bar, and a gap in a line.
- A chart always offers the same numbers as a table, so nothing is shown only as a picture.
- On kept entries a `number` or `scale` question is a number field, and the label is the entry's date. A reader's own answers over time are a line.
- A renderer chooses the scale, the ticks and the size, and fits the chart to the space it has, including inside a row.

**Sorting and filtering are the reader's.** A renderer may let the reader sort and filter the rows of any view on screen, and should offer the same control on every view. A renderer may offer it only on longer views, and a line chart keeps its order. It is never put in the file, and a file never states it: a page always opens in the order its rows were written. A renderer may remember which rows the reader opened, and a sort and a filter, for the visit or on the device; the reference renderer remembers them for the visit.

A query that names a data block in another module, or an `as:` that is not one of the six views, is not drawn, and is reported, like any other query that cannot be drawn. A query key this section does not list is ignored, and a renderer reports it; the linter reports an error.

**Design rules for views.** These bind anyone extending the format.

1. A view is a way to draw rows. It reads the shared roles and takes no key of its own.
2. A new role must mean the same thing in every view that draws it, and two real pages must need it.
3. A look that styling, density, or the shaping of rows by whatever wrote the file can give is never a new view or key.
4. A reader may open, close, sort and filter what is on screen, and none of it is ever put in the file. Anything that changes the file or sends something elsewhere is not a view's business. A view may offer the reader an act (`edit`, `add`, `delete`); the act is kept as an entry (section 5), and what changes the data is whatever applies the entry.

### Rows that open

`table`, `list` and `cards` can nest their rows, and any row of one of them can open in place. The nested `list` of `parent:` is made general, with one rule for what an open row shows. A table nests as an indented tree in the same columns; cards nest as cards inside an opened card.

**Where children come from.** There are two ways, and they draw the same tree:

- **Flat rows.** A row sits under the row whose `id` its `parent` field names (`parent:`, above). `parent` is read among the rows of the data block itself; a `parent` field of a child row is an ordinary field.
- **Child rows.** A field of a row that holds a list of rows, or one row, makes those rows the row's children (section 7, "Data: rows a generator wrote"), to any depth.

Both may be used in one data block. The roles read the field of the same name at every depth, and a query's role keys (`label: title`) apply at every depth. A generator that wants one column to mean the same thing at every level gives that field the same name at every level.

**What a row's line shows** is what a row of that view shows without children: the roles and the fields the query's `fields:` names (a table's columns, a list's extras, a card's lines). A field that holds child rows is never a column or a line. A table's first column is its first field.

**What opens.** A row opens when it has more to show than its line. What it shows, in this order:

1. **The rest of the row:** every field that plays no role, is not among the line's fields, is not `id` or the `parent` field, and does not hold child rows, each under its label. A value that is text keeps its line breaks and its paragraphs and stays plain text.
2. **The questions asked of this row** (section 5, "A question asked for each row"), except those the query placed in a column.
3. **Its children,** drawn by the same view with the same roles. Children by `parent:` come first, with no heading. Then each field that holds child rows, in the order the row writes its fields, is a group headed by that field's label (section 7).

A row with nothing more to show does not open. With no `fields:`, a table and a list still show every plain field on the line, as above, so a row opens only for its children and its questions.

```booklet query
from: plots
as: table
fields: title, kind, stage, open, due
```

This draws a table of five columns, led by the title. A plot row opens to its other fields (a text called "What it is", say), then the questions asked of it, then its jobs as indented rows in the same five columns, and each job opens the same way.

**The rules the reader's control already follows hold for every nested view:**

- A filter keeps each match with its ancestors and opens them while it is on.
- Sorting reorders the rows within each set of siblings, and the shape of the tree stays.
- `limit:` counts top-level rows. `group:` is not drawn on a nested view, and the linter warns.
- Opening and shutting a row is the reader's. A renderer keeps which rows are open through a sort, a filter and a refresh of the data (section 7, "Rows from a file"), and never puts it in the file. A renderer may offer Open all and Close all on a nested view.
- A row that opens can be opened and shut from the keyboard and is named for a screen reader as a control that is open or shut.
- A renderer should draw a row's open part when the row opens, and not before.
- `tiles`, `bars` and `line` draw the top-level rows only, one figure for each; a source with child rows is not an error there.

### A span of days, and summaries

Two additions to a query over kept entries. They are the one place Booklet computes anything from rows, and they are for kept entries only (see "Why a reader computes these", below).

- **On a data block, or on a question whose activity keeps no entries,** a span of days and a summary are ignored and reported (the linter warns).

**A span of days.** `limit: 7` stays the newest 7 entries. `limit: 7 days` is the entries of the past 7 days: today and the 6 dates before it. The span rolls with today; it is not a calendar week. `limit: 1 day` is today's entries. It works on every view, with or without a summary: a table of this week, a line of the last 30 days.

- A day is defined once, in section 8.
- An entry whose `ts` will not parse, or is in the future, is in no span. It is kept as written.
- The span is worked out when the page is drawn, and nothing about it is saved.

**Summaries.** `summary: on` turns the kept entries into summary rows, which every view draws as it draws any rows. Any other value (`summary: yes`) is ignored and reported; the linter reports an error. A query that names an activity gets one row for the entries' dates, then one row per question, in the activity's order. Each row carries its statistics as named fields:

| field | what it holds | rows that have it |
| --- | --- | --- |
| `label` | the question's title (for dates, "Days logged") | every row |
| `count` | how many answered (for dates, how many entries) | every row |
| `days` | how many different days | dates |
| `average` | the mean, over entries | number, scale |
| `lowest`, `highest` | the least and the most | number, scale |
| `total` | the sum | number, scale |
| `most` | the option picked most | choice, multi, grid-select |

The roles `value` and `note` take a default by kind, so a query needs to name nothing:

| row | `value` | `note` |
| --- | --- | --- |
| dates | `days` | "5 entries" |
| number or scale | `average` | "lowest 1 · highest 4" |
| choice or multi | `most` | "Rough 1 · Mixed 1 · Good 3" |
| a `grid-select` widget | `most` | "Anxiety / stress 4 · Sadness 2" |
| any other kind | `count` | "answered" |

A query points the roles elsewhere with the keys it already has: `value: total` for a tracker of minutes, `value: count`, `note: highest`. A table shows every field, one column each, so a chart always has the same numbers in a table. A matrix gives one row per item, each summarised like a scale. A `grid-select` is summarised like a `multi`: each item's count and the item picked most, the reader's own words counted by their words. An `svg-regions` widget has no summary rule of its own, so it is summarised like any other kind: its row is its `count`, noted "answered". A question asked for each pick (`each:`, above) gives one row per pick, summarised by its own kind. A query with no `as:` draws a summary as a table.

**One question, one distribution.** A query that names a single question gets that question's distribution instead: one row per value, its `value` the count. A choice, a multi, a grid-select or a scale gives its listed options, items or anchors in list order, with zeros; any other kind gives its values in the order they first appear. A question asked for each pick gives one row per pick and value, as it does with no summary (above). This is what `bars` draws well.

```booklet query
from: evening
limit: 7 days
summary: on
as: tiles
```

This draws four tiles: **Days logged 5** (5 entries); **How did today feel? Good** (Rough 1 · Mixed 1 · Good 3); **Energy 2.6** (lowest 1 · highest 4); **Anything else? 4** (answered).

```booklet query
from: feel
limit: 7 days
summary: on
as: bars
```

This draws three bars, in list order: Rough 1, Mixed 1, Good 3.

**The rules a second reader needs.**

- **The order.** `from:` picks the entries; `limit:` keeps the newest N, or the past N days; `summary: on` summarises every entry kept; `fields:` picks which rows appear (the questions, and `date` for the dates row); the view draws them. Without `summary`, `fields:` keeps its present meaning.
- **Counting.** Averages, lowest, highest and totals are over entries, so with `repeat` a day with three entries counts three times; `days` says how many days. A multi answered with an empty list is not answered. With no answers there is no value and no note.
- **Options.** Rows and notes go in list order. The reader's own options (`open`, section 5) come after, in the order first seen, matched as section 5 matches them (ignoring case and spaces). A tie for `most` goes to the earlier in that order. A distribution shows an option picked zero times; a note leaves it out.
- **Numbers and words.** An average is rounded to one decimal, half away from zero, and a whole number has no decimal ("3", not "3.0"). Numbers are drawn in the renderer's locale ("2,6" in French). A scale's lowest and highest are its anchor numbers. A title is drawn as inline Markdown, as on a kept entry. The renderer's own words ("Days logged", "entries", "lowest", "highest", "answered" and the table's column names) are in the renderer's language (section 9), like its other words.
- **Nothing in the span.** The query's `empty:` shows.
- **What a summary ignores and reports.** `group:` (summary rows have nothing to group by; the linter warns).
- **Nothing is saved.** A summary is drawn, never written.

**Why a reader computes these.** Kept entries have no writer upstream that has already counted them, as a data block has (section 7), and statistics saved into the file would be wrong by tomorrow, so the reader works them out when it draws the page.

**The reference renderer** draws a span of days on every view. It does not draw summaries yet (section 13): a query with `summary: on` shows a line saying so in place of the view, never the plain entries as if the key were not there.

---

## 7. Widgets and other data

**A widget is data, never code**. Its data is a fenced block named `booklet widget`, with a block id after it, and it is placed and operated through a `widget` line:

````markdown
> [!widget|body] Which muscles did you stretch?
> ![[#^body-map]]

```booklet widget
{ "engine": "svg-regions",
  "figures": [ { "id": "front", "svg": "<svg …>", "regions": ["head", "chest"] } ],
  "regions": [ { "id": "chest", "label": "Chest" } ] }
```
^body-map
````

- The fence holds JSON, as a data block's does. The widget's title is the title on the widget line, not a key in the data.
- `engine` names what draws it: `svg-regions` or `grid-select`. An engine a renderer does not have is shown as a notice, and the linter reports an error for one that does not exist. Labels are plain strings, because the file has one language.
- Settings on the widget line: `readonly` (shown, not operated) and `describe` (followed by what each part says about itself). Both engines honour both. A `grid-select` shows its items as plain words and `describe` adds each cell's `note`; an `svg-regions` shows its figure, with its regions named beneath it and nothing to point at or answer, and `describe` adds each region's `note`. Neither setting stores anything. `earlier:<n>` says how many of the reader's earlier words an `svg-regions` widget offers at each place (section 5, "Words the reader wrote before"); a `grid-select` offers none, so on one it does nothing. `each:<id>` asks the widget once for each pick of another question (section 5).
- **An `svg-regions` figure** marks each region the reader can tap as a shape with `class="rg"` and a `data-r` attribute naming the region id. Every other shape in the figure is drawn as a plain outline, and the renderer styles both; a figure needs no styling of its own.
- **Where it renders:** Booklet draws the widget. In Obsidian, the Booklet plugin (section 10, released, in Obsidian's community directory) draws widgets in its Booklet view; its own repository lists what it draws so far. Obsidian without the plugin shows the data block inside the embed frame, which is long but harmless. GitHub shows the embed line as text and the fence as code.
- Every `svg` string is sanitized before drawing.
- **Colours are colour names.** A colour in widget data is a **colour name**: `warm`, `green`, `amber`, `slate`, `teal`, `blue` or `purple`, exactly as written; anything else is no colour, and the linter reports it. The renderer draws the name in the active theme's colours, so a widget looks right in every theme. `green`, `amber` and `warm` are the colours the three tones `good`, `warn` and `bad` use (section 6); `slate`, `teal`, `blue` and `purple` have no tone. "Tone" means `good`, `warn` or `bad` and nothing else.

**What each engine reads.** The keys of a widget's data, and nothing else is read.

`svg-regions`: a figure with tappable regions, and words to say what it is like there. What it records is a list, one `{ "id": region, "s": [word ids, or the reader's own words] }` for each region the reader marked.

| key | what it holds |
| --- | --- |
| `figures` | the drawings: each `{ "id", "label", "svg", "regions": [region ids] }`; with more than one, a switch between them |
| `regions` | each tappable region: `{ "id", "label", "note" }`; `note` is shown with `describe` |
| `senses` | groups of words to say what it is like: `{ "id", "label", "words": [ { "id", "label" } ] }` |
| `chips` | region ids offered as buttons beside the figure |
| `copy` | the words the widget says: `h`, `p`, `stance`, `invite`, `pick`, `clear`, `none`, `sideLbl` |

A word the reader writes is offered again later (section 5). A typed word is one of the widget's words when the two match in lower case, with ’ ‘ \` and ´ read as ', — and – read as -, every run of white space read as one space, and white space at either end taken off.

`grid-select`: a grid of cells, each holding items to press and a field for a word of the reader's own. What it records is a list of item ids, and `x|cell|word` for a word of their own.

| key | what it holds |
| --- | --- |
| `cells` | the grid's cells: `{ "id", "label", "note", "color" }`; `color` is a colour name; `note` is shown with `describe` |
| `axes` | the four edge labels: `{ "top", "left", "right", "bottom" }` |
| `items` | what can be pressed: `{ "id", "cell": a cell id, "label" }` |
| `copy` | the words the widget says: `h`, `p`, `stance`, `invite` |

**Data blocks live inside their module's fence, in the module's own data section at the end (`> [!data|module-id]`), or in the shared data section (`> [!data] Data`) (section 3).** The renderer finds fences by their language word and block id, never by a heading.

### Data: rows a generator wrote

A report or a dashboard page carries its numbers as a data block: a fenced block named `booklet data`, with a block id on the line after it.

````markdown
```booklet data
{ "fields": { "title": "Item", "due": "Due", "why": "Why it is here" },
  "rows": [
    { "title": "Renew the licence", "due": "2026-10-08", "why": "due in 5 days" },
    { "title": "Send the report",   "due": "2026-10-03", "why": "due today" } ] }
```
^short-list
````

- The fence holds JSON: an object with `rows` (a list of objects) and, optionally, `fields`, or just the list of rows. `fields` **declares** the block's fields: each key, its label, and their order (it is also the default order). A query's `fields:` (section 6) **picks** among them. A declared key may name a field at any depth of nested rows (below).
- A value is a string, a number, `true`, `false` or nothing. A list of those is shown comma-separated. A value may also be **a list of objects, or one object: those are the row's child rows**, and nest to any depth (section 6, "Rows that open"). Nothing else is a value: a list inside a list, or a list that mixes objects with plain values, makes the block unreadable.
- **A field's label is a string, or an object** with `label` and, optionally, `edit` and `options`:

  ```json
  { "idFormat": "j-{field:title}-{time}",
    "fields": { "title": { "label": "Name", "edit": "text" },
                "stage": { "label": "Stage", "edit": "choice", "options": ["planning", "growing", "done"] },
                "due":   { "label": "Due", "edit": "date" },
                "kind":  "Kind" },
    "rows": [ { "id": "j-prune", "title": "Prune the apple trees", "stage": "growing", "due": "2026-11-20", "kind": "Job" } ] }
  ```

  | `edit` | the reader changes the value in | `options` |
  | --- | --- | --- |
  | `text` | a one-line box | not used |
  | `long` | a larger box | not used |
  | `number` | a box that takes a number | not used |
  | `date` | a date box (`YYYY-MM-DD`) | not used |
  | `choice` | a list of the options | the words to pick from, required |

  A field with a string for a label, or an object with no `edit`, is read-only. `edit` marks a field the reader may change in place (section 5, "Editing a field in place"); it adds nothing to a query, and a query's `readonly` (section 6) can lock it in one view.
- It lives where a widget's data lives: inside its module's fence (and is that module's), or in the data section at the end (shared by every module).
- Its id may not also be the id of an activity or a question in the same module, because a query reads by id and could not tell them apart.
- **What the reader may change.** A reader changes a data block only where the booklet says so: a field marked `edit` (changed in place), a query with `add` (a new row), a query with `delete` (a removed row). A data block that marks nothing is read-only, and there is no mark on the block itself: what a reader may change is decided where it is drawn, by `edit` on a field and by `readonly` on a query. This holds for a block in its fence and for one read from a file alike. The block is not the reader's record. The record is the entries (section 8), which stay: each change is kept there first, and the data is changed afterwards, by whatever applies the entry (section 5). A renderer that saves the booklet writes a data block back exactly as it found it, unless it is applying one of the reader's acts to it. **Controls only where the block can be written:** a reader draws no Add, no Remove and no in-place edit on a data block it cannot write (a block it cannot reach, such as one inside a callout or a comment, or a file outside the folder it holds), and says so in words ("This data cannot be changed from here.") where it would otherwise say the data cannot be read.
- Nothing is computed from it. Whatever wrote the file has already ordered, counted and filtered the rows; a renderer draws them. Draw them with a `booklet query` (section 6). The one exception is a summary of kept entries (`summary: on`, section 6), which is for kept entries only and never for a data block.
- **A row's `id`** names it where something has to be said about one row: a row's place in a tree (`parent:`), and a question asked for each row (section 5). It is unique among the rows of a block, at every depth; when two share one, the first is used. **Ids are compared as text:** a row's `id` may be written as a number or as a string, and 5 and "5" are the same id wherever ids are compared: the `pick` of an in-place edit or of a question asked for each row (section 5), the `pick` and `under` of an added or removed row, a clash, the count of `{n}`. A pick is stored as the id is written, and matched as text.

### The id of a new row

A data block can say how the id of a row the reader adds is made, with two optional keys beside `fields`, in the fence or, for a block that names a file ("Rows from a file", below), in the file's object. The fence's value wins, as it does for `fields`. A file whose found value is a plain list can hold them only in the fence.

````markdown
```booklet query
from: plots
as: table
fields: title, stage
add
delete
```
````

With the data block of the example in "Data: rows a generator wrote", above (its `idFormat` is `j-{field:title}-{time}`), the two acts the reader can keep are an Add and a Remove:

```json
{"$add":[{"in":"plots","pick":"j-weed-the-beds-20261108104200","row":{"title":"Weed the beds","stage":"planning"}}],"ts":"2026-11-08T10:42:00Z"}
{"$delete":[{"in":"plots","pick":"j-prune","was":{"id":"j-prune","title":"Prune the apple trees","stage":"growing","due":"2026-11-20","kind":"Job"}}],"ts":"2026-11-08T10:43:10Z"}
```

- **`idFormat`** is a string of literal text and parts in braces: `"ID-{field:title}-{uuid}-{time}"`. `{{` and `}}` are a literal brace. The parts, in any order:

  | part | makes |
  | --- | --- |
  | `{n}` | the next whole number |
  | `{n:3}` | the next whole number, zero-padded to 3 digits (any width from 1 to 9) |
  | `{time}` | UTC time, `YYYYMMDDhhmmss` |
  | `{date}` | UTC date, `YYYYMMDD` |
  | `{epoch}` | seconds since 1970, as one or more digits (no padding) |
  | `{uuid}` | a random version-4 UUID, in lowercase, written 8-4-4-4-12 with hyphens |
  | `{field:NAME}` | the slug of the new row's value in the field NAME |
  | `{parent}` | the parent row's id; empty for a top row |

- **The slug** of a value is made so: the value is lowercased, normalised to its decomposed form (NFD) and stripped of its combining marks, which drops accents ("Café" is `cafe`, "Crème brûlée" is `creme-brulee`; the same rule section 3 gives for a tab's id); then every run of characters other than a to z and 0 to 9 becomes one hyphen, and the hyphens at either end are dropped. A letter that has no accent form is such a character too ("Straße" is `stra-e`). A value with no a to z or 0 to 9 at all (日本語, an emoji) has an empty slug. A slug that is empty refuses the add: "Give it a name first." (the field's label in place of "name") when the box was empty, and "'<label>' has no letters or digits an id can use. Type an id, or use another part." when it was not.
- **`{n}` counts** over every id in the block, at every depth, and over the ids of that block's adds still waiting (those with that block as their `in` that a later `$delete` of the same pick does not follow, section 5); another block's rows and waiting adds are never counted, and never clash. Ids are read as text. An id matches the format when the format, turned into a matcher, fits the whole id: a literal is itself; `{n}` and `{n:W}` are digits; `{time}` is 14 digits, `{date}` 8 and `{epoch}` one or more; `{uuid}` is a lowercase UUID, written 8-4-4-4-12; `{field:NAME}` and `{parent}` are any run of characters other than a line break, as long as it can be (read the way a regular expression reads `.*`, from the left). The next number is the highest number found in a matching id, plus one; with none, 1. A run of 16 digits or more is too long to count exactly and is not counted. `{n:3}` pads to 3 digits and a larger number is written in full. The count is over the whole block, never per parent: with `{parent}-{n}`, `p1-1` and `p2-2` make the next `p2-3`.
- **A number part is bounded by a constant.** The digits of `{n}` or `{n:W}` must be told from what stands beside them, so a number part may not touch a text part (`{field:…}`, `{parent}`), a part of digits (`{time}`, `{date}`, `{epoch}`, `{uuid}`) or the digit of a constant: `{parent}{n}` could be read as 1 and 2 or 12 on `p12`. A hyphen or a letter between them is enough (`{parent}-{n}`, `plot{n}`, `{n}-{time}`); the edge of the format is a bound too. A format with such a pair is not valid (below).
- **One number part at most.** A format has at most one `{n}` or `{n:W}`; with two, which would have to be the same number written twice, the format is not valid (below).
- **A deleted id may be made again.** `{n}` counts only the ids that are there, so when the row with the highest number is removed, its number is free again, and so is a typed id; the old entries stay, and the newest act on a pick wins (section 5).
- **A format that is only `{n}`** makes ids that are JSON numbers, in the rows and in `pick`; every other format makes ids that are JSON strings (`{n:3}` among them, which has zeros). A row already in the block may write its id as a number or as a string: an id is read as text, for counting and for clashes.
- **`{time}`, `{date}` and `{epoch}`** are taken at the moment the reader presses Add. If the id made already exists, the add is refused with the clash message; except that `{time}` and `{epoch}` first try the next second, up to 60 seconds on, so two adds in one second both succeed.
- **A clash** (the id made equals one in the block or one waiting) refuses the add: "A row with that id exists. Add a part to the id format that tells rows apart (a number, a time or a UUID)."
- **A format that is not valid** (a part it does not know, a `{` with no `}`, a `}` that closes nothing, a width that is not a whole number from 1 to 9, `{field:}` with no name, two number parts, a number part that touches a text part, a part of digits or a digit, or an empty format) is an error in the linter, and a view draws no Add control and one quiet line saying the id format is not valid.
- **A `{field:NAME}` needs a box.** The form asks for the fields the block marks `edit` that the query does not lock (a query's `readonly` lists the field). A `{field:NAME}` that names a field with no such box has an empty slug on every add, so every add is refused: the linter warns, and a view draws no Add control and one quiet line ("The id format uses <label>, which this table does not ask for."). A `{field:NAME}` that names a field the block does not have at all is a warning for the same reason. A format with no part that tells rows apart (only constants and `{parent}`) makes the same id for every row and is a warning; an id format that makes an empty id on an add is refused ("That id format makes an empty id here.").
- **`idPattern`** is a regular expression, written as the host's language reads one (a JavaScript `RegExp` for the reference writers), for example `"^[a-z0-9-]+$"`. It is used only when the block declares no `idFormat`: the form then has an id box. The id typed is trimmed at both ends; empty after that, or holding a line break, it is refused. It must match the whole of the pattern (a host anchors it: the pattern is read as `^(?:…)$`), read as a JavaScript `RegExp` with the `u` flag, and must not clash. With neither an `idFormat` nor an `idPattern`, the id box takes any text that is not empty after trimming and has no line break. A pattern that is not a regular expression is an error in the linter, which asks `node` when it is on the PATH (an error if `new RegExp(pattern, "u")` throws) and, when node is absent and Python's `re` refuses the pattern, warns that it could not check; a pattern beside an `idFormat` is a warning, because it is not used.
- **An id never changes** after it is made.
- **Test vectors.** The table below, and the same cases as `test/id-vectors.json` in the repository, give the id a format makes for the ids a block holds, a parent, the text in the boxes and a moment. Every case uses the moment 2026-11-08T10:42:00Z (an epoch of 1794134520) and the UUID 0b9a7c4e-5d21-4f3a-9c68-1e7d2a4b8f03. A writer that makes ids runs the file against its own maker. Ids are shown as JSON: a string in quotes, the bare `{n}` as a number.

| case | format | ids in the block | other | makes |
| --- | --- | --- | --- | --- |
| first number | `{n}` | - | - | `1` |
| next number | `{n}` | `[1, 2, 7]` | - | `8` |
| numbers and text both count | `{n}` | `[3, "4", "five"]` | - | `5` |
| numbers and text ids | `{n}` | `["3", "10", "x"]` | - | `11` |
| leading zeros count | `{n}` | `["007"]` | - | `8` |
| an empty id is not counted | `{n}` | `[""]` | - | `1` |
| a very long digit run is not counted | `{n}` | `["12345678901234567890"]` | - | `1` |
| padded | `{n:3}` | - | - | `"001"` |
| padded, an unpadded id counts | `{n:3}` | `["7"]` | - | `"008"` |
| padded, wider than the width | `{n:3}` | `["999"]` | - | `"1000"` |
| a prefix, only its own ids count | `j-{n:4}` | `["j-0007", "j-0012", "k-0099"]` | - | `"j-0013"` |
| a foreign id that fits counts | `plot-{n}` | `["plot-7", "plot-x", "7", "p-99"]` | - | `"plot-8"` |
| digits and text meet at a letter | `plot{n}` | `["plot9", "plot10"]` | - | `"plot11"` |
| the whole block counts, not one field | `{field:title}-{n}` | `["beds-1", "beds-2", "weeds-9"]` | title "Beds" | `"beds-10"` |
| a parent, counted over the whole block | `{parent}-{n}` | `["p1", "p1-1", "p2", "p2-2"]` | parent "p2" | `"p2-3"` |
| a parent, for a top row it is empty | `{parent}-{n}` | - | - | `"-1"` |
| date and number | `{date}-{n}` | `["20261108-4"]` | - | `"20261108-5"` |
| braces are literal | `{{{n}}}` | `["{4}"]` | - | `"{5}"` |
| time | `t{time}` | - | - | `"t20261108104200"` |
| date | `d{date}` | - | - | `"d20261108"` |
| epoch | `e{epoch}` | - | - | `"e1794134520"` |
| uuid | `{uuid}` | - | - | `"0b9a7c4e-5d21-4f3a-9c68-1e7d2a4b8f03"` |
| a field | `j-{field:title}` | - | title "Weed the beds" | `"j-weed-the-beds"` |
| a slug drops punctuation and keeps digits | `{field:title}` | - | title "  Hello, World!! 2nd  " | `"hello-world-2nd"` |
| a slug drops accents | `{field:title}` | - | title "Café" | `"cafe"` |
| a slug drops accents, two words | `{field:title}` | - | title "Crème brûlée" | `"creme-brulee"` |
| a letter with no accent form is a separator | `{field:title}` | - | title "Straße" | `"stra-e"` |
| an emoji is a separator | `{field:title}` | - | title "🌱 Seeds" | `"seeds"` |
| a title with no letter or digit has no slug | `j-{field:title}` | - | title "日本語" | refused: empty-slug (title) |
| an empty box has no slug | `j-{field:title}` | - | title "" | refused: empty-slug (title) |
| a clash | `j-{field:title}` | `["j-weed"]` | title "Weed" | refused: clash |
| ids are text, 5 is "5" | `{field:title}` | `[5]` | title "5" | refused: clash |
| time tries the next second | `t{time}` | `["t20261108104200"]` | - | `"t20261108104201"` |
| epoch tries the next second | `e{epoch}` | `["e1794134520", "e1794134521"]` | - | `"e1794134522"` |
| epoch, the 60th second still works | `e{epoch}` | `"e1794134520" … "e1794134579" (60 ids)` | - | `"e1794134580"` |
| epoch, no free second in 60 | `e{epoch}` | `"e1794134520" … "e1794134580" (61 ids)` | - | refused: clash |
| date has no second try | `d{date}` | `["d20261108"]` | - | refused: clash |
| an id that is empty is refused | `{parent}` | - | - | refused: empty-id |
| an unknown part | `a-{colour}` | - | - | refused: invalid-format |
| two number parts | `{n}-{n:3}` | - | - | refused: invalid-format |
| a number next to text | `{parent}{n}` | - | - | refused: invalid-format |
| a number next to a digit | `plot1{n}` | - | - | refused: invalid-format |

### Rows from a file

A data block may take its rows from a JSON file beside the booklet, in place of its fence. The booklet says how to draw them and what the reader may change; the file holds what a generator wrote and rewrites, and what the reader's acts are applied to.

````markdown
```booklet data dashboard.json plots
```
^plots

```booklet data dashboard.json inbox.requests
{ "fields": { "title": "Request", "asked": "Asked" } }
```
^requests
````

The fence line is `booklet data`, then the file's name, then optionally a **key path**. The first block's rows are the list found at the key `plots` of `dashboard.json`. The second's are found at `inbox`, then `requests`, and its labels are declared in the booklet. Several blocks may name one file, which is read once.

- **The fence** is empty, or holds only `fields`, `idFormat` and `idPattern`. A key the fence's `fields` declares takes the fence's label over the file's, and the fence's `idFormat` and `idPattern` win over the file's ("The id of a new row", above).
- **The file name** follows the rule an image's does (section 6): letters, digits, `_`, `.`, `/` and `-`, at most 200 characters, relative to the booklet's own folder, with no part that is empty or begins with a dot (so no `..`, no `./` and no leading `/`), and ending `.json`. A name that does not follow it is not read, and the linter reports an error.
- **The key path** is object keys joined by dots, each key of letters, digits, `_` and `-`. A path only ever steps into an object's keys, never into a list (no index, no position). With none, the whole file is read.
- **What is found** is a list of rows, or an object with `rows` and optionally `fields`: what a fence holds. The rows follow the rules of this section, nested rows included.
- **Every other rule of a data block stays.** The reader changes it only where the booklet says so ("What the reader may change", above), the file as much as the fence; it is not a record; nothing is computed from it; and a renderer that saves the booklet writes the fence back exactly as it found it. Whatever changes the file keeps every other byte of it as it was.
- **When the file cannot be read** (it is missing, is not JSON, holds nothing at the path, is larger than a reader reads, or the booklet was not opened in a way that lets the reader read it, below), a view of the block draws a quiet box that names the file and says why, as an image that is not shown does (section 6). The rest of the booklet works.
- **Which booklets read a file.** A reader reads the file of a booklet only where it holds the booklet's own folder or store. The reference renderer reads it for a booklet it opened from its host's store, or from its default folder on a page that declares no store, and never for a booklet opened from a file on the reader's disk (section 12). A reader that holds the note's folder, such as the Obsidian plugin reading its vault, reads it from there (the plugin's own repository lists what it draws so far).
- **Reading it again.** A reader may read the file again when the page comes back into view. It keeps the rows the reader has opened, the sort and the filter, and the place on the page across the refresh. What the reader changed is in the entries, which a refresh never touches, and the display states say what is still waiting (section 5), so there is nothing to merge.
- **In Obsidian without the plugin,** and on GitHub, the block is an empty code block whose first line names the file.

### A theme: how the booklet would like to look

```booklet theme
base: paper
accent: "#0f3d47"
paper: "#f6f1e7"
ink: "#22201c"
font: serif
density: roomy
```

- One theme block per file, outside any module fence. It belongs to the booklet, not to a module: a module added to a booklet takes the booklet's look.
- Every line is `key: value`. Nothing else is read, and nothing in it is CSS.

| key | value | default |
| --- | --- | --- |
| `base` | `paper`, `daylight`, `night` or `contrast` | `paper`, when the block names a colour |
| `paper`, `ink`, `accent` | a hex colour, `#rgb` or `#rrggbb` | the base theme's |
| `good`, `warn`, `bad` | a hex colour: the three tones (section 6) | the base theme's |
| `font` | `default`, `serif`, `sans`, `mono` or `readable` | `default` |
| `density` | `compact`, `comfortable` or `roomy` | `comfortable` |
| `style` | `teaching` or `briefing` | `teaching` |

- `density` sizes the views (rows, tiles, tables, bars) as well as the prose: `compact` is tighter and `roomy` looser throughout.
- `style` is the booklet's look. `teaching` draws for working through: soft tiles with pictures, the reader led card by card. `briefing` draws for reading at a glance: solid tiles with icons, figures first. A style changes shapes and where colour goes, never the colours themselves, so it stays when the reader picks a theme of their own, like `font` and `density`.
- A theme block that names no `base` and no colour has no base: it leaves the colours to the reader, whatever `font`, `density` or `style` it sets.
- A renderer works every other colour out from these (soft tints, rules, the text drawn on an accent), so a theme stays coherent.
- **A colour that would be hard to read is not used.** If text on its background falls below a contrast of 4.5 to 1, the renderer keeps the base theme's colour for that pair, and the linter says which.
- A theme names a family, never a font file. A renderer may carry a family inside itself; nothing is fetched.
- **The reader has the last word on colour.** A reader who picks a theme of their own gets its colours, whatever the booklet asks for. The booklet's `font`, `density` and `style` still apply: they are the page's layout, not its colours.
- Printing is always light, and has rules of its own, below ("Printing").

### Printing

A reader may print a booklet, with the browser's print command or any other way a renderer offers. Printing reads what the reader has on screen. It writes nothing to the file or the records, sends nothing, and leaves every choice the reader made as it was. These are the rules for what goes on the paper.

**Always light.** Whatever theme the reader picked, and whatever the booklet's theme block asks for, paper is white with dark ink, in the colours of the `daylight` base, tones and tints included. The booklet's `paper`, `ink`, `accent`, `good`, `warn` and `bad` do not reach the paper. Its `font`, `density` and `style` do. The reference renderer asks the browser to print a figure or diagram in its own colours, and asks nothing of the kind for any other background.

**What is left off the paper.** Parts of the screen that only help the reader work with it:

- The bar at the top of the window: the Home button, the export button, the save status, the language buttons, the theme menu and the renderer's version.
- The tab bar, the pager at the foot of an activity (Back, Next and "Page N of M"), the pages menu of a tab and the trail of page names above a named page. A page that has a pages menu prints at the full width, without the menu's column.
- The line of tools above a page: the switch between one group at a time and all at once, the Open all switch for folds, and, when groups are taken one at a time, the progress line and its dots.
- A view's sort and filter button and the bar it opens, with its search box, its menus and its Open all, Close all and Clear buttons; the Clear button beside "Nothing matches."; and the arrow on a table heading that shows the sort.
- The button of a `copy` line, and the line that says "Copied" beside it. Nothing else of a copy line is drawn on screen either, so it leaves nothing on paper (section 6, "Copy").
- The arrow that opens and closes a fold card, the source panel and the small preview that appears over a citation mark, and the brief message that appears at the foot of the window.

Everything else prints as it is drawn on screen, including a question and what the reader typed or picked in it. Images print (section 6, "Images").

**An activity prints whole.** The screen draws one tab and one page of an activity at a time. Paper gets all of them:

- Every tab, in order, each under its name (the name only when the activity has two or more tabs), and under it every page of that tab, in the order the file writes them. A named page is headed by its title, once, at its first part, and a page under another page is printed in that order at the same level, not indented.
- The activity's own heading and its opening print once, at the top, as the screen has them, since the opening is shown above every tab and belongs to none. Pages that belong to no tab are that opening and are not printed a second time.
- When groups are taken one at a time, every group prints, one after another.
- The questions print with the reader's answers in them, and a view prints the sort and the filter the reader has set.
- The screen's own tab or page is left out of the print, so nothing prints twice.
- When the print ends, the screen is as it was: the same tab and page, the same place in the window, the same focus, the same words in every field. Nothing is drawn again. A print that never reports that it ended is closed first when the next print begins, so each print starts from the screen the reader has.
- An activity of one page and no tabs prints as the screen shows it. If the whole activity cannot be drawn for the print, the print is the screen as it is.

**Citations.** A citation mark prints as a plain number in the text's ink, with no colour or highlight. The notes print as a list headed "Notes" in the reader's language, at the end of what is printed: the foot of the page on show, or, for an activity printed whole, the foot of the activity. Each note carries the number its mark has on screen (an activity printed whole numbers its marks as the whole activity does), and holds the source's title and edition, the place in it (a page, for example) and the quote. Only the notes of the marks that are printed appear, in the order of their numbers. The note list is not drawn on screen.

**Folds.** Printing prints everything a fold hides. These open for the print and fold again afterwards, whether or not the reader has opened them: a callout folded with `-` (including a group), a hint, a solution, and every fold drawn as a card. A solution prints open whether or not the reader has answered the question, so a printed page carries its model answers. A fold the reader had open stays open, and the reader's Open all switch is not changed. The reference renderer leaves three folds as the reader has them, closed or open: the "Show the numbers" table under a chart, the fold of kept entries (`entries:folded`, section 3) and a module's "About this module" notice.

**Rows that open.** Section 6 ("Rows that open") asks a renderer to draw a row's open part when the row opens and not before. Such a renderer has to draw every open part for the paper before the page is printed, and follows these rules:

- When the print begins, every row that is closed and has more to show is opened and its open part drawn at once, without waiting for the row's own opening event, which comes too late to draw anything for the print. A row that opens shows rows of its own that may be closed, and those open as well, until none is left closed.
- When the print ends, exactly the rows the print opened close again. The rows the reader had open stay open, and the reader's remembered set of open rows, filter and sort are not touched.
- The opening event of a row the print opened is the print's, and is not the reader's. It is ignored once. Any later opening or closing of that row is the reader's: it takes the row over, so the row is no longer one the print will close. This is what keeps a print that never reports its end from swallowing the reader's next click on a row.
- If a print begins while rows from an earlier print that never ended are still open, those rows close first, so each print starts from the reader's own rows.
- A view with a filter on prints only the rows the filter keeps (a match with its ancestors), in the order the sort gives, and prints the line "N of M shown" above them, the same line the screen shows. With no filter on, the line is empty and prints nothing. When nothing matches, "Nothing matches." prints without its Clear button.

**Layout for paper.**

- Things drawn side by side on screen print one under another: the lines of a `row` (section 3, "Rows: things side by side") and the groups and cards of a view.
- A callout, a view's tile, row, group or group card, a figure, a formula, an image and a table row are not split across two pages. A table's heading row is repeated at the top of each page the table runs onto.
- A callout loses its shadow. A fold card, a view's panel and a step lose their border and background, and a group card in a view loses its border, so the page looks like the text it holds.
- A heading that stays at the top of the window while the reader scrolls (the item heading of a matrix drawn as a stack) is not fixed on paper.
- A table heading that sorts is printed bold.

**The Obsidian plugin** follows the rules for rows that open and adds no other print rule of its own. What Obsidian's own print command does with the rest of a note was not tried.

---

## 8. Records: what a reader answered

Records are JSON, written by the app, one fence per record, each parsed on its own so that one broken record costs one record. A file nobody has answered has none.

````markdown
%%
> [!records] App record — do not edit below this line

```booklet answers
{ "noticed": "How much the range changes over a fortnight", "biggest": 2, "clarity": 3 }
```

```booklet entries rd-check
{"items": [
{"ts": "2026-09-27T14:02:00Z", "biggest": 2, "noticed": "…"}
]}
```

```booklet draft rd-check
{"noticed": "the printer aga"}
```
%%
````

- `answers` holds once-answered questions (a `listen` among them, section 5), keyed by question id within the module whose records line it sits under, so no activity prefix is needed. Records sit in the records section at the end, grouped by module under `> [!records|<module>]` lines, never inside a module's fence (section 3).
- `entries <activity>` holds a `repeat` activity's kept entries, each with a `ts`, identified by timestamp. `draft <activity>` holds what is typed and not yet kept. Each names the activity by the id the file gives it, in the module whose records line it sits under.
- **Acts that change a data block** are entries too. An entry may hold `$add` or `$delete`, each a list with one pair (section 5, "Adding a row" and "Removing a row"): `{ "$add": [ { "in": the data block's id, "pick": the new row's id, "under": the parent's id, "row": the values } ], "ts": … }` and `{ "$delete": [ { "in": the data block's id, "pick": the removed row's id, "was": the whole row } ], "ts": … }`. `in` is required: it names the data block the act is for (section 5). The two keys are reserved. A `$` cannot begin a question's or an activity's id (section 4), so they cannot clash with an answer, and a data field with such a name is not supported (the linter warns). They are allowed as keys of an entry and nowhere else: not in `answers`, not in a `draft` (the linter reports an error), and an entry holds one of them and nothing else but its `ts` (the linter reports an error for any other key, and for a pair with no `in`, and for a `$delete` whose `was` has no `id` or another `id` than its `pick`; the linter warns when an `in` names no data block in the booklet). The newest act on a pick of a block wins (section 5): an `$add` followed by a `$delete` of the same `in` and `pick` is a record only. The page's Finalize never re-times or adds to an entry that holds one. A writer keeps them as written, like any record the reader did not change; an entry with a `$add` or `$delete` that does not have this shape (an `in` missing included), or whose `in` names no data block, is kept as written and not applied or drawn.
- **A day** is the calendar date of an entry's `ts` in the reader's own time zone, and "today" is the reader's date at the moment the page is drawn. `repeat daily` (section 3) keeps one entry a day by this day, and a span of days, `limit: 7 days` (section 6), is counted in these days.
- A choice is stored as the option's position from 1, a scale as the anchor's number. Words are shown by the renderer from the file's own lists. A string in a choice or multi answer is the reader's own option (`open`, section 5): it is shown as it was written.

- **An answer whose shape is not its kind's is kept as written, and its question is drawn read-only, with a notice saying so.** An answer's shape is the JSON type its kind stores (section 5's table, section 7's engines), and whether a position or an anchor is a whole number counted as the format counts it (an option's position from 1, an anchor's number from 0), never whether the question lists that value: a `scale` answer of `7` on anchors `0` to `4` has its kind's shape, and `1.5` or `-1` has not. An answer that holds nothing is no answer, never one of the wrong shape. Holding nothing goes all the way down: `null`, `false`, a string of only white space, and a list or an object whose every member holds nothing (`[]`, `[""]`, `{}`, `{"a": ""}`) hold nothing; any number, `0` included, and `true` hold something. The shapes:

  | kind | its shape |
  | --- | --- |
  | `text`, `date` | a string |
  | `lines` | a list of strings |
  | `number` | a number |
  | `scale` | an anchor's number: a whole number from 0 |
  | `choice` | a position (a whole number from 1), or a string |
  | `multi` | a list of positions and strings |
  | `matrix` | a list of anchor numbers and `null` |
  | `grid-select` widget | a list of strings |
  | `svg-regions` widget | a list of `{ "id": a string, "s": a list of strings }` |
  | `listen` | an object: `pos`, if present, a whole number from 0 (seconds); `done`, if present, `true` or `false` |
  | a question with `each:` | a list of pairs, `{ "pick": a number or a string, "a": its kind's shape }`; over a data block the pick is the row's `id` (matched as text: 5 and "5" are one id), and an in-place pair also has `was` (section 5) |

  Other keys in a pair, a region's row or a `listen` answer are kept and allowed. A `listen` answer with neither key is `{}`, which holds nothing, and so is no answer. A widget whose engine a reader does not have is not checked. This holds in `answers`, in drafts and in kept entries. No press, Finalize or save changes such an answer: it is written back as it was read. A view leaves it out of its row (section 6), and a reader says once, among the file's problems, that answers are kept as written. Such an answer comes from a hand edit, or from a reader that did not know a setting: a reader without `each:` draws an ordinary question over a list of pairs.

- **A word typed in a grid cell leaves the answer's order as the reader picked it.** A `grid-select` answer holds item ids and the reader's own `x|cell|word` in the order they were added: a word typed in a cell goes at the end, and one taken out leaves the others where they were, so the copies of a question asked for each pick of the grid (section 5) never move on screen.
- **The whole records section sits inside `%%` … `%%`**, which hides it from Obsidian's Reading view. A block a `![[…]]` embed points to is never put inside `%%`, because an embed cannot reach a block hidden that way — only data no other part of the file references belongs there, and the records section is exactly that.
- **A record the reader did not change is written back exactly as written: nothing re-sorted, nothing respaced.** That covers every answer, entry and draft the reader left alone; an answer to a question the reader does not know (a kind from a later version) or that the design no longer has; an entry or a draft for an activity the design no longer has; a record block the reader does not understand, such as `sync` or a kind a later version adds; and a block it could not parse, which is still reported (section 12). A record is dropped only when the reader changes it: an answer the reader clears, a module the reader removes. How a writer makes the reader's change and keeps the rest is under "Writing records back" below.
- **The records region** runs from the `%%` directly before the first records line (only blank lines between) to the `%%` that closes it; with no `%%` before the records line it starts at that line, and with no closing `%%` it runs to the end of the file. Only records are read inside it. Anything else there, such as a block of another kind (a `widget` or `data` block, a `> [!data]` line), prose or a line, is reported and kept as written. A writer adds a records region only to a file that has none; records found after the first region (a second region, for example from two saved booklets pasted together) are read as records, exactly as if they sat in the one region, and merge under the rule below. After the closing `%%` the file is design again: it is read as design (prose, a module, a data section) and reported once, and **it stays where it is when the booklet is saved**: a writer does not move it above the region, any more than it moves any other text it was not asked to change ("Writing records back", below). The records then sit before that design and not at the end of the file, which is allowed. The region itself is read after the rest of the file, so a records line finds a module wherever the file writes it. A `%%` … `%%` comment anywhere else is design text and stays where it is. A record block outside the region is reported and not read.
- **Blocks for one scope are read in file order, and the reader's values come last.** A later block adds what an earlier one lacks, and for a key both hold the later wins; this is the same for `answers`, `entries` (two blocks for one activity are one list) and `draft`. So a writer sets a value where it is read last, and a file with a broken block fixed by hand keeps both the old values and the new ones. A records line is read by the exact id it carries, and so is an activity named in an `entries` or `draft` block. A records line whose id names no module the file has and no bare activity is reported, and the blocks under it are kept as written and not read; adding a module with that id makes them that module's. An entry is an object with a `ts`, and a block with an entry that is not is reported and kept as written.
- `sync` (where the file is kept) is a record like any other that a reader may not understand, so a reader keeps the block as written, and nothing in this format is defined to be read from it. The reference renderer does not read it, by design.

**Writing records back.** These rules hold for any writer: the reference renderer, the Obsidian plugin (section 10), a tool. Where they say *may*, writers differ and each way is allowed; a reader reads them all the same.

- **Only what the reader changed is written.** An answer, or a field of a draft, is set, cleared or added as one member of the block that holds it; a kept entry is replaced, taken out or added as one item of its list. Every other member, item, block, records line and blank line keeps its text. A writer must not re-sort a list of entries, respace a record, or rewrite a record the change does not touch. A value the reader did not change keeps its text, so a number keeps its digits and an object its key order.
- **The body is left as it is, and so is everything after the region.** Everything before the records region comes back byte for byte, its trailing blank lines too, and so does everything after the region's closing `%%`: design written there ("The records region" above) stays after the region, as written, however much of it there is. The one exception is a file with two or more records regions and design between them (two saved booklets pasted together): a save moves all the design, the part between the regions and the part after the last, above the regions, and a reader says so. A file with no region gets one at its end; a writer puts one blank line between the body and the new region only where the body does not already end with one. Nothing in a file that the reader did not change is moved, normalised or cleared.
- **Line endings and spacing.** A writer keeps the file's line endings, writes each line it adds with the file's own, and keeps a byte order mark. A new member or entry follows its block's layout: on one line, or one to a line at the block's indent, with the separator the block already uses; a new entry may be written compact, as the reference renderer and the Obsidian plugin write one. A writer may add a blank line on either side of a block it adds, where none separates it from the lines around it. Key order carries no meaning: the keys of a block or an entry a writer adds may be in any order, and `ts` may stand anywhere in an entry (the example above puts it first; the reference renderer puts it last).
- **A new entry's `ts`** is an ISO 8601 time in UTC, to the second (`2026-09-27T14:02:00Z`) or to the millisecond (`2026-09-27T14:02:00.000Z`): the Obsidian plugin writes seconds, the reference renderer milliseconds. A writer never gives a new entry a `ts` that another entry of its activity already has: it moves a clash on to the next free second or millisecond. This is a rule for the entry a writer adds: two entries a file already holds with one `ts` are kept as written.
- **Where a change goes.** A value set goes into the last block of its scope and kind, where it is read last; a value cleared goes from every block that holds it. A new entry goes after the last entry of the activity's last `entries` block. A new block goes in its scope's group and may stand anywhere in it: the reference renderer and the Obsidian plugin put a new `answers` block at the end of the group, an activity's first `entries` block where its draft stood, and a new `draft` after the activity's last `entries` block. A group the file lacks is added: the bare activities' before the first records line, a module's at the end of the last region.
- **Two regions** (two saved booklets pasted together) are kept as written, and a writer does not join them; a change goes where the rule above puts it, in either one. Whatever stands between and after them stays between and after them.
- **A block the reader's change leaves empty.** A draft the reader's change leaves holding nothing (as "holding nothing" is defined above) is taken out; one that still holds a pair for a pick taken back holds something, and stays. An `answers` block whose last answer is cleared, and an `entries` block whose last entry is deleted, may be kept (as `{}`, or with an empty list) or taken out: the Obsidian plugin keeps an `answers` block as `{}`, and the reference renderer takes both out.
- **Questions in a `repeat` activity** are answered in its `draft` and kept in its `entries`, never in `answers`.
- **Finishing an entry again.** A `repeat daily` activity keeps one entry a day (section 3; a day as defined above): finishing it again replaces that day's first entry, which a writer may write in its place, and every copy of the old entry (its `ts` in a later block) goes with it. Finishing it again with nothing changed may be refused (the Obsidian plugin) or kept again with a new `ts` (the reference renderer).
- **A value a writer cannot show**, such as a date not written as `YYYY-MM-DD`, is kept as written until the reader changes it. A number outside its question's `min` and `max` is stored as typed. The reader's own option words may be trimmed of spaces at either end.
- **A body that ends inside an unclosed code fence.** A region added after it would be read as part of the fence, and its records would not be read back. A writer may refuse to add records to such a file and say why (the Obsidian plugin and the reference renderer do). **This meets design after the region as follows.** A file that already has a region needs none added, and because design after the region now stays where it is (above), a design after the region that ends inside a code fence that is never closed changes nothing about where the records are: they sit before the fence, and a save writes them there without moving the fence. A writer therefore has no reason to refuse such a file for that fence alone. The fence is still a problem of the file (an unclosed fence swallows the rest of the design after it), and the linter reports it as an error, as it always has. What a writer may still refuse is adding a region after a body that ends in such a fence, as above.

---

## 9. Languages

**A module is written in one language.** In a module's own file, `lang` in the front matter says which. A translation is a sibling file, `tides.es.booklet.md`, with the same `id`, the same activity and question ids, and the same number of options in every list, in the same order. Answers therefore carry across languages unchanged: position 2 is position 2.

A regional variant (`es-AR`) is its own sibling file.

**In a booklet, `lang` is about the page around the content, not the content.** It sets the language of the renderer's own words (its menus, buttons and dialogs) and its defaults, such as how a date is written and what a new booklet is called. It does not say what language a booklet's modules are in: a booklet may hold modules written in different languages, and adding a module never changes the booklet's `lang`. A reader who has chosen a language for the renderer keeps that choice, whatever a booklet says. Any well-formed tag is allowed: a lowercase language with an optional region (`en`, `es-AR`, `de`, `pt-BR`). The renderer's own words (its buttons and dialogs) come in `en`, `fr`, `es` and `es-AR` (`es-AR` → `es` → `en`); for any other language they appear in English. A file with no `lang` is read as English, and a renderer reports it. The linter requires `lang`, rejects a tag that is not well formed, and warns when the interface has no strings for the language.

---

## 10. Obsidian and GitHub: what to expect

**Obsidian: nothing here should cause a problem.** The things that would, and how they are avoided:
- `#word` anywhere becomes a tag, so no `#` appears in Booklet syntax outside headings.
- `[[…]]` is a link Obsidian may rewrite on rename. Booklet writes double brackets for Obsidian's own embeds, `![[#^id]]`, for heading links, `[[#Heading]]`, and for a link to a whole module, `[[week-2.booklet]]`. A file embed, `![[name.ext]]` (section 6), is also Obsidian's own, and Obsidian may rewrite it on rename like any other.
- `%%` hides text in Reading view, and Booklet uses it only for the record wrapper. `==text==` highlights, in Obsidian and in the Booklet renderer, so a file may use it.
- Block ids allow letters, digits and dashes only; every Booklet id follows that rule.
- The Properties editor may rewrite front matter; the front matter is flat and readers accept any form of it.
- **A checkbox click in Reading view edits the file.** See "Choice" in section 5 for the accepted trade-off.
- **Obsidian and GitHub show images their own way**, outside the rule in section 6.
- **Audio and video.** Obsidian's help lists `.flac`, `.m4a`, `.mp3`, `.ogg`, `.wav`, `.webm` and `.3gp` as audio file formats and `.mkv`, `.mov`, `.mp4`, `.ogv` and `.webm` as video (`.webm` is in both lists, and the format reads it as video, section 6), and says that it sanitizes any HTML in a note. A `listen` question (section 5) is a titled callout with its embed inside, so it is a visible box there. What Obsidian and GitHub do with each form of embed, remote addresses included, and whether either asks the network for a remote file when a note is opened, has not been measured: section 13 lists what is still to be checked, and nothing here is a claim about it.
- `---` on the first line opens front matter, which is intended; `---` directly under text makes a heading, so a break between `***` sections needs a blank line above or use `***`.
- **Two modules in one file may use the same block id or footnote id, and Obsidian and GitHub do not know about modules.** Booklet reads every reference inside its own module (section 4). Obsidian resolves `![[#^id]]` to the first block with that id in the note. Obsidian and GitHub resolve a footnote mark `[^id]` and its definition across the whole file. So when two modules use `^fig` or `[^1]`, Booklet shows each module its own, and those hosts show the first one's for both.
  - This holds for a block id or a footnote id under a module's own data section too. It does not arise in a file with one module.
  - Question, activity and menu ids never matter to a host: they are callout metadata.
  - A tool that puts modules together may rename a clashing block id or footnote id by prefixing the module's id (`fig` becomes `week-2-fig`, with every reference to it inside that module), as the reference renderer's Add a module does. An author never needs to prefix an id by hand.
  - The reference linter warns about a block id or a footnote id that two modules share.

**The Markdown the reference renderer draws.** Headings (`#` to `######`, and a line underlined with `===` or `---`), paragraphs, emphasis (`*em*`, `_em_`, `**strong**`, `__strong__`), `~~strikethrough~~`, `==highlight==`, `` `code` `` and fenced code (backticks or tildes), links (inline, reference-style, `<autolinks>`, bare web addresses, and `[[#Heading]]` to a heading in the file), images (inline and reference-style, linked and never embedded; the reference renderer draws an image from the host's declared store, or from its default folder, for a booklet opened from it, and shows any other image's alt text and address as text and fetches nothing; it does not play audio or video yet, section 6), bulleted, numbered and task lists (task boxes are drawn, not operated), tables, block quotes, thematic breaks (breaks between `***` sections inside an activity, a tab or a page, rules inside a group), footnotes (section 6), `$math$` and `$$display math$$`, `mermaid` fences, and `<!-- comments -->`, which are not drawn. A backslash escapes a punctuation mark. Raw HTML is not drawn: it shows as text.

**Obsidian: how it looks without a plugin.** A chart is a `booklet query` block, so it shows as a code block, like any query. Every Booklet line is a titled callout (a row reads top to bottom, its two marker lines showing as small callouts; a theme block shows as a short code block); a module's notice is a small quoted box at the top of the module, which is what a notice should be, and a `> [!data|module-id]` line is a titled callout above that module's blocks; questions are callouts followed by lists; figures render at their embed; widgets show their data; a query and a data block show as code blocks. **With the Booklet plugin.** A plugin for Obsidian exists, in pre-release: `booklet-obsidian`, installed as a test build with BRAT and not yet in Obsidian's plugin directory. It opens a booklet note in a Booklet view of its own (Obsidian's `TextFileView`, the way the Kanban plugin shows a normal note as a board). What the reader answers there is written into the note's records region by the rules of section 8. It does not draw everything the reference renderer draws yet: what it leaves out it marks "Not yet supported" and keeps in the note as written, and its own repository lists what it draws and what it leaves out.

**When a `$` is a price.** `$$…$$` is display math. A single `$` opens inline math only when a character that is not a space (and not another `$`) follows it, and the math ends at the next `$`, which must follow a character that is not a space and must not be followed by a digit; if that next `$` fails the test, the first `$` is an ordinary dollar sign, and so is a `$` with no such partner. `\$` is always a dollar sign. So `$x$` and `$38,500 of $60,000` come out as a formula and as two prices, but `$5 a month ($)` can turn into a formula: write a price in prose as `\$5`.

**GitHub.** Callout lines show as quotations with the `[!kind|id]` text visible; lists, task lists, footnotes, math and mermaid render; `![[#^id]]` shows as text. Nothing breaks.

---

## 11. A complete booklet

````markdown
---
booklet: "0.21"
id: example/tides
title: How tides work
lang: en
version: "0.1"
---

# How tides work

A short reading, then a check.

> [!activity|rd-tides] Why the sea rises twice a day

Most harbours on this coast see two high tides and two low tides each lunar day.[^atlas-12]
The range is the difference between them: $R = h_{high} - h_{low}$.

![[#^tide-cycle]]

> [!diff] Your guide says the tide turns every six hours
> The guide rounds it off. High water comes a little later each day.[^atlas-12]

***

## Spring and neap

Twice a month the sun and the moon pull together.

> [!activity|rd-check repeat] Check yourself

> [!choice|biggest] When do the largest tides come?
- [ ] At the quarter moons
- [x] Near the new and the full moon

> [!hint]- Hint
> Think about when the sun and the moon pull in the same direction.

> [!scale|confidence] How sure were you?

1. Guessing
2. Fairly sure
3. Certain

> [!text|noticed] What surprised you?

> [!data] Data

[^atlas-12]: *The Harbour Tide Atlas*, 2nd edition (2019), p. 12: "The tide rises and falls twice in each lunar day." Verified 2026-09-20.

```mermaid
graph LR; New --> Spring --> Quarter --> Neap --> Full
```
^tide-cycle
````

Two activities, the first in two `***` sections, one figure placed by reference, one citation, three questions, and no JSON, because nobody has answered yet. A full worked example with kept entries is [`examples/how-tides-work.booklet.md`](examples/how-tides-work.booklet.md); [`examples/mindful-check-in.booklet.md`](examples/mindful-check-in.booklet.md) is a second, showing both widget engines.

---

## 12. Conformance

A conforming reader must: read a file whose front matter declares `booklet: "0.21"` by this document (the marker read as text: `0.10` is not the number 0.1); refuse a file with no `booklet:` marker, or one that is not a `0.x` version (`1.0`, `2`, words); refuse a module opened and not closed, or closed and not opened, or whose fence overlaps another's; refuse an id used twice in one module (a menu's, a block's, a question's, an activity's; a module's fence and its own data section are one scope), and a module id used twice in one file; parse each fenced record independently and skip, count and report any it cannot read, rather than abandoning the file; keep an answer whose shape is not its kind's as written, and draw its question read-only, with a notice saying so (section 8); open a file with any other problem, ignoring the part it could not read, and say so when it opens, with a notice that gives how many things it could not read and lists them (a setting a kind does not take, an unknown kind, a query key it does not have, a block it does not define, a reference across a module boundary); and treat every string a person wrote, a booklet's name and a module's notice among them, as content, never as instruction; fetch no address a file names unasked (no remote image, no diagram image or style, no font, no remote media: a file may name where its media lives, and only the host or the reader allows, as the next paragraphs say), and draw a link to a module it does not hold without fetching anything. Opening a file therefore asks the network for nothing but the renderer's own parts, from where the renderer came, and only when a booklet needs one, with one exception, which covers every file a booklet names beside itself: a reader whose host declares a store, or a reader on a page served over http or https that declares none (which reads the default folder, `modules/` beside the renderer), may read the images of a booklet it opened from that store or folder, and the data files its data blocks name (section 7, "Rows from a file"), only where the booklet still holds that store's or folder's own text for the part the image or the data block is in (section 6), as a plain read of the store's or folder's own address plus a checked relative path (section 6; section 7 for a data file's name). That is an address the reader builds from the host's store, or from the page's own address, and a path, never an address a file spells out; a booklet opened any other way asks for no image and no data file at all. Any other file a booklet names beside itself, which a later part of the format may define (a sidecar of published results, a captions file), is read by this same exception and by no other. A reader that holds the booklet's own folder, such as the Obsidian plugin reading its vault, reads those files from that folder. (The reference renderer is a core and its parts. Its one part loaded this way today is the diagram library, `parts/mermaid.js`: the page asks for it with an ordinary GET of the file beside itself, only when a booklet has a diagram. A booklet with no diagram, no image to read from a store or the default folder and no data block that names a file makes no request at all. A build can always put every part inside one file. A link the reader follows, `#/open/<name>`, is not a file naming an address: it asks for that one booklet, by a name it checks, from the store the page's host declares or, on a page served over http or https that declares none, from `modules/` beside the renderer, and nothing is asked for until it is followed.)

**The file declares; the reader or the host allows.** A booklet may name the origins its media is hosted on (`media-from`, section 2), and that is all a file can do about the network: a declaration is not a permission. Only the host or the reader allows an origin, and nothing is requested for one unasked. A conforming reader must therefore: request no remote image and no remote media from an origin the host or the reader has not allowed, whether or not the file declares it; request nothing for a piece of media until the reader presses play on it; take no permission from a file, so that a booklet someone sent can change what the reader is asked and nothing else; count an address as on an origin only as the address is written, so that a redirect adds no origin; and show the alt text and the address as a link for any remote media it does not load, and draw an extensionless remote address written as an embed as a link. A conforming reader should, when it asks, name the origin in plain words and ask once for it. A conforming reader may keep a list of allowed origins of its own, which whoever sets the reader up may fill ahead of time and which may carry path prefixes; an origin on that list loads in any booklet, declared or not. It may also keep an allow for one booklet, or for one piece of media, apart from that list, and it keeps none of these in a booklet file. A conforming reader may open a request for the declared origins the list does not hold when a booklet is opened, and for any other origin when the reader presses media on it. The reference renderer does not do this yet: through v0.21 it loads no remote media and no remote image, whatever a file declares (section 6, section 13).

**A submit endpoint is named, never addressed.** A booklet may name an endpoint by its short name (`submit`, section 2), and that is all a file can say about where a reader's answers might go. A conforming reader that offers to send a reader's answers must take every address it sends to, and the name, owner and address it shows the reader, from a registry its host holds, never from a file; must show Submit only for a name that registry lists; and must send nothing until the reader has seen where the answers go and pressed Send. A reader that sends nothing, as the reference renderer does not, ignores the key and keeps it as written.

**Media and `listen`.** A conforming reader must also: load no media, local or remote, before the reader presses play; never clear a `done` itself, and show `done` as a box the reader can tick when it cannot play the media (section 5); and keep a `listen` answer as section 8 says. A conforming reader should start playback at `pos` when it has one. A conforming reader may offer a click-to-load player for a link to a video service, and may offer Continue (below). How and when a reader writes `pos` while media plays, and the words it asks in, are its own (section 5, "Renderer notes").

A conforming reader should open a file marked with another `0.x` version, earlier or later, by its own rules, as a reader that lags the format by design: it says nothing about the marker and reports only what it cannot read (section 2). A reader saves such a file back with the marker it came with.

A reader may also offer conveniences that this document does not define and that conformance does not test. The reference renderer has the first six of the seven below, and a conforming reader needs none:

- a library of the reader's booklets, with rename, remove, and a request that the browser keep its storage;
- a link (`#/open/<name>`) that opens a booklet from a store that the host's copy names in a `booklet-store` meta tag, or, on a page served over http or https with no such tag, from a `modules/` folder beside the renderer (so a host can serve the released file unchanged); the renderer only reads it, and sends nothing back to it;
- one at a time, which takes the groups (section 6) of the part on show (the `***` section of the page on screen; an activity or a tab with no page line is one page) one by one when it holds two or more, with the pager's own Back and Next, and Next on the last step going on to the next `***` section; a step draws its group open, its title and everything in it; what comes before the first group is drawn whole above every step, whatever it is (prose, a heading, a callout, an image, a table, a question in no group) and however long, as an activity's opening is drawn above every tab, so it is there at each step and in none of them; what comes between two groups goes with the group after it, and what follows the last group with the last; a question in no group is never a step of its own, so a part with fewer than two groups has no step view, however many questions it holds; all at once, the part on show is drawn as it stands, with nothing held in view;
- the fold switch, Open all, shown only on a screen with callouts the author folded with `-`, which opens or folds exactly those and never a question's hint or solution (the renderer folds nothing the author did not);
- a theme menu with Auto, which follows the booklet's own look if it asks for one and the device otherwise;
- "draw the title once", which leaves out an activity's first heading when it repeats the activity's title above it;
- **Continue**, which offers to take the reader to the first `listen` not done or the first question not answered that comes after her place, whichever the booklet reaches first. Her place is the furthest page she has reached, where the renderer remembers that on the device, and otherwise the last `listen` done or question answered in booklet order. Nothing before her place is offered, so a question she passed over is never offered again and Continue never holds her back; with nothing left after her place it offers nothing. Without a remembered place it is worked out from the records, so it works on every device and stores nothing new. **The reference renderer does not do this yet.**

A conforming writer must: emit front matter with the current marker, `booklet: "0.21"` (section 2); keep module ids, activity ids and question ids stable; write the whole records section inside `%%` … `%%`; write back every record it read exactly as written, nothing re-sorted and nothing respaced, unless the reader changed it, and change only what the reader changed, leaving design written after the records region where it is (section 8); write a `listen` answer back as it read it, changing `pos` only when the reader's playing moved it and `done` only as section 5 says or when the reader changed it, and writing `pos` in whole seconds; keep `media-from` and `submit` as it found them; write a `booklet data` block back exactly as it found it, except where it is applying one of the reader's acts to it (section 5), and then change only that row and keep every other byte; and never put a data block a `![[…]]` embed points to inside `%%`.

`lint-booklet.py` in this repository checks `booklet: "0.21"` files, and is the reference implementation of "is this file valid." A file with another `0.x` marker is checked as 0.21 and gets one warning ("this file says booklet: 0.9; the current format is 0.21, and it is checked as 0.21"); a file with no marker, or a marker that is not a `0.x` version, is an error.

---

## 13. What's not built yet

This is a young format, and the reference renderer does not yet do everything this document describes:

- **Editing a booklet's design in the browser.** Today, editing a file's design means a text editor, not the renderer — a deliberate, temporary scope decision so the format and the read-only renderer could be proven first.
- **All of this document in Obsidian, and a second complete implementation.** The Booklet plugin for Obsidian (`booklet-obsidian`, section 10), released and in Obsidian's community directory, is a second, independent reader and writer of booklets, and draws part of what the reference renderer draws; its own repository lists what it does not draw yet. The renderer in this repository is the only reader of all of this document so far.
- **Blocks in a callout other than a group** (section 6, "Callouts"). The reference renderer reads Booklet lines and query blocks in a group in an activity only; in a note, a tip or any other callout it draws them as text or code. The Obsidian plugin reads them in every callout.
- **Saying that words are out of bounds** (section 3). The reference renderer does not draw what stands after a module's end line, and does not report it.
- **The drafts below.** The manifest and the linter's sibling check are written down and not built.
- **Showing images to a booklet that was not opened from the host's store or the default folder** (section 6). The reference renderer reads images only from the store its host declares, or from its default folder on a page that declares none, and only for a booklet opened from it. For any other booklet (one from a file, one from the registry, or one a host handed over on a page with no store) it draws the alt text in a quiet box that says the image is not shown, with the address as text beneath. A way to give such a booklet its images, such as a folder of images picked by hand, is not built.
- **Summaries** (`summary: on`, section 6). The reference renderer reads the key and shows a line saying summaries are not yet supported in place of the view; it does not work out the rows.
- **Adding a row and removing one in a JSON file** (section 5, "Adding a row" and "Removing a row"; section 6, `add` and `delete`; section 7, "The id of a new row"). The reference renderer builds both for data written in the booklet itself, a `booklet data` fence (renderer 0.20.2): it draws Add a row, Add under this row and Remove, makes the id from the block's `idFormat`, keeps each act as an entry first and then writes it into the fence, leaving every byte outside the fence as it was, and matches a row's pairs by the id as text, as the Obsidian plugin does. The change stays on the reader's side: it is kept in the browser, "Download a copy" makes the file, and where the browser offers the File System Access API and the booklet was opened from a file through it, the reader may let the page write it back to that same file (the page asks once for each file opened in a visit, because the browser's permission is for one file). A `booklet data` fence that starts inside a closed comment (`<!-- -->` or `%% %%`), a `<pre>` block or a `$$` block is no data block for the renderer, as for the plugin: it is not drawn, and nothing is written into it. A line ends at a line feed, with or without a carriage return before it; a carriage return alone does not end one. What it does not build is the same for a block that reads a JSON file (beside the booklet, or a host's store): it draws no Add and no Remove there, only a quiet line that says why, and keeps the reader's acts for that block as entries for a host to apply; the renderer never writes a JSON file or a host's store. Where the controls would be drawn and the block is written in the booklet, they are drawn: a `table`, `cards` or `list` over the block, in a `repeat` activity that is not `repeat daily`, when a bare `readonly` does not lock the keys. It draws none on `tiles`, `bars` or `line`, on a query over kept entries, in an activity that keeps no entries or keeps one a day, or under a bare `readonly`. It leaves the `$add` and `$delete` entries out of every view over kept entries (section 6). A `$add` or `$delete` entry the data has not followed is drawn as "sent, waiting" or "removing, waiting", as the plugin draws it; one the data refuses stays visible and can be removed.
- **A follow-up named alone in `from:`** (section 6, "A question asked for each pick" as a field, and the line that gives it one row per pick and value). The reference renderer draws a question asked for each pick in its activity and in a view's fields, and for a follow-up named alone in `from:` it gives one row per entry, with one field per pick, on `table`, `list` and `cards`, and a line saying so on `tiles`, `bars` and `line`. That line stays until a real booklet needs it and this document names the row's shape (its label and its value); the renderer does not invent one.
- **A thematic break inside a `$$` display-math block** (section 3, "Pages"). Whether a `---`, `***` or `___` line alone on a line inside a `$$` block splits a page is open. The reference renderer's scanner knows fences only and reads such a line as a break; the Obsidian plugin's scanner numbers and draws it differently (its own README says so). Until this is settled, a booklet should not put such a line inside a `$$` block.
- **Audio and video** (section 6, "Audio and video"). The reference renderer does not play audio or video, local or remote, and does not read `![[name.ext]]`, for images either. Through v0.21 it never loads remote media or a remote image, whatever a file declares (section 12): what it draws in place of the media is the box that section 6 describes for an image it will not draw, with the alt text and the address.
- **`media-from`** (section 2). The reference renderer does not read the key. It keeps it as written, like any key it does not know.
- **`submit`** (section 2). The reference renderer does not read the key and sends nothing. It keeps the key as written, like any key it does not know. Only the submit build in `submit/`, which is never the published renderer, reads it.
- **The `listen` question** (section 5, "Listen"). The reference renderer does not know the kind: it draws the line as an unknown kind and keeps any answer as written. It does not count a `listen` as done, play its media or offer to resume at `pos`.
- **Continue** (section 12). The reference renderer does not offer it.
- **Publishing results.** Letting a booklet publish its results, for other tools and other booklets to read, is planned for a later version. This version has no syntax for it and reserves none.
- **Not yet measured.** These are things about Obsidian and GitHub that nobody has checked, so this document says nothing about them (section 10): what Obsidian does with `![](https://media.example.org/x.m4a)`; what it does with `![[x.mp3]]`; what it does with the address of a video service written in the image syntax; whether Obsidian asks the network for a remote file when a note is opened or an embed is written; and what GitHub shows for an audio or video embed.

None of this affects what already works: loading, reading, answering, and saving a v0.21 booklet with every question kind above but `listen`, its widgets, and its citations.

### Drafts

These are described so that nothing is lost, and they are not part of the format: no reader reads them and the linter does not check them. Each stands alone, so a later edit can lift it whole into a draft appendix.

**Draft: a manifest.** Right after the front matter, a `manifest` callout would list a booklet's parts in order, each `inline` or a link to the file that holds it:

```markdown
> [!manifest] How tides work
> - module week-1: inline
> - module week-2: [[week-2.booklet]]
> - data body-map: [[shared/widgets.booklet#^body-map]]
> - data: inline
> - records: inline
```

It would be required when anything lives in another file, and recommended always, as the table of contents an editor sees first. A linter would check it against the file and report a part it names that is missing, or a part in the file it does not name. A manifest line that names a path would settle which module a link to a whole module (section 3) means; otherwise a module's file is named by its id. A whole-note embed, `![[week-2.booklet]]`, could stand in a manifest line where the module should render inline in Obsidian. `manifest` stays a kind the format knows (section 4): it takes no settings, and the reference renderer skips it and the reference linter does not check it.

**Draft: parts in other files.** A part of a booklet, a module or a data block, could live in another file. (This is not the data file of section 7: that file holds the rows of a block whose fence stays in the booklet, and is part of the format.) Paths follow Obsidian's conventions: `[[week-2.booklet]]` (Obsidian resolves a note by name anywhere in the vault) or an ordinary Markdown link, `[Week 2](modules/week-2.booklet.md)`, relative to the booklet's own folder; a block in another file is `![[week-2.booklet#^body-map]]`. Absolute machine paths such as `~/notes/…` are outside what Obsidian (vault-relative) or a browser (no file system) can read, so they would not be supported; an unresolved link is shown as one and breaks nothing. A reference would be looked up in the module's fence, its data section, the shared data section, and then the files the manifest names. The reference renderer reads one file: a part that lives in another file is not read.

**Draft: a check of translation siblings.** A translation is a sibling file (section 9). A linter, given the siblings, would check that ids match and lists have equal length. `lint-booklet.py` has no such check, and no translation exists yet.
