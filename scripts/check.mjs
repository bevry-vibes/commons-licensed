// SPDX-License-Identifier: RPL-1.5

import { existsSync, readFileSync } from "node:fs";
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
const indexHtml = readFileSync(path.join(root, "public", "index.html"), "utf8");
if (!indexHtml.includes('rel="search"') || !indexHtml.includes("opensearchdescription+xml")) {
	console.error("public/index.html is missing the OpenSearch link.");
	process.exit(1);
}
if (!indexHtml.includes('"@type":"SearchAction"')) {
	console.error("public/index.html is missing SearchAction JSON-LD.");
	process.exit(1);
}
for (const rel of ["public/opensearch.xml", "public/favicon.svg", "public/favicon-64.png"]) {
	if (!existsSync(path.join(root, rel))) {
		console.error(`Missing ${rel}.`);
		process.exit(1);
	}
}
const opensearch = readFileSync(path.join(root, "public", "opensearch.xml"), "utf8");
if (!opensearch.includes("template=\"https://commons.bevry.me/?q={searchTerms}\"") || !opensearch.includes("<ShortName>Commons Licensed</ShortName>")) {
	console.error("public/opensearch.xml is malformed.");
	process.exit(1);
}
console.log("Generated data is current and browser search metadata is present.");
