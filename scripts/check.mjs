// SPDX-License-Identifier: RPL-1.5

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const before = readFileSync(path.join(root, "data", "licenses.json"), "utf8");
execFileSync(process.execPath, [path.join(root, "scripts", "build.mjs")], { stdio: "pipe" });
const after = readFileSync(path.join(root, "data", "licenses.json"), "utf8");
if (before !== after) {
	console.error("Generated data is stale. Run npm run build and commit the result.");
	process.exit(1);
}
console.log("Generated data is current.");
