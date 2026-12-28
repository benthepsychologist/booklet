/*
 * What `npm test` runs first. The tests are plain JavaScript run by `node --test`, so the TypeScript
 * they test is bundled here with esbuild:
 *   test/.build/core.mjs    core/index.ts as an ES module
 *   test/.build/icons.mjs   booklet-icons.ts as an ES module (Booklet's icon set)
 *
 * It writes only under test/.build/.
 *
 * Effects: none
 */
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const ENGINE = fileURLToPath(new URL("..", import.meta.url));

for (const [entry, out] of [
	["core/index.ts", "core"],
	["booklet-icons.ts", "icons"],
]) {
	await esbuild.build({
		absWorkingDir: ENGINE,
		entryPoints: [entry],
		bundle: true,
		format: "esm",
		platform: "neutral",
		target: "es2021",
		outfile: `test/.build/${out}.mjs`,
		logLevel: "warning",
	});
}
