/*
 * The one parse (engine/core/parse.ts): it alone says what a note's lines are, every line is in exactly one of its blocks, the
 * model and the Design tree made from it hold the same things, and a reading without saved answers never reads them.
 *
 * Effects:
 *   - reads: every engine source, example, fixture and shared case
 *   - writes: a planted source file in a temporary folder
 *   - deletes: that temporary folder
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BOOKLET, ROOT, core } from "./helpers.mjs";

const CORE = join(ROOT, "core");

/* ---- one place ---- */

/** The files that are the parse. */
const PARSE = new Set(["parse.ts", "lines.ts", "linter-tables.ts"]);
/** What says what a note's lines are: the parse's patterns by name, and a fence, a callout, a list, front matter or a records mark written out in a pattern or a string. */
const LINE_PATTERN = new RegExp(
	[
		/\b(?:CALLOUT_LINE|CALLOUT_ANY|FENCE_OPEN|FENCE_CLOSE|BLOCK_ID_LINE|THEMATIC_BREAK|LINE_PATTERNS)\b/,
		/[`~]\\?\{3|```|~~~/, // a fence
		/\\\[!|["'`]>? ?\[!/, // a callout
		/\[(?:-\*\+?|-\+\*|\*-\+?|\*\+-|\+\*-|\+-\*)\]|\\d(?:[+*]|\{[\d,]+\})\)?(?:\\\.(?![(?])|\[[.)]{1,2}\])/, // a list
		/(?:["'`]|\/\^)---/, // front matter
		/["'`/^]%%["'`/$]/, // the records
	]
		.map((r) => r.source)
		.join("|")
);
/** The engine files that may, each with why: they read the words of one piece, never what a note's lines are. */
const MAY = {
	"blocks.ts": "reads a piece of Markdown: the paragraphs and lists of a block's words",
	"gate.ts": "reads a piece of Markdown before it is drawn",
	"references.ts": "reads Markdown's own reference definitions, in quotes and lists too",
	"nav.ts": "reads a piece of Markdown: a blurb, a title, the headings and breaks of a page's words",
	"design-rich.ts": "reads the line being typed in the rich text field",
	"design-options.ts": "edits the list lines of one question the tree found",
	"design-helps.ts": "asks whether a hint's own words are plain words",
	"pieces-table.ts": "holds the text of the pieces a person inserts",
};
/** Single lines elsewhere that may, each with why. */
const MAY_LINES = [
	["copy.ts", "why: `is a question with no", "a message"],
	["design-form.ts", 'return no("The front matter is never closed', "a message"],
	["design-tree.ts", 'this.asWritten(parent, a, "A line that starts', "a message"],
	["design-catalogue.ts", "test(p.text)", "asks what a piece to insert holds"],
	["editor-scan.ts", "prevProse = wasProse", "asks whether a line the parse gave as text holds words"],
	["write.ts", "const RECORDS_HEADER =", "written into the note"],
	["write.ts", "insertBlock(L, p, r, [`> [!records|", "written into the note"],
	["write.ts", "const region = [", "written into the note"],
	["write.ts", "const fenceOf =", "written into the note"],
	["write.ts", "add.unshift(", "the blank line beside a mark of the region the parse found"],
	["write.ts", "add.push(", "the blank line beside a mark of the region the parse found"],
	["write.ts", "const prevOpens =", "the blank line beside a mark of the region the parse found"],
	["write.ts", "const nextCloses =", "the blank line beside a mark of the region the parse found"],
];

/** Each line of the files of `dir` that is not a comment or an import and matches LINE_PATTERN, in files that may not. */
function outside(dir) {
	const found = [];
	for (const name of readdirSync(dir).filter((n) => n.endsWith(".ts"))) {
		if (PARSE.has(name) || Object.hasOwn(MAY, name)) continue;
		readFileSync(join(dir, name), "utf8").split("\n").forEach((line, i) => {
			if (!/^\s*(?:\/\/|\/?\*|import )/.test(line) && LINE_PATTERN.test(line) && !MAY_LINES.some(([file, part]) => file === name && line.includes(part))) found.push(`${name}:${i + 1}: ${line.trim()}`);
		});
	}
	return found;
}

test("no engine file outside the parse uses the line patterns or defines its own for a fence, a callout, a list or front matter", () => {
	assert.deepEqual(outside(CORE), []);
	for (const name of Object.keys(MAY)) assert.ok(readdirSync(CORE).includes(name), `${name} is listed and is no engine file`);
	for (const [file, part] of MAY_LINES) assert.equal(readFileSync(join(CORE, file), "utf8").split(part).length, 2, `${file} has "${part}" once`);
});

test("a file that reads a fence, a callout, a list or front matter for itself is found", () => {
	const dir = mkdtempSync(join(tmpdir(), "planted-"));
	try {
		const planted = ["const F = /^(`{3,}|~{3,})/;", "const C = /^> \\[!/;", "const L = /^[-*+] /;", 'const front = (l) => l === "---";', "CALLOUT_LINE.exec(line);"];
		planted.push('if (l.startsWith("```")) inFence = !inFence;', "const fence = /^(```|~~~)/;", 'if (l.startsWith("> [!")) kind = l.slice(4);', "const callout = /^>\\s*\\[!(\\w+)/;");
		planted.push("const item = /^\\s*[-*]\\s+/;", "const num = /^\\s*\\d+\\.\\s/;", "const either = /^(\\d+)[.)] /;");
		planted.push("if (l === '---') front = true;", "if (l.trimEnd() === `---`) front = true;", "if (/^---\\s*$/.test(l)) front = true;");
		planted.push('if (l.trim() === "%%") inRecords = !inRecords;', "if (/^>\\s?\\[!records/.test(l)) records = true;");
		writeFileSync(join(dir, "planted.ts"), planted.join("\n"));
		assert.deepEqual(outside(dir).map((f) => f.replace(/^planted\.ts:\d+: /, "")), planted);
	} finally {
		rmSync(dir, { recursive: true });
	}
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
