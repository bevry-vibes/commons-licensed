// SPDX-License-Identifier: RPL-1.5

import {
	NON_COMMONS,
	ADAPTATION_DISALLOWED,
	PEDESTRIAN,
	SHARE_ALIKE_RULES,
	COMMERCIAL_USE_RULES,
	COMMERCIAL_PREFIXES,
	TAG_EXTRAS,
} from "../data/overrides.mjs";
import { NON_SPDX } from "../data/non-spdx.mjs";

const RAW_BASE = "https://raw.githubusercontent.com/spdx/license-list-data/main";
const NO_RAW_TEXT = new Set(["AGPL-1.0","AGPL-3.0","BSD-2-Clause-FreeBSD","BSD-2-Clause-NetBSD","bzip2-1.0.5","eCos-2.0","GFDL-1.1","GFDL-1.2","GFDL-1.3","GPL-1.0","GPL-1.0+","GPL-2.0","GPL-2.0+","GPL-2.0-with-autoconf-exception","GPL-2.0-with-bison-exception","GPL-2.0-with-classpath-exception","GPL-2.0-with-font-exception","GPL-2.0-with-GCC-exception","GPL-3.0","GPL-3.0+","GPL-3.0-with-autoconf-exception","GPL-3.0-with-GCC-exception","LGPL-2.0","LGPL-2.0+","LGPL-2.1","LGPL-2.1+","LGPL-3.0","LGPL-3.0+","Net-SNMP","Nunit","StandardML-NJ","wxWindows"]);

export function deriveComplianceFlags(record) {
	const gates = Array.isArray(record.pedestrian_gates) ? record.pedestrian_gates : [];
	const commons = Boolean(record.commons_licensed);
	const pedestrian = commons && gates.length > 0;
	const plebeian = commons && gates.length === 0;
	if (commons !== (plebeian || pedestrian) || (plebeian && pedestrian)) {
		throw new Error("Compliance invariant failed for " + record.id);
	}
	return {
		...record,
		commons_licensed: commons,
		pedestrian_licensed: pedestrian,
		plebeian_licensed: plebeian,
	};
}

function defaultCommercialUse(item, shareAlike) {
	if (item.isOsiApproved || item.isFsfLibre) return "allowed";
	if (/^CC-BY-NC-|^CC-BY-NC-SA-|^PolyForm-Noncommercial-|^NCGL-UK-/.test(item.licenseId)) return "prohibited";
	if (COMMERCIAL_USE_RULES[item.licenseId]) return COMMERCIAL_USE_RULES[item.licenseId];
	if (/^CC-BY-NC/.test(item.licenseId)) return "prohibited";
	return "allowed";
}

function defaultCommercialRule(id) {
	if (COMMERCIAL_USE_RULES[id]) return COMMERCIAL_USE_RULES[id];
	for (const [prefix, val] of Object.entries(COMMERCIAL_PREFIXES || {})) {
		if (id.startsWith(prefix)) return val;
	}
	return null;
}

function defaultReciprocity(shareAlike, id) {
	if (shareAlike === "none") return "none";
	if (shareAlike === "network") return "network";
	if (/^RPL-/.test(id)) return "deployment";
	return "share-alike";
}

function buildTags(item, rec) {
	const tags = new Set(rec.tags || []);
	if (rec.commons_licensed) tags.add("commons-licensed");
	else tags.add("not-commons-licensed");
	if (rec.plebeian_licensed) tags.add("plebeian-licensed");
	if (rec.pedestrian_licensed) tags.add("pedestrian-licensed");
	if (rec.copyleft) tags.add("copyleft");
	if (rec.copyfarleft) tags.add("copyfarleft");
	if (rec.share_alike !== "none") tags.add("share-alike");
	if (rec.commercial_use === "prohibited") tags.add("non-commercial");
	if (rec.commercial_use === "conditional") tags.add("conditional-commercial");
	if (rec.osi_approved) tags.add("osi-approved");
	if (rec.deprecated) tags.add("deprecated");
	for (const t of TAG_EXTRAS[item.id] || []) tags.add(t);
	return Array.from(tags).sort();
}

export function buildClassificationData(source) {
	const licenses = source.licenses.map((item) => {
		const id = item.licenseId;
		const commons = !Object.prototype.hasOwnProperty.call(NON_COMMONS, id);
		const ped = PEDESTRIAN[id] || { gates: [], reason: null };
		const saRule = SHARE_ALIKE_RULES[id] || { share_alike: "none", copyleft: false, copyleft_kind: null, copyfarleft: false, note: "Permissive or notice-based grant with no share-alike." };
		const commercialRule = (item.isOsiApproved || item.isFsfLibre) ? (defaultCommercialRule(id) || "allowed") : (defaultCommercialRule(id) || defaultCommercialUse(item, saRule.share_alike));
		const adaptation = ADAPTATION_DISALLOWED.includes(id) ? "disallowed" : "allowed";

		const baseReason = commons
			? (item.isOsiApproved || item.isFsfLibre
				? "OSI/FSF free licence: public source, royalty-free reuse, and irrevocable rights for the copyright term."
				: saRule.commons_reason || "Public, royalty-free, irrevocable reuse of minimum rights is granted to ordinary consumers.")
			: (NON_COMMONS[id]?.reason || "Fails the consumer free-reuse test.");

		const copyleft = saRule.copyleft ?? (saRule.share_alike !== "none");
		const copyleftKind = saRule.copyleft_kind ?? (copyleft ? (saRule.share_alike === "weak" ? "weak" : saRule.share_alike === "network" ? "network" : saRule.share_alike === "flow-down" ? "flow-down" : "software") : null);

		const record = deriveComplianceFlags({
			id,
			spdx_id: id,
			spdx: true,
			name: item.name,
			commons_licensed: commons,
			pedestrian_gates: commons ? (ped.gates || []) : [],
			pedestrian_reason: commons ? (ped.reason || null) : null,
			commons_reason: baseReason,
			commercial_use: commercialRule,
			share_alike: saRule.share_alike,
			adaptation,
			reciprocity: saRule.reciprocity || defaultReciprocity(saRule.share_alike, id),
			copyleft,
			copyleft_kind: copyleft ? copyleftKind : null,
			copyfarleft: Boolean(saRule.copyfarleft),
			osi_approved: typeof item.isOsiApproved === "boolean" ? item.isOsiApproved : false,
			fsf_libre: typeof item.isFsfLibre === "boolean" ? item.isFsfLibre : null,
			deprecated: Boolean(item.isDeprecatedLicenseId),
			status: "published",
			url: item.reference || `https://spdx.org/licenses/${id}.html`,
			text_url: NO_RAW_TEXT.has(id) ? (item.detailsUrl || `https://spdx.org/licenses/${id}.json`) : `${RAW_BASE}/text/${id}.txt`,
			summary: saRule.note || item.name,
		});
		record.tags = buildTags({ ...item, id }, record);
		return record;
	});

	const seen = new Set(licenses.map((e) => e.id));
	for (const raw of NON_SPDX) {
		if (seen.has(raw.id)) throw new Error("Duplicate non-SPDX id: " + raw.id);
		const record = deriveComplianceFlags({
			spdx_id: null,
			spdx: false,
			adaptation: "allowed",
			deprecated: false,
			osi_approved: null,
			fsf_libre: null,
			...raw,
		});
		record.tags = buildTags({ id: record.id }, record);
		licenses.push(record);
	}

	licenses.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

	for (const e of licenses) {
		if (e.commons_licensed !== (e.plebeian_licensed || e.pedestrian_licensed)) throw new Error("Invariant A failed: " + e.id);
		if (e.plebeian_licensed && e.pedestrian_licensed) throw new Error("Invariant B failed: " + e.id);
	}

	return { version: 1, spdxVersion: source.licenseListVersion, licenses };
}
