/*
 * What the reader gives beside the words for a reader that draws a whole page: the words block by block, the openings, a
 * row's cells, the theme block, and what a publisher asks (author comments, places where records would be published).
 *
 * Effects: none
 */
import test from "node:test";
import assert from "node:assert/strict";
import { core, norm } from "./helpers.mjs";

const HEAD = ["---", 'booklet: "0.21"', "title: A made-up note", "---", ""];
const note = (...lines) => [...HEAD, ...lines].join("\n") + "\n";
const read = (...lines) => core.parseBooklet(note(...lines));
const segments = (book) => book.activities[0].segments;
const words = (s) => (s.type === "prose" ? s.markdown : s.type);

test("words with a callout among them are given block by block, beside the Markdown as one run", () => {
	const [prose] = segments(read("> [!activity|a] A", "", "Before.", "", "> [!tip]- A tip", "> Inside.", "", "After."));
	assert.equal(prose.type, "prose");
	assert.ok(prose.markdown.includes("Before.") && prose.markdown.includes("> [!tip]- A tip") && prose.markdown.includes("After."));
	assert.deepEqual(norm(prose.parts.map((p) => [p.type, p.markdown ?? p.title])), [
		["text", "Before."],
		["callout", "Inside."],
		["text", "After."],
	]);
	assert.equal(prose.parts[1].kind, "tip");
	assert.equal(prose.parts[1].fold, "-");
});

test("one run of words has no parts", () => {
	const [prose] = segments(read("> [!activity|a] A", "", "Only words.", "", "- a list"));
	assert.equal(prose.parts, undefined);
});

test("a question's own hint is marked so, and a second or an unfolded one stands outside it", () => {
	const book = read("> [!activity|a] A", "", "> [!text|q] Q", "", "> [!hint]-", "> Its own.", "", "> [!hint]-", "> A second.", "", "> [!solution]", "> Open.");
	const [, after] = segments(book);
	assert.deepEqual(
		after.parts.map((p) => p.help),
		["own", "outside", "outside"],
	);
});

test("an opening is given block by block, its tab lines among them", () => {
	const book = read("A welcome.", "", "> [!note] Read me", "> Words.", "", "> [!module|m] M", "", "> [!tab|one] One", "> Of one.", "", "> [!activity|a] A", "", "> [!module|m end]");
	assert.deepEqual(
		book.pageOpenings.map((o) => [o.module, o.parts.map((p) => p.type)]),
		[
			[null, ["text", "callout"]],
			["m", ["tab", "text"]],
		],
	);
});

test("a row's line holds its cells and how many segments they cover: a heading starts a cell", () => {
	const book = read("> [!activity|a] A", "", "> [!row]", "", "### Left", "", "One.", "", "### Right", "", "Two.", "", "> [!row|end]", "", "After.");
	const all = segments(book);
	const mark = all.find((s) => s.type === "row" && !s.end);
	assert.deepEqual(
		mark.cells.map((c) => c.map(words)),
		[["### Left\n\nOne."], ["### Right\n\nTwo."]],
	);
	assert.equal(all[all.indexOf(mark) + mark.count + 1].end, true);
});

test("a row of blocks with no heading makes a cell of each, a question's own hint staying with it", () => {
	const book = read("> [!activity|a] A", "", "> [!row]", "", "> [!text|q] Q", "", "> [!hint]-", "> Its own.", "", "> [!text|r] R", "", "> [!row|end]");
	const mark = segments(book).find((s) => s.type === "row");
	assert.deepEqual(
		mark.cells.map((c) => c.map((s) => s.id ?? s.type)),
		[["q", "prose"], ["r"]],
	);
});

test("the theme block is read key by key, and a second one is said to set nothing", () => {
	const book = read("```booklet theme", "base: paper", "accent: \"#0F3D47\"", "font: comic", "nonsense", "```", "", "```booklet theme", "base: night", "```", "", "> [!activity|a] A");
	assert.deepEqual(norm(book.theme.spec), { base: "paper", accent: "#0f3d47" });
	assert.deepEqual(book.theme.dropped, ["font"]);
	assert.deepEqual(book.theme.bad, ["nonsense"]);
	assert.deepEqual(
		book.themesIgnored.map((t) => t.why),
		["second"],
	);
});

test("author comments are taken out and every line keeps its number", () => {
	const text = note("> [!activity|a] A", "", "Seen %% not this %% and this.", "%%", "Nor this.", "%%", "", "```", "%% code %%", "```");
	const { text: without, comments } = core.withoutAuthorComments(text);
	assert.equal(without.split("\n").length, text.split("\n").length);
	assert.ok(!without.includes("not this") && !without.includes("Nor this") && without.includes("%% code %%") && without.includes("and this."));
	assert.deepEqual(
		comments.map((c) => c.open),
		[false, false],
	);
});

test("a place where records would be published is named by its line and never quoted", () => {
	const fence = core.publishHazards(note("> [!activity|a] A", "", "```", "a secret"));
	assert.deepEqual(fence, [{ kind: "open-fence", line: 8 }]);
	const line = core.publishHazards(note("> [!activity|a] A", "", "```", "> [!records] a secret", "```"));
	assert.deepEqual(line, [{ kind: "records-line", line: 9 }]);
	const block = core.publishHazards(note("> [!activity|a] A", "", "```booklet answers", '{"a": "a secret"}', "```"));
	assert.deepEqual(block, [{ kind: "record-block", line: 8 }]);
	assert.deepEqual(core.publishHazards(note("> [!activity|a] A", "", "Words.")), []);
});

test("a record block is one wherever its line stands, and an example inside another fence is not", () => {
	const kinds = (...lines) => core.publishHazards(note("> [!activity|a] A", "", ...lines)).map((h) => [h.kind, h.line]);
	const block = (before) => ["```booklet answers", '{"a": "a secret"}', "```"].map((l) => before + l);
	for (const before of ["  ", "    ", "\t", "> ", "> > ", "  > "]) assert.deepEqual(kinds("Words.", ...block(before)), [["record-block", 9]], JSON.stringify(before));
	for (const first of ["[^n]: ", "- ", "1. "]) assert.ok(kinds(first + "```booklet answers", "  {}", "  ```").some((h) => h[0] === "record-block" && h[1] === 8), first);
	assert.deepEqual(kinds("[^n]: Source note", ...block("  ")), [["record-block", 9]]);
	assert.deepEqual(kinds("````md", ...block(""), "````"), []);
	assert.deepEqual(kinds("~~~md", ...block(""), "~~~"), []);
	assert.deepEqual(kinds("```md", ...block("")), [["record-block", 9]], "the outer fence is not longer, so the block's own last line closes it");
	assert.deepEqual(kinds("Write `booklet answers` or ```booklet answers``` in a sentence."), []);
});

test("a language tag is spelled one way", () => {
	assert.equal(core.languageTag("FR-ca"), "fr-CA");
	assert.equal(core.languageTag("nonsense"), "");
});

test("pages of words with callouts cut the blocks where they cut the Markdown", () => {
	const all = segments(read("> [!activity|a] A", "", "One.", "", "> [!tip]", "> T.", "", "***", "", "Two.", "", "> [!note]", "> N."));
	const pages = core.pagesOf(all);
	assert.deepEqual(
		pages.map((p) => p.flatMap((s) => (s.parts ?? [{ type: "text" }]).map((x) => x.type))),
		[
			["text", "callout"],
			["text", "callout"],
		],
	);
});

/* two records sections with the booklet's own words between them; the planted word is only ever in a saved answer */
const PLANTED = "xyzzy-planted";
const records = ["> [!records] Saved", "```booklet answers", JSON.stringify({ q: PLANTED }), "```"];
const twoRegions = (before) => note("> [!activity|a] A", "", "> [!text|q] Q", "", ...before, ...records, "", "Words between.", "", ...records);

for (const [name, before, open] of [
	["with no comment", [], []],
	["with a comment left open just before the first section", ["%% an author's note", ""], [true]],
]) {
	test(`a saved answer never leaves its records section, ${name}`, () => {
		const text = twoRegions(before);
		assert.ok(!JSON.stringify(core.publishHazards(text)).includes(PLANTED));
		const { text: without, comments } = core.withoutAuthorComments(text);
		assert.deepEqual(
			comments.map((c) => c.open),
			open,
		);
		const book = core.parseBooklet(without, { answers: false });
		const design = JSON.stringify([book.activities.map((a) => a.segments), book.openings, book.pageOpenings, book.problems, book.refusal], (k, v) => (k === "act" && v?.segments ? v.id : v));
		assert.ok(!design.includes(PLANTED), design);
		assert.deepEqual(norm(book.records.answers), {});
	});
}

const remarksOf = (...lines) => read(...lines).remarks;

test("a module has one notice: a second one is remarked on and not read", () => {
	const lines = ["> [!module|m] M", "", "> [!notice]", "> license: One", "", "> [!notice]", "> license: Two", "", "> [!activity|a] A", "", "Words.", "", "> [!module|m end]"];
	const book = read(...lines);
	const [mod] = core.buildNav(book, note(...lines)).mods;
	assert.deepEqual(norm(mod.notice), [["license", "One"]]);
	assert.ok(!mod.opening.includes("Two"));
	assert.deepEqual(norm(book.remarks), ["Line 11: a module has one notice, so this second one was ignored."]);
});

test("an empty notice is the module's notice: the front matter's licence does not stand in for it", () => {
	const text = ["---", 'booklet: "0.21"', "license: Free to share", "---", "", "> [!module|m] M", "", "> [!notice]", "", "> [!activity|a] A", "", "Words.", "", "> [!module|m end]", ""].join("\n");
	const noticeOf = (t) => core.buildNav(core.parseBooklet(t), t).mods[0];
	assert.deepEqual(norm([noticeOf(text).notice, noticeOf(text).emptyNotice]), [[], true]);
	assert.deepEqual(norm(noticeOf(text.replace("> [!notice]\n", "")).notice), [["license", "Free to share"]]);
});

test("what is ignored without changing the view is remarked on, and is not a problem of the note", () => {
	const cases = [
		[["> [!data] D", "", "```booklet data", '[{"a":1}]', "```"], /a data block has no block id/],
		[["> [!activity|a] A", "", "Words.", "", "> [!notice]", "> license: One"], /a notice belongs inside a module's fence/],
		[["> [!module|m] M", "", "> [!notice]", "> words here", "> author: A", "", "> [!module|m end]"], /not `key: value` \(words here\)[\s\S]*not “author”/],
		[["> [!activity|a] A", "", "> [!number|n min:abc] N"], /`min:abc` is not a number/],
		[["> [!activity|a] A", "", "> [!scale|s] S", "", "1. One", "1. Two"], /the anchor number 1 twice/],
		[["> [!module|m] M", "", "> [!activity|a] A", "", "Words.", "", "> [!module|m icon:kite end]"], /a module's end line takes no `icon:`/],
		[["> [!activity|a] A", "", "> [!row]", "", "One.", "", "***", "", "Two.", "", "> [!row|end]"], /runs into a page break[\s\S]*a row that had already ended/],
	];
	for (const [lines, said] of cases) {
		const book = read(...lines);
		assert.match(book.remarks.join("\n"), said);
		assert.deepEqual(norm(book.problems.filter((p) => book.remarks.includes(p))), []);
	}
});

test("a page line in an open row is a problem, and what ends the row there instead is kept", () => {
	const [act] = read("> [!activity|a] A", "", "> [!row]", "", "One.", "", "> [!page|p parent:q] P", "", "Two.", "", "> [!row|end]").activities;
	assert.equal(act.segments.some((s) => s.type === "page"), false);
	const [page] = act.rowPages;
	assert.deepEqual(norm([page.row, page.id, page.title, page.parent, page.count]), [11 - 3, "p", "P", "q", 1]);
	assert.equal(act.segments[page.at].markdown.includes("Two."), true);
});

test("an entry that speaks of this view's drawing is named beside the words it is listed in", () => {
	const book = read("> [!activity|a] A", "", "> [!zork] Z", "> Body.", "", "```booklet zork", "x", "```", "", "<video src=x></video>");
	assert.deepEqual(norm(book.viewRemarks.map((v) => [v.kind, v.name])), [["kind", "zork"], ["block", "zork"], ["tag", "video"]]);
	for (const v of book.viewRemarks) assert.ok(book.problems.includes(v.said) || book.unread.some((u) => u.why === v.said), v.said);
});

/* shapes in which what an author's comment hides changes where a fence opens or closes */
const MIXED = {
	"a comment left open, then a tilde fence that holds a comment mark": ["%% left open", "", "~~~", "%%", "~~~"],
	"a lone mark in a sentence, then a diagram with a comment": ["Half %% of it.", "", "```mermaid", "flowchart LR", "%% a note", "A-->B", "```"],
	"a comment that hides the line a fence opens on": ["%%", "```js", "%%", "let a = 1;", "```"],
	"a comment that hides half of a fence": ["```js", "let a = 1;", "```", "%% was:", "```js", "%%", "let b = 2;", "```"],
};
for (const [name, shape] of Object.entries(MIXED))
	test(`a saved answer is in no text handed to a publisher: ${name}`, () => {
		const text = note("> [!activity|a] A", "", ...shape, "", "%%", ...records, "%%");
		const { text: without } = core.withoutAuthorComments(text);
		assert.ok(!without.includes(PLANTED), without);
		assert.equal(without.split("\n").length, text.split("\n").length);
		for (const asPage of [false, true]) assert.ok(!JSON.stringify(core.parseBooklet(without, { answers: false, asPage }).pageOpenings).includes(PLANTED));
	});

test("a fence whose opening line a comment hides is named, since its closing line opens one that never closes", () => {
	const hazards = (...lines) => core.publishHazards(note("> [!activity|a] A", "", ...lines, "", "%%", ...records, "%%"));
	assert.deepEqual(hazards(...MIXED["a comment that hides the line a fence opens on"]).map((h) => h.kind), ["open-fence"]);
	assert.deepEqual(hazards("```js", "let a = 1;", "```"), []);
});

/* ---- a reading for a page (`asPage`) ---- */

const asPage = (...lines) => core.parseBooklet(note(...lines), { answers: false, asPage: true });

test("on a page a question or a row in a module before its first activity starts one with no title; the plain reading has none", () => {
	const inModule = (...lines) => ["> [!module|m] M", "", "Before.", "", ...lines, "", "> [!module|m end]"];
	for (const [lines, kinds] of [
		[["> [!text|q] Q", "", "After."], ["question", "prose"]],
		[["> [!row]", "", "> [!text|q] Q", "", "> [!row|end]"], ["row", "question", "row-end"]],
	]) {
		const book = asPage(...inModule(...lines));
		assert.deepEqual(norm(book.activities.map((a) => [a.id, a.untitled, a.unopened])), [["", true, true]]);
		assert.equal(segments(book)[0].type, kinds[0]);
		assert.equal(read(...inModule(...lines)).activities.length, 0);
	}
	assert.equal(asPage(...inModule("> [!text] No id")).activities.length, 0);
	assert.equal(asPage(...inModule("> [!row|end]")).activities.length, 0);
});

test("on a page a listen line is a callout of a kind the page does not know", () => {
	const lines = ["> [!activity|a] A", "", "> [!listen|l] Hear", "> Words."];
	assert.deepEqual(segments(asPage(...lines)).map((s) => s.type), ["unsupported"]);
	assert.deepEqual(segments(read(...lines)).map((s) => s.kind), ["listen"]);
});

test("on a page a link definition stays in the words it is written in", () => {
	const lines = ["> [!activity|a] A", "", "See [x][r].", "", "[r]: https://example.org"];
	assert.ok(segments(asPage(...lines))[0].markdown.includes("[r]: https://example.org"));
	assert.ok(!segments(read(...lines))[0].markdown.includes("[r]:"));
});

test("on a page a line of hyphens straight under text breaks no page, however they are spaced", () => {
	const pages = (above, line, page) => core.pagesOf([{ type: "prose", markdown: [above, line, "After."].join("\n"), line: 1 }], page).length;
	for (const [above, line, onPage, plain] of [
		["Words.", "- - -", 1, 2],
		["> A quote", "---", 1, 2],
		["> [!tip] T", "---", 2, 2],
		["", "- - -", 2, 2],
		["Words.", "***", 2, 2],
		["Words.", "---", 1, 1],
		["Words.\n***", "- - -", 2, 2],
	]) {
		const n = above ? 0 : 1; // with nothing above it the first part is empty, and an empty part is no page
		assert.equal(pages(above, line, true), onPage - n, `${above} / ${line} on a page`);
		assert.equal(pages(above, line, false), plain - n, `${above} / ${line}`);
	}
});

test("on a page a hint reaches past what draws nothing to the question above it", () => {
	const owned = (read, ...between) => {
		const q = segments(read("> [!activity|a] A", "", "> [!row]", "", "> [!text|q] Q", "", "> [!row|end]", "", ...between, "", "> [!hint]- H", "> own")).find((s) => s.type === "question");
		return q.hint;
	};
	assert.equal(owned(asPage), "own");
	assert.equal(owned(asPage, "> [!menu|m]", "- x"), "own");
	assert.equal(owned(asPage, "> [!text] No id"), "own");
	assert.equal(owned(asPage, "Words."), null);
	assert.equal(owned(asPage, "[^n]: A note."), null);
	assert.equal(owned(read), null);
});

test("on a page a footnote ends at a Booklet fence, a fence with a block id and a page break", () => {
	const notes = (read, ...lines) => norm(read("> [!activity|a] A", "", "[^n]: Source", ...lines).notes.map((f) => f.text));
	const fence = (info) => ["  ```" + info, "  x", "  ```"];
	assert.deepEqual(notes(asPage, "  more"), ["Source more"]);
	assert.deepEqual(notes(asPage, ...fence("js")), ["Source ```js x ```"]);
	assert.deepEqual(notes(asPage, ...fence("booklet theme")), ["Source"]);
	assert.deepEqual(notes(asPage, ...fence("mermaid"), "", "^fig"), ["Source"]);
	assert.deepEqual(notes(asPage, "  ***"), ["Source"]);
	assert.deepEqual(notes(read, ...fence("booklet theme")), ["Source ```booklet theme x ```"]);
});

test("on a page the words of a page line are a block of their own, and none are read outside every activity", () => {
	const parts = (read, ...lines) => norm(segments(read("> [!activity|a] A", "", "> [!page|p] P", "> quoted", ...lines)).filter((s) => s.type === "prose").map((s) => s.markdown));
	assert.deepEqual(parts(asPage, "under"), ["quoted", "under"]);
	assert.deepEqual(parts(read, "under"), ["quoted\nunder"]);
	const above = ["> [!page|p] P", "> quoted", "", "> [!activity|a] A"];
	assert.ok(!JSON.stringify(asPage(...above).pageOpenings).includes("quoted"));
	assert.ok(JSON.stringify(read(...above).pageOpenings).includes("quoted"));
});

test("the same text read both ways, one after the other, gives each its own reading", () => {
	const lines = ["> [!module|m] M", "", "> [!text|q] Q", "", "> [!module|m end]"];
	const counts = [read(...lines), asPage(...lines), read(...lines)].map((b) => b.activities.length);
	assert.deepEqual(counts, [0, 1, 0]);
});
