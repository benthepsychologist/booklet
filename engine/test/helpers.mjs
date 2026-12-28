/* Shared by the tests: the bundled core, the byte-identity check, and the linter. */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import * as core from "./.build/core.mjs";
import * as fixtures from "./fixtures.mjs";

export { core };

/*
 * The corpus is in the booklet repository this engine is part of. BOOKLET_STARTERS may name a folder of kit starter
 * booklets; with none set, those notes are skipped with a message.
 */
export const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
export const BOOKLET = join(ROOT, "..");
export const EXAMPLES = join(BOOKLET, "examples");
export const LINTER = join(BOOKLET, "lint-booklet.py");
export const STARTERS = process.env.BOOKLET_STARTERS || "";

/** The sampler booklet the navigation tests open (made-up; see test/fixtures.mjs). */
export const SKETCH = fixtures.SKETCH;
/** The made-up check-in note (a repeating activity with a grid, a body map, and a question asked for each pick). */
export const CHECKIN = fixtures.CHECKIN;

/** The made-up wiki note the page-tree tests open: a check-in with a wiki tab, a quiz tab and a dashboard tab. */
export const WIKI = fixtures.WIKI;
/** The screen of its one activity. */
export const WIKI_SCREEN = "activity:calm/check-in";
/** A saved place of that screen with no page key: its part counts every part of the tab. */
export const wikiAt = (tab, part) => ({ version: 2, screen: WIKI_SCREEN, tab, part });

/** A note read, then its navigation model built. */
export const build = (text) => {
	const book = core.parseBooklet(text);
	return { book, nav: core.buildNav(book, text) };
};

/** A string's sha256 in hex, for "the file is byte for byte what it was". */
export const sha = (s) => createHash("sha256").update(s).digest("hex");

/** Waits `ms` milliseconds. */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** JSON values as plain data (the core's objects have no prototype). */
export const norm = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

/** `text` with these made-up days kept in an activity: each day's answers put in the draft, then finalized at its `ts`. */
export function keepDays(text, scope, id, days) {
	for (const [ts, ans] of days) {
		for (const [k, v] of Object.entries(ans)) text = core.setDraftAnswer(text, scope, id, k, v);
		text = core.finalizeDraft(text, scope, id, { ts }).text;
	}
	return text;
}

/** The text of a file outside its records regions: [before the first, between each two, after the last]. */
export function outsideRegions(text) {
	const L = core.splitLines(text);
	const lines = L.map((l) => l.text);
	const regions = core.findRegions(lines, core.frontMatterOf(lines).bodyStart);
	const offsets = [];
	let o = 0;
	for (const l of L) {
		offsets.push(o);
		o += l.text.length + l.eol.length;
	}
	offsets.push(o);
	const parts = [];
	let from = 0;
	for (const r of regions) {
		parts.push(text.slice(from, offsets[r.start]));
		from = offsets[r.end + 1];
	}
	parts.push(text.slice(from));
	return { parts, regions };
}

/**
 * The writer's rule: every byte before the region and after its closing `%%` is unchanged. With no
 * region in the original, the new text is the original, then line breaks only, then the new region.
 */
export function assertOutsideUnchanged(orig, next, what = "") {
	const a = outsideRegions(orig);
	if (!a.regions.length) {
		assert.ok(next.startsWith(orig), `${what}: the original text is no longer a prefix of the new text`);
		const added = next.slice(orig.length);
		assert.match(added, /^(\r?\n)*%%\r?\n/, `${what}: only line breaks may come between the body and the new region`);
		assert.equal(outsideRegions(next).regions.length, 1, `${what}: the new text has one region`);
		return;
	}
	const b = outsideRegions(next);
	assert.equal(b.regions.length, a.regions.length, `${what}: the number of records regions changed`);
	assert.deepEqual(b.parts, a.parts, `${what}: text outside the records region changed`);
}

/**
 * The errors the reference linter is expected to report on a fixture note, by its file name, and no others. The
 * format 0.17 linter reports none on any of them: the check-in note's `each:`, `earlier:` and `blue` and `purple`
 * cells, which the 0.15 linter reported, are format 0.16's. Every check that lints a note expects exactly these
 * (e2e-tests/plugin-check.js keeps the same list).
 */
export const EXPECTED_LINT = {};

/** The expected errors for a note, by its file name (none for any other). */
export const expectedLint = (file) => EXPECTED_LINT[String(file).split("/").pop()] ?? [];

/**
 * Whether a linter run reports exactly the expected errors, each once, and nothing else: null if so, else what differs.
 */
export function lintDiffers(r, expected = []) {
	const errors = r.out.split("\n").filter((l) => l.startsWith("ERROR"));
	const unmatched = errors.filter((l) => !expected.some((re) => re.test(l)));
	const missing = expected.filter((re) => errors.filter((l) => re.test(l)).length !== 1);
	const count = new RegExp(` ${expected.length} errors? `);
	if (unmatched.length || missing.length || !count.test(r.out) || r.status !== (expected.length ? 1 : 0))
		return `exit ${r.status}; unexpected: ${JSON.stringify(unmatched)}; expected once and not so: ${missing.map(String).join(", ")}\n${r.out}`;
	return null;
}

/** Runs the reference linter on `text` saved as a booklet file. Returns null when it cannot run. */
export function lint(text, name = "written.booklet.md") {
	if (!existsSync(LINTER)) return null;
	const dir = mkdtempSync(join(tmpdir(), "booklet-"));
	const file = join(dir, name);
	writeFileSync(file, text);
	const r = spawnSync("python3", [LINTER, file], { encoding: "utf8", timeout: 60000 });
	rmSync(dir, { recursive: true, force: true });
	if (r.error) return null;
	return { status: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

export const pythonAvailable = () => {
	const r = spawnSync("python3", ["--version"], { encoding: "utf8" });
	return !r.error && r.status === 0 && existsSync(LINTER);
};

/** The external folders the corpus test reads, and whether each is there. The fixtures (test/fixtures.mjs) are always read too. */
export function corpusDirs() {
	return [
		{ name: "booklet examples", dir: EXAMPLES, filter: (f) => f.endsWith(".booklet.md"), external: true },
		{ name: "kit starters (BOOKLET_STARTERS)", dir: STARTERS, filter: (f) => f.endsWith(".md"), external: true },
	].map((d) => ({ ...d, present: existsSync(d.dir) }));
}

/**
 * Every booklet the corpus test runs over, as { name, text }: the external folders that are there, then every made-up fixture
 * except the one that holds mistakes on purpose (the linter reports errors in it, as it should).
 */
export function corpusFiles() {
	const out = [];
	for (const d of corpusDirs()) {
		if (!d.present) continue;
		for (const f of readdirSync(d.dir).sort()) if (d.filter(f)) out.push({ name: `${d.dir.split("/").pop()}/${f}`, text: readFileSync(join(d.dir, f), "utf8") });
	}
	for (const f of fixtures.corpusFixtures()) out.push({ name: `fixtures/${f.path}`, text: f.text });
	return out;
}

export const read = (f) => readFileSync(f, "utf8");

// the set-up the 0.9.0 test files share: a note's front matter, a query fence, the day the views are drawn on, a plan's rows
export const fm = `---\nbooklet: "0.20"\ntitle: Garden\n---\n`;
export const fence = (body) => "```booklet query\n" + body + "\n```";
export const DRAWN = new Date("2026-10-28T12:00:00Z");
export const rowsOf = (p) => p.groups.flatMap((g) => g.rows);

/** Runs a Python snippet with arguments (`sys.argv[1:]`), and parses what it prints as JSON. */
export function py(code, args = []) {
	const r = spawnSync("python3", ["-I", "-B", "-c", code, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
	if (r.status !== 0) throw new Error(`python failed: ${r.stderr}`);
	return JSON.parse(r.stdout);
}

export { bookletAround } from "./around.mjs";
