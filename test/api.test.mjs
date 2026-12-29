// SPDX-License-Identifier: RPL-1.5

import test from "node:test";
import assert from "node:assert/strict";
import { filterLicenses, lookupOne, toMarkdownTable } from "../src/api.mjs";

const sample = [
	{ id: "MIT", spdx_id: "MIT", name: "MIT License", commons_licensed: true, plebeian_licensed: true, pedestrian_licensed: false, copyleft: false, copyfarleft: false, osi_approved: true, commercial_use: "allowed", spdx: true, deprecated: false, tags: [] },
	{ id: "PPL", spdx_id: "PPL", name: "Peer Production License", commons_licensed: true, plebeian_licensed: false, pedestrian_licensed: true, copyleft: true, copyfarleft: true, osi_approved: false, commercial_use: "prohibited", spdx: true, deprecated: false, pedestrian_gates: ["character_class"] },
];

test("filterLicenses handles booleans, strings, ids, and search", () => {
	assert.equal(filterLicenses(sample, { pedestrian: "true" }).length, 1);
	assert.equal(filterLicenses(sample, { pedestrian: true }).length, 1);
	assert.equal(filterLicenses(sample, { plebeian: true }).length, 1);
	assert.equal(filterLicenses(sample, { copyfarleft: true })[0].id, "PPL");
	assert.deepEqual(filterLicenses(sample, { ids: "ppl,mit" }).map((e) => e.id).sort(), ["MIT", "PPL"]);
	assert.equal(filterLicenses(sample, { commercial_use: "prohibited" })[0].id, "PPL");
	assert.throws(() => filterLicenses(sample, { commons: "maybe" }), /Invalid boolean/);
});

test("lookupOne matches case-insensitively and suggests near misses", () => {
	assert.equal(lookupOne(sample, "ppl").entry.id, "PPL");
	const miss = lookupOne(sample, "MI");
	assert.equal(miss.entry, null);
	assert.ok(miss.suggestions.includes("MIT"));
});

test("toMarkdownTable emits the four compliance columns", () => {
	const md = toMarkdownTable(sample, { columns: ["id", "commons_licensed", "plebeian_licensed", "pedestrian_licensed"] });
	const lines = md.trim().split("\n");
	assert.equal(lines[0], "| License ID | Commons | Plebeian | Pedestrian |");
	assert.equal(lines.length, 4);
});
