/*
 * `npm run build`: the engine and the drawing, each bundled from TypeScript into one CommonJS file under build/, for the
 * compiler and the registry's builder.
 *
 * Effects:
 *   - writes: build/engine.js and build/web.js
 */
import { build } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const [out, entry] of [["engine.js", "engine/core/index.ts"], ["web.js", "web/index.ts"]]) {
	await build({ entryPoints: [join(root, entry)], outfile: join(root, "build", out), bundle: true, format: "cjs", platform: "node", target: "node20", legalComments: "none", charset: "utf8", logLevel: "warning" });
}
