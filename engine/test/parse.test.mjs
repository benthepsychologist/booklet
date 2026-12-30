/*
 * The one parse (engine/core/parse.ts): it alone says what a note's lines are, every line is in exactly one of its blocks, the
 * model and the Design tree made from it hold the same things, and a reading without saved answers never reads them.
 *
 * Effects:
 *   - reads: every engine source, example, fixture and shared case
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { BOOKLET, ROOT, core } from "./helpers.mjs";

const CORE = join(ROOT, "core");

/* ---- one place ---- */

/** The files that are the parse: `references.ts` finds the link definitions for it, in quotes and lists too. */
const PARSE = new Set(["parse.ts", "lines.ts", "linter-tables.ts", "references.ts"]);
/** The parse's own patterns, by name. */
const PATTERN_NAMES = new Set(["CALLOUT_LINE", "CALLOUT_ANY", "FENCE_OPEN", "FENCE_CLOSE", "BLOCK_ID_LINE", "THEMATIC_BREAK", "LINE_PATTERNS"]);
/** Lines that say what a note's lines are: a fence, a callout and its body, a list item, front matter and the records marks. */
const MARKED = [
	"```js", "```", "~~~", "~~~~ js", "```booklet query", "```booklet answers", "``` query", "```booklet-query",
	"> [!tip] T", ">[!tip]", "> [!tip]- T", "> [!tip|wide] T", "> [!group]", "> [!choice|c] C", "> [!text|t] T", "> [!hint] H", "> [!page] P", "> [!row|end]",
	"> [!module|m] M", "> [!module|m end]", "> [!activity|a] A", "> [!tab|t] T", "> [!data|d] D", "> [!records]", "> [!records|m] M", "> > [!tip] T", "> quoted",
	"- item", "* item", "+ item", "  - item", "- [ ] task", "- [x] task", "1. item", "2) item", "---", "---\nbooklet: x", "---\r\nbooklet: x", "%%",
];
/** Lines that say nothing of the kind: a pattern that takes one of these too asks something else. */
const PLAIN = ["", " ", "  indented words", "Words here.", "See [this] and [that](x).", "Words with `code`, **bold**, 50%% - a dash, a > b and 1.5.", "12", "2026-01-02", "a-b", "a--b-", "(x)", '"q"', "#x", "/a/b", "a: b", "Two lines\nof words", "Two lines\r\nof words"];
/** A mark that a line may be asked for as a plain string: one of these, or a string that begins with a longer one. */
const MARKS = new Set([">", "> ", "- ", "* ", "+ ", "[!", "%%"]);
const isMark = (text) => MARKS.has(text) || /^(?:```|~~~|> ?\[!|\[![a-z]|---$|- \[)/.test(text);
/** Marks of one character, which say something of a line only as its first. */
const FIRST = new Set(["`", "~", "-", "*", "+"]);
const ASKS = new Set(["startsWith", "endsWith", "indexOf", "lastIndexOf", "includes", "has", "split"]);
const PATTERN_ASKS = new Set(["match", "matchAll", "search"]);

/** The name of the method that a node is an argument of, or "". */
const methodOf = (n) => (ts.isCallExpression(n.parent) && n.parent.arguments.includes(n) && ts.isPropertyAccessExpression(n.parent.expression) ? n.parent.expression.name.text : "");

/** A pattern written in the source as a literal, as `new RegExp("...")` or as the string given to `match` or `search`, else null. */
function patternOf(n) {
	const made = (source, flags) => {
		try {
			return new RegExp(source, flags.replace(/[gy]/g, ""));
		} catch {
			return null;
		}
	};
	if (ts.isRegularExpressionLiteral(n)) return made(n.text.slice(1, n.text.lastIndexOf("/")), n.text.slice(n.text.lastIndexOf("/") + 1));
	if (!ts.isStringLiteralLike(n)) return null;
	if (PATTERN_ASKS.has(methodOf(n))) return made(n.text, "");
	const p = n.parent;
	return (ts.isNewExpression(p) || ts.isCallExpression(p)) && p.expression.getText() === "RegExp" && p.arguments[0] === n ? made(n.text, "") : null;
}

/** Is the string compared with something, looked for in it, or given a name to be asked for by? */
function isAsked(n) {
	const p = n.parent;
	if (ts.isBinaryExpression(p)) return /^[!=]==?$/.test(p.operatorToken.getText());
	return ts.isCaseClause(p) || ts.isArrayLiteralExpression(p) || (ts.isVariableDeclaration(p) && p.initializer === n) || ASKS.has(methodOf(n));
}

/** Is the string compared with the first character of something, or asked for at its start? */
function isAskedFirst(n) {
	if (methodOf(n) === "startsWith") return true;
	const p = n.parent;
	if (!ts.isBinaryExpression(p) || !/^[!=]==?$/.test(p.operatorToken.getText())) return false;
	return /(?:\[0\]|\.(?:charAt|at)\(0\))$/.test((p.left === n ? p.right : p.left).getText());
}

/** Does a pattern take a marked line and no plain one, or, from a line's start, each of a quote, a list item and a fence and not just any words? */
const takesMarks = (re) => (MARKED.some((l) => re.test(l)) && !PLAIN.some((l) => re.test(l))) || (re.source.startsWith("^") && ["> quoted", "- item", "```js"].every((l) => re.test(l)) && !re.test("Words here."));

/** What in a source file reads a line's mark for itself, as it is written there: a pattern of the parse by name, a pattern that takes marked lines, a mark asked for as a string. */
function readsMarks(name, source) {
	const found = [];
	const visit = (n) => {
		const re = patternOf(n);
		if (re ? takesMarks(re) : ts.isStringLiteralLike(n) && ((isMark(n.text) && isAsked(n)) || (FIRST.has(n.text) && isAskedFirst(n)))) found.push(n.getText());
		else if (ts.isIdentifier(n) && PATTERN_NAMES.has(n.text) && !ts.isImportSpecifier(n.parent)) found.push(n.text);
		ts.forEachChild(n, visit);
	};
	visit(ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true));
	return found;
}

/** What the other engine files may hold of that, as it is written there, each with why it is no second reading of a note. */
const MAY = {
	"blocks.ts": {
		why: "reads the words of one block (its headings, lists, figures and footnotes) as it is drawn, moved or pasted",
		holds: ["\">\"", String.raw`/^ {0,3}-+[ \t]*$/`, String.raw`/^[ \t]*(?:[-*+]|\d+[.)])[ \t]/`, "/^[ \\t]*(`{3,}|~{3,})(.*)$/", String.raw`/^ {0,3}(?:[-*+]|\d{1,9}[.)])[ \t]/`, "\"`\""],
	},
	"design-catalogue.ts": {
		why: "asks whether a template's own text shows a picture or a fence",
		holds: ["/!\\[|```/"],
	},
	"design-helps.ts": {
		why: "reads the `>` lines of one callout the tree found, and says why a line of them is not just words",
		holds: [String.raw`/^>( ?)([\s\S]*)$/`, String.raw`/^[ \t]*>/`, "THEMATIC_BREAK"],
	},
	"design-media.ts": {
		why: "takes the `>` off the lines of one callout the tree found",
		holds: ["/^>[ ]?/"],
	},
	"design-notice.ts": {
		why: "reads the `>` lines of one notice the tree found, and writes a line in their style",
		holds: [String.raw`/^>[ \t]?/`, "\">\"", "\">\"", String.raw`/^>[ \t]?/`],
	},
	"design-options.ts": {
		why: "edits the list lines of one question the tree found",
		holds: [String.raw`/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/`, String.raw`/^( *)([-*+])( +)\[( |x|X)\]( +)(.*)$/`, "/^( *)([-*+])( +)(.*)$/", "/^( *)([0-9]+)([.)])( +)(.*)$/"],
	},
	"design-parts.ts": {
		why: "takes the `>` off the lines of one description the tree found",
		holds: [String.raw`/^>( ?)([\s\S]*)$/`],
	},
	"design-rich.ts": {
		why: "reads the words of one field, and keeps typed words from starting a block",
		holds: [String.raw`/^ {0,3}([*_-])([ \t]*\1){2,}[ \t]*$/`, "/^ {0,3}>/", String.raw`/^ {0,3}[-+*]([ \t]|$)/`, String.raw`/^ {0,3}\d{1,9}[.)]([ \t]|$)/`, String.raw`/^([ \t]*)[-+*]([ \t])/`],
	},
	"editor-line.ts": {
		why: "takes the `>` marks off one line to reach the callout words the parse reads, and keeps a title from reading as a fold mark",
		holds: [String.raw`/^>[ \t]?/`, "\">\"", "/^[+-]/"],
	},
	"editor-place.ts": {
		why: "walks the `>` lines round the cursor to the group they belong to; the parse says which line is a callout's and what kind",
		holds: ["\">\"", "\">\""],
	},
	"editor-scan.ts": {
		why: "asks whether a line the parse gave is a bare `%%`, so that the words above it still count for the line after",
		holds: ["\"%%\""],
	},
	"gate.ts": {
		why: "makes one piece of Markdown safe to show, after the parse has given it",
		holds: ["/^( {0,3})(`{3,}|~{3,})(.*)$/", "/^[ \\t]*(`{3,}|~{3,})[ \\t]*$/", "/^ {0,3}(<!--|%%)/", String.raw`/^ {0,3}(?:[-*+]|\d{1,9}[.)])[ \t]/`, "\"%%\"", "\"`\"", "\">\"", "\">\""],
	},
	"nav.ts": {
		why: "reads the prose the parse gave: its words for a list of contents, its folded callouts and links, and its pages at the breaks the parse knows",
		holds: [String.raw`/^ {0,3}(=+|-+)[ \t]*$/`, "/^\\s*(#|>|[-*+] |\\d+[.)] |`{3}|~{3})/", "/^([#>]|[-+*](?=\\s|$)|`{3,}|~{3,}|([-*_=])\\2{2,}\\s*$)/", String.raw`/^(\d{1,9})([.)])(?=\s|$)/`, String.raw`/^(?:>[ \t]?)+/`, String.raw`/^\s*(?:[-*+]|\d+[.)])\s/`],
	},
	"reader.ts": {
		why: "keeps the `>` of a callout's line when a link definition is taken out of it",
		holds: [String.raw`/^(?:>[ \t]?)+/`],
	},
	"write.ts": {
		why: "writes the records region, and keeps the blank lines round the `%%` lines the parse found",
		holds: ["\"> [!records] App record — do not edit below this line\"", "\"%%\"", "\"%%\"", "\"%%\"", "\"%%\"", "\"%%\"", "\"%%\"", "\"```\""],
	},
};

test("no engine file outside the parse reads a fence, a callout, a list, front matter or a records mark for itself", () => {
	const held = {};
	for (const name of readdirSync(CORE).filter((n) => n.endsWith(".ts") && !PARSE.has(n))) {
		const found = readsMarks(name, readFileSync(join(CORE, name), "utf8"));
		if (found.length) held[name] = found.sort();
	}
	const may = Object.fromEntries(Object.entries(MAY).map(([name, { holds }]) => [name, [...holds].sort()]));
	assert.deepEqual(held, may);
});

test("a file that reads one for itself is found, however it is written", () => {
	const planted = [
		"/^(`{3,}|~{3,})/", "/^([`~]{3,})/", "/^(```|~~~)/", "/^ {0,3}(`+)/", 'l.startsWith("```")',
		"/^> \\[!/", "/^>\\s*\\[!(\\w+)/", "/^>\\s?\\[!records/", 'l.startsWith("> [!")', 'l.startsWith(">")', 'new RegExp("^> ?\\\\[!")',
		"/^[-*+] /", "/^\\s*[-*]\\s+/", "/^\\s*[-+] /", "/^\\s*(-|\\*|\\+)\\s/", "/^\\s*\\d+\\.\\s/", "/^\\s*[0-9]+\\. /", "/^(\\d+)[.)] /", 'l.startsWith("- ")',
		'l === "---"', "l === '---'", "l.trimEnd() === `---`", "/^---\\s*$/", "/^---\\r?\\n/", "/^-{3}\\s*$/", "/^-{3,}$/",
		'l.trim() === "%%"', "/^%%\\s*$/", "/^\\s*%%/",
		"/^> \\[!activity\\b/", "/\\[!(\\w+)(?:\\|([^\\]]*))?\\]/", 'l.startsWith("> [!module")', 'l.includes("[!records")', "/^> \\[!\\w+\\|(\\w+) end\\]/",
		'l.startsWith("```booklet")', "/^```\\s*query/", "/^```booklet[ \\t]+answers/",
		"/^\\s*[-*+] \\[[ xX]\\] /", 'l.startsWith("- [ ]")', "/^-/", 'l[0] === "-"', 'l.charAt(0) === "`"',
		'l.match("^---$")', 'l.search("^```")', 'RegExp("^---$").test(l)', '{ const FENCE = "```"; return l.startsWith(FENCE); }',
		"CALLOUT_LINE.exec(l)",
	];
	for (const p of planted) assert.equal(readsMarks("planted.ts", `const x = (l) => ${p};`).length, 1, p);
	for (const p of ['l === ""', "/^\\s*$/", "/^\\d+$/", 'l.includes("a")', '"> [!tip] " + l', "/-+$/"]) assert.deepEqual(readsMarks("plain.ts", `const x = (l) => ${p};`), [], p);
});

/** What the drawing (web/) and the compiler (compile/) may hold of that, each with why it is no second reading of a note. */
const DRAWING_MAY = {
	"web/markdown.ts": {
		why: "draws one piece of Markdown the parse gave, block by block; it is handed words, never a note",
		holds: ["/^ {0,3}(`{3,}|~{3,})(.*)$/", String.raw`/^ {0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/`, String.raw`/^ {0,3}(=+|-+)[ \t]*$/`, String.raw`/^ {0,3}(?:([-*+])|(\d{1,9})[.)])[ \t]+(.*)$/`, String.raw`/^[ \t]*\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/`, String.raw`/^ {0,3}>/`, String.raw`/^ {0,3}>/`, String.raw`/^ {0,3}>/`, String.raw`/^ {0,3}>[ \t]?/`],
	},
	"web/safety.ts": {
		why: "looks at a diagram's or a drawing's own source, inside its fence, before a library is given it",
		holds: [String.raw`/^\s*-{3,}\s*$/`, "\">\"", "\">\"", "\">\""],
	},
	"compile/compile.js": {
		why: "asks whether a file's name begins with a dash, and keeps two dashes out of an HTML comment",
		holds: ["\"-\"", "/^--/"],
	},
	"compile/design.js": {
		why: "takes the first paragraph of a piece of prose for a description, past its headings, quotes, lists and fences",
		holds: [String.raw`/^\s*(#|>|[-*+] |\d+[.)] |`+"`"+String.raw`{3})/`],
	},
	"compile/draw.js": {
		why: "cuts a description at the end of a sentence",
		holds: ["/[.!?…](?=\\s)/g"],
	},
};
/** The folders that draw a page, without the library carried unmodified (web/lib/). */
const DRAWING = ["web", "compile", "compile/script"];

test("no file that draws a page reads a fence, a callout, a list, front matter or a records mark of a note for itself", () => {
	const held = {};
	for (const dir of DRAWING)
		for (const name of readdirSync(join(BOOKLET, dir)).filter((n) => /\.(?:ts|js|mjs)$/.test(n))) {
			const found = readsMarks(name, readFileSync(join(BOOKLET, dir, name), "utf8"));
			if (found.length) held[`${dir}/${name}`] = found.sort();
		}
	const may = Object.fromEntries(Object.entries(DRAWING_MAY).map(([name, { holds }]) => [name, [...holds].sort()]));
	assert.deepEqual(held, may);
});

/* ---- the texts ---- */

const read = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? read(join(dir, e.name)) : e.name.endsWith(".md") ? [[join(dir, e.name), readFileSync(join(dir, e.name), "utf8")]] : []));
const SHARED_CASES = JSON.parse(readFileSync(join(ROOT, "test", "broken-cases.json"), "utf8"));
const WRITTEN = [
	...read(join(BOOKLET, "examples")),
	...read(join(BOOKLET, "test", "fixtures")),
	...SHARED_CASES.cases.filter((c) => c.text).map((c) => [c.name, c.text.join("\n") + "\n"]),
].filter(([, t]) => core.isBookletText(t));

/** A generator of numbers in [0, 1) from a fixed seed. */
function random(seed) {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const JUNK = ["> [!module|x]", "> [!module|x end]", "> [!activity|z]", "> [!group]", "> [!tip]", "> [!text|q9]", "> > [!choice|c9]", "- [ ] one", "1. two", "- item", "```", "```booklet query", "^b1", "%%", "<!--", "-->", "$$", "---", "***", "", "> [!records]", "> [!data]", "> [!page|p]", "> [!tab] T", "> [!row]", "> [!row|end]", "> [!broken", "Words."];

/** Each written text with lines of its body taken out, doubled, moved and put in. */
function damaged() {
	const next = random(20261229);
	const pick = (n) => Math.floor(next() * n);
	const out = [];
	for (const [name, text] of WRITTEN) {
		for (let round = 0; round < 4; round++) {
			const lines = text.replace(/\r\n/g, "\n").split("\n");
			for (let k = 0; k < 8; k++) {
				const at = 3 + pick(Math.max(1, lines.length - 3));
				const what = pick(4);
				if (what === 0) lines.splice(at, 1);
				else if (what === 1) lines.splice(at, 0, lines[pick(lines.length)] ?? "");
				else if (what === 2) lines.splice(at, 0, JUNK[pick(JUNK.length)]);
				else lines.splice(at, 0, "> " + (lines[at] ?? ""));
			}
			out.push([`${name} damaged ${round}`, lines.join("\n")]);
		}
	}
	return out;
}

const TEXTS = [...WRITTEN, ...damaged()].flatMap(([name, t]) => {
	const lf = t.replace(/\r\n/g, "\n");
	return [[`${name} (lf)`, lf], [`${name} (crlf)`, lf.replace(/\n/g, "\r\n")]];
});

/* ---- every line in exactly one block ---- */

function covers(blocks, from, to, name) {
	let at = from;
	for (const b of blocks) {
		assert.equal(b.from, at, `${name}: a block starts at line ${b.from + 1}, after one that ends before line ${at + 1}`);
		assert.ok(b.to > b.from, `${name}: an empty block at line ${b.from + 1}`);
		if (b.inner) covers(b.inner.blocks, b.from + 1, b.to, name);
		at = b.to;
	}
	assert.equal(at, to, `${name}: the blocks end before line ${at + 1} of ${to}`);
}

test("every line is in exactly one block, and the blocks' lines together are the note byte for byte", () => {
	assert.ok(TEXTS.length > 500);
	for (const [name, text] of TEXTS) {
		const p = core.parseNote(text);
		covers(p.blocks, 0, p.lines.length, name);
		assert.equal(p.blocks.map((b) => p.source.slice(b.from, b.to).map((l) => l.text + l.eol).join("")).join(""), text, name);
		for (const r of p.regions) for (let k = r.start; k <= r.end; k++) assert.equal(p.blocks.find((b) => k >= b.from && k < b.to).kind, "records", `${name}: line ${k + 1} of the records`);
	}
});

/* ---- the model and the tree ---- */

const nodesOf = (root) => [...core.walkDesign(root)];

test("what the model has is in the Design tree, and what only the tree has is marked not drawn with a reason among the problems", () => {
	for (const [name, text] of TEXTS) {
		const book = core.parseBooklet(text);
		const root = core.parseDesign(text);
		const nodes = nodesOf(root);
		const problems = book.problems.join("\n") + "\n" + (book.refusal ?? "");
		const at = (kind, line) => nodes.some((n) => n.kind === kind && n.start === line);
		const inCallout = (line) => nodes.some((n) => (n.kind === "callout" || n.kind === "group") && n.start <= line && line < n.end);
		const refused = (line) => book.refusal !== null && nodes.some((n) => n.start <= line && line < n.end && n.notDrawn !== undefined);
		const has = (kind, line, what) => assert.ok(at(kind, line) || inCallout(line) || refused(line), `${name}: the model's ${what} at line ${line + 1} is not in the tree`);
		const inModel = new Set();
		for (const m of book.modules) {
			has("module", m.line, "module");
			inModel.add(`module ${m.line}`);
		}
		for (const a of book.activities) {
			if (a.line >= 0) has("activity", a.line, "activity");
			else assert.ok(nodes.some((n) => n.kind === "activity" && n.implicit), `${name}: the implicit activity`);
			inModel.add(`activity ${a.line}`);
			for (const s of a.segments) {
				const line = s.line - 1;
				if (s.type === "tab") has("activity-tab", line, "tab");
				else if (s.type === "page") has("page", line, "page");
				else if (s.type === "question" || s.type === "unsupported") has(s.block ? "fence" : "question", line, "question");
				else if (s.type === "callout" && s.kind === "group") has("group", line, "group");
				inModel.add(`${s.type} ${line}`);
			}
		}
		if (book.refusal === null) {
			const nav = core.buildNav(book, text);
			for (const m of nav.mods.filter((x) => !x.bare)) {
				const node = nodes.find((n) => n.kind === "module" && n.start === m.line);
				const drawn = (node?.children ?? []).filter((n) => n.kind === "module-tab" && n.notDrawn === undefined);
				assert.equal(drawn.length, m.tabs.length, `${name}: the tabs of the module "${m.id}"`);
			}
		}
		const KINDS = { module: "module", activity: "activity", "activity-tab": "tab", page: "page", group: "callout", question: "question" };
		for (const n of nodes) {
			const kind = KINDS[n.kind];
			if (!kind || n.implicit) continue;
			const there = inModel.has(`${kind} ${n.start}`) || (n.kind === "question" && inModel.has(`unsupported ${n.start}`));
			if (there) continue;
			assert.ok(n.notDrawn !== undefined, `${name}: the tree's ${n.kind} at line ${n.start + 1} is not in the model and is not marked`);
			assert.ok(problems.includes(n.notDrawn), `${name}: "${n.notDrawn}" is not among the problems`);
		}
	}
});

/* ---- without the saved answers ---- */

const NOTE = ["---", "booklet: 0.17", "---", "> [!activity|a] A", "", "> [!text|q] Q", "", "> [!text|q2] Q2", "", "%%", "> [!records] App record — do not edit below this line", "```booklet answers", '{"q": "PLANTED"}', "```", "```booklet draft a", '{"q2": "PLANTED"}', "```", "%%", ""].join("\n");

/** A value as plain data; a query's place in its activity is named by the activity's id. */
const norm = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === "act" && x?.segments ? x.id : x)));

const unread = (book) => {
	const { records, problems, ...rest } = norm(book);
	const theirs = new Set(records.problems);
	return { ...rest, problems: problems.filter((p) => !theirs.has(p)) };
};

test("a reading without saved answers holds none of them, whatever stands in the records, and is otherwise the ordinary reading", () => {
	const without = core.parseBooklet(NOTE, { answers: false });
	assert.ok(JSON.stringify(core.parseBooklet(NOTE)).includes("PLANTED"));
	assert.ok(!JSON.stringify(without).includes("PLANTED"));
	const broken = NOTE.replace('{"q": "PLANTED"}', '{"q": PLANTED [!module|x]\n> [!choice|z] Z');
	assert.deepEqual(norm(core.parseBooklet(broken, { answers: false })).activities, norm(without).activities);
	assert.deepEqual(norm(core.parseBooklet(broken, { answers: false })).problems, norm(without).problems);
	for (const [name, text] of WRITTEN) assert.deepEqual(unread(core.parseBooklet(text, { answers: false })), unread(core.parseBooklet(text)), name);
});

test("what stands in the records changes no link definition after them", () => {
	const text = ["---", 'booklet: "0.21"', "---", "> [!activity|a] A", "", "> [!text|q] Q", "", "%%", "> [!records] App record", "", "```booklet answers", "{", "%%", "```", "%%", "", "> [!activity|b] B", "[c]: https://example.org", ""].join("\n");
	const defs = (book) => book.references.map((r) => r.text);
	assert.deepEqual(defs(core.parseBooklet(text)), ["[c]: https://example.org"]);
	assert.deepEqual(defs(core.parseBooklet(text, { answers: false })), ["[c]: https://example.org"]);
});
