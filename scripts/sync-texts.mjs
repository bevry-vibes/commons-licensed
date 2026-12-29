// SPDX-License-Identifier: RPL-1.5

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeLicenceText } from "../src/verify.mjs";
import { NON_SPDX } from "../data/non-spdx.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = JSON.parse(readFileSync(path.join(root, "data", "spdx-source.json"), "utf8"));

async function fetchText(url) {
	const res = await fetch(url, { headers: { "User-Agent": "commons-licensed-sync" } });
	if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
	return res.text();
}

async function mapLimit(items, limit, fn) {
	const out = new Array(items.length);
	let next = 0;
	async function worker() {
		while (next < items.length) {
			const i = next++;
			out[i] = await fn(items[i], i);
		}
	}
	await Promise.all(Array.from({ length: limit }, () => worker()));
	return out;
}

const texts = {};
const spdxTasks = source.licenses.map((item) => ({ id: item.licenseId, item }));

const results = await mapLimit(spdxTasks, 12, async ({ id, item }) => {
	// Prefer details JSON because deprecated SPDX IDs do not have a raw text file
	try {
		const jsonUrl = item.detailsUrl || ("https://spdx.org/licenses/" + id + ".json");
		const raw = await fetchText(jsonUrl);
		const j = JSON.parse(raw);
		if (j.licenseText) return { id, text: j.licenseText };
	} catch {}
	try {
		return { id, text: await fetchText("https://raw.githubusercontent.com/spdx/license-list-data/main/text/" + id + ".txt") };
	} catch (e) {
		return { id, error: e.message };
	}
});

let okCount = 0;
const failures = [];
for (const r of results) {
	if (r.text) {
		texts[r.id] = normalizeLicenceText(r.text);
		okCount++;
	} else {
		failures.push(r);
	}
}

// Non-SPDX canonical texts (skip proposals with null text_url)
for (const n of NON_SPDX) {
	if (!n.text_url || texts[n.id]) continue;
	try {
		const raw = await fetchText(n.text_url);
		const norm = normalizeLicenceText(raw);
		if (norm.length > 80) texts[n.id] = norm;
	} catch (e) {
		console.warn("Non-SPDX text fetch failed for " + n.id + ": " + e.message);
	}
}

writeFileSync(path.join(root, "data", "texts.json"), JSON.stringify(texts));
writeFileSync(path.join(root, "public", "texts.json"), JSON.stringify(texts));
console.log("Normalized texts saved: " + okCount + " SPDX entries + non-SPDX entries; failures: " + failures.length);
if (failures.length) console.log(failures.slice(0, 10));
