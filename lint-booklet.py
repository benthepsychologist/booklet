#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Ben Armstrong
"""
Lint a booklet file against the v0.21 format in SPEC.md.

A booklet is one portable Markdown file: front matter that says `booklet: "0.21"`,
prose, Booklet lines written `> [!kind|id words] Title`, and data in fenced
blocks. A malformed file is an activity that renders wrong or not at all for
whoever was handed it, so this linter catches it before the file is shared. Its
checks mirror parseBooklet() in booklet.html, so the two agree on what is wrong.

What it checks: the front matter (`booklet: "0.21"`, one `lang:`, a one-line `description:` if there is one, `media-from:` if there is one, `submit:` if there is one), fences that are
closed, ids that are unique within their module (module ids within the file), modules that open and close, widgets that
name a data block that exists, widget JSON that parses and names an engine, no
script in a widget's SVG, numbered-list lines that would swallow a question's
title, queries and data blocks, and records that name an activity. It reports what the renderer refuses or drops (an activity or
module line with no id; a choice or multi with no options and a scale with no or repeated anchors; a records line naming no module;
records outside `%%`), what it keeps and reports (anything but a record inside the records region, an entry with no `ts`, a record
block outside the region, a `> [!` line it cannot read), and six slips that draw wrong without a word (`---` straight under text, a hint
or solution not folded or not under its question, `[x]` in a menu, a price that reads as a formula, tiles with no `value`). Format 0.18 adds
a malformed `media-from:`, a `listen` with a bad `left:`, in a `repeat` activity or holding two pieces of media, audio and video embeds (an address with no
media extension in the image syntax, one that is not `https:`, an extension that may not play everywhere, a local video with no transcript, a bare
`![[name]]` that is not beside the file), and raw HTML that plays media or frames a page. Format 0.19 adds `copy` lines (a missing or empty `of:`, an id that names nothing or cannot be
copied, a copy outside an activity or in a records section), and the dashboard text: a `booklet data` fence line that names a JSON file and a key
path (the name and path rules; given the file beside the booklet, that it exists, parses and has rows at the path), rows that
hold child rows, a field's label as an object (`edit`, `options`), `parent:` on `table` and `cards`, the `readonly` key, a
`fields:` name that is a question asked for each row, and `each:` over a data block. Any file whose
front matter has no `booklet:` marker, or one that is not a 0.x version, is rejected; another 0.x marker is a warning and the file is checked as 0.21 (nothing before v1.0 is stable). A block id or a footnote
id that two modules both use is a warning, not an error: Booklet reads each in its own module, while
Obsidian and GitHub read those two across the whole file.

Usage:  python3 lint-booklet.py [path ...]
        python3 lint-booklet.py --marker             prints the front-matter line a file should carry (booklet: "0.21") and exits 0
        python3 lint-booklet.py --help               prints this text
A tool that writes booklets should ask for the marker with --marker, not hard-code it.
Default (no arguments): every *.md file in modules/, widgets/, and
examples/ next to this script, skipping any of those directories that don't
exist and skipping readme.md (case-insensitive).
Findings print in line order, file by file, an error marked `ERROR` and a warning `warn`.
Exit 0 clean, 1 on any error. Warnings never fail the build.
"""
import difflib, html, json, math, pathlib, re, shutil, subprocess, sys, unicodedata, urllib.parse

BASE = pathlib.Path(__file__).resolve().parent

# The format this linter reads, as TEXT: `0.10` is not the number 0.1, and a version is never turned into a number
FORMAT_VERSION = "0.21"

errors, warnings = [], []
# Every finding, in the order found; main() prints each file's findings in line order. A finding's line is the one its message
# names (`line 12: ...`); one that names none is about the whole file and prints first.
findings = []
FILE_NO = 0
def _add(kind, f, m):
    at = re.match(r"line (\d+)", m)
    findings.append((FILE_NO, int(at.group(1)) if at else 0, len(findings), kind, f"{f}: {m}"))
def err(f, m):
    errors.append(f"{f}: {m}")
    _add("ERROR", f, m)
def warn(f, m):
    warnings.append(f"{f}: {m}")
    _add("warn ", f, m)


# Script in a figure's SVG: an on* event handler, a <script> element, or a
# javascript:/vbscript: URL. A reader removes all of it before drawing (SPEC.md,
# "A widget"), so this is the same guarantee caught earlier, before the file is
# shared. It is an error rather than a warning because a figure never needs
# any of it, the file would not draw as written, and warnings never fail the
# build that guards this registry. A URL is looked for the way a browser reads
# one: entities decoded, control characters and spaces ignored.
SVG_HANDLER = re.compile(r"""(?:^|[\s"'/])(on[a-z][\w:.-]*)\s*=""", re.I)
SVG_SCRIPT_TAG = re.compile(r"<script[\s/>]", re.I)
SVG_SCRIPT_URL = re.compile(r"(javascript|vbscript):", re.I)
def svg_script_in(svg):
    """What in this SVG text would run as script, in words; empty if nothing."""
    if not isinstance(svg, str):
        return []
    found = []
    handlers = sorted({m.group(1).lower() for m in SVG_HANDLER.finditer(svg)})
    if handlers:
        found.append("event handler " + ", ".join(handlers))
    if SVG_SCRIPT_TAG.search(svg):
        found.append("a <script> element")
    url = SVG_SCRIPT_URL.search(re.sub(r"[\x00-\x20]", "", html.unescape(svg)))
    if url:
        found.append(f"a {url.group(1).lower()}: URL")
    return found

# Languages. A booklet's `lang` is the language its content is written in: any well-formed tag, a lowercase
# language with an optional region (`es`, `es-AR`, `de`, `pt-BR`). The renderer's own interface has strings
# for en, es (with es-AR over it) and fr; for any other language the interface falls back to English.
LANGS = ("en", "es", "fr")
LANG_TAG = re.compile(r"^[a-z]{2,3}(-([A-Z]{2}|[0-9]{3}))?$")
# a key that looks like a language tag at all, however wrong
LANG_LIKE = re.compile(r"^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$")


def lang_problem(tag):
    """Why a language tag is not well-formed, or None."""
    if not isinstance(tag, str) or not LANG_LIKE.match(tag):
        return f"{tag!r} is not a language tag"
    if LANG_TAG.match(tag):
        return None
    return (f"{tag!r} is not spelled the way a tag is: lowercase language, "
            f"uppercase region (es-AR)")


def lang_warning(tag):
    """A warning when the interface has no strings for the tag's language, or None."""
    if tag.split("-")[0] in LANGS:
        return None
    return (f"front matter `lang: {tag}`: the renderer's interface has no strings for this language "
            f"(it has {', '.join(LANGS)}), so it will show its own words in English around this booklet")


def front_matter(text):
    if not text.startswith("---\n"):
        return None, text
    end = text.find("\n---", 3)
    if end < 0:
        return None, text
    fm = {}
    for line in text[4:end].split("\n"):
        m = re.match(r'^([A-Za-z_][\w-]*):\s*["\']?(.*?)["\']?\s*$', line)
        if m:
            fm[m.group(1)] = m.group(2)
    return fm, text[end + 4:]


# A v0.21 booklet is Markdown: front matter, prose, and Booklet lines
# written `> [!kind|id words] Title`, with data in fenced blocks. These checks
# mirror parseBooklet() in booklet.html, so the linter and the page agree on what is
# wrong with a file. See SPEC.md for the format.
CALLOUT_LINE = re.compile(r'^>[ \t]?\[!([A-Za-z0-9][A-Za-z0-9-]*)(?:\|([^\]]*))?\]([+-]?)[ \t]*([^\n\r\u2028\u2029]*)$')
# the old way to close a row (before 0.13), which a reader does not read: a row closes with `> [!row|end]`
OLD_ROW_END = re.compile(r'^>[ \t]?\[!row[ \t]+end\]', re.I)
ID_PATTERN = re.compile(r'^[A-Za-z0-9][A-Za-z0-9-]*$')
# What each kind of booklet line takes after its id: a flag is a bare word, `key:` a setting written key:value.
# The same table is KIND_SETTINGS in booklet.html and in SPEC.md section 4 (test/guard.test.js pins the three
# together). A kind in this table is a kind the format defines; any other kind with an id or settings is unknown.
KIND_SETTINGS = {
    "module": ("end", "icon:"), "activity": ("repeat", "daily", "hidden", "icon:", "status:", "tab:", "entries:"), "row": ("end",), "text": ("long", "each:"),
    "lines": ("each:", "earlier:"), "scale": ("each:",), "matrix": ("each:",), "date": ("each:",), "menu": (), "hint": (), "solution": (),
    "data": (), "records": (), "manifest": (), "notice": (), "group": (), "diff": (), "law": (), "opinion": (), "tab": (),
    "page": ("icon:", "parent:"),
    "choice": ("open", "menu:", "each:", "earlier:"), "multi": ("open", "menu:", "each:", "earlier:"),
    "number": ("min:", "max:", "step:", "each:"), "widget": ("readonly", "describe", "each:", "earlier:"),
    "listen": ("left:",),
    "copy": ("of:",),
}
NUMBER_SETTINGS = ("min", "max", "step")
# THE KEPT-ENTRIES FOLD'S MARK (format 0.17; SPEC.md section 3, "Kept entries, folded"): `entries:folded` on an activity line says
# the activity's kept-entries list starts folded. The name and the one value are fixed; the renderer's KIND_SETTINGS and entriesBad check,
# SPEC.md's "Kept entries, folded" paragraph and table, this constant and the `entries:` cell of KIND_SETTINGS name them.
FOLD_KEY, FOLD_VALUE = "entries", "folded"
# `earlier:`'s value: a whole number in digits only (SPEC.md section 4); booklet.html's EARLIER_VALUE is the same, and
# test/guard.test.js pins the two
EARLIER_VALUE = r"[0-9]+"
# `left:`'s value on a `listen` line: a whole number of seconds in digits only (SPEC.md sections 4 and 5, "Listen")
LEFT_VALUE = r"[0-9]+"
# the kinds a question asked for each pick (`each:`, SPEC.md section 5) can be asked of
EACH_SOURCES = ("choice", "multi", "widget")
# the kinds that take no id: their words are settings only
NO_ID_KINDS = ("row", "notice", "manifest", "hint", "solution", "group", "diff", "law", "opinion")
# Booklet's icon set: the names in art/icons/ (Lucide 1.48). GENERATED: `node test/art-sprite.js --write booklet.html` rewrites
# the list between the markers, and `--check` fails if it has drifted. An `icon:` setting or an `icon` role value outside it is reported.
# icons:start
ICON_NAMES = frozenset((
    "activity", "anchor", "archive", "arrow-left", "arrow-right", "award", "badge-check", "bed", "book", "book-open",
    "bookmark", "box", "brain", "briefcase", "bug", "calendar", "calendar-clock", "camera", "chart-column",
    "chart-line", "chart-pie", "check", "chevron-down", "chevron-left", "chevron-right", "chevron-up", "circle",
    "circle-alert", "circle-check", "circle-dashed", "circle-dot", "circle-help", "clipboard-list", "clock", "cloud",
    "code", "coffee", "cog", "coins", "compass", "contrast", "database", "download", "droplet", "ear", "ellipsis",
    "external-link", "eye", "feather", "fence", "file-text", "flag", "flame", "flask-conical", "folder",
    "folder-open", "footprints", "gauge", "gavel", "gift", "git-compare", "glasses", "globe", "graduation-cap",
    "hammer", "hand", "hand-heart", "handshake", "hash", "heart", "hourglass", "house", "image", "inbox", "info",
    "key", "landmark", "layers", "layout-grid", "leaf", "life-buoy", "lightbulb", "link", "list", "list-checks",
    "list-ordered", "list-tree", "lock", "mail", "map", "map-pin", "menu", "message-circle", "messages-square", "mic",
    "microscope", "milestone", "minus", "moon", "mountain", "music", "notebook", "notebook-pen", "octagon-alert",
    "package", "package-plus", "palette", "pause", "pen-line", "pencil", "phone", "piggy-bank", "play", "plus",
    "puzzle", "quote", "refresh-cw", "repeat", "rocket", "rotate-ccw", "route", "ruler", "scale", "scissors",
    "search", "send", "settings", "shapes", "shield", "ship-wheel", "shuffle", "signpost", "sliders-horizontal",
    "smile", "sparkles", "sprout", "square-check", "star", "stethoscope", "sticky-note", "sun", "sunrise", "table",
    "target", "telescope", "tent", "thumbs-up", "timer", "traffic-cone", "trees", "triangle-alert", "trophy",
    "umbrella", "user", "users", "wallet", "waves", "wind", "wrench", "x", "zap",
))
# icons:end
# the widget engines the renderer has
ENGINES = ("svg-regions", "grid-select")
COLOUR_NAMES = ("warm", "green", "amber", "slate", "teal", "blue", "purple")
QUESTION_KINDS = {"text", "lines", "widget", "choice", "multi", "scale", "number", "date", "matrix", "listen"}
STRUCTURE_KINDS = {"module", "activity", "data", "records", "manifest", "menu", "hint", "solution", "row", "notice", "group", "diff", "law", "opinion", "tab", "page", "copy"}
# the question kinds a `copy` line can copy (SPEC.md section 6, "Copy"): the ones whose answer is words, a number or a date
COPY_KINDS = ("text", "lines", "choice", "multi", "scale", "number", "date")
# one word of a copy line's `of:`: an id, or an id and `/solution` or `/hint`
COPY_WORD = re.compile(r'^([A-Za-z0-9][A-Za-z0-9-]*)(?:/(solution|hint))?$')
# what a module's notice (`> [!notice]`) may say about itself
NOTICE_KEYS = ("license", "copyright", "source", "version")


def callout_words(kind, s):
    """`kind|id words` -> the id, the flags and the key:value settings. For a kind that takes an id (SPEC.md section 4) the
    first word is the id, whatever it is called, unless it holds a `:`, which makes it a setting and leaves the line with no
    written id (`> [!page|parent:map] Title`); every word after it is a setting; a kind that takes none has settings only."""
    out = {"id": None, "flags": set(), "set": {}}
    for n, w in enumerate((s or "").split()):
        kv = re.match(r'^([A-Za-z][A-Za-z0-9-]*):(.*)$', w)
        if n == 0 and kind not in NO_ID_KINDS and ":" not in w:
            out["id"] = w
        elif kv:
            out["set"][kv.group(1).lower()] = kv.group(2)
        else:
            out["flags"].add(w.lower())
    return out


# A query's eighteen keys, the six views, and which keys each view draws. A new key or view needs two
# real pages that need it (SPEC.md, design rules for views). `from`, `as` and `empty` apply to every view. `parent` (0.19) is
# read by `table` and `cards` as well as `list`, and `readonly` (0.19) by every view, as `parent` is by the three that nest. `add` and `delete`
# (0.20) are written bare, like `readonly`, and are read by the three views that draw rows that open.
QUERY_KEYS = ("from", "as", "fields", "group", "limit", "parent", "empty", "label", "value", "note", "badge", "tone", "link", "icon", "summary", "readonly", "add", "delete")
BARE_KEYS = ("readonly", "add", "delete")       # the keys that may stand alone on a line
QUERY_VIEWS = ("cards", "table", "list", "tiles", "bars", "line")
VIEW_DRAWS = {
    "cards": ("label", "value", "note", "badge", "tone", "fields", "group", "limit", "parent", "link", "icon", "readonly", "add", "delete"),
    "table": ("fields", "group", "limit", "parent", "badge", "tone", "link", "icon", "readonly", "add", "delete"),
    "list": ("label", "value", "note", "badge", "tone", "fields", "group", "limit", "parent", "link", "icon", "readonly", "add", "delete"),
    "tiles": ("label", "value", "note", "tone", "group", "limit", "link", "icon", "readonly"),
    "bars": ("label", "value", "tone", "limit", "readonly"),
    "line": ("label", "value", "fields", "limit", "readonly"),
}
# the views that nest their rows (SPEC.md section 6): they read `parent` and open a row to its other fields and its children
NESTING_VIEWS = ("table", "list", "cards")
QUERY_EVERY_VIEW = ("from", "as", "empty", "summary")
# the fields a summary's rows carry (SPEC.md section 6), and the two roles that default to one of them
SUMMARY_FIELDS = ("label", "count", "days", "average", "lowest", "highest", "total", "most", "value", "note")
# the settings that name a field of the rows being drawn
QUERY_FIELD_KEYS = ("group", "parent", "label", "value", "note", "badge", "tone", "link", "icon")


def _flat(v):
    return v is None or isinstance(v, (str, int, float, bool))


# ---- Data blocks (SPEC.md section 7). Format 0.19 lets a data block take its rows from a JSON file beside the booklet, lets a row
# hold child rows, and lets a field's label be an object that makes the field editable.
EDIT_KINDS = ("text", "long", "number", "date", "choice")
FIELD_OBJECT_KEYS = ("label", "edit", "options")
# the file name rule is the images' (section 6), with the extension `.json`: no part empty or begun with a dot (so no `..`)
DATA_FILE_NAME = re.compile(r'^(?=.{1,200}$)[A-Za-z0-9_./-]+\.json$')
DATA_KEY_NAME = re.compile(r'^[A-Za-z0-9_-]+$')
FILE_FENCE_KEYS = {"fields", "idFormat", "idPattern"}     # what the fence of a block that names a file may hold (0.20 added the last two)
DATA_FILE_BYTES = 5 * 1024 * 1024        # the most a renderer reads of one file (the renderer's LINK_BYTES)


class _AnyFields(frozenset):
    """The fields of a data block whose file was not read (not beside the booklet, or not given a path): any name may be one of
    them, so nothing is said about a name the rows might not carry."""
    def __contains__(self, x):
        return True


def child_rows(v):
    """The rows a value holds as children: an object is one row, a non-empty list of objects is several. None for any other value."""
    if isinstance(v, dict):
        return [v]
    if isinstance(v, list) and v and all(isinstance(x, dict) for x in v):
        return v
    return None


def walk_rows(rows):
    """Every row of a data block's rows, at every depth, each row before its children."""
    for r in rows:
        yield r
        for v in r.values():
            kids = child_rows(v)
            if kids:
                yield from walk_rows(kids)


def _rows_problem(rows):
    for r in rows:
        if not isinstance(r, dict):
            return "has a row that is not an object"
        for k, v in r.items():
            if _flat(v) or (isinstance(v, list) and all(_flat(x) for x in v)):
                continue
            kids = child_rows(v)
            if kids is None:
                return (f"has a value in {k!r} that a row cannot hold (a value is a string, number, true, false, nothing, a list of those, "
                        "a list of rows, or one row; not a list inside a list, or a list that mixes rows with plain values)")
            why = _rows_problem(kids)
            if why:
                return why
    return None


def data_problem(obj):
    """Why a `booklet data` object is not rows a generator wrote, or None. JSON
    only: this linter reads no YAML. Returns (problem, rows, fields)."""
    rows = obj.get("rows") if isinstance(obj, dict) else obj
    if not isinstance(rows, list):
        return "holds no list of rows (an object with `rows`, or the list itself)", [], {}
    why = _rows_problem(rows)
    if why:
        return why, [], {}
    fields = {}
    if isinstance(obj, dict) and "fields" in obj:
        fields = obj["fields"]
        if not isinstance(fields, dict) or not all(isinstance(x, (str, dict)) for x in fields.values()):
            return "has `fields` that is not an object of labels (each a string, or an object with `label`, `edit` and `options`)", [], {}
    return None, rows, fields


def check_field_objects(f, n, bid, fields):
    """A field's label may be an object (SPEC.md section 7): `label`, and optionally `edit` (one of five kinds) and `options`
    (the choices of an `edit: choice`)."""
    for name, v in fields.items():
        if not isinstance(v, dict):
            continue
        where = f"line {n}: the data block ^{bid}, field {name!r}"
        for k in v:
            if k not in FIELD_OBJECT_KEYS:
                err(f, f"{where}: a field's object takes {', '.join(FIELD_OBJECT_KEYS)}, and not {k!r}")
        if not isinstance(v.get("label"), str):
            err(f, f"{where}: a field written as an object needs a `label` (a string)")
        edit = v.get("edit")
        if "edit" in v and edit not in EDIT_KINDS:
            err(f, f"{where}: `edit` must be one of {', '.join(EDIT_KINDS)} (found {edit!r})")
        opts = v.get("options")
        if edit == "choice":
            if not (isinstance(opts, list) and opts and all(isinstance(o, str) and o.strip() for o in opts)):
                err(f, f"{where}: `edit: choice` needs `options`, a list of the words to pick from")
        elif "options" in v:
            warn(f, f"{where}: `options` belongs to `edit: choice`, so it is ignored here")


# ---- The id format of a data block (SPEC.md section 7, format 0.20): `idFormat` and `idPattern` beside `fields`.
ID_PLAIN_PARTS = ("time", "date", "epoch", "uuid", "parent")


def id_format_problems(fmt):
    """What is wrong with an `idFormat` string, as a list of phrases that finish "the id format ...", the names its `{field:NAME}` parts use,
    and whether it has a part that tells one row from another. A part is `{n}`, `{n:W}` (W a whole number from 1 to 9), `{time}`, `{date}`,
    `{epoch}`, `{uuid}`, `{parent}` or `{field:NAME}`; `{{` and `}}` are a literal brace. A format has one number part at most, and a number
    part sits only beside a constant that does not begin or end with a digit: next to text or other digits, the digits cannot be told apart."""
    bad, fields, tokens, i, lit = [], [], [], 0, ""
    while i < len(fmt):
        c = fmt[i]
        if c == "{" and fmt[i + 1:i + 2] == "{" or c == "}" and fmt[i + 1:i + 2] == "}":
            lit += c
            i += 2
        elif c == "}":
            bad.append("has a `}` that closes nothing (write `}}` for a literal brace)")
            i += 1
        elif c == "{":
            j = fmt.find("}", i + 1)
            if j < 0:
                bad.append("has a `{` with no `}` after it (write `{{` for a literal brace)")
                break
            part = fmt[i + 1:j]
            if lit:
                tokens.append(("lit", lit))
                lit = ""
            if part == "n":
                tokens.append(("num", "{n}"))
            elif part.startswith("n:"):
                tokens.append(("num", "{" + part + "}"))
                if not re.fullmatch(r"[1-9]", part[2:]):
                    bad.append(f"has `{{{part}}}`, but the width of `{{n:W}}` is a whole number from 1 to 9")
            elif part.startswith("field:"):
                if part[6:] == "":
                    bad.append("has `{field:}`, which names no field")
                else:
                    fields.append(part[6:])
                    tokens.append(("text", "{" + part + "}"))
            elif part == "parent":
                tokens.append(("text", "{parent}"))
            elif part in ID_PLAIN_PARTS:
                tokens.append(("digits", "{" + part + "}"))
            else:
                bad.append(f"has a part `{{{part}}}` it does not know (the parts are n, n:W, time, date, epoch, uuid, field:NAME and parent)")
            i = j + 1
        else:
            lit += c
            i += 1
    if lit:
        tokens.append(("lit", lit))
    numbers = [t for t in tokens if t[0] == "num"]
    if len(numbers) > 1:
        bad.append("has more than one number part, `{n}` or `{n:W}`; a format counts with one")
    for k, (kind, text) in enumerate(tokens):
        if kind != "num" or len(numbers) > 1:
            continue
        for side, nb in (("left", tokens[k - 1] if k else None), ("right", tokens[k + 1] if k + 1 < len(tokens) else None)):
            if nb is None:
                continue
            if nb[0] != "lit":
                bad.append(f"has the number part `{text}` next to `{nb[1]}`: the digits cannot be told from the other part, so put a constant "
                           "(a hyphen or a letter) between them")
            else:
                edge = nb[1][-1] if side == "left" else nb[1][0]
                if edge.isdigit():
                    bad.append(f"has the number part `{text}` next to the digit `{edge}` of the text: the digits cannot be told apart, so put a "
                               "constant that is not a digit (a hyphen or a letter) between them")
    tells = any(kind in ("num", "digits", "text") and text != "{parent}" for kind, text in tokens)
    return bad, fields, tells


def js_regex_problem(pat):
    """Why a host's JavaScript `RegExp(pattern, "u")` refuses `pat` (the reason, as node words it), "" when it takes it, and None when
    node is not on the PATH (the caller falls back on Python's `re`, which is only an approximation). Node is the authority."""
    if pat in _JS_REGEX:
        return _JS_REGEX[pat]
    node = shutil.which("node")
    out = None
    if node:
        try:
            r = subprocess.run([node, "-e", 'let s="";process.stdin.setEncoding("utf8");process.stdin.on("data",d=>s+=d).on("end",()=>{'
                                'try{new RegExp(s,"u")}catch(e){process.stdout.write(e.message);process.exit(2)}})'],
                               input=pat, capture_output=True, text=True, timeout=30)
            if r.returncode == 0:
                out = ""
            elif r.returncode == 2:
                out = re.sub(r"^Invalid regular expression: /.*/u?: ", "", r.stdout.strip(), flags=re.S) or "refused"
        except (OSError, subprocess.SubprocessError):
            out = None
    _JS_REGEX[pat] = out
    return out


_JS_REGEX = {}


def check_id_keys(f, n, bid, fence, found, keys):
    """`idFormat` and `idPattern` of a data block (SPEC.md section 7). They sit beside `fields`, in the fence or in the found file's object;
    the fence's value wins, as `fields` does. `fence` is the fence's JSON, `found` the object a file holds at the key path (None for a
    fence that holds the rows, and for a file that was not read or is a plain list), `keys` the names a field part may use.
    Returns the names the block's valid `idFormat` takes from fields (empty when it declares none, or one that is not valid)."""
    where = f"line {n}: the data block ^{bid}" if bid else f"line {n}: the data block"
    has = lambda k: (isinstance(fence, dict) and k in fence) or (isinstance(found, dict) and k in found)
    get = lambda k: fence[k] if isinstance(fence, dict) and k in fence else found[k]
    fmt = pat = None
    used = set()
    if has("idFormat"):
        fmt = get("idFormat")
        if not isinstance(fmt, str):
            err(f, f"{where}: `idFormat` is a string of literal text and parts in braces (found {json.dumps(fmt)})")
            fmt = None
        elif fmt == "":
            err(f, f"{where}: the id format is empty (write literal text and parts such as `{{n}}`, `{{uuid}}` or `{{field:title}}`)")
        else:
            bad, fields, tells = id_format_problems(fmt)
            for why in bad:
                err(f, f"{where}: the id format {json.dumps(fmt)} {why}")
            if not bad:
                used = set(fields)
                if not tells:
                    warn(f, f"{where}: the id format {json.dumps(fmt)} has no part that tells rows apart (a number, a time, a UUID or a field), "
                            "so it makes the same id for every row")
            for name in dict.fromkeys(fields):
                if name not in keys:
                    warn(f, f"{where}: the id format {json.dumps(fmt)} uses `{{field:{name}}}`, and the block has no field `{name}`")
    if has("idPattern"):
        pat = get("idPattern")
        if not isinstance(pat, str):
            err(f, f"{where}: `idPattern` is a string, a regular expression (found {json.dumps(pat)})")
        else:
            # a host reads it as a JavaScript RegExp with the `u` flag, anchored to the whole id (SPEC.md section 7), and node is the authority
            why = js_regex_problem(pat)
            if why:
                err(f, f"{where}: the `idPattern` {json.dumps(pat)} is not a regular expression a host can read ({why})")
            elif why is None:
                try:
                    # no node here: Python's `re` is the nearest check, with JavaScript's one differing spelling (a named group, `(?<name>`) turned into Python's
                    re.compile(re.sub(r"\(\?<([A-Za-z_]\w*)>", r"(?P<\1>", pat))
                except re.error as e:
                    warn(f, f"{where}: the `idPattern` {json.dumps(pat)} could not be checked: node was not found, and Python's `re` does not take it ({e}); "
                            "a host reads it with JavaScript's RegExp and the `u` flag")
        if fmt is not None or has("idFormat"):
            warn(f, f"{where}: `idPattern` is not used when an `idFormat` is declared (the id is made from the format, and the form has no id box)")
    return used


def read_data_file(f, n, bid, target, fence, folder, found=None):
    """A `booklet data <file> [<key.path>]` block (SPEC.md section 7): check the name and the path, the fence (empty, or only
    `fields`), and, when the file is beside the booklet, that it exists, parses and has rows at the path. Returns
    (keys, nums, rows, edits), with every name allowed (`_AnyFields`) when the file could not be read; `edits` is the names of
    the fields marked editable. `found`, if given, is a dict that gets `obj` (what the file holds at the path) and `keys` when it was read."""
    fence_edits = lambda fl: {k for k, v in fl.items() if isinstance(v, dict) and v.get("edit") in EDIT_KINDS}
    unknown = (_AnyFields(), set(), [], set())
    where = f"line {n}: the data block ^{bid}" if bid else f"line {n}: the data block"
    if len(target) > 2:
        err(f, f"line {n}: a data block's first line is `booklet data`, then a file name and a key path (found {len(target)} words after `booklet data`)")
        return unknown
    name, path = target[0], (target[1] if len(target) > 1 else None)
    bad = False
    if not DATA_FILE_NAME.match(name) or any(p == "" or p.startswith(".") for p in name.split("/")):
        err(f, f"line {n}: the data file name {name!r} is not one a renderer reads (letters, digits, _ . / - only, at most 200 characters, "
               "no empty part and no part that begins with a dot so no .. and no ./, no leading /, ending .json)")
        bad = True
    if path is not None and not all(DATA_KEY_NAME.match(k) for k in path.split(".")):
        err(f, f"line {n}: the key path {path!r} is keys joined by dots (each of letters, digits, _ and -)")
        bad = True
    if isinstance(fence, dict) and set(fence) - FILE_FENCE_KEYS:
        err(f, f"{where} names a file, so its fence is empty or holds only `fields`, `idFormat` and `idPattern` (found {', '.join(repr(k) for k in sorted(set(fence) - FILE_FENCE_KEYS))}); the rows come from {name}")
    elif not isinstance(fence, dict):
        err(f, f"{where} names a file, so its fence is empty or holds only `fields`, `idFormat` and `idPattern`")
    fence_fields = fence.get("fields", {}) if isinstance(fence, dict) else {}
    if not isinstance(fence_fields, dict) or not all(isinstance(x, (str, dict)) for x in fence_fields.values()):
        err(f, f"{where} has `fields` that is not an object of labels (each a string, or an object with `label`, `edit` and `options`)")
        fence_fields = {}
    check_field_objects(f, n, bid, fence_fields)
    unknown = (_AnyFields(), set(), [], fence_edits(fence_fields))
    if bad or folder is None:
        return unknown
    fp = pathlib.Path(folder) / name
    if not fp.is_file():
        warn(f, f"line {n}: no file named {name} is beside this booklet, so the block's rows are not checked "
                "(a renderer draws a quiet box where a file cannot be read)")
        return unknown
    try:
        if fp.stat().st_size > DATA_FILE_BYTES:
            warn(f, f"line {n}: {name} is larger than the 5 MB a renderer reads of one file")
        cur = json.loads(fp.read_text(encoding="utf-8"))
    except (ValueError, OSError) as e:
        err(f, f"line {n}: {name} is not valid JSON ({getattr(e, 'msg', None) or e})")
        return unknown
    seen = []
    for k in (path.split(".") if path else []):
        seen.append(k)
        if not isinstance(cur, dict) or k not in cur:
            err(f, f"line {n}: {name} holds nothing at the key path {'.'.join(seen)!r}" + (f" (the path is {path!r})" if path != '.'.join(seen) else ""))
            return unknown
        cur = cur[k]
    why, rows, flds = data_problem(cur)
    if why:
        err(f, f"line {n}: what {name} holds {('at ' + repr(path)) if path else 'at its top'} {why}")
        return unknown
    check_field_objects(f, n, bid, flds)
    flds = {**flds, **fence_fields}
    keys = set(flds) | {k for r in walk_rows(rows) for k in r}
    if found is not None:
        found["obj"], found["keys"] = cur, keys
    nums = {k for r in rows for k, v in r.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}
    return keys, nums, rows, fence_edits(flds)


def check_row_fields(f, n, bid, rows):
    """A data row may not carry a field named `$add` or `$delete`: the names are the reader's kept acts (SPEC.md section 8)."""
    where = f"line {n}: a row of the data block ^{bid}" if bid else f"line {n}: a row of the data block"
    for key in ("$add", "$delete"):
        if any(key in r for r in walk_rows(rows)):
            warn(f, f"{where} holds a field named `{key}`, a name reserved for the reader's kept acts (SPEC.md section 8), which is not supported as a field")


def act_problems(entry):
    """What is wrong with the `$add` and `$delete` acts an entry keeps (SPEC.md section 8, format 0.20), as a list of phrases. Each is a
    list with one pair: `$add` `{in, pick, under?, row}`, `$delete` `{in, pick, was}` (`in` is the id of the data block the act is for); `pick` and `under` are a row's id, a string or a number."""
    bad = []
    is_id = lambda v: (isinstance(v, str) and v != "") or (isinstance(v, (int, float)) and not isinstance(v, bool))
    both = "$add" in entry and "$delete" in entry
    if both:
        bad.append("an entry keeps one act, `$add` or `$delete`, and this one holds both")
    else:
        other = [k for k in entry if k not in ("ts", "$add", "$delete")]
        if other and ("$add" in entry or "$delete" in entry):
            act = "$add" if "$add" in entry else "$delete"
            bad.append(f"an entry that keeps `{act}` holds nothing else but its `ts`, and this one also holds {', '.join('`' + k + '`' for k in other)}")
    for key in ("$add", "$delete"):
        if key not in entry:
            continue
        pairs = entry[key]
        if not isinstance(pairs, list):
            bad.append(f"an entry's `{key}` must hold a list with one pair")
            continue
        if len(pairs) != 1:
            bad.append(f"an entry keeps one `{key}` pair, and this one holds {len(pairs)}")
            continue
        pair = pairs[0]
        if not isinstance(pair, dict):
            bad.append(f"the `{key}` pair must be an object")
            continue
        if "in" not in pair:
            bad.append(f"the `{key}` pair has no `in`, the id of the data block it is for")
        elif not (isinstance(pair["in"], str) and pair["in"] != ""):
            bad.append(f"the `{key}` pair's `in` must be the id of the data block it is for, a string, and not empty")
        what = "the new row's id" if key == "$add" else "the removed row's id"
        if "pick" not in pair:
            bad.append(f"the `{key}` pair has no `pick`, {what}")
        elif not is_id(pair["pick"]):
            bad.append(f"the `{key}` pair's `pick` must be {what}, a string or a number, and not empty")
        if key == "$add":
            if "under" in pair and not is_id(pair["under"]):
                bad.append("the `$add` pair's `under` must be the parent row's id, a string or a number")
            if "row" not in pair:
                bad.append("the `$add` pair has no `row`, the values of the fields the form asked for")
            elif not isinstance(pair["row"], dict):
                bad.append("the `$add` pair's `row` must be an object")
            elif "id" in pair["row"]:
                bad.append("the `$add` pair's `row` must not hold the `id`; the `pick` is the id")
        elif "was" not in pair:
            bad.append("the `$delete` pair has no `was`, the whole row as it was when the reader pressed Remove")
        elif not isinstance(pair["was"], dict):
            bad.append("the `$delete` pair's `was` must be an object")
        elif "pick" in pair and is_id(pair["pick"]):
            # ids are read as text (SPEC.md section 7): the row `was` records is the row `pick` names
            was_id = pair["was"].get("id")
            as_text = lambda v: str(int(v)) if isinstance(v, float) and v == int(v) else str(v)
            if "id" not in pair["was"] or not is_id(was_id):
                bad.append("the `$delete` pair's `was` has no `id`, and it must be the row as it was, `id` included")
            elif as_text(was_id) != as_text(pair["pick"]):
                bad.append(f"the `$delete` pair's `was` has the `id` {json.dumps(was_id)}, and the `pick` is {json.dumps(pair['pick'])}; `was` is the removed row")
    return bad


IMPLICIT_ACTIVITY = "(the file)"


def check_query(f, n, code, mod, here, act_info, q_owner, any_module, data_blocks=None, placed=None, daily=frozenset(), id_names=None):
    """A `booklet query` block: `key: value` lines, read within its own module. `placed` maps the id of each question of this
    module that is asked for each row of a data block (`each:`, section 5) to that block's id. `daily` is the ids of the `repeat daily`
    activities in reach. `id_names` maps a data block's id to the field names its `idFormat` takes."""
    data_blocks = data_blocks or {}
    placed = placed or {}
    s = {}
    for off, raw in enumerate(code.split("\n")):
        ln = raw.strip()
        if not ln:
            continue
        if ln.lower() in BARE_KEYS:               # a key that stands bare: `readonly` locks every field the view draws; `add` and `delete` offer the acts
            s[ln.lower()] = ""
            continue
        m = re.match(r'^([A-Za-z][A-Za-z0-9_-]*):[ \t]*(.*)$', ln)
        if not m:
            err(f, f"line {n + 1 + off}: a query line is written `key: value` (found {ln!r})")
            continue
        key = m.group(1).lower()
        if key not in QUERY_KEYS:
            err(f, f"line {n + 1 + off}: a query has no setting {key!r} (it takes {', '.join(QUERY_KEYS)})")
        elif key in ("add", "delete") and m.group(2).strip():
            err(f, f"line {n + 1 + off}: the query's `{key}` is written bare (`{key}` alone on its line), and not `{key}: {m.group(2).strip()}`; the value is ignored")
        s[key] = m.group(2).strip().strip('"\'')
    if here is None:
        err(f, f"line {n}: a query belongs in an activity's prose")
    if "as" in s and s["as"].lower() not in QUERY_VIEWS:
        err(f, f"line {n}: the query's `as: {s['as']}` is not one of {', '.join(QUERY_VIEWS)}")
    # `limit:` read once: a whole number, or a span of days (its group 2 the days); `summary:` takes `on` only
    lim = re.fullmatch(r'([1-9][0-9]*)([ \t]+days?)?', s["limit"]) if "limit" in s else None
    summing = s.get("summary") == "on"
    if "limit" in s and not lim:
        err(f, f"line {n}: the query's `limit: {s['limit']}` must be a positive whole number, or a number of days such as `7 days`")
    if "summary" in s and not summing:
        err(f, f"line {n}: the query's `summary: {s['summary']}` must be `on`")
    src_id = s.get("from", "")
    src_act, src_q, src_data, src_nums, src_rows, src_edits = None, None, None, set(), [], set()
    if not src_id:
        err(f, f"line {n}: a query needs `from:`, the activity, question or data block it shows")
    elif src_id in act_info:
        src_act = src_id
    elif src_id in q_owner:
        src_act, src_q = q_owner[src_id], src_id
    elif src_id in data_blocks:
        d_mod, d_keys, d_nums, d_rows, d_edits = data_blocks[src_id]
        if any_module and d_mod is not None and d_mod != mod:
            err(f, f"line {n}: the query's `from: {src_id}` is a data block in another module (a query reads within its own module, or the data section)")
        else:
            src_data, src_nums, src_rows, src_edits = d_keys, d_nums, d_rows, d_edits
    else:
        err(f, f"line {n}: the query's `from: {src_id}` names no activity, question or data block in this file")
    # the view in force: the one named, else the default for what is read (cards for kept entries, a table for a data block)
    view = s.get("as", "").lower()
    if view not in QUERY_VIEWS:
        view = "cards" if src_act else ("table" if src_data is not None else "")
    drawn = VIEW_DRAWS.get(view, ())
    ignored = [k for k in QUERY_KEYS if k in s and k not in QUERY_EVERY_VIEW and view and k not in drawn]
    for key in ignored:
        if "as" in s:
            warn(f, f"line {n}: the query's `as: {view}` does not draw `{key}`")
        else:
            warn(f, f"line {n}: the query's default view, `{view}`, does not draw `{key}`")
    # cards over kept entries are titled by their date and list their questions: the roles that name a row's parts are not used there
    # (over a data block they are: `label` the title, `value` the figure, `note`, `badge`, `tone`)
    # (a summary's rows are not kept entries: their fields are the summary's own, below)
    summarising = summing and bool(src_act)
    if view == "cards" and src_act and not summarising:
        for key in ("label", "value", "note", "badge", "tone"):
            if key in s:
                warn(f, f"line {n}: the query's `{key}:` is not used on cards over kept entries (each card is titled by its date and lists its questions); use `as: list` or `as: table` for a view that reads it")
    # a setting that names a field the rows never carry: a warning, never an error
    names = None
    if src_data is not None:
        names = src_data
    elif src_act and summarising:
        # summary rows (SPEC.md section 6) carry the statistics as named fields, and `value` and `note` are their default roles
        names = set(SUMMARY_FIELDS)
        if "group" in s:
            warn(f, f"line {n}: the query's `group: {s['group']}` is ignored: summary rows have nothing to group by")
    elif src_act:
        names = {q for q, a in q_owner.items() if a == src_act and (src_q is None or q == src_q)} | {"date"}
    if names is not None:
        for key in QUERY_FIELD_KEYS:
            if key == "group" and summarising:
                continue
            if key in s and key not in ignored and s[key] not in names:
                warn(f, f"line {n}: the query's `{key}: {s[key]}` names a field the rows never carry")
        if src_data is not None and "fields" in s and "fields" not in ignored:
            mod_questions = {q for q, a in q_owner.items() if "/" not in a}
            for name in [x.strip() for x in s["fields"].split(",") if x.strip()]:
                if name in placed:
                    # a question asked for each row (section 5) is drawn in the column that names its id
                    if placed[name] != src_id:
                        warn(f, f"line {n}: the query's `fields: {name}` names a question that is asked for each row of ^{placed[name]}, not of ^{src_id}, so no column is drawn for it")
                elif name in mod_questions and name not in names:
                    warn(f, f"line {n}: the query's `fields: {name}` names a question that is not asked for each row (it has no `each:{src_id}`), so no column is drawn for it")
                elif name not in names:
                    warn(f, f"line {n}: the query's `fields: {name}` names a field the rows never carry")
        # an editable field is kept as an act in an activity's entries (section 5, "Editing a field in place"): with none, it is read-only
        locked = [x.strip() for x in s.get("readonly", "").split(",") if x.strip()]
        loose = sorted(src_edits - set(locked)) if "readonly" not in s or locked else []
        if loose and here in act_info and not act_info[here][1]:
            warn(f, f"line {n}: the field(s) {', '.join(repr(x) for x in loose)} of ^{src_id} can be edited, and this activity keeps no entries (it is not `repeat`) to keep an edit in, so a renderer draws them read-only")
        # an id format that takes part of the id from a field needs a box for it: a field marked `edit`, which the query does not lock (a bare `readonly`
        # offers no add at all); with no box the slug is always empty and every add is refused
        if "add" in s and "add" not in ignored and s.get("readonly") != "" and not isinstance(names, _AnyFields):
            for name in sorted((id_names or {}).get(src_id, ())):
                if name not in names:
                    continue                    # a field the block does not have is warned about with the block
                fmt_text = "the id format"
                if name in locked:
                    warn(f, f"line {n}: {fmt_text} of ^{src_id} uses `{{field:{name}}}`, and no box asks for that field (the query's `readonly` locks it), so its slug is always empty and every add is refused")
                elif name not in src_edits:
                    warn(f, f"line {n}: {fmt_text} of ^{src_id} uses `{{field:{name}}}`, and no box asks for that field (it is not marked `edit`), so its slug is always empty and every add is refused")
        # `readonly` (section 6): bare, or the fields it locks
        if "readonly" in s:
            if src_data is None:
                warn(f, f"line {n}: the query's `readonly` does nothing here: nothing in kept entries can be edited")
            else:
                for name in [x.strip() for x in s["readonly"].split(",") if x.strip()]:
                    if name not in names and name not in placed:
                        warn(f, f"line {n}: the query's `readonly: {name}` names a field the rows never carry")
        # an `icon` role value is a name from Booklet's icon set (section 6); one that is not is not drawn
        if src_data is not None and "icon" in drawn:
            ikey = s.get("icon", "icon")
            bad = sorted({str(r.get(ikey)).strip() for r in src_rows
                          if str(r.get(ikey, "")).strip() and str(r.get(ikey)).strip() not in ICON_NAMES})
            if bad:
                shown = ", ".join(repr(x) for x in bad[:5]) + (f" and {len(bad) - 5} more" if len(bad) > 5 else "")
                warn(f, f"line {n}: the rows' `{ikey}` holds {shown}, which {'is' if len(bad) == 1 else 'are'} not in Booklet's icon set (art/icons/), so no picture is drawn for {'it' if len(bad) == 1 else 'them'}" + (icon_hint(bad[0]) if len(bad) == 1 else ""))
        # nesting reads the field `id`, and a nested list is not grouped
        if src_data is not None and "parent" in s and "parent" not in ignored and "id" not in names:
            warn(f, f"line {n}: the query's `parent: {s['parent']}` needs rows with an `id` field, and these carry none")
        pkey = s.get("parent", "parent")
        if src_data is not None and "id" in names and view in NESTING_VIEWS and any(str(r.get(pkey, "")).strip() for r in src_rows):
            ids = [str(r.get("id", "")).strip() for r in src_rows]
            if not all(ids):
                warn(f, f"line {n}: the nested {view} has {ids.count('')} row(s) with no `id`; nothing can sit under a row that has none")
            for dup in sorted({x for x in ids if x and ids.count(x) > 1}):
                warn(f, f"line {n}: the nested {view} has {ids.count(dup)} rows with the `id` {dup!r}; the first one is used")
        # a row that holds child rows (section 7) is nested too, and a nested view is not grouped
        has_kids = src_data is not None and any(child_rows(v) for r in walk_rows(src_rows) for v in r.values())
        if ("parent" in s or has_kids) and "group" in s and view in NESTING_VIEWS:
            warn(f, f"line {n}: a nested {view} is not grouped, so `group: {s['group']}` is not drawn")
        # tiles draw the field `value`: with none, and a number in some other field, each tile is a pill with no number
        if src_data is not None and view == "tiles" and "value" not in s and "value" not in names and src_nums:
            num = next(k for r in src_rows for k in r if k in src_nums)
            warn(f, f"line {n}: the query's `as: tiles` has no `value:` and no row has a `value` field, so each tile is a pill with no number; "
                    f"`{num}` holds a number, so add `value: {num}`")
        # a chart draws numbers: a value field with no number in any row draws nothing
        if src_data is not None and view in ("bars", "line"):
            if view == "bars" or "fields" not in s:
                wanted = [s.get("value", "value")]
            else:
                wanted = [x.strip() for x in s["fields"].split(",") if x.strip()]
            for name in wanted:
                if name in names and name not in src_nums:
                    warn(f, f"line {n}: the query's `as: {view}` has no number in the field {name!r}, so it draws nothing")
                elif names and name not in names and name == "value" and "value" not in s and "fields" not in s:
                    warn(f, f"line {n}: the query's `as: {view}` reads the field 'value', which the rows never carry (name the field with `value:`)")
    # `add` and `delete` (section 6) offer a row to add and a row to remove: they act on a data block, and like an edited field they are kept as an
    # act in an activity's entries, so an activity that keeps none, or keeps one a day, does not draw them (a bare `readonly` locks them too)
    for key, does in (("add", "adds a row to"), ("delete", "removes a row from")):
        if key not in s or key in ignored:
            continue
        keep = "an added row" if key == "add" else "a removal"
        if src_data is None:
            if src_id:
                warn(f, f"line {n}: the query's `{key}` does nothing here: it {does} a data block, and `from: {src_id}` is kept entries")
        elif s.get("readonly") == "" or here not in act_info:
            continue
        elif not act_info[here][1]:
            warn(f, f"line {n}: the query's `{key}` is not drawn: this activity keeps no entries (it is not `repeat`) to keep {keep} in, so a renderer does not offer it")
        elif here in daily:
            warn(f, f"line {n}: the query's `{key}` is not drawn: this activity is `repeat daily`, and an act never merges into a day's entry, so a renderer does not offer it")
    # a span of days and a summary read kept entries: on a data block, or on one question of an activity that keeps none, they are ignored
    spanning = bool(lim and lim.group(2))
    if (spanning or summing) and (src_data is not None or (src_q is not None and not act_info[src_act][1])):
        what = " and ".join(([f"`limit: {s['limit']}`"] if spanning else []) + (["`summary: on`"] if summing else []))
        one = spanning != summing
        warn(f, f"line {n}: the query's {what} {'is' if one else 'are'} ignored: {'it reads' if one else 'they read'} kept entries, and `from: {src_id}` is not an activity that keeps them")
    if src_act:
        src_mod, keeps = act_info[src_act]
        # a file with no module fence is one module
        if any_module and src_mod != mod:
            err(f, f"line {n}: the query's `from: {src_id}` is in another module (a query reads within its own module only)")
        elif src_q is None and not keeps:
            err(f, f"line {n}: the query's `from: {src_id}` keeps no entries (only a repeat activity does)")
    if "fields" in s and src_act:
        for name in [x.strip() for x in s["fields"].split(",") if x.strip()]:
            if name == "date":
                continue
            if q_owner.get(name) != src_act or (src_q and name != src_q):
                err(f, f"line {n}: the query's `fields: {name}` is not a question of {src_act!r}")



# ---- A theme block (format 0.5): `booklet theme`, key: value lines --------------------------------
# Data, never CSS: each key takes one strict value. The contrast check below is the renderer's own
# (themeDerive in booklet.html), ported number for number: test/theme-block.test.js runs both on the same
# inputs and requires the same result. The tables are the four built-in themes' tokens that the check
# reads, in lowercase; the same test requires them to equal the stylesheet's.
TH_BASES = ("paper", "daylight", "night", "contrast")
TH_COLOURS = ("paper", "ink", "accent", "good", "warn", "bad")
TH_FONTS = ("default", "serif", "sans", "mono", "readable")
TH_DENSITIES = ("compact", "comfortable", "roomy")
TH_STYLES = ("teaching", "briefing")
TH_HEX = re.compile(r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})")
TH_BASE = {
    "paper": {
        "paper": "#f8f6f1", "paper-deep": "#efebe3", "ink": "#24323a",
        "muted": "#56646b", "reader": "#24323a", "field": "#fefdfb",
        "surface": "#fefdfb", "warn": "#a04e34", "warn-soft": "#ffe4de",
        "accent": "#1e5e6b", "accent-soft": "#e4efef", "on-accent": "#ffffff",
        "on-ink": "#ffffff", "mark": "#fff3b0", "tone-warm": "#f9e3e8",
        "tone-warm-deep": "#a3405b", "tone-green": "#e1f1e7", "tone-green-deep": "#2d7751",
        "tone-amber": "#f8ebd0", "tone-amber-deep": "#8b5f10", "tone-slate": "#e6e9ec",
        "tone-slate-deep": "#3e4e59", "tone-teal": "#e4efef", "tone-teal-deep": "#15464f",
        "tone-blue": "#e3eef7", "tone-blue-deep": "#2f6596",
        "tone-purple": "#ece8f6", "tone-purple-deep": "#6453a6",
        "h-sky": "#e3eef7", "h-sky-vivid": "#3f7fb5", "h-sky-solid": "#2f6fa8",
        "h-sky-deep": "#2f6596", "h-rose": "#f9e3e8", "h-rose-vivid": "#bf5470",
        "h-rose-solid": "#b4475f", "h-rose-deep": "#a3405b", "h-sage": "#e2f0e7",
        "h-sage-vivid": "#4f8c6b", "h-sage-solid": "#3d7f5b", "h-sage-deep": "#3b6e52",
        "h-sun": "#fbf0d6", "h-sun-vivid": "#b07a0f", "h-sun-solid": "#9a6408",
        "h-sun-deep": "#8a5e0b", "h-lilac": "#ece8f6", "h-lilac-vivid": "#7462b5",
        "h-lilac-solid": "#6553ad", "h-lilac-deep": "#6453a6", "h-petrol": "#e4efef",
        "h-petrol-vivid": "#1e5e6b", "h-petrol-solid": "#1e5e6b", "h-petrol-deep": "#15464f",
        "h-slate": "#e6e9ec", "h-slate-vivid": "#5b6b76", "h-slate-solid": "#4e5d68",
        "h-slate-deep": "#3e4e59", "on-solid": "#ffffff",
    },
    "daylight": {
        "paper": "#ffffff", "paper-deep": "#f3f4f6", "ink": "#1f2328",
        "muted": "#57606a", "reader": "#1f2328", "field": "#ffffff",
        "surface": "#ffffff", "warn": "#a04e34", "warn-soft": "#fbe9e4",
        "accent": "#103e46", "accent-soft": "#e6f0f1", "on-accent": "#ffffff",
        "on-ink": "#ffffff", "mark": "#fff3b0", "tone-warm": "#fae8ec",
        "tone-warm-deep": "#a3405b", "tone-green": "#e1f1e7", "tone-green-deep": "#2d7751",
        "tone-amber": "#f8ebd0", "tone-amber-deep": "#8b5f10", "tone-slate": "#eceff1",
        "tone-slate-deep": "#3e4e59", "tone-teal": "#e6f0f0", "tone-teal-deep": "#15464f",
        "tone-blue": "#e8f1f9", "tone-blue-deep": "#2f6596",
        "tone-purple": "#efecf8", "tone-purple-deep": "#6453a6",
        "h-sky": "#e8f1f9", "h-sky-vivid": "#3f7fb5", "h-sky-solid": "#2f6fa8",
        "h-sky-deep": "#2f6596", "h-rose": "#fae8ec", "h-rose-vivid": "#bf5470",
        "h-rose-solid": "#b4475f", "h-rose-deep": "#a3405b", "h-sage": "#e6f2ea",
        "h-sage-vivid": "#4f8c6b", "h-sage-solid": "#3d7f5b", "h-sage-deep": "#3b6e52",
        "h-sun": "#fbf2dc", "h-sun-vivid": "#b07a0f", "h-sun-solid": "#9a6408",
        "h-sun-deep": "#8a5e0b", "h-lilac": "#efecf8", "h-lilac-vivid": "#7462b5",
        "h-lilac-solid": "#6553ad", "h-lilac-deep": "#6453a6", "h-petrol": "#e6f0f0",
        "h-petrol-vivid": "#1e5e6b", "h-petrol-solid": "#1e5e6b", "h-petrol-deep": "#15464f",
        "h-slate": "#eceff1", "h-slate-vivid": "#5b6b76", "h-slate-solid": "#4e5d68",
        "h-slate-deep": "#3e4e59", "on-solid": "#ffffff",
    },
    "night": {
        "paper": "#11181c", "paper-deep": "#1d2a31", "ink": "#e7edef",
        "muted": "#a9b7bd", "reader": "#e7edef", "field": "#18232a",
        "surface": "#18232a", "warn": "#e08a6b", "warn-soft": "#3a2620",
        "accent": "#7cc0cb", "accent-soft": "#163139", "on-accent": "#0e1a1e",
        "on-ink": "#11181c", "mark": "#5c4e12", "tone-warm": "#381f28",
        "tone-warm-deep": "#ec93aa", "tone-green": "#172e24", "tone-green-deep": "#8cc8a5",
        "tone-amber": "#31281a", "tone-amber-deep": "#f0ba55", "tone-slate": "#232d33",
        "tone-slate-deep": "#a9bbc6", "tone-teal": "#163139", "tone-teal-deep": "#7cc0cb",
        "tone-blue": "#172a3b", "tone-blue-deep": "#88b8e4",
        "tone-purple": "#25223a", "tone-purple-deep": "#b3a5ee",
        "h-sky": "#172a3b", "h-sky-vivid": "#88b8e4", "h-sky-solid": "#3a78b0",
        "h-sky-deep": "#88b8e4", "h-rose": "#381f28", "h-rose-vivid": "#ec93aa",
        "h-rose-solid": "#b24a64", "h-rose-deep": "#ec93aa", "h-sage": "#172e24",
        "h-sage-vivid": "#8cc8a5", "h-sage-solid": "#3e8160", "h-sage-deep": "#8cc8a5",
        "h-sun": "#31281a", "h-sun-vivid": "#f0ba55", "h-sun-solid": "#946410",
        "h-sun-deep": "#f0ba55", "h-lilac": "#25223a", "h-lilac-vivid": "#b3a5ee",
        "h-lilac-solid": "#6e5db8", "h-lilac-deep": "#b3a5ee", "h-petrol": "#163139",
        "h-petrol-vivid": "#7cc0cb", "h-petrol-solid": "#2a7280", "h-petrol-deep": "#7cc0cb",
        "h-slate": "#232d33", "h-slate-vivid": "#a9bbc6", "h-slate-solid": "#56666f",
        "h-slate-deep": "#a9bbc6", "on-solid": "#ffffff",
    },
    "contrast": {
        "paper": "#ffffff", "paper-deep": "#ededed", "ink": "#000000",
        "muted": "#1a1a1a", "reader": "#000000", "field": "#ffffff",
        "surface": "#ffffff", "warn": "#8b0000", "warn-soft": "#fde7e7",
        "accent": "#003b49", "accent-soft": "#ffffff", "on-accent": "#ffffff",
        "on-ink": "#ffffff", "mark": "#ffe600", "tone-warm": "#ffe9ee",
        "tone-warm-deep": "#7a0f2e", "tone-green": "#e8f5e0", "tone-green-deep": "#1b4d0e",
        "tone-amber": "#fff3c4", "tone-amber-deep": "#5c4300", "tone-slate": "#e6eaee",
        "tone-slate-deep": "#243746", "tone-teal": "#ddf2f0", "tone-teal-deep": "#004d45",
        "tone-blue": "#e6f0fa", "tone-blue-deep": "#003a70",
        "tone-purple": "#efeafb", "tone-purple-deep": "#3a2380",
        "h-sky": "#e6f0fa", "h-sky-vivid": "#003a70", "h-sky-solid": "#003a70",
        "h-sky-deep": "#003a70", "h-rose": "#ffe9ee", "h-rose-vivid": "#7a0f2e",
        "h-rose-solid": "#7a0f2e", "h-rose-deep": "#7a0f2e", "h-sage": "#e8f5e0",
        "h-sage-vivid": "#1b4d0e", "h-sage-solid": "#1b4d0e", "h-sage-deep": "#1b4d0e",
        "h-sun": "#fff3c4", "h-sun-vivid": "#5c4300", "h-sun-solid": "#5c4300",
        "h-sun-deep": "#5c4300", "h-lilac": "#efeafb", "h-lilac-vivid": "#3a2380",
        "h-lilac-solid": "#3a2380", "h-lilac-deep": "#3a2380", "h-petrol": "#ddf2f0",
        "h-petrol-vivid": "#004d45", "h-petrol-solid": "#004d45", "h-petrol-deep": "#004d45",
        "h-slate": "#e6eaee", "h-slate-vivid": "#243746", "h-slate-solid": "#243746",
        "h-slate-deep": "#243746", "on-solid": "#ffffff",
    },
}
TH_PAIRS = [("ink", "paper"), ("ink", "paper-deep"), ("muted", "paper"), ("accent", "paper"), ("on-accent", "accent"),
            ("ink", "field"), ("reader", "field"), ("ink", "surface"), ("accent", "surface"), ("muted", "surface"),
            ("warn", "paper"), ("on-ink", "ink"), ("on-ink", "muted"), ("ink", "accent-soft"), ("ink", "mark"),
            ("warn", "warn-soft")]
for _t in COLOUR_NAMES:
    TH_PAIRS += [("tone-" + _t + "-deep", "tone-" + _t), ("ink", "tone-" + _t)]
# the views: a plain pill, a toned value on a card, a quiet note and a label on a toned tile
TH_PAIRS += [("reader", "paper-deep"), ("muted", "paper-deep")]
for _t in ("warm", "green", "amber"):
    TH_PAIRS += [("tone-" + _t + "-deep", "surface"), ("muted", "tone-" + _t), ("reader", "tone-" + _t)]
# the hues: deep text on its wash, on a card and on the page; ink on the wash; then the pictures, at 3 to 1: the vivid line
# on the wash and white on the solid fill
TH_HUES = ("sky", "rose", "sage", "sun", "lilac", "petrol", "slate")
for _h in TH_HUES:
    TH_PAIRS += [("h-" + _h + "-deep", "h-" + _h), ("h-" + _h + "-deep", "surface"), ("h-" + _h + "-deep", "paper"),
                 ("ink", "h-" + _h), ("h-" + _h + "-vivid", "h-" + _h, 3), ("on-solid", "h-" + _h + "-solid", 3)]
TH_OWES = {"paper": ["paper"], "ink": ["ink"], "reader": ["ink"], "on-ink": ["paper"], "accent": ["accent"],
           "warn": ["bad"], "tone-green-deep": ["good"], "tone-amber-deep": ["warn"], "tone-warm-deep": ["bad"]}


def _th_rgb(h):
    h = h.lstrip("#")
    if len(h) == 3:
        h = h[0] * 2 + h[1] * 2 + h[2] * 2
    n = int(h, 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]


def _th_hex(c):
    return "#" + "".join("%02x" % max(0, min(255, int(v))) for v in c)


def _th_lum(c):
    r, g, b = [(v / 255 / 12.92 if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4) for v in c]
    return .2126 * r + .7152 * g + .0722 * b


def _th_ratio(a, b):
    x, y = _th_lum(a), _th_lum(b)
    return (max(x, y) + .05) / (min(x, y) + .05)


def _th_mix(a, b, t):
    return [int(math.floor(v + (b[i] - v) * t + .5)) for i, v in enumerate(a)]


def _th_tint(P, tgt, t0, fgs, gfx=()):
    """A tint of paper toward tgt, as strong as t0, eased back until every colour in fgs reads on it (4.5) and every one in gfx (3)."""
    for k in (1, .7, .4, 0):
        c = _th_mix(P, tgt, t0 * k)
        if all(_th_ratio(f, c) >= 4.5 for f in fgs) and all(_th_ratio(f, c) >= 3 for f in gfx):
            return c
    return P


def _th_build(B, use):
    g = lambda n: _th_rgb(B[n])
    c = lambda k: _th_rgb(use[k]) if k in use else None
    P, I, A = c("paper") or g("paper"), c("ink") or g("ink"), c("accent") or g("accent")
    deep = {"green": c("good") or g("tone-green-deep"), "amber": c("warn") or g("tone-amber-deep"),
            "warm": c("bad") or g("tone-warm-deep"), "slate": g("tone-slate-deep"), "teal": g("tone-teal-deep"),
            "blue": g("tone-blue-deep"), "purple": g("tone-purple-deep")}
    dark = _th_lum(P) < _th_lum(I)
    pi = "paper" in use or "ink" in use
    o = {}
    if pi:
        pd = _th_mix(P, I, .05)
        fd = pd if dark else _th_mix(P, [255, 255, 255], .7)
        o.update({"paper": P, "ink": I, "reader": I, "paper-deep": pd, "field": fd, "surface": fd, "rule": _th_mix(P, I, .18)})
        mu = I
        for t in (.28, .2, .12, 0):
            m = _th_mix(I, P, t)
            if all(_th_ratio(m, x) >= 4.5 for x in (P, fd, pd)):
                mu = m
                break
        o.update({"muted": mu, "placeholder": _th_mix(I, P, .5), "on-ink": P, "on-ink-soft": _th_mix(P, I, .12), "bar-bg": P,
                  "mark": _th_tint(P, deep["amber"], .3, [I])})
        for h in TH_HUES:
            d = g("h-" + h + "-deep")
            o["h-" + h] = _th_tint(P, d, .16 if dark else .12, [d, I], [g("h-" + h + "-vivid")])
    if "accent" in use or pi:
        o["accent"] = A
        o["accent-soft"] = _th_tint(P, A, .14 if dark else .1, [I])
        o["rg-on"] = _th_mix(P, A, .25 if dark else .1)
        best = g("on-accent")
        for x in (P, I):
            if _th_ratio(x, A) > _th_ratio(best, A):
                best = x
        o["on-accent"] = best
    if "bad" in use or pi:
        o["warn"] = deep["warm"]
        o["warn-soft"] = _th_tint(P, deep["warm"], .2 if dark else .12, [deep["warm"]])
    for t in COLOUR_NAMES:
        own = (t == "green" and "good" in use) or (t == "amber" and "warn" in use) or (t == "warm" and "bad" in use)
        if own:
            o["tone-" + t + "-deep"] = deep[t]
        if own or pi:
            o["tone-" + t] = _th_tint(P, deep[t], .16 if dark else .14, [deep[t], I])
    return {k: _th_hex(v) for k, v in o.items()}


def _th_owes(tok, o, use):
    if tok not in o:
        return []
    d = TH_OWES.get(tok)
    if d is None:
        d = ["paper", "ink"]
        if tok in ("accent-soft", "rg-on", "on-accent"):
            d = d + ["accent"]
        elif tok == "warn-soft":
            d = d + ["bad"]
        elif tok == "mark":
            d = d + ["warn"]
        else:
            m = re.fullmatch(r"tone-(green|amber|warm)", tok)
            if m:
                d = d + [{"green": "good", "amber": "warn", "warm": "bad"}[m.group(1)]]
    return [k for k in d if k in use]


def theme_derive(spec):
    """The renderer's themeDerive, ported: {base, tokens, dropped: [(key, pair, ratio)]}."""
    base = spec.get("base") if spec.get("base") in TH_BASES else "paper"
    B = TH_BASE[base]
    use = {k: spec[k] for k in TH_COLOURS if isinstance(spec.get(k), str) and TH_HEX.fullmatch(spec[k])}
    dropped = []
    for _ in range(8):
        o = _th_build(B, use)
        val = lambda t: _th_rgb(o.get(t) or B[t])
        fails = [(x[0], x[1], _th_ratio(val(x[0]), val(x[1]))) for x in TH_PAIRS
                 if _th_ratio(val(x[0]), val(x[1])) < (x[2] if len(x) > 2 else 4.5)]
        if not fails:
            return {"base": base, "tokens": o, "dropped": dropped}
        hit = {}
        for f, b, r in fails:
            d = _th_owes(f, o, use) + _th_owes(b, o, use)
            pick = [k for k in d if k not in ("paper", "ink")]
            for k in (pick or d):
                hit.setdefault(k, (f, b, r))
        if not hit:
            break
        for k, (f, b, r) in hit.items():
            use.pop(k, None)
            dropped.append((k, f + " on " + b, round(r * 100) / 100))
    return {"base": base, "tokens": {}, "dropped": dropped}


def check_theme(f, n, code, in_module, have_theme):
    """A `booklet theme` block: key: value lines, one per booklet, outside every module fence."""
    if in_module:
        err(f, f"line {n}: a theme belongs to the booklet, not to a module (put the theme block outside the module's fence)")
        return
    if have_theme:
        err(f, f"line {n}: a booklet has one theme block; this is a second")
        return
    spec = {}
    for off, raw in enumerate(code.split("\n")):
        ln = raw.strip()
        if not ln:
            continue
        at = n + 1 + off
        m = re.match(r'^([A-Za-z][A-Za-z0-9_-]*):[ \t]*(.*)$', ln)
        if not m:
            err(f, f"line {at}: a theme line is written `key: value` (found {ln!r})")
            continue
        key, val = m.group(1).lower(), m.group(2).strip()
        if len(val) >= 2 and ((val[0] == '"' and val[-1] == '"') or (val[0] == "'" and val[-1] == "'")):
            val = val[1:-1]
        lists = {"base": TH_BASES, "font": TH_FONTS, "density": TH_DENSITIES, "style": TH_STYLES}
        if key in lists:
            if val in lists[key]:
                spec[key] = val
            else:
                err(f, f"line {at}: the theme's `{key}: {val}` is not one of {', '.join(lists[key])}")
        elif key in TH_COLOURS:
            if TH_HEX.fullmatch(val):
                spec[key] = val.lower()
            else:
                err(f, f"line {at}: the theme's `{key}: {val}` must be a hex colour, #rgb or #rrggbb (no names, no rgb(), no CSS)")
        else:
            err(f, f"line {at}: a theme has no setting {key!r} (it takes base, paper, ink, accent, good, warn, bad, font, density, style)")
    for key, pair, ratio in theme_derive(spec)["dropped"]:
        warn(f, f"line {n}: the theme's `{key}` leaves {pair} at {ratio}:1, under 4.5 to 1, so the renderer will use the base theme's {key} instead")


# ---- Rows (format 0.5): `> [!row]` ... `> [!row|end]` -----------------------------------------------
def row_cells(rows):
    """How many cells a row's lines make, by the renderer's rule: each heading at the shallowest level used
    starts a cell (what comes before the first is one more); with no headings each block is a cell."""
    heads, fence, blocks, cur = [], None, [], False
    first_content = None
    for i, ln in enumerate(rows):
        fm_ = re.match(r'^ {0,3}(`{3,}|~{3,})(.*)$', ln)
        if fm_:
            if fence is None:
                fence = fm_.group(1)[0]
            elif fm_.group(1)[0] == fence and not fm_.group(2).strip():
                fence = None
            if first_content is None:
                first_content = i
            cur = True
            continue
        if fence:
            continue
        h = re.match(r'^ {0,3}(#{1,6})[ \t]+\S', ln)
        if h:
            heads.append((i, len(h.group(1))))
        if ln.strip():
            if first_content is None:
                first_content = i
            if not cur:
                blocks.append(i)
            cur = True
        else:
            cur = False
    if first_content is None:
        return 0
    if heads:
        lo = min(l for _, l in heads)
        starts = [i for i, l in heads if l == lo]
        return len(starts) + (1 if first_content < starts[0] else 0)
    return len(blocks)


BULLET = re.compile(r'^[ \t]*[-*+][ \t]+(?:\[[ xX]\][ \t]+)?(.*)$')
TASK = re.compile(r'^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+')
OPTION = TASK
NUMBERED = re.compile(r'^[ \t]*([0-9]+)[.)][ \t]+(.*)$')


def list_below(lines, i, pattern):
    """The lines of one list straight under line i (zero or one blank line
    between): returns (the pattern's matches, the index after the list)."""
    j, blanks = i, 0
    while j < len(lines) and not lines[j].strip():
        j += 1
        blanks += 1
        if blanks > 1:
            return [], i
    out = []
    while j < len(lines):
        m = pattern.match(lines[j])
        if not m:
            break
        out.append(m)
        j += 1
    return (out, j) if out else ([], i)


NESTED_BULLET = re.compile(r'^[ \t]*[-*+][ \t]+(.*)$')


def indent_of(line):
    """A line's indent, a tab counted as four spaces (the renderer's `indentOf`)."""
    return len(re.match(r'^[ \t]*', line).group(0).replace("\t", "    "))


def nested_in(items):
    """The positions, in a bulleted list's matches, of the bullets written deeper than the one before them."""
    return [k for k in range(1, len(items)) if indent_of(items[k].string) > indent_of(items[k - 1].string)]


def text_col_of(line):
    """The column where an option's own text starts: the `[` of its box (two for `- [ ]`). A nested bullet is a reply only from here on."""
    m = re.match(r'^([ \t]*[-*+][ \t]+)\[', line)
    return len(m.group(1).replace("\t", "    ")) if m else indent_of(line) + 2


def option_list_below(lines, i):
    """The task list of a choice or multi straight under line i (zero or one blank line between), with each option's replies
    (SPEC.md section 5), read as the renderer reads it: a bullet written at least as far in as its option's text is that option's reply
    (each nested bullet one line of it), and a line that is no bullet, indented deeper than the bullet above it, goes on with it.
    Returns (the option matches, the index after the list, the indexes of the reply lines, the column where the last option's text
    starts)."""
    j, blanks = i, 0
    while j < len(lines) and not lines[j].strip():
        j += 1
        blanks += 1
        if blanks > 1:
            return [], i, [], 0
    out, replies, at, bullet = [], [], 0, -1
    while j < len(lines):
        m = OPTION.match(lines[j])
        if m:
            out.append(m)
            at, bullet = text_col_of(lines[j]), -1
            j += 1
            continue
        if not out or not lines[j].strip():
            break
        b = NESTED_BULLET.match(lines[j])
        ind = indent_of(lines[j])
        if b and ind >= at:
            bullet = ind
        elif not b and bullet >= 0 and ind > bullet:
            pass
        else:
            break
        replies.append(j)
        j += 1
    return (out, j, replies, at) if out else ([], i, [], 0)


# any line that starts like a Booklet line, readable or not (the renderer's `calloutLine`)
CALLOUT_ANY = re.compile(r'^>[ \t]?\[!')
FENCE_LINE = re.compile(r'^ {0,3}(`{3,}|~{3,})(.*)$')
RECORD_KINDS = ("answers", "entries", "draft")
DESIGN_KINDS = ("widget", "data", "theme", "query")


def fence_end(lines, i, mark):
    """The index of the line that closes the fence opened at line i by `mark`, or len(lines) if it never closes."""
    k = i + 1
    while k < len(lines):
        c = re.match(r'^ {0,3}(`{3,}|~{3,})[ \t]*$', lines[k])
        if c and c.group(1)[0] == mark[0] and len(c.group(1)) >= len(mark):
            break
        k += 1
    return k


def body_end(lines, i):
    """The index past the `>` lines that belong to the Booklet line at i. A `> [!` line ends them, readable or not."""
    k = i + 1
    while k < len(lines) and lines[k].startswith(">") and not CALLOUT_ANY.match(lines[k]):
        k += 1
    return k


# what a Booklet line makes that plain Markdown does not (a question, a hint, structure): a callout in an activity holds
# the questions and hints among them, and any other callout draws them all as text
BOOKLET_KINDS = QUESTION_KINDS | {"hint", "solution", "activity", "module", "tab", "page", "row", "data", "records", "menu", "manifest", "notice", "copy"}


def quoted_queries(lines: list[str], i: int) -> tuple[list[int], list[tuple[int, str]]]:
    """Finds what the body of a callout holds, at any depth of `>` and not in a fence there, that only a callout in an activity reads.

    In any other callout a renderer shows them as text, a query as code (SPEC.md section 6).

    Args:
        lines: The file's lines.
        i: The index of the callout's own line.

    Returns:
        The line numbers of its `booklet query` blocks, and the line number and kind of each of its Booklet lines.
    """
    out: list[int] = []
    lns: list[tuple[int, str]] = []
    fence: str | None = None
    for k in range(i + 1, body_end(lines, i)):
        c = FENCE_LINE.match(re.sub(r'^(?:>[ \t]?)+', '', lines[k]))
        if fence:
            if c and c.group(1)[0] == fence[0] and len(c.group(1)) >= len(fence) and not c.group(2).strip():
                fence = None
        elif c:
            fence, w = c.group(1), c.group(2).split()
            if len(w) > 1 and w[0].lower() == "booklet" and w[1].lower() == "query":
                out.append(k + 1)
        else:
            t = re.sub(r'^>[ \t]?', '', lines[k])
            while t.startswith(">") and not CALLOUT_ANY.match(t):
                t = re.sub(r'^>[ \t]?', '', t)
            m = CALLOUT_LINE.match(t)
            if m and m.group(1).lower() in BOOKLET_KINDS:
                lns.append((k + 1, m.group(1).lower()))
    return out, lns


def holds_blocks(lines: list[str], i: int) -> bool:
    """Does the body of a callout hold, at any depth of `>`, a question, a copy or menu line, or a `booklet` fence?

    Such a callout in an activity holds them as a group does (SPEC.md section 6).

    Args:
        lines: The file's lines.
        i: The index of the callout's own line.

    Returns:
        True when the callout holds blocks.
    """
    for k in range(i + 1, body_end(lines, i)):
        t = re.sub(r'^(?:>[ \t]?)+', '', lines[k])
        m = CALLOUT_LINE.match("> " + t)
        if m and (m.group(1).lower() in QUESTION_KINDS or m.group(1).lower() in ("copy", "menu")):
            return True
        fm_ = FENCE_LINE.match(re.sub(r'^>[ \t]?', '', lines[k]))
        deeper = FENCE_LINE.match(t)
        if any(x and re.match(r'^booklet(?:[ \t]|$)', x.group(2).strip(), re.I) for x in (fm_, deeper)):
            return True
    return False


# what may open a stretch of a line that is not read as it stands: inline code, a comment of either kind, `<pre>` and `$$`
OPENERS = re.compile(r'`+|<!--|%%|<pre[\s>]|\$\$', re.I)


def closes(lines: list[str], i: int, col: int, mark: str, block: bool, stops: set[int]) -> tuple[int, int] | None:
    """Finds where the comment, `<pre>` or `$$` opened by a mark ends.

    Args:
        lines: The file's lines.
        i: The index of the opening mark's line.
        col: The column just after the opening mark.
        mark: The opening mark, in lower case.
        block: Whether the mark starts its line, so that a fence line does not end the search.
        stops: The indexes of the lines where a records region starts.

    Returns:
        The closing mark's line index and the column just after it, or None when nothing closes it.
    """
    close = {"<!--": "-->", "%%": "%%", "$$": "$$"}.get(mark, "</pre>")
    for k in range(i, len(lines)):
        if k in stops or (not block and k > i and FENCE_LINE.match(lines[k])):
            return None
        at = lines[k].lower().find(close, col if k == i else 0)
        if at >= 0:
            return k, at + len(close)
    return None


def seen_lines(lines: list[str], start: int, regions: dict[int, int]) -> tuple[set[int], list[str]]:
    """Says what a reader sees of each line, as the renderer does: a comment is not seen, and a mark in inline code opens none.

    Args:
        lines: The file's lines.
        start: The index of the first line read.
        regions: The first and last line index of each records region, which is not read.

    Returns:
        The indexes of the lines that start inside a comment, a `<pre>` or a `$$` block, and each line without its comments.
    """
    inside, seen, stops, i = set[int](), list(lines), set(regions), start
    while i < len(lines):
        if i in regions:
            i = regions[i] + 1
            continue
        fence = FENCE_LINE.match(lines[i])
        if fence:
            i = fence_end(lines, i, fence.group(1)) + 1
            continue
        col, kept = 0, ""
        while m := OPENERS.search(lines[i], col):
            mark, kept = m.group(0).lower(), kept + lines[i][col:m.start()]
            if mark[0] == "`":
                ends = [r.end() for r in re.finditer(r'`+', lines[i][m.end():]) if len(r.group(0)) == len(mark)]
                col = m.end() + (ends[0] if ends else 0)
                kept += lines[i][m.start():col]
                continue
            to = closes(lines, i, m.end(), mark, re.match(r'^ {0,3}$', lines[i][:m.start()]) is not None, stops)
            words = mark not in ("<!--", "%%")                        # `<pre>` and `$$` hold what a reader sees
            if to is None or (words and to[0] == i):
                col, kept = (m.end() if to is None else to[1]), kept + lines[i][m.start():m.end() if to is None else to[1]]
                continue
            if to[0] > i:
                seen[i] = kept + (lines[i][m.start():] if words else "")
                inside.update(range(i + 1, to[0] + 1))
                for k in range(i + 1, to[0]):
                    seen[k] = lines[k] if words else ""
                i, kept = to[0], lines[to[0]][:to[1]] if words else ""
            col = to[1]
        seen[i] = kept + lines[i][col:]
        i += 1
    return inside, seen


def check_out_of_bounds(f: str, lines: list[str], start: int, regions: list[tuple[int, int, bool]]) -> None:
    """Warns at each thing a reader would see outside every module and activity, after a module's end line.

    It is never drawn (SPEC.md section 3).

    Args:
        f: The file's path, as warnings name it.
        lines: The file's lines.
        start: The index of the first line after the front matter.
        regions: The records regions, as `records_regions` gives them.
    """
    ends = {r[0]: r[1] for r in regions}
    inside, seen = seen_lines(lines, start, ends)
    open_mod, past, in_run, i = None, None, False, start

    def say(n: int) -> None:
        """Warns at one line.

        Args:
            n: The line's index.
        """
        warn(f, f"line {n + 1}: this stands after the end of the module {past!r}, outside every module and activity, so it is not "
                f"drawn; move it into an activity")

    while i < len(lines):
        if i in ends:
            past, in_run, i = None, False, ends[i] + 1
            continue
        ln, hidden = lines[i], i in inside
        fence = None if hidden else FENCE_LINE.match(ln)
        if fence:
            k = fence_end(lines, i, fence.group(1))
            m = k + 1
            while m < len(lines) and not lines[m].strip():
                m += 1
            has_id = m < len(lines) and re.match(r'^\^[A-Za-z0-9-]+$', lines[m].strip())
            words = fence.group(2).split()
            what = words[1].lower() if len(words) > 1 and words[0].lower() == "booklet" else ""
            # a block placed by its id, a widget's, the theme and the data are used where they stand
            if past and (what == "query" or not (has_id or what in ("widget", "data", "theme"))):
                say(i)
            in_run, i = False, (m if has_id else k) + 1
            continue
        if seen[i].strip() in ("", "%%"):                                  # a bare `%%` is nothing a reader sees
            in_run, i = False, i + 1
            continue
        mm = None if hidden else CALLOUT_LINE.match(ln)
        if mm:
            kind, in_run = mm.group(1).lower(), False
            w = callout_words(kind, mm.group(2))
            if kind == "module":
                if "end" in w["flags"]:
                    past, open_mod = open_mod, None
                else:
                    past, open_mod = None, w["id"] or ""
            elif kind in ("activity", "data", "records"):
                past = None
            elif past and kind not in ("menu", "page", "tab"):      # a page or tab line out here is an error of its own
                say(i)
            i = claim_end(kind, lines, i) if past else body_end(lines, i)
            continue
        if re.match(r'^ {0,3}\[\^[A-Za-z0-9][A-Za-z0-9_.:-]*\]:', ln) and not hidden:
            in_run, i = False, i + 1
            while i < len(lines) and re.match(r'^[ \t]+\S', lines[i]):
                i += 1
            continue
        if re.match(r'^ {0,3}\[[^\]^][^\]]*\]:[ \t]*\S', ln):
            in_run, i = False, i + 1
            continue
        if past and not in_run:
            say(i)
        in_run, i = True, i + 1


def claim_end(kind, lines, i):
    """The index past everything the renderer reads as belonging to the Booklet line at i: its body, then the list straight under
    a choice, multi (a task list), scale (a numbered list), menu (bullets) or matrix (bullets, then numbered anchors)."""
    k = body_end(lines, i)
    if kind in ("choice", "multi"):
        got, k2, _, _ = option_list_below(lines, k)
        return k2 if got else k
    pat = {"scale": NUMBERED, "menu": BULLET, "matrix": BULLET}.get(kind)
    if pat:
        got, k2 = list_below(lines, k, pat)
        if got:
            k = k2
            if kind == "matrix":
                k = list_below(lines, k, NUMBERED)[1]
    return k


def records_regions(lines, start):
    """The records regions of a file, found the way the renderer finds them (SPEC.md section 8): from the `%%` directly before a
    records line (only blank lines between), or from the records line itself when no `%%` is there, to the `%%` that closes it, or
    the end of the file. Returns [(first line index, last line index, opened by `%%`, closed by `%%`, the records line's index)]."""
    regs, rs, via, rec_at, i = [], None, False, None, start
    while i < len(lines):
        ln = lines[i]
        fm_ = FENCE_LINE.match(ln)
        if fm_:
            i = fence_end(lines, i, fm_.group(1)) + 1
            continue
        if ln.strip() == "%%":
            if rs is not None:
                regs.append((rs, i, via, True, rec_at))
                rs = None
            else:
                j = i + 1
                while j < len(lines) and not lines[j].strip():
                    j += 1
                if j < len(lines) and re.match(r'^>[ \t]?\[!records\b', lines[j], re.I):
                    rs, via, rec_at = i, True, j
            i += 1
            continue
        mm = CALLOUT_LINE.match(ln)
        if mm:
            if mm.group(1).lower() == "records" and rs is None:
                rs, via, rec_at = i, False, i
            i = claim_end(mm.group(1).lower(), lines, i)
            continue
        i += 1
    if rs is not None:
        regs.append((rs, len(lines) - 1, via, False, rec_at))
    return regs


def icon_close(name, n=3):
    """Up to three names from the icon set that are close to `name`: the same words in another order (`check-circle`,
    `circle-check`), a close spelling (`compas`), or a name sharing a word of four letters or more (`calendar-days`)."""
    low = name.lower()
    words = set(re.split(r"[-_ ]+", low)) - {""}
    names = sorted(ICON_NAMES)
    out = [low] if low in ICON_NAMES and name != low else []          # `Check` -> `check`
    out += [c for c in names if set(c.split("-")) == words]
    out += [c for c in names if any(len(x) >= 4 and x in c.split("-") for x in words)]
    out += difflib.get_close_matches(low, names, n=n, cutoff=0.75)
    seen = []
    for c in out:
        if c not in seen and (c != low or name != low):
            seen.append(c)
    return seen[:n]


def icon_hint(name):
    near = icon_close(name)
    return f"; did you mean {', '.join('`' + c + '`' for c in near)}?" if near else ""


HTML_BLOCK_START = re.compile(r'^ {0,3}<[A-Za-z/!?]')
THEMATIC_BREAK = re.compile(r'^ {0,3}([-*_])([ \t]*\1){2,}[ \t]*$')


def continues_paragraph(line):
    """Would this line, straight under a callout's lines, continue their paragraph (Markdown's "lazy continuation")? Not when it is blank,
    starts a quote (`>`), or starts a block of its own: a fence, a heading, a thematic break, a list item or an HTML block."""
    if not line.strip() or line.startswith(">"):
        return False
    if (FENCE_LINE.match(line) or re.match(r'^ {0,3}#{1,6}([ \t]|$)', line) or THEMATIC_BREAK.match(line)
            or re.match(r'^ {0,3}[-*+][ \t]+\S', line) or re.match(r'^ {0,3}1[.)][ \t]+\S', line) or HTML_BLOCK_START.match(line)):
        return False
    return True


def check_settings(f, n, kind, w):
    """A line's settings against KIND_SETTINGS, and an unknown kind (SPEC.md section 4)."""
    allowed = KIND_SETTINGS.get(kind)
    if allowed is None:
        if w["id"] or w["set"] or w["flags"]:
            warn(f, f"line {n}: `{kind}` is not a kind this format defines, so a renderer shows the line as a "
                    f"callout and says it does not know the kind")
        return
    if w["id"] and kind not in NO_ID_KINDS and w["id"].lower() in {a for a in allowed if not a.endswith(":")}:
        warn(f, f"line {n}: `{w['id']}` is this {kind}'s id; settings follow the id")
    takes = ", ".join(("`" + s + "`") for s in allowed)
    said = f"it takes {takes}" if allowed else "it takes no settings at all"
    for key, val in w["set"].items():
        if key + ":" not in allowed:
            # `parent:` on an activity line lands here: it belongs to a page line (SPEC.md section 3, "An activity does not sit under another")
            err(f, f"line {n}: {'an' if kind[0] in 'aeiou' else 'a'} {kind} line takes no `{key}:` setting ({said})")
        elif key in NUMBER_SETTINGS and not re.fullmatch(r"-?[0-9]+(\.[0-9]+)?", val.strip()):
            err(f, f"line {n}: `{key}:{val}` must be a number")
        elif key == "earlier" and not re.fullmatch(EARLIER_VALUE, val):
            err(f, f"line {n}: `earlier:{val}` must be a whole number written in digits; a renderer ignores it and offers its default")
        elif key == "left" and not re.fullmatch(LEFT_VALUE, val):
            err(f, f"line {n}: `left:{val}` must be a whole number of seconds written in digits (`left:60`); a renderer ignores it and uses its default, 120")
        elif key == "icon" and "end" in w["flags"]:
            err(f, f"line {n}: a module's end line takes no `icon:` (write it on the opening line)")
        elif key == "icon" and val not in ICON_NAMES:
            err(f, f"line {n}: `icon:{val}` is not a name in Booklet's icon set (art/icons/), so a renderer ignores it" + icon_hint(val))
        elif key == "status" and val != "off":
            err(f, f"line {n}: `status:{val}` is not a setting a line takes (only `status:off`, which hides the card's status line); a renderer ignores it")
        elif key == "parent" and not ID_PATTERN.match(val):
            err(f, f"line {n}: `parent:{val}` must be a page id (letters, digits and dashes)")
        elif key == FOLD_KEY and val != FOLD_VALUE:
            err(f, f"line {n}: `{FOLD_KEY}:{val}` is not a setting a line takes (only `{FOLD_KEY}:{FOLD_VALUE}`, which starts the kept-entries list folded); a renderer ignores it")
    for flag in sorted(w["flags"]):
        if flag not in allowed:
            err(f, f"line {n}: a {kind} line takes no `{flag}` setting ({said})")
    if "daily" in w["flags"] and "repeat" not in w["flags"]:
        err(f, f"line {n}: `daily` needs `repeat` (write `repeat daily`)")
    if kind == "activity" and w["set"].get(FOLD_KEY) == FOLD_VALUE and "repeat" not in w["flags"]:
        warn(f, f"line {n}: `{FOLD_KEY}:{FOLD_VALUE}` folds the list of kept entries, and this activity keeps none (it is not `repeat`), so it does nothing")


def check_copies(f, copies, q_lines, block_ids, acts, menus):
    """What each copy line's `of:` names (SPEC.md section 6, "Copy"): a question of the line's own activity (a text, lines, choice, multi, scale,
    number or date question not asked for each pick of another), that question's `/solution` or `/hint` (the folded one straight under it),
    or a fenced block with a `^id` in the line's module (its fence and data section, then the shared data section)."""
    for c in copies:
        n, mod, seq = c["n"], c["mod"], c["seq"]
        mine = {q["id"]: q for q in q_lines if q["id"] and q["mod"] == mod and q["seq"] == seq and not q["bad"]}
        for word in c["words"]:
            m = COPY_WORD.match(word)
            if not m:
                err(f, f"line {n}: `{word}` in `of:` is not an id, or an id with `/solution` or `/hint` after it (letters, digits and dashes)")
                continue
            qid, part = m.group(1), m.group(2)
            q = mine.get(qid)
            if q:
                if q["kind"] not in COPY_KINDS:
                    err(f, f"line {n}: `{word}` in `of:` is a {q['kind']} question, and only {', '.join(COPY_KINDS[:-1])} and {COPY_KINDS[-1]} questions can be copied")
                elif "each" in q["set"]:
                    err(f, f"line {n}: `{word}` in `of:` is asked for each pick of another question, or for each row of a data block, and such a question cannot be copied")
                elif part and part not in q["parts"]:
                    err(f, f"line {n}: `{word}` in `of:` has no {part} folded (`> [!{part}]-`) straight under the question, so there is nothing to copy")
                continue
            if any(x["id"] == qid and x["mod"] == mod and not x["bad"] for x in q_lines):
                err(f, f"line {n}: `{word}` in `of:` is a question of another activity, and a copy line copies from its own")
                continue
            if part:
                err(f, f"line {n}: `{word}` in `of:` names no question of this activity")
                continue
            if qid in block_ids.get(mod, {}) or qid in block_ids.get(None, {}):
                continue
            if qid in acts.get(mod, {}) or (qid in menus and (mod in menus[qid] or None in menus[qid])):
                err(f, f"line {n}: `{word}` in `of:` is neither a question nor a block, so it cannot be copied")
            elif any(qid in t for k, t in block_ids.items() if k != mod):
                err(f, f"line {n}: `{word}` in `of:` is a block in another module only (a module reads its own blocks, or the data section's)")
            else:
                err(f, f"line {n}: `{word}` in `of:` names no question of this activity and no block of this module")


def check_each_earlier(f, q_lines, act_keeps, widget_engines, data_blocks=None, queries=None):
    """`each:` (SPEC.md section 5, "A question asked for each pick" and "A question asked for each row") and where `earlier:` can
    offer nothing (section 5, "Words the reader wrote before"). A question's source is a question or widget in its own activity,
    or a data block in reach. `queries` is (module, activity, `from:`) of every query, to tell whether anything draws a data block's
    rows in the question's activity."""
    data_blocks, queries = data_blocks or {}, queries or set()
    def engine(q):
        if q["kind"] != "widget" or not q["ref"]:
            return None
        own = widget_engines.get(q["mod"], {})
        return own.get(q["ref"]) if q["ref"] in own else widget_engines.get(None, {}).get(q["ref"])
    by_act = {}
    for q in q_lines:
        if q["id"]:
            by_act.setdefault(q["seq"], {}).setdefault(q["id"], q)
    for q in q_lines:
        s = q["set"].get("each")
        if s is None:
            continue
        s, qid, where = s.strip(), q["id"] or "?", f"line {q['n']}"
        src = by_act.get(q["seq"], {}).get(s) if s else None
        block = (data_blocks.get(q["mod"], {}).get(s) or data_blocks.get(None, {}).get(s)) if (s and src is None) else None
        if block is not None:
            # a data block in reach is a source too: the question is asked once for each of its rows, named by the row's `id`
            keys, bn, _, rows, _ = block
            if q["id"] and q["id"] == s:
                err(f, f"{where}: `each:{s}` names this question itself")
            elif not isinstance(keys, _AnyFields):
                allrows = list(walk_rows(rows))
                if any(not str(r.get("id", "")).strip() for r in allrows):
                    warn(f, f"{where}: `each:{s}` asks the question once for each row of ^{s}, and a row is named by its `id`: {sum(1 for r in allrows if not str(r.get('id', '')).strip())} row(s) carry none")
                ids = [str(r.get("id", "")).strip() for r in allrows if str(r.get("id", "")).strip()]
                for dup in sorted({x for x in ids if ids.count(x) > 1}):
                    warn(f, f"{where}: `each:{s}`: {ids.count(dup)} rows of ^{s} have the `id` {dup!r}; a row's answer is named by its `id`, so they share one")
                # a field that holds rows is the row's children, not a value or an answer: a renderer never asks a question about it (section 5)
                holders = [r for r in allrows if q["id"] and child_rows(r.get(q["id"])) is not None]
                if holders:
                    warn(f, f"{where}: `each:{s}`: the field {q['id']!r} holds rows (children) in {len(holders)} row(s) of ^{s}, and a field that holds rows is not an answer, so a renderer does not ask the question {q['id']!r} of those rows")
                if q["id"] and allrows and not any(q["id"] in r for r in allrows):
                    warn(f, f"{where}: `each:{s}` asks the question {q['id']!r} of every row, because no row of ^{s} carries a field named {q['id']!r} "
                            f"(a row that carries one is the only kind asked; check the field's name if you meant only some rows)")
            if (q["mod"], q["act"] or IMPLICIT_ACTIVITY, s) not in queries:
                warn(f, f"{where}: `each:{s}` is drawn in the rows of a view of ^{s}, and no query in this activity draws ^{s}, so the question is shown nowhere")
        elif not s:
            err(f, f"{where}: `each:` names nothing; write the id of a choice, a multi or a widget in this activity")
        elif s == qid:
            err(f, f"{where}: `each:{s}` names this question itself; a question is asked for each pick of another")
        elif src is None:
            err(f, f"{where}: `each:{s}` names no question or widget in this activity; a renderer ignores the setting")
        elif src["kind"] not in EACH_SOURCES:
            err(f, f"{where}: `each:{s}` names a {src['kind']} question; only a choice, a multi or a widget can be a source")
        elif src["set"].get("each") is not None:
            # a chain is an error on the line that names a follow-up, the `each:` a renderer drops (section 5); the follow-up
            # it names keeps its own
            err(f, f"{where}: `each:{s}` names a question that is itself asked for each pick (line {src['n']}); one level only")
        elif src["n"] > q["n"]:
            warn(f, f"{where}: `each:{s}` names a source on line {src['n']}, after this question; it should sit after its source")
    for q in q_lines:
        if q["set"].get("earlier") is None:
            continue
        where, eng = f"line {q['n']}", engine(q)
        if q["kind"] in ("choice", "multi") and "open" not in q["flags"]:
            warn(f, f"{where}: `earlier:` offers own options again, and this {q['kind']} has no `open`, so it offers nothing")
        elif q["kind"] == "widget" and "readonly" in q["flags"]:
            warn(f, f"{where}: `earlier:` on a `readonly` widget offers nothing: nothing is written there")
        elif q["kind"] == "widget" and eng == "grid-select":
            warn(f, f"{where}: `earlier:` does nothing on a grid-select widget: a word written in a cell is not offered again")
        elif not act_keeps.get(q["seq"], False) and not (eng == "svg-regions" or q["set"].get("each") is not None):
            warn(f, f"{where}: `earlier:` offers words from kept entries, and this activity keeps none (it is not `repeat`), so it offers nothing")


def id_word(s):
    """A name as an id, as the renderer makes one (idWord in booklet.html): accents dropped, lowercase, every run of anything
    but letters and digits one dash, at most 60 characters, then only ASCII letters, digits and dashes."""
    t = re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFKD", s or ""))
    t = re.sub(r"[\W_]+", "-", unicodedata.normalize("NFC", t).lower()).strip("-")[:60].rstrip("-")
    return re.sub(r"-{2,}", "-", re.sub(r"[^A-Za-z0-9-]+", "-", t).strip("-"))


def check_notice(f, n, w, lines, i, mod, has_activity, seen, in_content):
    """A module's notice: one callout inside the module's fence, before its first activity, with no id and no settings
    (checked with the rest of the line's settings), holding `key: value` lines for license, copyright, source and version."""
    if not (in_content and mod) or has_activity:
        err(f, f"line {n}: a notice belongs inside a module's fence, before the module's first activity")
        return
    if mod in seen:
        err(f, f"line {n}: the module {mod!r} has two notices (a module has one)")
    seen.add(mod)
    k = i + 1
    while k < len(lines) and lines[k].startswith(">") and not CALLOUT_ANY.match(lines[k]):
        body = re.sub(r'^>[ \t]?', '', lines[k]).strip()
        if body:
            kv = re.match(r'^([A-Za-z][A-Za-z0-9_-]*):[ \t]*(.*)$', body)
            if not kv:
                err(f, f"line {k + 1}: a notice line is written `key: value` (found {body!r})")
            elif kv.group(1).lower() not in NOTICE_KEYS:
                err(f, f"line {k + 1}: a notice has {', '.join(NOTICE_KEYS)}, not {kv.group(1)!r}")
        k += 1


def check_page_trees(f, page_scopes, tabs_in_act):
    """The pages of each tab (SPEC.md section 3, "Pages"). `page_scopes` maps (activity number, tab number) to that tab's page lines, in order,
    each {"id", "parent", "n"}; tab 0 is what comes before an activity's first tab line. A page there, in an activity that has tabs, is in the
    activity's opening, which is shown above every tab, so it is no page of any tab. Otherwise `parent:` means what it means on a list row: a
    parent that is not among the tab's pages puts the page at the top of the tab's tree, a page that is its own ancestor is drawn once, at the
    top, and of two pages with one id the first is the parent."""
    for (act, tab), pages in page_scopes.items():
        if tab == 0 and tabs_in_act.get(act, 0) > 0:
            for pg in pages:
                err(f, f"line {pg['n']}: a page line before the activity's first tab line stands in the activity's opening, which is shown above "
                       f"every tab, so it is no page of any tab; put it in a tab (below a tab line), or move the tab line above it")
            continue
        known = {}
        for pg in pages:
            known.setdefault(pg["id"], pg["n"])
        elsewhere = {p["id"] for (a2, t2), ps in page_scopes.items() if a2 == act and t2 != tab for p in ps}
        link, seen = {}, set()
        for pg in pages:
            if pg["id"] in seen:
                continue                                                # of two pages with one id the first is used
            seen.add(pg["id"])
            if pg["parent"]:
                link[pg["id"]] = (pg["parent"], pg["n"])
        for pid, (par, n) in link.items():
            if par not in known:
                why = (" (a page of another tab has that id: a page's parent is a page of its own tab)" if par in elsewhere
                       else " (the words before a tab's first page line are its first page and have no id, so no page can name it)")
                warn(f, f"line {n}: `parent:{par}` is not a page of this tab, so {pid!r} sits at the top of the tab's tree" + why)
        # a loop: walk each chain once, keeping what is already settled, so a chain thousands deep costs one pass
        settled, loops = set(), set()
        for start in link:
            if start in settled:
                continue
            path, on_path, cur = [], {}, start
            while cur is not None and cur in link and cur not in settled and cur not in on_path:
                on_path[cur] = len(path)
                path.append(cur)
                nxt = link[cur][0]
                cur = nxt if nxt in known else None
            if cur is not None and cur in on_path:
                loops.update(path[on_path[cur]:])
            settled.update(path)
        for pid in sorted(loops, key=lambda x: link[x][1]):
            par, n = link[pid]
            warn(f, f"line {n}: `parent:{par}` loops back to {pid!r} (it is its own ancestor), so it is drawn once, at the top of the tab's tree")


def check_format(f: str, text: str, fm: dict[str, str], folder: str | None = None) -> None:
    """Lints a v0.21 booklet. Every problem names its line.

    Args:
        f: The file's path, as messages name it.
        text: The file's text.
        fm: The front matter's keys and values.
        folder: The folder that files named by the note are looked for in, or None.
    """
    fm_title, fm_id = fm.get("title", ""), fm.get("id", "")
    lang = fm.get("lang", "")
    if not lang:
        err(f, "front matter has no `lang:` — a v0.21 file is written in one language; add `lang: en` (or es, es-AR, fr, or any other language tag)")
    else:
        why = lang_problem(lang)
        if why:
            err(f, f"front matter `lang: {lang}`: {why}; write a language tag such as en, es, es-AR or fr")
        elif lang_warning(lang):
            warn(f, lang_warning(lang))
    if not fm.get("title"):
        warn(f, "front matter has no `title:`")
    if "description" in fm and (not fm["description"].strip() or fm["description"].strip() in (">", "|", ">-", "|-", ">+", "|+")):
        warn(f, "front matter `description:` is empty or starts a multi-line value; the description is one line of plain words, written on the "
                "key's own line (leave the key out to use the first paragraph), so a reader that finds none goes back to the first paragraph")
    if "start" in fm and fm["start"] != "home":
        err(f, f"front matter `start: {fm['start']}`: the only value is `start: home` (a booklet that holds one activity or one module opens "
               "straight into it unless it says `start: home`); the renderer reports it and ignores it")
    check_media_from(f, text)
    check_submit(f, text)
    lines = text.replace("\r\n", "\n").split("\n")
    i = 0
    if lines and lines[0].strip() == "---":
        i = 1
        while i < len(lines) and lines[i].strip() != "---":
            i += 1
        i += 1
    # An id belongs to its module (SPEC.md section 4). Every table below is kept per scope: a module's id,
    # or None for the activities outside every fence (one module with no name) and for the data section
    # (blocks and menus outside every fence), which every module may also use.
    ids, block_ids, embeds, entry_refs = {}, {}, [], []
    acts = {}                # scope -> {activity id: line}
    page_scopes = {}         # (activity number, tab number) -> its page lines, in order (SPEC.md section 3, "Pages"); tab 0 is before the first tab line
    tabs_in_act = {}         # activity number -> how many tab lines it has
    mod_ids = {}             # module ids -> line
    note_defs = {}           # scope -> {footnote id: line}
    act_info, q_owner, cur_act, queries, any_module = {}, {}, None, [], False
    daily_acts = {}                              # module -> the ids of its `repeat daily` activities
    # every question line, for `each:` and `earlier:` (checked once the file is read); `act_seq` numbers the activity lines,
    # so two modules' activities with one id stay apart; `act_keeps` says whether each keeps entries
    q_lines, act_seq, act_keeps, widget_engines = [], 0, {0: False}, {}
    loose_questions = []   # questions before any activity line
    early_questions = []   # the same, with their line and kind, before the file's first module or activity line
    open_mod, open_line, section, seen_activity = None, 0, "content", False
    rec_id = None            # the module id on the records line the blocks below sit under (None: the line names none)
    rec_lines = []           # (line, id) of every records line that names a module, checked once the file is read
    data_scope = None        # the module a `> [!data|module-id]` section belongs to, until the next data, records, module or activity line
    notice_seen, mod_has_activity = set(), False
    # tabs (SPEC.md section 3): a module's, declared in its opening (module id -> {tab id: line}), and the open activity's;
    # how many activities each module has (a module of one has no screen of its own to show its tabs on)
    mod_tabs, act_tabs, in_act, mod_acts = {}, {}, False, {}
    tab_places = {}  # the tab lines so far among one activity's tabs ("act") or one module's (("module", its id)), for `tab-N`
    implicit, fence = True, None          # a file with no activity or module line is one activity (its tab lines are its tabs)
    for l in lines:
        fence, skip = fence_skip(l, fence)
        c = None if skip else CALLOUT_LINE.match(l)
        if c and c.group(1).lower() in ("activity", "module"):
            implicit = False
            break
    body_start = i
    menus, menu_uses, data_blocks, id_fields, act_ins = {}, [], {}, {}, []
    theme_seen = False
    rowst = {"open": None, "start": 0}
    noid_line = None         # the line of a module opened without an id, until something closes it
    listens = []             # (line number, first body index, index past the body) of every listen line, checked with the file's embeds
    last_q = False           # a question is straight above: a hint or solution here folds under it (the renderer's lastQ)
    cur_q = None             # that question's line in q_lines, with the folded hint or solution that are its own (`parts`)
    copies = []              # every copy line (SPEC.md section 6, "Copy"), checked once the file is read
    prev_prose = False       # the line above is prose in the renderer's buffer, so `---` under it makes it a heading
    regions = records_regions(lines, i)
    check_out_of_bounds(f, lines, i, regions)
    reg_at = {r[0]: r for r in regions}
    in_region, saved_section = None, "content"
    grp_ends = []            # (where its body ends, its kind) of each callout being read for the blocks it holds (SPEC.md section 6)

    def scope_mod():
        """The module a block, menu or footnote belongs to: the one whose fence holds it or whose data section it is
        under; None for a shared one (the plain data section) and for what sits outside every fence."""
        return open_mod if section == "content" else data_scope if section == "data" else None

    def close_row(end, why=None):
        """The open row ends at line index `end`: say what is wrong with it, or how thin it is."""
        o, body = rowst["open"], lines[rowst["start"]:end]
        rowst["open"] = None
        if why:
            err(f, f"line {o}: the row opened here {why}")
            return
        cells = row_cells(body)
        if cells == 0:
            warn(f, f"line {o}: this row is empty")
        elif cells == 1:
            warn(f, f"line {o}: this row has one cell, so nothing sits beside anything (start a second cell with another heading)")

    def check_record_block(n, info, code):
        """A fenced block inside the records region (SPEC.md section 8): a record is read, anything else is kept as written."""
        words = info.split()
        is_booklet = bool(words) and words[0].lower() == "booklet"
        what = words[1].lower() if len(words) > 1 else ""
        if not is_booklet or what in DESIGN_KINDS:
            shown = f"a `booklet {what}` block" if is_booklet else "a fenced block"
            warn(f, f"line {n}: {shown} inside the records region is not a record, so it is kept as written and not read; "
                    f"move it above the records, or delete it")
        elif what == "sync":
            return                      # a record SPEC.md defines (section 8) that this renderer keeps and does not read
        elif what not in RECORD_KINDS:
            warn(f, f"line {n}: `booklet {what}` is not a block this format defines")
        elif what != "answers" and len(words) < 3:
            warn(f, f"line {n}: `booklet {what}` names no activity, so it is kept as written and not read; write `booklet {what} my-activity`")
        else:
            try:
                obj = json.loads(code)
            except ValueError as e:
                err(f, f"line {n}: the `booklet {what}` block is not valid JSON ({e.msg}, its line {e.lineno}); a record that cannot be read is a reader's "
                       f"answers or entries the page cannot use, so fix the comma or quote")
                return
            if not isinstance(obj, dict):
                warn(f, f"line {n}: the `{info}` block holds no object, so it is kept as written and not read; write a JSON object, `{{ ... }}`")
                return
            if what != "entries":
                for key in ("$add", "$delete"):
                    if key in obj:
                        err(f, f"line {n}: `{key}` is kept only in an entry of a `booklet entries` block, and not in {'a draft' if what == 'draft' else 'answers'}")
            if what == "entries":
                items = obj.get("items")
                if not isinstance(items, list):
                    warn(f, f"line {n}: the `booklet entries {words[2]}` block holds no `items` list, so it is kept as written and not read; "
                            f"write `{{\"items\": [ ... ]}}`")
                elif not all(isinstance(e, dict) and e.get("ts") for e in items):
                    warn(f, f"line {n}: an entry in the `booklet entries {words[2]}` block has no `ts`, so the block is kept as written and not read; "
                            f"give every entry a `ts`, the time it was kept (`\"ts\": \"2026-09-27T14:02:00Z\"`)")
                if isinstance(items, list):
                    for e in items:
                        if isinstance(e, dict):
                            for why in act_problems(e):
                                err(f, f"line {n}: in the `booklet entries {words[2]}` block, {why}")
                            for key in ("$add", "$delete"):
                                pairs = e.get(key)
                                where_in = pairs[0].get("in") if isinstance(pairs, list) and len(pairs) == 1 and isinstance(pairs[0], dict) else None
                                if isinstance(where_in, str) and where_in:
                                    act_ins.append((n, words[2], key, where_in))
            if what != "answers":
                entry_refs.append((n, words[2], rec_id))

    while i < len(lines):
        while grp_ends and i >= grp_ends[-1][0]:
            grp_ends.pop()
            last_q = False                      # a hint after a group is not its last question's
        ln, n = lines[i], i + 1
        was_prose, prev_prose = prev_prose, False
        if i in reg_at:
            in_region, saved_section, section = reg_at[i], section, "records"
            rec_id = None
            if rowst["open"]:
                close_row(i, "runs into the records section")
            if not in_region[2]:
                warn(f, f"line {in_region[4] + 1}: the records section is not inside `%%` … `%%`; put the records region between `%%` lines "
                    f"(one above `> [!records]`, one after the last record) so editors hide it; the renderer reads it either way")
        if in_region:
            if ln.strip() == "%%" and i == in_region[1] and in_region[3]:
                in_region, section = None, saved_section        # the closing `%%`: the file is design again
                i += 1
                continue
            if not ln.strip() or (ln.strip() == "%%" and i == in_region[0]):
                i += 1
                continue
            fr = FENCE_LINE.match(ln)
            if fr:
                k = fence_end(lines, i, fr.group(1))
                m = k + 1
                while m < len(lines) and not lines[m].strip():
                    m += 1
                has_id = m < len(lines) and re.match(r'^\^([A-Za-z0-9-]+)$', lines[m].strip())
                if re.match(r'^booklet\b', fr.group(2).strip(), re.I) or has_id:
                    if k >= len(lines):
                        err(f, f"line {n}: a fence is opened and never closed")
                    check_record_block(n, fr.group(2).strip(), "\n".join(lines[i + 1:k]))
                    i = (m if has_id else k) + 1
                    continue
            else:
                mm = CALLOUT_LINE.match(ln)
                if mm:
                    kind = mm.group(1).lower()
                    if kind == "records":
                        w = callout_words(kind, mm.group(2))
                        check_settings(f, n, kind, w)
                        rec_id = w["id"]
                        if w["id"]:
                            rec_lines.append((n, w["id"]))
                    elif kind == "copy":
                        err(f, f"line {n}: a `> [!copy]` line cannot go in the records section (it holds records only, and a renderer keeps this line as "
                               f"written and draws no button); move it above the records")
                    else:
                        warn(f, f"line {n}: a `> [!{kind}]` line inside the records region is not a record, so it is kept as written and not read; "
                                f"move it above the records, or delete it")
                    i = claim_end(kind, lines, i)
                    continue
                if CALLOUT_ANY.match(ln):
                    warn(f, f"line {n}: this `> [!` line cannot be read (a Booklet line is written `> [!kind|id words] Title`), so it is left as text"
                            + (" and it ends the callout above it" if i > 0 and lines[i - 1].startswith(">") else ""))
                    i = body_end(lines, i)
                    continue
            start = i          # prose: it runs to the next record, Booklet line or `%%`
            while i < len(lines):
                l2 = lines[i]
                if l2.strip() == "%%" or CALLOUT_ANY.match(l2):
                    break
                f2 = FENCE_LINE.match(l2)
                if f2:
                    k = fence_end(lines, i, f2.group(1))
                    m = k + 1
                    while m < len(lines) and not lines[m].strip():
                        m += 1
                    if re.match(r'^booklet\b', f2.group(2).strip(), re.I) or (m < len(lines) and re.match(r'^\^[A-Za-z0-9-]+$', lines[m].strip())):
                        break
                    i = k + 1
                    continue
                i += 1
            warn(f, f"line {start + 1}: this text sits inside the records region, where only records are read, so it is kept as written and not read; "
                    f"move it above the records, or delete it")
            continue
        fm_ = re.match(r'^ {0,3}(`{3,}|~{3,})(.*)$', ln)
        if fm_:
            mark, info = fm_.group(1), fm_.group(2).strip()
            k = i + 1
            while k < len(lines):
                c = re.match(r'^ {0,3}(`{3,}|~{3,})[ \t]*$', lines[k])
                if c and c.group(1)[0] == mark[0] and len(c.group(1)) >= len(mark):
                    break
                k += 1
            if k >= len(lines):
                err(f, f"line {n}: a fence is opened and never closed")
            code = "\n".join(lines[i + 1:k])
            m = k + 1
            while m < len(lines) and not lines[m].strip():
                m += 1
            bid = None
            if m < len(lines):
                b = re.match(r'^\^([A-Za-z0-9-]+)$', lines[m].strip())
                if b:
                    bid = b.group(1)
                    bscope = scope_mod()
                    if bid in block_ids.setdefault(bscope, {}):
                        err(f, f"line {m + 1}: the block id ^{bid} is used twice" + (f" in the module {bscope!r}" if bscope else ""))
                    block_ids[bscope][bid] = info
            words = info.split()
            if not (words and words[0].lower() == "booklet") and not bid:
                last_q = False                      # a plain code fence is prose to the renderer
                prev_prose = True                   # and a `---` straight after it is no page break
            if words and words[0].lower() == "booklet" and len(words) > 1 and words[1].lower() == "query":
                last_q = False
                if section == "content":
                    queries.append((n, code, open_mod, cur_act))
                elif section == "data":
                    err(f, f"line {n}: a query belongs in an activity's prose, not in the data section")
                i = (m if bid else k) + 1
                continue
            if words and words[0].lower() == "booklet" and len(words) > 1 and words[1].lower() == "theme":
                in_module = bool(scope_mod())
                check_theme(f, n, code, in_module, theme_seen)
                theme_seen = theme_seen or not in_module
                i = (m if bid else k) + 1
                continue
            if words and words[0].lower() == "booklet":
                what = words[1].lower() if len(words) > 1 else ""
                if what in RECORD_KINDS or what == "sync":
                    warn(f, f"line {n}: a `booklet {what}` block outside the records region is not read; "
                            f"put it under a `> [!records]` line, inside `%%` … `%%`")
                    i = (m if bid else k) + 1
                    continue
                try:
                    # a data block that names a file (`booklet data file.json key.path`) may have an empty fence
                    obj = {} if (what == "data" and len(words) > 2 and not code.strip()) else json.loads(code)
                except ValueError as e:
                    err(f, f"line {n}: the `booklet {what}` block is not valid JSON ({e.msg}, its line {e.lineno})")
                    obj = None
                if what == "widget":
                    if not bid:
                        err(f, f"line {n}: a widget block needs a ^id on the line after it")
                    if isinstance(obj, dict) and bid:
                        widget_engines.setdefault(scope_mod(), {})[bid] = obj.get("engine")
                    if isinstance(obj, dict):
                        if not obj.get("engine"):
                            err(f, f"line {n}: the widget ^{bid} names no `engine`")
                        elif obj.get("engine") not in ENGINES:
                            err(f, f"line {n}: the widget ^{bid} names the engine {obj.get('engine')!r}, which is not one of {', '.join(ENGINES)}")
                        for cell in obj.get("cells") or []:
                            if isinstance(cell, dict) and "color" in cell:
                                col = cell["color"]
                                if not (isinstance(col, str) and col in COLOUR_NAMES):
                                    err(f, f"line {n}: the widget ^{bid} has the colour {col!r}, which is not a colour name ({', '.join(COLOUR_NAMES)})")
                        for fig in obj.get("figures") or []:
                            bad = svg_script_in((fig or {}).get("svg") or "") if isinstance(fig, dict) else None
                            if bad:
                                err(f, f"line {n}: the widget ^{bid} has {', '.join(bad)} in a figure — a figure is a drawing, never a program")
                elif what == "data":
                    if not bid:
                        err(f, f"line {n}: a data block needs a ^id on the line after it")
                    elif obj is not None and len(words) > 2:
                        found = {}
                        keys, nums, rows, edits = read_data_file(f, n, bid, words[2:], obj, folder, found)
                        id_fields.setdefault(scope_mod(), {})[bid] = check_id_keys(f, n, bid, obj, found.get("obj"), found.get("keys", keys))
                        check_row_fields(f, n, bid, rows)
                        data_blocks.setdefault(scope_mod(), {})[bid] = (keys, n, nums, rows, edits)
                    elif obj is not None:
                        why, rows, flds = data_problem(obj)
                        if why:
                            err(f, f"line {n}: the data block ^{bid} {why}")
                        else:
                            check_field_objects(f, n, bid, flds)
                            keys = set(flds) | {k for r in walk_rows(rows) for k in r}
                            id_fields.setdefault(scope_mod(), {})[bid] = check_id_keys(f, n, bid, obj, None, keys)
                            check_row_fields(f, n, bid, rows)
                            nums = {k for r in rows for k, v in r.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}
                            edits = {k for k, v in flds.items() if isinstance(v, dict) and v.get("edit") in EDIT_KINDS}
                            data_blocks.setdefault(scope_mod(), {})[bid] = (keys, n, nums, rows, edits)
                elif what != "sync":
                    warn(f, f"line {n}: `booklet {what}` is not a block this format defines")
            i = (m if bid else k) + 1
            continue
        nd = re.match(r'^\[\^([A-Za-z0-9][A-Za-z0-9_.:-]*)\]:[ \t]+\S', ln)
        if nd:
            nscope = scope_mod()
            seen_note = note_defs.setdefault(nscope, {})
            if nd.group(1) in seen_note:
                warn(f, f"line {n}: the footnote id [^{nd.group(1)}] is defined twice" + (f" in the module {nscope!r}" if nscope else "")
                        + f" (first on line {seen_note[nd.group(1)]}); a reader uses the first")
            else:
                seen_note[nd.group(1)] = n
        if rowst["open"] and not grp_ends and re.match(r'^ {0,3}([-*_])([ \t]*\1){2,}[ \t]*$', ln):
            prev = lines[i - 1] if i > 0 else ""
            under_text = prev.strip() and not prev.lstrip().startswith(">") and not re.match(r'^ {0,3}(`{3,}|~{3,})', prev)
            if not (ln.lstrip().startswith("-") and under_text):
                close_row(i, "runs into a page break")
        if OLD_ROW_END.match(ln):
            err(f, f"line {n}: `> [!row end]` is not a row's close (0.13); write `> [!row|end]`")
        mm = CALLOUT_LINE.match(ln)
        if mm:
            kind, w = mm.group(1).lower(), callout_words(mm.group(1).lower(), mm.group(2))
            where = f"line {n}"
            check_settings(f, n, kind, w)
            if grp_ends and kind == "page" and grp_ends[-1][1] != "group":
                warn(f, f"{where}: a `[!page]` line inside a `[!{grp_ends[-1][1]}]` is drawn as text, not read: a page is a part of an activity's "
                        f"tab; move it outside the callout")
                i = body_end(lines, i)
                continue
            if grp_ends and kind in ("module", "activity", "tab", "page", "row", "data", "records"):
                around = "a group" if grp_ends[-1][1] == "group" else f"a `[!{grp_ends[-1][1]}]`"
                err(f, f"{where}: a `[!{kind}]` line cannot go inside {around}, so a renderer ignores it (a callout holds text, questions and "
                       f"callouts); move it out of the callout")
                i = claim_end(kind, lines, i)
                continue
            # a callout in an activity holds blocks: its body is read as the file is, with one `>` less (the lines are unquoted here,
            # in place, and read in turn); a callout outside every activity holds text
            activity = section == "content" and (in_act or implicit)
            reads = (kind == "group" and section == "content" and (in_act or not (open_mod or (not (seen_activity or any_module) and not implicit)))
                     or activity and kind not in QUESTION_KINDS and (kind in KIND_SETTINGS or not (mm.group(2) or "").strip())
                     and holds_blocks(lines, i))
            if reads:
                end = body_end(lines, i)
                for k in range(i + 1, end):
                    lines[k] = re.sub(r'^>[ \t]?', '', lines[k])
                grp_ends.append((end, kind))
            else:
                qs, bl = quoted_queries(lines, i)
                if section != "content":
                    # a data section is not drawn: what is in its callouts is neither read nor shown as text or code
                    for q in qs + [q for q, _ in bl]:
                        warn(f, f"line {q}: this is inside a `[!{kind}]` in a data section, which is not drawn, so a renderer neither "
                                f"reads nor shows it; put it in a group in an activity")
                    qs, bl = [], []
                if activity:
                    bl = [(q, k2) for q, k2 in bl if k2 not in ("hint", "solution")]      # drawn as the callouts they are
                for q in qs:
                    warn(f, f"line {q}: a query view inside a callout (here a `[!{kind}]`) is not read: a callout outside every activity holds Markdown only, so a renderer draws the "
                            f"`booklet query` block as code; put it in an activity")
                for q, k2 in bl:
                    warn(f, f"line {q}: a `[!{k2}]` line inside a `[!{kind}]` is drawn as text, not read: a callout holds Booklet lines only "
                            f"in an activity; put it in one, or outside the callout")
            if rowst["open"] and kind in ("data", "records", "module", "activity", "tab"):
                close_row(i, "runs into " + {"module": "a module fence", "activity": "an activity line", "tab": "a tab line"}.get(kind, f"the {kind} section"))
            if kind == "notice":
                check_notice(f, n, w, lines, i, open_mod if section == "content" else None,
                             mod_has_activity, notice_seen, section == "content")
            if section == "data" and kind in ("module", "activity"):
                # a module or an activity line ends a data section: what follows is the booklet's own text again
                section, data_scope = "content", None
            if section == "data" and kind == "tab":
                warn(f, f"{where}: a tab line in a data section is not read (a data section holds blocks, menus and footnotes, "
                        f"not an activity's text); put the tab in an activity, or in a module's opening")
            if section == "data" and kind == "page":
                warn(f, f"{where}: a page line in a data section is not read (a data section holds blocks, menus and footnotes, "
                        f"not an activity's text); put the page in a tab of an activity")
            if section == "data" and kind == "copy":
                warn(f, f"{where}: a copy line in a data section is not read (a data section holds blocks, menus and footnotes, "
                        f"not an activity's text); put it in an activity")
            if kind in ("module", "data"):
                in_act = False
            if kind == "data":
                section = "data"
                data_scope = None
                if w["id"]:
                    if w["id"] in mod_ids:
                        data_scope = w["id"]
                    else:
                        err(f, f"{where}: this data section names the module {w['id']!r}, which the file has not opened")
            elif section == "content":
                if kind in ("menu", "manifest", "notice", "hint", "solution") or kind in QUESTION_KINDS or (kind == "row" and "end" in w["flags"]):
                    pass                                    # these leave the question above them its hint and solution
                else:
                    last_q = False
                if kind == "row":
                    if "end" in w["flags"]:
                        if not rowst["open"]:
                            err(f, f"{where}: a row is closed that was never opened")
                        else:
                            close_row(i)
                    elif rowst["open"]:
                        err(f, f"{where}: a row opens inside a row (rows do not nest)")
                    else:
                        rowst["open"], rowst["start"] = n, i + 1
                elif kind == "module":
                    if "end" in w["flags"]:
                        if not open_mod and noid_line:
                            err(f, f"{where}: this closes {w['id']!r}, but the module opened on line {noid_line} has no id, so nothing can close it")
                            noid_line = None
                        elif not open_mod:
                            err(f, f"{where}: a module is closed that was never opened")
                        elif w["id"] and w["id"] != open_mod:
                            err(f, f"{where}: this closes {w['id']!r}, but {open_mod!r} is open")
                        open_mod = None
                    else:
                        if open_mod:
                            err(f, f"{where}: {w['id']!r} opens before {open_mod!r} (line {open_line}) is closed")
                        if not w["id"]:
                            err(f, f"{where}: a module line needs an id; write `> [!module|my-module] Title` (and close it with `> [!module|my-module end]`)")
                        open_mod, open_line = w["id"], n
                        noid_line = None if w["id"] else n
                        mod_has_activity = False
                        any_module = True
                        if w["id"]:
                            if w["id"] in mod_ids:
                                err(f, f"{where}: the module id {w['id']!r} is also used on line {mod_ids[w['id']]}")
                            mod_ids.setdefault(w["id"], n)
                elif kind == "tab":
                    # an activity's tab, or one of a module's declared in its opening; its id is the one written, else its name's,
                    # else (a name that leaves nothing, `日本語`) `tab-` and its place among the tabs there, as a renderer makes it
                    place_key = "act" if in_act or implicit else ("module", open_mod)
                    place = tab_places[place_key] = tab_places.get(place_key, 0) + 1
                    tid = (w["id"] if w["id"] and ID_PATTERN.match(w["id"]) else id_word(mm.group(4).strip())) or f"tab-{place}"
                    if w["id"] and not ID_PATTERN.match(w["id"]):
                        err(f, f"{where}: the tab id {w['id']!r} may hold only letters, digits and dashes")
                    if place_key == "act":
                        tabs_in_act[act_seq] = place
                    table = act_tabs if in_act or implicit else mod_tabs.setdefault(open_mod, {}) if open_mod else None
                    if table is None:
                        err(f, f"{where}: a tab line belongs inside an activity, or in a module's opening (before its first activity), "
                               f"so a renderer ignores it")
                    elif tid and tid in table:
                        err(f, f"{where}: this tab's id is {tid!r}, the same as the tab on line {table[tid]} in this "
                               + ("activity" if table is act_tabs else "module") + f"; give each tab its own name, or an id (`> [!tab|other-id] Name`). "
                               f"A renderer keeps both and numbers this one")
                    elif tid:
                        table[tid] = n
                    if not mm.group(4).strip():
                        warn(f, f"{where}: this tab has no name, so its tab shows its id; write `> [!tab] Name`")
                elif kind == "page":
                    # a named page (SPEC.md section 3, "Pages"): in an activity, in one of its tabs or anywhere in an activity with no tab
                    # line; never in a row, a group, an opening or outside every activity
                    if rowst["open"]:
                        err(f, f"{where}: a page line cannot go inside a row (the row opened on line {rowst['open']} is not closed), so a "
                               f"renderer ignores it; close the row first")
                    elif not (in_act or implicit):
                        err(f, f"{where}: a page line belongs inside an activity (in one of its tabs, or anywhere in an activity with no tab "
                               f"line); this one is " + ("in a module's opening" if open_mod else "outside every activity") + ", so a renderer ignores it")
                    else:
                        scope_key = (act_seq, tab_places.get("act", 0))
                        mates = page_scopes.setdefault(scope_key, [])
                        title = mm.group(4).strip()
                        wid = w["id"] if w["id"] and ID_PATTERN.match(w["id"]) else None
                        if w["id"] and not wid:
                            err(f, f"{where}: the page id {w['id']!r} may hold only letters, digits and dashes; a renderer makes the id from the title instead")
                        # the id is the one written, else the title made into an id, else `page-` and the page's place among the tab's pages
                        pid = wid or id_word(title) or f"page-{len(mates) + 1}"
                        twin = next((p for p in mates if p["id"] == pid), None)
                        if twin:
                            err(f, f"{where}: this page's id is {pid!r}, the same as the page on line {twin['n']} in this tab; give each page its own title, or an id "
                                   f"(`> [!page|other-id] Title`). A renderer keeps both and numbers this one")
                        mates.append({"id": pid, "parent": w["set"].get("parent"), "n": n})
                        if not title:
                            warn(f, f"{where}: this page has no title, so it shows its id; write `> [!page|{pid}] Title`")
                        if mm.group(3):
                            warn(f, f"{where}: a fold marker (`{mm.group(3)}`) means nothing on a page line, since a page is never folded; a renderer ignores it")
                elif kind == "activity":
                    seen_activity = True
                    mod_has_activity = True
                    in_act, act_tabs = True, {}
                    tab_places["act"] = 0
                    mod_acts[open_mod] = mod_acts.get(open_mod, 0) + 1
                    tab_set = w["set"].get("tab")
                    if tab_set is not None and tab_set not in mod_tabs.get(open_mod, {}):
                        err(f, f"{where}: `tab:{tab_set}` names no tab of " + (f"the module {open_mod!r}" if open_mod else "a module (this activity is outside every module)")
                               + "; a module's tabs are `> [!tab]` lines in its opening, before its first activity. A renderer puts the activity in the first tab")
                    cur_act = w["id"] or "(an activity with no id)"
                    act_seq += 1
                    act_keeps[act_seq] = "repeat" in w["flags"] or "daily" in w["flags"]
                    if not w["id"]:
                        err(f, f"{where}: an activity line needs an id; write `> [!activity|my-id] Title`. A kept entry is stored under the activity's "
                               f"id, so an id the renderer makes up from the title is lost the day the title changes, orphaning the entries")
                    if w["set"].get("status") == "off" and any(re.sub(r'^>[ \t]?', '', x).strip() for x in lines[i + 1:body_end(lines, i)]):
                        warn(f, f"{where}: `status:off` hides the card's status line, so the `>` lines under this activity line (its status text) are not drawn")
                    status_lines = [re.sub(r'^>[ \t]?', '', x) for x in lines[i + 1:body_end(lines, i)]]
                    if any(x.strip() for x in status_lines):
                        if any(re.match(r'^\s*(>|#{1,6}([ \t]|$)|[-*+][ \t]|\d+[.)][ \t]|`{3,}|~{3,})', x) for x in status_lines):
                            warn(f, f"{where}: a `>` line under this activity line is block syntax (a quote or nested callout, a heading, a list item or a code fence); "
                                    f"the lines under an activity line are its card's status text, one line of inline Markdown, so it would show as literal characters")
                    end = body_end(lines, i)
                    if end < len(lines) and continues_paragraph(lines[end]):
                        warn(f, f"line {end + 1}: text straight under the activity line" + (" and its `>` lines" if end > i + 1 else "") + ", with no blank line between, is read by Markdown "
                                f"and Obsidian as part of the callout, but a renderer takes it as the activity's own paragraph (its blurb); leave a blank line after the activity line" + (" and its `>` lines" if end > i + 1 else ""))
                    if w["id"]:
                        acts.setdefault(open_mod, {})[w["id"]] = n
                        act_info.setdefault(open_mod, {})[w["id"]] = (open_mod, "repeat" in w["flags"] or "daily" in w["flags"])
                        if "daily" in w["flags"]:
                            daily_acts.setdefault(open_mod, set()).add(w["id"])
                elif kind in QUESTION_KINDS:
                    if kind == "listen":
                        if act_keeps.get(act_seq, False):
                            err(f, f"{where}: a listen is answered once, so it cannot be in a `repeat` activity (a renderer draws it as a plain question); "
                                   f"put it in an activity that is not `repeat`")
                        listens.append((n, i + 1, body_end(lines, i)))
                    if w["id"] and cur_act:
                        q_owner.setdefault(open_mod, {})[w["id"]] = cur_act
                    elif w["id"]:
                        loose_questions.append(w["id"])
                        if not seen_activity and not any_module:
                            early_questions.append((n, kind))
                    if not w["id"]:
                        err(f, f"{where}: this {kind} question has no id, so its answer would have nowhere to go; write `> [!{kind}|my-id] Title`")
                    bad_q, e = False, None
                    if kind == "widget":
                        body = lines[i + 1:body_end(lines, i)]
                        e = re.search(r'!\[\[[^\]#|]*#\^([A-Za-z0-9-]+)', "\n".join(body))
                        if e:
                            embeds.append((n, e.group(1), open_mod))
                        else:
                            err(f, f"{where}: the widget {w['id']!r} names no data block (write ![[#^its-id]] under the line)")
                    ql = {"n": n, "id": w["id"], "kind": kind, "set": w["set"], "flags": w["flags"], "mod": open_mod, "seq": act_seq,
                          "ref": e.group(1) if e else None, "bad": False, "parts": {}, "act": cur_act}
                    q_lines.append(ql)
                    after_body = body_end(lines, i)        # a list is read from here: the renderer takes the body first
                    if kind == "matrix" and w["id"]:
                        items, after = list_below(lines, after_body, BULLET)
                        anchors, _ = list_below(lines, after, NUMBERED)
                        if not items:
                            err(f, f"{where}: the matrix {w['id']!r} has no items (a bulleted list under the line)")
                        if not anchors:
                            err(f, f"{where}: the matrix {w['id']!r} has no anchors (a numbered list under its items)")
                        for off in nested_in(items):
                            warn(f, f"line {after - len(items) + off + 1}: a nested bullet under a matrix item is read as another item, not as a reply: "
                                    f"only the options of a choice or multi take replies")
                        nums = [a.group(1).lstrip("0") or "0" for a in anchors]
                        dup = sorted({x for x in nums if nums.count(x) > 1}, key=int)
                        if dup:
                            err(f, f"{where}: the matrix {w['id']!r} repeats anchor number {', '.join(dup)} (each anchor needs its own number)")
                    if kind in ("choice", "multi") and w["id"]:
                        own, _, _, _ = option_list_below(lines, after_body)
                        if w["set"].get("menu"):
                            if own:
                                err(f, f"{where}: the question {w['id']!r} has both `menu:{w['set']['menu']}` and a list of its own (use one)")
                            menu_uses.append((n, w["set"]["menu"], open_mod))
                        elif not own:
                            bad_q = True
                            plain, _ = list_below(lines, after_body, BULLET)
                            err(f, f"{where}: this {kind} question {w['id']!r} has no options under it, so it is not drawn; write each option as a task list "
                                   f"item, `- [ ] Option`, straight under the line or after one blank line" + (" (the bullets under it are plain bullets, which a menu takes, not a choice)" if plain else ""))
                    if kind == "scale" and w["id"]:
                        anchors, _ = list_below(lines, after_body, NUMBERED)
                        if not anchors:
                            bad_q = True
                            plain, _ = list_below(lines, after_body, BULLET)
                            err(f, f"{where}: this scale question {w['id']!r} has no anchors under it, so it is not drawn; write them as a numbered list, "
                                   f"`1. Low`, `2. High`, straight under the line or after one blank line" + (" (the bullets under it are plain bullets, and a scale's anchors are numbered)" if plain else ""))
                        else:
                            nums = [a.group(1).lstrip("0") or "0" for a in anchors]
                            dup = sorted({x for x in nums if nums.count(x) > 1}, key=int)
                            if dup:
                                err(f, f"{where}: the scale {w['id']!r} repeats anchor number {', '.join(dup)}; the number is the stored answer, "
                                       f"so each anchor needs its own")
                    if kind in ("choice", "multi", "scale") and w["id"] and not bad_q:
                        if kind == "scale":
                            got, after_list = list_below(lines, after_body, NUMBERED)
                            text_at, reply_at = 0, []
                        else:
                            got, after_list, reply_at, text_at = option_list_below(lines, after_body)
                        nxt_line = lines[after_list] if after_list < len(lines) else ""
                        if got and nxt_line and re.match(r"^[ \t]+\S", nxt_line) and not (TASK if kind != "scale" else NUMBERED).match(nxt_line):
                            if kind == "scale" and NESTED_BULLET.match(nxt_line):
                                warn(f, f"line {after_list + 1}: a scale takes no replies (a nested bullet under an anchor): only the options of a choice or multi do, "
                                        f"so the list ends there and this line is read as text")
                            elif kind != "scale" and NESTED_BULLET.match(nxt_line) and indent_of(nxt_line) < text_at:
                                warn(f, f"line {after_list + 1}: a bullet under an option is its reply only when it is indented at least to the option's text "
                                        f"(two spaces under `- [ ]`); this one is not, so the list ends there and it is read as text")
                            elif kind != "scale" and after_list - 1 in reply_at:
                                warn(f, f"line {after_list + 1}: this line follows a reply but is neither a new bullet nor deeper than the reply's bullet, so the list ends "
                                        f"there and it is read as text: a reply's next line must be a new bullet, or sit deeper than the bullet")
                            else:
                                warn(f, f"line {after_list + 1}: the line after this list is indented, so the list ends there: put each option on one line")
                        elif got and kind != "scale" and after_list + 1 < len(lines) and not nxt_line.strip():
                            after_blank = lines[after_list + 1]
                            if OPTION.match(after_blank) or (NESTED_BULLET.match(after_blank) and indent_of(after_blank) > 0):
                                warn(f, f"line {after_list + 1}: a blank line ends the option list, so the options and replies after it are read as text "
                                        f"(with raw checkboxes), not as part of this question: remove the blank line")
                    if w["id"] and not bad_q:
                        last_q = True
                        cur_q = ql
                    ql["bad"] = bad_q
                    # Markdown lets only a list starting at 1 interrupt a paragraph:
                    # a list starting at 0 (or 2…) straight under the line joins its title
                    nxt = lines[i + 1] if i + 1 < len(lines) else ""
                    if re.match(r'^ {0,3}(?!1[.)])\d+[.)][ \t]', nxt):
                        err(f, f"line {n + 1}: a numbered list that does not start at 1 needs a blank line above it, "
                               f"or Markdown reads it as part of the question's title")
                elif kind in ("hint", "solution"):
                    if mm.group(3) != "-":
                        warn(f, f"{where}: a {kind} that is not folded is drawn open, outside its question; write `> [!{kind}]-`")
                    if not last_q:
                        warn(f, f"{where}: this {kind} is not directly under a question, so it is drawn on its own; put it straight under the question "
                                f"it belongs to, with nothing between (no text, no other callout)")
                    elif mm.group(3) == "-" and cur_q is not None and kind not in cur_q["parts"]:
                        cur_q["parts"][kind] = n          # the first folded one of each kind is the question's own (the renderer's q[k])
                elif kind == "copy":
                    # SPEC.md section 6, "Copy": `> [!copy|id of:a,b,c] Button label`; what it names is checked once the file is read
                    if not (in_act or implicit):
                        err(f, f"{where}: a copy line belongs inside an activity, so a renderer ignores it" +
                               (" (this one is in a module's opening)" if open_mod else " (this one is outside every activity)"))
                    elif "of" not in w["set"] or not w["set"]["of"].strip():
                        err(f, f"{where}: a copy line needs `of:` with the ids it copies, written with no spaces (`> [!copy|my-copy of:essay,essay/solution] Copy`); "
                               f"a renderer ignores a copy line without it")
                    else:
                        words = w["set"]["of"].split(",")
                        if "" in words:
                            err(f, f"{where}: `of:{w['set']['of']}` has an empty place between two commas; a renderer ignores the line")
                        else:
                            copies.append({"n": n, "words": words, "mod": open_mod, "seq": act_seq})
            if kind == "menu":
                items, after_menu = list_below(lines, body_end(lines, i), BULLET)
                if not items:
                    err(f, f"{where}: the menu {w['id']!r} has no items (a bulleted list under the line)")
                for off in nested_in(items):
                    warn(f, f"line {after_menu - len(items) + off + 1}: a nested bullet under a menu entry is read as another entry, not as a reply: "
                            f"only the options of a choice or multi take replies")
                for off, im in enumerate(items):
                    if re.match(r'^[ \t]*[-*+][ \t]+\[[xX]\]', im.string):
                        warn(f, f"line {after_menu - len(items) + off + 1}: a menu cannot mark a right answer; to have one, give the question its "
                                f"own task list (`- [x] Mars`) in place of `menu:`, or drop the `[x]`")
                if w["id"]:
                    menus.setdefault(w["id"], []).append(scope_mod())
            for key in (w["id"],) if kind in QUESTION_KINDS | {"module", "activity", "menu", "copy"} and w["id"] else ():
                if not ID_PATTERN.match(key):
                    err(f, f"line {n}: the id {key!r} may hold only letters, digits and dashes")
                if kind == "module":
                    continue          # module ids are kept in their own table, above
                # a module's activities, questions and menus share one namespace; a menu outside every fence is the data section's
                scope = open_mod
                if kind == "menu":
                    scope = scope_mod() or "\0shared"
                table = ids.setdefault(scope, {})
                if key in table:
                    err(f, f"line {n}: the id {key!r} is also used on line {table[key]}" + (f" in the module {scope!r}" if scope and scope != "\0shared" else ""))
                table.setdefault(key, n)
            i = i + 1 if reads else claim_end(kind, lines, i)
            continue
        # not a Booklet line: prose, a page break, or a line that starts like one and cannot be read
        if ln.strip() == "%%":
            prev_prose = was_prose              # a bare `%%` outside a region is nothing to the renderer: the line above still counts
            i += 1
            continue
        if re.match(r'^ {1,3}>[ \t]?\[!', ln):
            warn(f, f"line {n}: a Booklet line starts at the left edge; this one is indented, so it is read as text. Remove the spaces")
        if CALLOUT_ANY.match(ln) and not OLD_ROW_END.match(ln):
            warn(f, f"line {n}: this `> [!` line cannot be read (a Booklet line is written `> [!kind|id words] Title`: the kind is letters, digits and "
                    f"dashes), so it is left as text" + (", and it ends the callout above it" if i > 0 and lines[i - 1].startswith(">") else ""))
        if ln.strip():
            brk = re.match(r'^ {0,3}([-*_])([ \t]*\1){2,}[ \t]*$', ln)
            if brk and re.match(r'^ {0,3}-', ln) and was_prose and grp_ends:
                # in a group a thematic break is a rule, never a page break (SPEC.md section 6): no page-break advice there
                warn(f, f"line {n}: `{ln.strip()}` straight under text in a group makes that line a heading; for a rule, leave a blank "
                        f"line above it; for a heading, write `## …`")
            elif brk and re.match(r'^ {0,3}-', ln) and was_prose:
                warn(f, f"line {n}: `{ln.strip()}` straight under text makes that line a heading and is not a page break; write `***`, "
                        f"or leave a blank line above it; for a heading, write `## …`")
            last_q = False
            prev_prose = not brk or (re.match(r'^ {0,3}-', ln) is not None and was_prose)
        i += 1
    if rowst["open"]:
        close_row(len(lines), "is never closed")
    if not any(l.strip() for l in lines[body_start:]):
        warn(f, "this booklet holds nothing yet: no module and no activity (it opens as an empty booklet with this name)")
    if noid_line:
        err(f, f"line {noid_line}: the module opened here has no id, so it is never closed (an end line repeats the module's id)")
    if open_mod:
        err(f, f"line {open_line}: the module {open_mod!r} is opened and never closed")
    # a module of fewer than two activities has no screen of its own (its activity's screen is its screen), so the tabs its
    # opening declares, and the prose after them, are never drawn: said once, at its first tab line
    for mid, table in mod_tabs.items():
        if mid and table and mod_acts.get(mid, 0) < 2:
            warn(f, f"line {min(table.values())}: the module {mid!r} has " + ("one activity" if mod_acts.get(mid) else "no activity")
                    + ", so it has no screen of its own to show tabs on: its tab lines, and the prose after them, are never drawn. "
                      "Put that prose in the module's opening with no tab line, or tabs inside the activity")
    for n, mid, mod in menu_uses:
        # a menu is read in its own module first, then in the data section (a menu outside every fence), never in another module
        if mid not in menus:
            err(f, f"line {n}: `menu:{mid}` names no menu in this file (write `> [!menu|{mid}]` with a bulleted list)")
        elif mod not in menus[mid] and None not in menus[mid]:
            err(f, f"line {n}: `menu:{mid}` names a menu in another module only (a module reads its own menus, or the data section's)")
        elif mod is not None and mod not in menus[mid]:
            warn(f, f"line {n}: `menu:{mid}` is defined outside module {mod!r}, so the module would not travel whole")
    for n, ref, mod in embeds:
        # a block is read in its own module first, then in the data section, never in another module
        found = block_ids.get(mod, {}).get(ref) if mod in block_ids else None
        if found is None:
            found = block_ids.get(None, {}).get(ref)
        if found is None and any(ref in t for k, t in block_ids.items() if k != mod):
            err(f, f"line {n}: ![[#^{ref}]] points at a block in another module only (a module reads its own blocks, or the data section's)")
        elif found is None:
            err(f, f"line {n}: ![[#^{ref}]] points at no block in this file")
        elif not found.lower().startswith("booklet widget"):
            err(f, f"line {n}: ^{ref} is not a widget block")
    seen_queries = set()
    for _, qc, qm, qa in queries:
        fm_from = re.search(r'^[ \t]*from:[ \t]*(\S+)', qc, re.M)
        if fm_from:
            seen_queries.add((qm, qa or IMPLICIT_ACTIVITY, fm_from.group(1).strip("\"'")))
    check_each_earlier(f, q_lines, act_keeps, widget_engines, data_blocks, seen_queries)
    check_copies(f, copies, q_lines, block_ids, acts, menus)
    # A file with no activity line and no module line is one activity (SPEC section 3),
    # so its queries and questions belong to that one activity.
    if seen_activity or any_module:
        for n, kind in early_questions:
            err(f, f"line {n}: a {kind} question belongs inside an activity, not before the file's first module or activity line")
    if not seen_activity and not any_module:
        act_info.setdefault(None, {})[IMPLICIT_ACTIVITY] = (None, False)
        for q in loose_questions:
            q_owner.setdefault(None, {})[q] = IMPLICIT_ACTIVITY
        queries = [(n, code, mod, here or IMPLICIT_ACTIVITY) for n, code, mod, here in queries]
    for n, code, mod, here in queries:
        # the query's own module first, then the data section; what lies only in another module is told apart so it is reported as such
        a_view, q_view, d_view = {}, {}, {}
        for sc in [k for k in act_info if k != mod] + [mod]:
            for aid, info in act_info.get(sc, {}).items():
                a_view[aid] = info
        for sc in [k for k in q_owner if k != mod] + [mod]:
            for qid, aid in q_owner.get(sc, {}).items():
                q_view[qid] = aid if sc == mod else f"{sc}/{aid}"
                if sc != mod:
                    a_view.setdefault(f"{sc}/{aid}", act_info.get(sc, {}).get(aid, (sc, False)))
        d_ids = {}
        for sc in [k for k in data_blocks if k not in (mod, None)] + [None, mod]:
            for bid, (keys, ln, nums, rows, edits) in data_blocks.get(sc, {}).items():
                d_view[bid] = (sc, keys, nums, rows, edits)
                d_ids[bid] = id_fields.get(sc, {}).get(bid, set())
        asked = {q["id"]: q["set"]["each"].strip() for q in q_lines if q["id"] and q["mod"] == mod and q["set"].get("each") and q["set"]["each"].strip() in d_view}
        check_query(f, n, code, mod, here, a_view, q_view, any_module, d_view, asked, daily_acts.get(mod, set()) | daily_acts.get(None, set()), d_ids)
    known_blocks = {bid for table in data_blocks.values() for bid in table}
    for n, act_name, key, where_in in act_ins:
        if where_in not in known_blocks:
            warn(f, f"line {n}: in the `booklet entries {act_name}` block, the `{key}` pair's `in` names ^{where_in}, and the booklet has no data block with that id, "
                    "so a reader keeps the entry as written and does not apply or draw it")
    for scope, table in data_blocks.items():
        # a data block's id may not also be a question's or an activity's within its module (outside every fence: the module with no name)
        for bid, (_, n, _, _, _) in table.items():
            other = ids.get(scope, {})
            if bid in other:
                err(f, f"line {n}: the data block id ^{bid} is also the id on line {other[bid]}, so a query could not tell them apart")
    check_page_trees(f, page_scopes, tabs_in_act)
    # a records line is read by the exact id it carries: a module of this file, or an activity outside every module (the
    # activities outside a module are one module with no name). One naming neither is reported by the renderer, which keeps its
    # blocks as written and does not read them. A file with no activity line is one activity, named from its title: not checked.
    one_activity = not seen_activity and not any_module
    own = {re.sub(r"[^A-Za-z0-9-]+", "-", t.lower()).strip("-") for t in (fm_title, fm_id) if t} if one_activity else set()
    for n, rid in rec_lines:
        if rid not in mod_ids and rid not in acts.get(None, {}) and rid not in own:
            warn(f, f"line {n}: the records line names {rid!r}, which is no module of this file (nor an activity outside every module), "
                    f"so its blocks are kept as written and not read; name the module these records belong to; if that module is gone, delete them")
    for n, ref, rid in entry_refs:
        if rid and rid not in mod_ids and rid not in acts.get(None, {}) and rid not in own:
            continue                                         # a records line naming nothing: reported on that line
        scope = rid if rid in mod_ids else None
        if ref not in acts.get(scope, {}):
            warn(f, f"line {n}: records for {ref!r}, which no activity line names")
    # Booklet reads a block id or a footnote id in its own module. Obsidian reads `![[#^id]]` as the first block with that
    # id in the note, and Markdown reads `[^id]` and its definition across the whole file (Obsidian, GitHub), so a second
    # module's own id is shown as the first one's there.
    seen_at = {}
    for scope, table in block_ids.items():
        for bid in table:
            seen_at.setdefault(("block", bid), []).append(scope)
    for scope, table in note_defs.items():
        for nid in table:
            seen_at.setdefault(("footnote", nid), []).append(scope)
    for (what, key), scopes in sorted(seen_at.items(), key=lambda x: (x[0][0], x[0][1])):
        if len(scopes) > 1:
            names = " and ".join(("the module " + repr(sc)) if sc else "the data section or the activities outside every module" for sc in scopes)
            mark = f"^{key}" if what == "block" else f"[^{key}]"
            warn(f, f"the {what} id {mark} is used in {names}: Booklet reads each in its own module, but Obsidian and GitHub will show the first one for all of them")
    # after a records region the file is design again, and format 0.19 leaves it where it is when the file is saved (SPEC.md section 8):
    # said once, with what it holds, since a reader reads it as design but the records sit before it
    if regions:
        inside = set()
        for a, z, _, _, _ in regions:
            inside.update(range(a, z + 1))
        late = next((k for k in range(regions[0][0], len(lines)) if k not in inside and lines[k].strip()), None)
        if late is not None:
            counts, fence_after = {}, None
            for k in range(late, len(lines)):
                if k in inside:
                    continue
                fence_after, skip = fence_skip(lines[k], fence_after)
                cm = None if skip else CALLOUT_LINE.match(lines[k])
                if cm:
                    kd = cm.group(1).lower()
                    kd = "question" if kd in QUESTION_KINDS else kd
                    counts[kd] = counts.get(kd, 0) + 1
            # two regions with design between them (two saved booklets pasted together) are the one case the writer moves: all the design
            # goes above the regions (SPEC.md section 8, "Writing records back")
            between = len(regions) > 1 and any(k not in inside and lines[k].strip() for k in range(regions[0][0], regions[-1][1]))
            holds = ", ".join(f"{c} {kd} line{'' if c == 1 else 's'}" for kd, c in sorted(counts.items(), key=lambda x: (-x[1], x[0])))
            warn(f, f"line {late + 1}: this comes after the records region. It is read as design"
                    + (f" (it holds {holds})" if holds else " (it holds no Booklet line)")
                    + (" and ends inside a code fence that is never closed" if fence_after else "")
                    + ("; a save moves it, and the design between the regions, above the regions (the file has more than one)" if between else
                       "; a save leaves it where it is, after the records, so the design is in two places. Write it above the records if you want it with the rest"))
    check_links(f, lines)
    embeds_found = check_images(f, lines, folder)
    check_listens(f, embeds_found, listens)
    check_raw_html(f, lines, body_start, regions)
    check_prices(f, lines, body_start, regions)


def fence_skip(ln, fence):
    """Fenced-code tracking, one line at a time: `fence` is the fence character now open (or None), and the answer is
    (the fence after this line, whether to skip the line). A line that opens or closes a fence is skipped, and so is
    every line inside one. The two line-by-line checks below (images, links) share it."""
    m = re.match(r'^ {0,3}(`{3,}|~{3,})(.*)$', ln)
    if m:
        if fence is None:
            fence = m.group(1)[0]
        elif m.group(1)[0] == fence and not m.group(2).strip():
            fence = None
        return fence, True
    return fence, fence is not None


# Inline maths as the renderer reads it (INLINE_RE in booklet.html): a backslash escape, a code span, `$$display$$`, and `$inline$`,
# whose text starts and ends on something that is not a space and whose closing `$` is not followed by a digit.
MATH_RE = re.compile(
    r"\\[\\`*_{}\[\]()#+.!~=$<>|-]"
    r"|(?P<cf>`+)[\s\S]*?(?P=cf)"
    r"|\$\$[\s\S]+?\$\$"
    r"|\$(?P<math>(?:\\[\s\S]|[^\s$\\])(?:(?:\\[\s\S]|[^$\\])*?(?:\\[\s\S]|[^\s$\\]))?)\$(?![0-9])")


# a word of two letters or more standing on its own: a price carries one ("a month"), ordinary arithmetic ("7 + 5", "2x") does not
PRICE_WORD = re.compile(r"(?<![A-Za-z0-9\\])[A-Za-z]{2,}(?![A-Za-z0-9])")


def check_prices(f, lines, start, regions):
    """A price in prose that reads as a formula: `It costs $5 a month ($) or $50 a year` draws "5 a month (" in maths italics. Only a
    formula that starts with a digit is reported (a formula that starts with a letter is maths, and the maths in this repository's
    examples starts with one), and not one that carries maths markup (a backslash command, `^`, `_`, `{` or `=`)."""
    skip = set()
    for a, z, _, _, _ in regions:
        skip.update(range(a, z + 1))
    para, fence = [], None
    lines = re.sub(r"<!--.*?-->", lambda m: re.sub(r"[^\n]", " ", m.group()), "\n".join(lines), flags=re.S).split("\n")   # a comment is not read

    def flush():
        if not para:
            return
        text = "\n".join(t for _, t in para)
        for m in MATH_RE.finditer(text):
            formula = m.group("math")
            if formula and formula[0].isdigit() and not re.search(r"[\\^_{}=]", formula) and PRICE_WORD.search(formula):
                at = para[text.count("\n", 0, m.start())][0]
                formula = re.sub(r"\s+", " ", formula)
                shown = formula if len(formula) <= 30 else formula[:30] + "..."
                warn(f, f"line {at + 1}: `${shown}$` reads as a formula, drawn as maths, not as the text you wrote; "
                        f"if it is a price, write each dollar sign as `\\$` (`\\$5`)")
        para.clear()

    for k in range(start, len(lines)):
        ln = lines[k]
        fence, skipped = fence_skip(ln, fence)
        if k in skip or skipped or not ln.strip():
            flush()
            continue
        # a booklet line (its title) and each list item are their own words: a `$` there does not pair with one on the next line
        stripped = re.sub(r"^>[ \t]?", "", ln)
        line = bool(re.match(r"^>[ \t]*\[!", ln))
        if line or re.match(r"^\s*(?:[-*+]|\d+[.)])\s", stripped):
            flush()
        para.append((k, stripped))
        if line:
            flush()
    flush()


# ---- Images, audio and video: embeds (SPEC.md section 6, "Images" and "Audio and video") ----------------------------------
# The extension of an embed's target says whether it is an image, audio or video, in any case. A relative path is fine for all
# three, and a renderer reads it from the host's store or its default folder; the part rules are checked beside it.
IMAGE_EXTS = ("svg", "png", "jpg", "jpeg", "webp", "gif")
# audio and video: the extensions every reader should play, and the ones that are allowed and may not play everywhere
AUDIO_EXTS = ("mp3", "m4a", "ogg", "opus", "wav")
AUDIO_EXTS_LESS = ("flac", "3gp")
VIDEO_EXTS = ("mp4", "webm")                      # `.webm` is video: a video player also plays a file with sound only
VIDEO_EXTS_LESS = ("mov", "mkv", "ogv")
EMBED_PATH = re.compile(r'^(?=.{1,200}$)[A-Za-z0-9_./-]+\.(?:' + "|".join(IMAGE_EXTS + AUDIO_EXTS + AUDIO_EXTS_LESS + VIDEO_EXTS + VIDEO_EXTS_LESS) + r')$', re.I)
# the raw HTML that plays media or frames another page (SPEC.md section 6, "Not part of the format"): an error
RAW_MEDIA_TAGS = ("audio", "video", "source", "track", "iframe", "frame", "object", "embed", "script")
RAW_MEDIA_TAG = re.compile(r'<(' + "|".join(RAW_MEDIA_TAGS) + r')(?=[\s/>])', re.I)


def embed_ext(address):
    """The extension of an address's path, lowercase, or None when its last part has none. A query or fragment is not part of it,
    and neither is the host of a remote address."""
    path = re.split(r'[?#]', address, maxsplit=1)[0]
    path = re.sub(r'^(?:[A-Za-z][A-Za-z0-9+.-]*:)?//[^/]*', '', path)
    m = re.search(r'\.([A-Za-z0-9]+)$', path.split("/")[-1])
    return m.group(1).lower() if m else None


def embed_kind(ext):
    """image, audio or video, as the extension says; None for an extension that is none of them (or no extension)."""
    if ext in IMAGE_EXTS:
        return "image"
    if ext in AUDIO_EXTS + AUDIO_EXTS_LESS:
        return "audio"
    if ext in VIDEO_EXTS + VIDEO_EXTS_LESS:
        return "video"
    return None


def collect_embeds(lines):
    """Every image, audio and video embed in the file as (line number, address as written, how it was written: inline, ref or wiki).
    Reference-style embeds are read through their `[id]: address` definitions; an Obsidian file embed `![[name.ext|300]]` is its
    target without the size suffix; a block embed (`![[#^id]]`) is a block, never a file, and is left out. Code fences and inline code
    are not embeds."""
    fence, defs, found = None, {}, []
    for k, ln in enumerate(lines):
        fence, skip = fence_skip(ln, fence)
        if skip:
            continue
        bare = re.sub(r'`[^`]*`', '', ln)
        d = re.match(r'^ {0,3}\[([^\]]+)\]:[ \t]*(<[^>]*>|\S+)', bare)
        if d:
            defs[d.group(1).strip().lower()] = d.group(2).strip("<>")
        for m in re.finditer(r'!\[[^\]]*\]\((<[^>]*>|(?:[^()\s]|\([^()\s]*\))*)(?:\s+"[^"]*"|\s+\'[^\']*\')?\)', bare):
            found.append((k + 1, m.group(1).strip("<>"), "inline"))
        for m in re.finditer(r'!\[([^\]]*)\]\[([^\]]*)\]', bare):
            found.append((k + 1, ("ref", (m.group(2) or m.group(1)).strip().lower()), "ref"))
        for m in re.finditer(r'!\[\[([^\]]*)\]\]', bare):
            target = m.group(1).split("|", 1)[0].strip()
            if target.startswith("#") or "#^" in target:
                continue
            found.append((k + 1, target, "wiki"))
    out = []
    for n, a, how in found:
        if isinstance(a, tuple):
            a = defs.get(a[1])
            if a is None:
                continue
        out.append((n, a, how))
    return out


def has_transcript(lines, k):
    """Whether a folded callout stands directly after the embed on index k: the next thing after the embed's own callout (or the
    embed's line, if it is in none) once blank lines are passed (SPEC.md section 6, "A transcript")."""
    j = k + 1
    if lines[k].startswith(">"):
        while j < len(lines) and lines[j].startswith(">") and not CALLOUT_ANY.match(lines[j]):
            j += 1
    while j < len(lines) and not lines[j].strip():
        j += 1
    return j < len(lines) and re.match(r'^>[ \t]?\[![^\]]*\]-', lines[j]) is not None


def check_images(f, lines, folder=None):
    """An image is linked, never embedded, and a renderer fetches an image only from a store its host declares, or
    (the reference renderer, on a page that declares none) from its default folder, `modules/` beside it (SPEC.md
    section 6). A remote address (`http:`, `https:`, or one that starts `//`) is a warning: a renderer does
    not fetch it. An address with any other scheme (`data:`, `javascript:`, `file:` ...) is an error. A relative path
    is fine, but a warning when it is one the renderer never reads (a `..`, a leading `/`, a character outside
    letters, digits and `_ . / -`, or an extension it does not draw). Reference-style
    images are read through their `[id]: address` definitions; code fences and inline code are not images.
    Audio and video use the same syntax, and the extension says which an embed is ("Audio and video"): an `https:` address
    is allowed (a reader asks before it loads anything), an `http:` one or one that starts `//` is a warning, an extension that
    may not play everywhere is a warning, a local video with no transcript is a warning, an `![[name.ext]]` bare name that
    does not resolve beside the file (given `folder`, the booklet's own) is a warning, and an address with no media extension
    written in the image syntax is an error: it is a link. Returns the embeds found, (line number, address, form)."""
    embeds = collect_embeds(lines)
    for n, a, how in embeds:
        flat = re.sub(r'[\x00-\x1f\s]', '', a)
        scheme = re.match(r'^([A-Za-z][A-Za-z0-9+.-]*):', flat)
        shown = a if len(a) <= 60 else a[:60] + "..."
        ext = embed_ext(flat)
        kind = embed_kind(ext)
        noun = kind if kind in ("audio", "video") else "image"
        remote = flat.startswith("//") or (scheme and scheme.group(1).lower() in ("http", "https"))
        if remote:
            if ext is None:
                err(f, f"line {n}: the {noun} {shown} is a remote address with no media extension, so it is a link, never an embed "
                       f"(a video service's page is one); write it as a link, `[words](address)`, without the `!`")
            elif kind in ("audio", "video"):
                if flat.startswith("//") or scheme.group(1).lower() == "http":
                    warn(f, f"line {n}: the {noun} {shown} has an address that is not `https:`; a renderer never uses an `http:` address or one that starts `//`, "
                            f"so it shows the alt text and the address as a link")
                elif ext in AUDIO_EXTS_LESS + VIDEO_EXTS_LESS:
                    warn(f, f"line {n}: the {noun} {shown} ends in .{ext}, which may not play in every reader; "
                            + ("write .mp3, .m4a, .ogg, .opus or .wav" if kind == "audio" else "write .mp4 or .webm") + " where you can")
            else:
                warn(f, f"line {n}: the image {shown} has a remote address; a renderer does not fetch remote images, so it shows the alt text and the address as text")
        elif scheme:
            err(f, f"line {n}: the image {shown} has an address with the scheme `{scheme.group(1).lower()}:`; an image is linked by a relative path, never embedded or given another scheme")
        else:
            if not EMBED_PATH.match(a) or any(p == "" or p.startswith(".") for p in a.split("/")):
                if kind in ("audio", "video"):
                    warn(f, f"line {n}: the {noun} {shown} is not a path the renderer reads from a store or its default folder (letters, digits, _ . / - only, at most 200 characters, no empty part and no part that begins with a dot so no .. and no ./, no leading /); it shows the alt text and the address as text")
                else:
                    warn(f, f"line {n}: the image {shown} is not a path the renderer reads from a store or its default folder (letters, digits, _ . / - only, at most 200 characters, no empty part and no part that begins with a dot so no .. and no ./, no leading /, ending .svg, .png, .jpg, .jpeg, .webp or .gif, or an audio or video extension); it shows the alt text and the address as text")
            else:
                if ext in AUDIO_EXTS_LESS + VIDEO_EXTS_LESS:
                    warn(f, f"line {n}: the {noun} {shown} ends in .{ext}, which may not play in every reader; "
                            + ("write .mp3, .m4a, .ogg, .opus or .wav" if kind == "audio" else "write .mp4 or .webm") + " where you can")
                if how == "wiki" and "/" not in a and folder is not None and not (pathlib.Path(folder) / a).exists():
                    warn(f, f"line {n}: ![[{a}]] is a bare name, and no file of that name is beside this booklet; Obsidian finds a file anywhere in its vault by name, "
                            f"but any other reader reads it as a path beside the booklet, so put the file there or write its path")
            if kind == "video" and not has_transcript(lines, n - 1):
                warn(f, f"line {n}: the video {shown} has no transcript; straight after it add a folded callout, `> [!note]- Transcript`, "
                        f"with what is said and shown, for a reader who cannot watch it")
    return embeds


def check_listens(f, embeds, listens):
    """A `listen` holds one piece of media (SPEC.md section 5, "Listen"): more than one audio or video embed under it is an error.
    `listens` is (the listen line's number, index of its first body line, index past its body)."""
    for n, lo, hi in listens:
        media = [e for e in embeds if lo < e[0] <= hi and embed_kind(embed_ext(re.sub(r'[\x00-\x1f\s]', '', e[1]))) in ("audio", "video")]
        if len(media) > 1:
            err(f, f"line {n}: this listen holds {len(media)} audio or video embeds (lines {', '.join(str(e[0]) for e in media)}); "
                   f"a listen plays one piece of media, so keep one and give the other its own listen")


def check_raw_html(f, lines, start, regions):
    """Raw HTML that plays media or frames another page is an error (SPEC.md section 6, "Not part of the format"): `<audio>`, `<video>`,
    `<source>`, `<track>`, `<iframe>`, `<frame>`, `<object>`, `<embed>` and `<script>`. Code fences, inline code, comments and the
    records region are not read."""
    skip = set()
    for a, z, _, _, _ in regions:
        skip.update(range(a, z + 1))
    lines = re.sub(r"<!--.*?-->", lambda m: re.sub(r"[^\n]", " ", m.group()), "\n".join(lines), flags=re.S).split("\n")
    fence = None
    for k in range(start, len(lines)):
        fence, skipped = fence_skip(lines[k], fence)
        if k in skip or skipped:
            continue
        bare = re.sub(r'`[^`]*`', '', lines[k])
        for tag in sorted({m.group(1).lower() for m in RAW_MEDIA_TAG.finditer(bare)}):
            err(f, f"line {k + 1}: `<{tag}>` is raw HTML that plays media or frames another page, which a booklet does not use "
                   f"(nothing in a file runs script or frames a page); embed audio or video with `![words](file.mp3)`, or write a link")


def check_media_from(f, text):
    """The front matter's `media-from:` (SPEC.md section 2): one `https:` origin, a list of them, or several separated by commas. Each
    is the scheme, the host and, if it is not the usual one, a port, and nothing after. A value that is not an origin is an error; an
    empty value declares nothing. The front matter's lines are read here because the key may hold a list on the lines under it."""
    lines = text.replace("\r\n", "\n").split("\n")
    if not lines or lines[0].strip() != "---":
        return
    end = next((k for k in range(1, len(lines)) if lines[k].strip() == "---"), len(lines))
    values = []
    for k in range(1, end):
        m = re.match(r'^media-from:[ \t]*(.*?)[ \t]*$', lines[k])
        if not m:
            continue
        inline = m.group(1)
        if inline:
            inline = inline[1:-1] if inline.startswith("[") and inline.endswith("]") else inline
            values += inline.split(",")
        else:
            j = k + 1
            while j < end and (re.match(r'^[ \t]*-([ \t]+(.*?))?[ \t]*$', lines[j]) or not lines[j].strip()):
                it = re.match(r'^[ \t]*-([ \t]+(.*?))?[ \t]*$', lines[j])
                if it:
                    values.append(it.group(2) or "")
                j += 1
        break
    for raw in values:
        v = raw.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
            v = v[1:-1].strip()
        if not v:
            continue
        m = re.fullmatch(r'https://[A-Za-z0-9]+(?:-+[A-Za-z0-9]+)*(?:\.[A-Za-z0-9]+(?:-+[A-Za-z0-9]+)*)*(?::([0-9]{1,5}))?', v, re.I)
        if m and (m.group(1) is None or 0 < int(m.group(1)) < 65536):
            continue
        sc = re.match(r'^([A-Za-z][A-Za-z0-9+.-]*)://(.*)$', v)
        if not sc:
            why = "is not an origin"
        elif sc.group(1).lower() != "https":
            why = f"has the scheme `{sc.group(1).lower()}:`, and only `https:` is allowed"
        elif "*" in sc.group(2):
            why = "has a wildcard, and an origin names one host"
        elif "@" in re.split(r'[/?#]', sc.group(2), 1)[0]:
            why = "has a user name in it"
        elif re.search(r'[/?#]', sc.group(2)):
            why = "has a path, query or fragment after the host, and nothing may follow it"
        else:
            why = "is not a host name and an optional port"
        err(f, f"front matter `media-from` {v!r} {why}; write each origin as the scheme, host and optional port, such as "
               f"`https://media.example.org` or `https://cdn.example.net:8443`. A renderer reports it and ignores it")


SUBMIT_NAME = re.compile(r"^[a-z0-9-]{1,40}$")


def check_submit(f, text):
    """The front matter's `submit: <name>` (SPEC.md section 2, "Submit"): the name of a submit endpoint, 1 to 40 characters from a-z, 0-9
    and `-`, lower case, written on the key's own line (quotes are taken off, as the renderer reads every front matter value). A booklet
    never carries an address, so an address, an empty value or any other text is an error. Which names a host's registry lists is the
    host's own, and this linter has no registry: a name that is well formed is never a finding, listed or not."""
    lines = text.replace("\r\n", "\n").split("\n")
    if not lines or lines[0].strip() != "---":
        return
    end = next((k for k in range(1, len(lines)) if lines[k].strip() == "---"), len(lines))
    for k in range(1, end):
        m = re.match(r'^submit:[ \t]*(.*?)[ \t]*$', lines[k])
        if not m:
            continue
        v = m.group(1)
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
            v = v[1:-1]
        if SUBMIT_NAME.match(v):
            continue
        if not v.strip():
            why = "is empty"
        elif re.search(r'[:/@?#\\]|\.[a-z]', v):
            why = "looks like an address, and a booklet never carries an address"
        elif len(v) > 40:
            why = f"is {len(v)} characters long, and a name is at most 40"
        elif v != v.lower():
            why = "has capital letters, and a name is lower case"
        else:
            why = "has a character other than a-z, 0-9 and `-`"
        shown = v if len(v) <= 60 else v[:57] + "..."
        err(f, f"line {k + 1}: front matter `submit: {shown}` {why}; write the name of a submit endpoint your host lists, 1 to 40 characters "
               f"from a-z, 0-9 and `-`, such as `submit: class-feedback`, or take the line out")


def _plain_heading(s):
    s = re.sub(r'[ \t]+#+[ \t]*$', '', s)
    s = re.sub(r'\[\[([^\]|]*)\|([^\]]*)\]\]', r'\2', s)
    s = re.sub(r'\[\[([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', s)
    return re.sub(r'[*_`]+', '', s).strip()


def _link_norm(s):
    return re.sub(r'\s+', ' ', s).strip().lower()


def _link_slug(s):
    s = unicodedata.normalize("NFC", s).replace("\ufe0f", "").replace("\u200d", "")
    s = re.sub(r'[^\w\s-]', '', _link_norm(s))
    return re.sub(r'\s', '-', s).strip('-')


OPENING = object()   # the scope of a link in the booklet's opening: every heading in the file


def check_links(f, lines):
    """Warn on a `[[#Heading]]` or `](#slug)` link that points at no heading in its own module (the activities
    outside every module fence are one module), or only at a heading in another module, which Booklet does
    not follow. A link in the booklet's opening (before the file's first module or activity line) belongs to no
    module and is read against every heading in the file. A heading is a markdown heading, or the title on an
    activity or question line (`> [!activity|id] Title`). Code fences and `#^block` refs are not links."""
    heads, links, fence, scope, opening = {}, [], None, None, True
    for k, ln in enumerate(lines):
        fence, skip = fence_skip(ln, fence)
        if skip:
            continue
        mm = CALLOUT_LINE.match(ln)
        if mm and mm.group(1).lower() in ("module", "activity"):
            opening = False
        if mm and mm.group(1).lower() == "module":
            w = callout_words("module", mm.group(2))
            scope = None if "end" in w["flags"] else w["id"]
        h = re.match(r'^ {0,3}#{1,6}[ \t]+(.*?)[ \t]*$', ln)
        if h:
            heads.setdefault(scope, []).append(_plain_heading(h.group(1)))
        c = re.match(r'^\s*>\s*\[!\w+(?:\|[^\]]*)?\][+-]?\s*(.*?)\s*$', ln)
        if c and c.group(1):
            heads.setdefault(scope, []).append(_plain_heading(c.group(1)))
        bare = re.sub(r'`[^`]*`', '', ln)
        for m in re.finditer(r'(?<!!)\[\[#(?!\^)([^\]|]+)(?:\|[^\]]*)?\]\]', bare):
            links.append((k + 1, m.group(1), False, OPENING if opening else scope))
        for m in re.finditer(r'(?<!!)\[[^\]]*\]\(#([^)\s]*)\)', bare):
            links.append((k + 1, m.group(1), True, OPENING if opening else scope))
    norms = {sc: {_link_norm(x) for x in hs} for sc, hs in heads.items()}
    slugs = {sc: {_link_slug(x) for x in hs} for sc, hs in heads.items()}
    for n, target, by_slug, sc in links:
        if by_slug:
            try:
                want = _link_slug(urllib.parse.unquote(target))
            except Exception:
                want = _link_slug(target)
            here = bool(want) and (any(want in v for v in slugs.values()) if sc is OPENING else want in slugs.get(sc, set()))
            elsewhere = bool(want) and any(want in v for k2, v in slugs.items() if k2 != sc)
        else:
            want = _link_norm(target)
            here = any(want in v for v in norms.values()) if sc is OPENING else want in norms.get(sc, set())
            elsewhere = any(want in v for k2, v in norms.items() if k2 != sc)
        if not here:
            kind = f"](#{target})" if by_slug else f"[[#{target}]]"
            if elsewhere:
                warn(f, f"line {n}: the link {kind} points at a heading only in another module, which Booklet does not follow (a link is read in its own module)")
            else:
                warn(f, f"line {n}: the link {kind} points at no heading in this file")


def check_file(path):
    global FILE_NO
    FILE_NO += 1
    # a path outside the repo is a normal thing to lint (a file someone was
    # handed, a temp copy), so name it plainly rather than insisting on a
    # repo-relative one
    try:
        f = path.relative_to(BASE)
    except ValueError:
        f = path
    text = path.read_text(encoding="utf-8")
    fm, _ = front_matter(text)
    if fm is None:
        err(f, "no front matter — a booklet opens with a `---` block on line 1")
        return
    marker = fm.get("booklet")
    if isinstance(marker, str) and re.fullmatch(r"0\.\d+", marker):
        # A YAML tool (Obsidian's properties panel, GitHub) reads an unquoted `0.10` as the number 0.1 and may write it
        # back that way; so does any unquoted marker whose minor ends in 0
        raw = next((l for l in text.split("\n")[1:] if re.match(r'^booklet:', l)), "")
        bare = re.match(r'^booklet:[ \t]*(0\.\d*0)[ \t]*$', raw)
        if bare:
            m = bare.group(1)
            as_num = re.sub(r"0+$", "", m)
            warn(f, f'front matter says `booklet: {m}` without quotes; write it in quotes, `booklet: "{m}"`, or a YAML tool will read it as {as_num}')
        if marker != FORMAT_VERSION:
            warn(f, f"this file says booklet: {marker}; the current format is {FORMAT_VERSION}, and it is checked as {FORMAT_VERSION}")
        check_format(f, text, fm, path.parent)
        return
    # A file with no marker, or a marker that is not a 0.x version, is not a booklet for this linter (and the
    # renderer refuses it the same way)
    err(f, f"front matter must say `booklet: \"{FORMAT_VERSION}\"` (found {fm.get('booklet')!r}); "
           f"a marker is a 0.x version, and the current one is {FORMAT_VERSION}")


def main():
    flags = [a for a in sys.argv[1:] if a.startswith("-")]
    if "--help" in flags or "-h" in flags:
        print(__doc__.strip())
        return 0
    if "--marker" in flags:
        print(f'booklet: "{FORMAT_VERSION}"')
        return 0
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if args:
        paths = [pathlib.Path(a).resolve() for a in args]
    else:
        # every booklet in the repo's standard directories, but not the prose
        # that documents them; a directory that doesn't exist is skipped
        paths = sorted(x for d in ("modules", "widgets", "examples")
                       if (BASE / d).is_dir()
                       for x in (BASE / d).glob("*.md")
                       if x.name.lower() != "readme.md")
    if not paths:
        print("no booklet files to check")
        return 0
    for p in paths:
        if not p.exists():
            err(p, "no such file")
            continue
        check_file(p)

    for _, _, _, kind, text in sorted(findings):
        print(f"{kind} {text}")
    n = len(paths)
    print(f"\n{n} booklet file{'' if n == 1 else 's'} checked · "
          f"{len(errors)} error{'' if len(errors) == 1 else 's'} · "
          f"{len(warnings)} warning{'' if len(warnings) == 1 else 's'}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())