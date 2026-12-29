// SPDX-License-Identifier: RPL-1.5

// SPDX licences that fail the consumer test for commons-licensed.
// Curated from a full text audit of all 745 SPDX entries, then reviewed at the rule level.
// Rules applied:
// - Copyright default reserves reproduction; "use-only" grants without copy or redistribution rights fail.
// - Royalties or fees paid to the licensor for reuse fail; third-party platform prerequisites do not.
// - Change-date conversion (BUSL) is a future grant, not expiry.
// - Commercial, non-commercial, field-of-use, actor, and share-alike restrictions do not disqualify.

export const NON_COMMONS = {
	"any-OSI": "SPDX placeholder entry ('Pick your favourite OSI approved license') with no licence terms or grant of its own.",
	"psfrag": "Notice states 'All rights are reserved' and contains no grant of reuse rights.",
	"Unicode-TOU": "Website terms of use that Unicode may modify at any time by posting; fails irrevocability.",
	"Lucida-Bitmap-Fonts": "Grants use of code in software only; no standalone source redistribution right is granted.",
	"ISO-permission": "Permission to copy is limited to use with conforming SGML systems; no general redistribution grant.",
	"MIPS": "Grants reproduction and use rights only, with no redistribution grant.",
	"ThirdEye": "Grants reproduction and use rights only, with no redistribution grant.",
	"RSA-MD": "Grants copy, use, and derivative works, but no express redistribution or distribution grant.",
	"CAPEC-tou": "Grants use and copies for stated research, development, and commercial purposes only; no redistribution grant.",
	"TU-Berlin-1.0": "Grants 'Any use' with notice retention only; no express copy or redistribution grant (see TU-Berlin-2.0 for those grants).",
	"Bahyph": "Grants use only ('You can use this software for any purpose'); no copy or redistribution grant.",
	"HIDAPI": "Grants use only ('may be used by anyone for any reason'); no copy or redistribution grant.",
	"Kastrup": "Grants use only ('Any use of the code is permitted'); no copy or redistribution grant.",
	"SGP4": "States 'There is no license associated with the code' and grants use only; copyright default reserves copying.",
};

export const ADAPTATION_DISALLOWED = [
	"CC-BY-NC-ND-1.0", "CC-BY-NC-ND-2.0", "CC-BY-NC-ND-2.5", "CC-BY-NC-ND-3.0", "CC-BY-NC-ND-3.0-DE", "CC-BY-NC-ND-3.0-IGO", "CC-BY-NC-ND-4.0",
	"CC-BY-ND-1.0", "CC-BY-ND-2.0", "CC-BY-ND-2.5", "CC-BY-ND-3.0", "CC-BY-ND-3.0-DE", "CC-BY-ND-4.0",
	"Unicode-TOU", "ISO-permission", "Lucida-Bitmap-Fonts", "MIPS", "ThirdEye", "CAPEC-tou",
];
