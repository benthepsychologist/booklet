/*
 * What the plugin that bundles this engine must be able to count on (Obsidian's review rules and Obsidian Mobile), checked over the engine's
 * code: no innerHTML, outerHTML or insertAdjacentHTML; no inline styles; no Node or Electron module; no require; nothing imported from
 * outside the engine's folder; and no lookbehind in a regular expression (older iOS refuses one).
 *
 * Effects:
 *   - reads: the engine's own source files
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";
import { ROOT } from "./helpers.mjs";

const HTML_SINKS = /\b(innerHTML|outerHTML|insertAdjacentHTML)\b/;
const NODE_MODULES = new Set([...builtinModules, ...builtinModules.map((m) => `node:${m}`), "electron", "original-fs"]);

const SOURCES = [join(ROOT, "booklet-icons.ts"), ...readdirSync(join(ROOT, "core"), { recursive: true }).filter((f) => f.endsWith(".ts")).map((f) => join(ROOT, "core", f))];

/** Every module specifier a file names: import … from "x", import("x"), require("x"). */
function specifiers(src) {
	const out = [];
	for (const re of [/\bfrom\s*["']([^"']+)["']/g, /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g, /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g, /^\s*import\s+["']([^"']+)["']/gm])
		for (const m of src.matchAll(re)) out.push(m[1]);
	return out;
}

test("the engine: no innerHTML, outerHTML or insertAdjacentHTML, and no inline styles", () => {
	assert.ok(SOURCES.length >= 2);
	for (const f of SOURCES) {
		const src = readFileSync(f, "utf8");
		assert.ok(!HTML_SINKS.test(src), `${relative(ROOT, f)} uses ${src.match(HTML_SINKS)?.[0]}`);
		assert.ok(!/\.style\b|cssText|setCssStyles|setCssProps|["']style["']/.test(src), `${relative(ROOT, f)} sets a style inline`);
	}
});

test("the engine: every import is one of its own files, and nothing calls require", () => {
	for (const f of SOURCES) {
		const src = readFileSync(f, "utf8");
		for (const s of specifiers(src)) {
			assert.ok(!NODE_MODULES.has(s), `${relative(ROOT, f)} imports the Node or Electron module "${s}"`);
			const own = (s.startsWith("./") || s.startsWith("../")) && resolve(dirname(f), s).startsWith(ROOT + sep);
			assert.ok(own, `${relative(ROOT, f)} imports "${s}", which is not a file of the engine`);
		}
		assert.ok(!/\b(window\.)?require\s*\(/.test(src), `${relative(ROOT, f)} calls require`);
	}
});

test("the engine: no regular expression looks behind", () => {
	const bad = SOURCES.filter((f) => /\(\?<[=!]/.test(readFileSync(f, "utf8")));
	assert.deepEqual(bad.map((f) => relative(ROOT, f)), []);
});
