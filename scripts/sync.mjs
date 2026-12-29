// SPDX-License-Identifier: RPL-1.5

import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = "https://raw.githubusercontent.com/spdx/license-list-data/main/json/licenses.json";

const res = await fetch(url, { headers: { "User-Agent": "commons-licensed-sync" } });
if (!res.ok) {
	console.error("Failed to fetch SPDX list: HTTP " + res.status);
	process.exit(1);
}
const raw = await res.json();
writeFileSync(path.join(root, "data", "spdx-source.json"), JSON.stringify(raw, null, 2) + "\n");
console.log("Saved SPDX source: version " + raw.licenseListVersion + ", entries " + raw.licenses.length);

execFileSync(process.execPath, [path.join(root, "scripts", "sync-texts.mjs")], { stdio: "inherit" });
execFileSync(process.execPath, [path.join(root, "scripts", "build.mjs")], { stdio: "inherit" });
