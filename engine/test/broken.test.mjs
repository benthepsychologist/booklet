/*
 * The shared cases of notes that hold something broken, or words out of bounds, or questions in callouts (broken-cases.json): what
 * is drawn, what is not and why, and which notes are refused. The plugin runs the same file through its views, and booklet's
 * test/ holds what it says to booklet.html.
 *
 * Effects:
 *   - reads: the shared cases and fixtures
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BOOKLET, ROOT, core, norm } from "./helpers.mjs";

const { cases } = JSON.parse(readFileSync(join(ROOT, "test", "broken-cases.json"), "utf8"));
const textOf = (c) => (c.file ? readFileSync(join(BOOKLET, c.file), "utf8") : c.text.join("\n") + "\n");
const questionsOf = (book) => book.activities.flatMap((a) => a.segments.filter((s) => s.type === "question"));
const nodesOf = (text) => [...core.walkDesign(core.parseDesign(text))];

for (const c of cases) {
	test(`shared case ${c.name}: drawn, not drawn and why, or refused`, () => {
		const text = textOf(c);
		const book = core.parseBooklet(text);
		if (c.refused === "marker") {
			assert.equal(book.ok, false);
			assert.equal(book.refusedMarker, true);
			const [root] = nodesOf(text);
			assert.equal(root.refusal, book.refusal);
			assert.equal(root.refusedMarker, true);
			return;
		}
		if (c.refused === "id") {
			assert.equal(book.ok, false);
			assert.ok(book.refusal.startsWith(`Line ${c.line}: `) && book.refusal.includes("used twice"), book.refusal);
			const [root] = nodesOf(text);
			assert.equal(root.refusal, book.refusal);
			return;
		}
		assert.equal(book.refusal, null);
		assert.deepEqual(norm(questionsOf(book).map((q) => q.id)), c.questions);
		assert.deepEqual(norm((book.notDrawn ?? []).map((n) => [n.line + 1, n.why])), c.notDrawn);
		for (const [line, why] of c.notDrawn) assert.ok(book.problems.includes(`Line ${line}: ${why}`), why);
		// the Design view shows each, on the node that holds the line, with the same words
		const nodes = nodesOf(text);
		for (const [line, why] of c.notDrawn) assert.ok(nodes.some((n) => (n.notDrawn === why || n.notDrawnInside?.includes(why)) && n.start <= line - 1 && line - 1 < n.end), `line ${line} is not marked in the tree`);
		const shown = JSON.stringify(book.activities.map((a) => a.segments), (k, v) => (k === "act" && v?.segments ? v.id : v)) + JSON.stringify(book.openings);
		for (const word of c.absent ?? []) assert.ok(!shown.includes(word), `"${word}" is drawn`);
		for (const word of c.shown ?? []) assert.ok((shown + JSON.stringify(book.dataBlocks)).includes(word), `"${word}" is not drawn`);
	});

	if (c.answers)
		test(`shared case ${c.name}: an answer is saved and read back`, () => {
			let text = textOf(c);
			for (const [id, value] of Object.entries(c.answers)) text = core.setAnswer(text, "", id, value);
			const book = core.parseBooklet(text);
			for (const [id, value] of Object.entries(c.answers)) assert.deepEqual(norm(book.records.answers[""][id]), value);
			assert.deepEqual(norm(questionsOf(book).map((q) => q.id)), c.questions);
		});
}
