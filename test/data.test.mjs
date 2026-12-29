// SPDX-License-Identifier: RPL-1.5

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const entries = JSON.parse(readFileSync(new URL("../data/licenses.json", import.meta.url), "utf8"));
const source = JSON.parse(readFileSync(new URL("../data/spdx-source.json", import.meta.url), "utf8"));
const byId = new Map(entries.map((e) => [e.id, e]));

test("every SPDX identifier is present exactly once", () => {
	const spdxEntries = entries.filter((e) => e.spdx);
	assert.equal(spdxEntries.length, source.licenses.length);
	const ids = new Set(spdxEntries.map((e) => e.id));
	assert.equal(ids.size, source.licenses.length);
	for (const s of source.licenses) {
		assert.ok(byId.has(s.licenseId), "missing " + s.licenseId);
		const e = byId.get(s.licenseId);
		assert.equal(e.spdx_id, s.licenseId);
		assert.equal(e.spdx, true);
	}
});

test("invariants hold on all records", () => {
	for (const e of entries) {
		assert.equal(typeof e.commons_licensed, "boolean", e.id);
		assert.equal(typeof e.plebeian_licensed, "boolean", e.id);
		assert.equal(typeof e.pedestrian_licensed, "boolean", e.id);
		assert.equal(e.commons_licensed, e.plebeian_licensed || e.pedestrian_licensed, e.id);
		assert.equal(e.plebeian_licensed && e.pedestrian_licensed, false, e.id);
		if (e.commons_licensed) assert.equal(e.pedestrian_licensed, (e.pedestrian_gates || []).length > 0, e.id);
	}
});

test("specific licence classifications match agreed rules", () => {
	const expectFlags = (id, c, p, ped) => {
		const e = byId.get(id);
		assert.ok(e, "missing " + id);
		assert.equal(e.commons_licensed, c, id + " commons_licensed");
		assert.equal(e.plebeian_licensed, p, id + " plebeian_licensed");
		assert.equal(e.pedestrian_licensed, ped, id + " pedestrian_licensed");
	};

	expectFlags("MIT", true, true, false);
	expectFlags("GPL-3.0-only", true, true, false);
	expectFlags("AGPL-3.0-only", true, true, false);
	expectFlags("CC-BY-4.0", true, true, false);
	expectFlags("CC-BY-NC-SA-4.0", true, true, false);
	expectFlags("RPL-1.5", true, true, false);
	expectFlags("PPL", true, false, true);
	expectFlags("JSON", true, false, true);
	expectFlags("Hippocratic-2.1", true, false, true);
	expectFlags("MITNC-1.1", true, false, true);
	expectFlags("MITNC-1.0", true, false, true);

	assert.equal(byId.get("MIT").copyleft, false);
	assert.equal(byId.get("GPL-3.0-only").copyleft, true);
	assert.equal(byId.get("PPL").copyfarleft, true);
});

test("generated subset files match flags", () => {
	const copyleft = JSON.parse(readFileSync(new URL("../data/copyleft.json", import.meta.url), "utf8"));
	const copyfarleft = JSON.parse(readFileSync(new URL("../data/copyfarleft.json", import.meta.url), "utf8"));
	assert.deepEqual(copyleft.map((e) => e.id).sort(), entries.filter((e) => e.copyleft).map((e) => e.id).sort());
	assert.deepEqual(copyfarleft.map((e) => e.id).sort(), entries.filter((e) => e.copyfarleft).map((e) => e.id).sort());
	assert.ok(copyfarleft.some((e) => e.id === "PPL"));
});
