/*
 * `npm run build`: the engine and the drawing, each bundled from TypeScript into one CommonJS file under build/, and the
 * formula library given an export, for the compiler and the registry's builder.
 *
 * Effects:
 *   - reads: web/lib/temml.min.js
 *   - writes: build/engine.js, build/web.js and build/temml.js
 */
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const [out, entry] of [["engine.js", "engine/core/index.ts"], ["web.js", "web/index.ts"]]) {
	await build({ entryPoints: [join(root, entry)], outfile: join(root, "build", out), bundle: true, format: "cjs", platform: "node", target: "node20", legalComments: "none", charset: "utf8", logLevel: "warning" });
}
// the library is a plain script that declares `temml`: the built copy is the same bytes and an export
writeFileSync(join(root, "build", "temml.js"), `${readFileSync(join(root, "web", "lib", "temml.min.js"), "utf8")}\nmodule.exports = temml;\n`);
