/*
 * The wrapper the made-up notes are built with. It reads the format version from the engine's source, so that a fixture
 * module needs no built engine to be imported.
 *
 * Effects:
 *   - reads: core/linter-tables.ts
 */
import { readFileSync } from "node:fs";

const VERSION = /"FORMAT_VERSION": "([^"]+)"/.exec(readFileSync(new URL("../core/linter-tables.ts", import.meta.url), "utf8"))[1];

/** A made-up booklet at the current format, front matter and all, around `body`. */
export const bookletAround = (body, id = "made-up") =>
	`---\nbooklet: "${VERSION}"\nid: local/${id}\ntitle: A made-up booklet\nlang: en\nversion: "0.1"\n---\n\n${body}`;
