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
		assert.ok(!JSON.stringify(core.parseBooklet(without, { answers: false }).pageOpenings).includes(PLANTED));
	});

test("a fence whose opening line a comment hides is named, since its closing line opens one that never closes", () => {
	const hazards = (...lines) => core.publishHazards(note("> [!activity|a] A", "", ...lines, "", "%%", ...records, "%%"));
	assert.deepEqual(hazards(...MIXED["a comment that hides the line a fence opens on"]).map((h) => h.kind), ["open-fence"]);
	assert.deepEqual(hazards("```js", "let a = 1;", "```"), []);
});

/* ---- where a row, a page and a footnote end ---- */

test("a question or a row in a module before its first activity starts no activity", () => {
	const inModule = (...lines) => ["> [!module|m] M", "", "Before.", "", ...lines, "", "> [!module|m end]"];
	assert.equal(read(...inModule("> [!text|q] Q", "", "After.")).activities.length, 0);
	assert.equal(read(...inModule("> [!row]", "", "Words.", "", "> [!row|end]")).activities.length, 0);
});

test("a line of hyphens straight under text underlines it; spaced hyphens, stars and a line under a quote break the page", () => {
	const pages = (above, line) => core.pagesOf([{ type: "prose", markdown: [above, line, "After."].join("\n"), line: 1 }]).length;
	for (const [above, line, n] of [
		["Words.", "- - -", 2],
		["> A quote", "---", 2],
		["> [!tip] T", "---", 2],
		["", "- - -", 1], // with nothing above it the first part is empty, and an empty part is no page
		["Words.", "***", 2],
		["Words.", "---", 1],
	])
		assert.equal(pages(above, line), n, `${above} / ${line}`);
});

test("a row ends at a tab line and at a page break, and another may open after either", () => {
	const kinds = (...lines) => segments(read("> [!activity|a] A", "", "> [!row]", "", "One.", "", ...lines, "", "> [!row]", "", "Two.", "", "> [!row|end]")).filter((s) => s.type === "row" && !s.end).length;
	assert.equal(kinds("***"), 2);
	assert.equal(kinds("> [!tab|t] T"), 2);
	const paged = read("> [!activity|a] A", "", "> [!row]", "", "One.", "", "> [!tab|t] T", "", "> [!page|p] P", "", "Two.");
	assert.ok(segments(paged).some((s) => s.type === "page"));
});

test("a footnote is its first line and the indented lines straight after it, whatever they hold", () => {
	const notes = (...lines) => norm(read("> [!activity|a] A", "", "[^n]: Source", ...lines).notes.map((f) => f.text));
	assert.deepEqual(notes("  more"), ["Source more"]);
	assert.deepEqual(notes("", "  more"), ["Source"]);
	assert.deepEqual(notes("  ```js", "  x", "  ```"), ["Source ```js x ```"]);
});

test("the words of a page line are a block of their own, and none are read outside every activity", () => {
	const parts = (...lines) => norm(segments(read("> [!activity|a] A", "", "> [!page|p] P", "> quoted", ...lines)).filter((s) => s.type === "prose").map((s) => s.markdown));
	assert.deepEqual(parts("under"), ["quoted", "under"]);
	const above = read("> [!page|p] P", "> quoted", "", "> [!activity|a] A");
	assert.ok(!JSON.stringify(above.pageOpenings).includes("quoted"));
	assert.ok(above.problems.some((p) => p.includes("page line")));
});

test("a footnote defined in a callout or a quote is one, with its words and its line, but not one inside a fence", () => {
	const book = read("> [!activity|a] A", "", "Words.[^1]", "", "> [!note] N", "> [^1]: First", ">   and more", "> ```", "> [^2]: code", "> ```", "", "> > [^3]: Deeper", "", "[^4]: Last");
	assert.deepEqual(norm(book.notes.map((n) => [n.id, n.text, n.line])), [["1", "First and more", 11], ["3", "Deeper", 17], ["4", "Last", 19]]);
});

test("a footnote defined in a callout belongs to the module it stands in", () => {
	const book = read("> [!module|m] M", "", "> [!activity|a] A", "", "> [!note] N", "> [^1]: In m", "", "> [!module|m end]");
	assert.deepEqual(norm(book.notes.map((n) => [n.id, n.scope])), [["1", "m"]]);
});

test("a line of structure in a callout's body is ignored and reported", () => {
	for (const line of ["> > [!tab|t] T", "> > [!activity|b] B", "> > [!row]"]) {
		const book = read("> [!activity|a] A", "", "> [!note] N", "> Words.", line);
		assert.equal(book.activities.length, 1);
		assert.match(book.problems.join("\n"), /Line 10: an? \w+ line cannot go inside a callout/);
	}
});

test("two tabs of one id keep both, and the second is numbered and reported", () => {
	const text = note("> [!activity|a] A", "", "> [!tab] Plan", "", "One.", "", "> [!tab] Plan", "", "Two.");
	const nav = core.buildNav(core.parseBooklet(text), text);
	assert.match(nav.problems.join("\n"), /Line 12: the tab id "plan" is used twice among these tabs, so this tab is "plan-2"/);
});

test("what stands in the records region and is no record is given by its line, and never by its words", () => {
	const text = note("> [!activity|a] A", "", "%%", "> [!records]", "", "stray words", "", "```booklet answers", "{}", "```", "", "```js", "x", "```", "%%", "", "after");
	assert.deepEqual(norm(core.strayRecords(text)), [{ line: 11, where: "inside" }, { line: 17, where: "inside" }, { line: 22, where: "after" }]);
	assert.deepEqual(norm(core.strayRecords(note("> [!activity|a] A", "", "Words."))), []);
});

test("a callout in a callout is a block of its own in an activity, and words in a booklet's opening", () => {
	const held = ["> [!tip] Outer", "> > [!note] Inner", "> > Words."];
	const outer = (...lines) => core.parseNote(note(...lines)).blocks.find((b) => b.kind === "callout" && b.name === "tip");
	const inner = outer("> [!activity|a] A", "", ...held).inner;
	assert.deepEqual(norm(inner.blocks.filter((b) => b.kind === "callout").map((b) => b.name)), ["note"]);
	assert.equal(outer(...held, "", "> [!activity|a] A").inner ?? null, null);
});

test("words on quote lines are given without the footnotes defined among them", () => {
	assert.equal(core.withoutNotes("One[^a]\n[^a]: Note\n    more\nTwo"), "One[^a]\nTwo");
	assert.equal(core.withoutNotes("```\n[^a]: code\n```"), "```\n[^a]: code\n```");
	assert.equal(core.withoutNotes(""), "");
});
