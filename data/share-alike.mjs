// SPDX-License-Identifier: RPL-1.5

// Deterministic expansion of share-alike/copyleft rules across all 745 SPDX IDs.
// Audited per licence family from licence texts; rule-level review applied below.

const FAMILIES = [
	{
		ids: ["GPL-1.0","GPL-1.0+","GPL-1.0-only","GPL-1.0-or-later","GPL-2.0","GPL-2.0+","GPL-2.0-only","GPL-2.0-or-later","GPL-2.0-with-GCC-exception","GPL-2.0-with-autoconf-exception","GPL-2.0-with-bison-exception","GPL-2.0-with-classpath-exception","GPL-2.0-with-font-exception","GPL-3.0","GPL-3.0+","GPL-3.0-only","GPL-3.0-or-later","GPL-3.0-with-GCC-exception","GPL-3.0-with-autoconf-exception","eCos-2.0"],
		share_alike: "strong", copyleft_kind: "software", copyleft: true, note: "GPL-family whole-work copyleft; -with- variants and deprecated aliases included (linking exceptions may apply).",
	},
	{
		ids: ["AGPL-1.0","AGPL-1.0-only","AGPL-1.0-or-later","AGPL-3.0","AGPL-3.0-only","AGPL-3.0-or-later"],
		share_alike: "network", copyleft_kind: "network", copyleft: true, note: "Affero strong copyleft including network interaction.",
	},
	{
		ids: ["LGPL-2.0","LGPL-2.0+","LGPL-2.0-only","LGPL-2.0-or-later","LGPL-2.1","LGPL-2.1+","LGPL-2.1-only","LGPL-2.1-or-later","LGPL-3.0","LGPL-3.0+","LGPL-3.0-only","LGPL-3.0-or-later","LGPLLR","wxWindows"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "Library-level weak copyleft.",
	},
	{
		ids: ["GFDL-1.1","GFDL-1.1-invariants-only","GFDL-1.1-invariants-or-later","GFDL-1.1-no-invariants-only","GFDL-1.1-no-invariants-or-later","GFDL-1.1-only","GFDL-1.1-or-later","GFDL-1.2","GFDL-1.2-invariants-only","GFDL-1.2-invariants-or-later","GFDL-1.2-no-invariants-only","GFDL-1.2-no-invariants-or-later","GFDL-1.2-only","GFDL-1.2-or-later","GFDL-1.3","GFDL-1.3-invariants-only","GFDL-1.3-invariants-or-later","GFDL-1.3-no-invariants-only","GFDL-1.3-no-invariants-or-later","GFDL-1.3-only","GFDL-1.3-or-later"],
		share_alike: "strong", copyleft_kind: "data-sa", copyleft: true, note: "GNU Free Documentation License documentation copyleft.",
	},
	{
		ids: ["APL-1.0","CATOSL-1.1","CDDL-1.0","CDDL-1.1","CPAL-1.0","CPL-1.0","CUA-OPL-1.0","EPL-1.0","EPL-2.0","IPL-1.0","MPL-1.0","MPL-1.1","MPL-2.0","MPL-2.0-no-copyleft-exception"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "MPL/CPL family file/module-level weak copyleft.",
	},
	{
		ids: ["EUPL-1.0","EUPL-1.1","EUPL-1.2"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "EUPL copyleft with compatible-licence harmonisation.",
	},
	{
		ids: ["CECILL-1.0","CECILL-1.1","CECILL-2.0","CECILL-2.1"],
		share_alike: "strong", copyleft_kind: "software", copyleft: true, note: "CeCILL strong copyleft (GPL-compatible).",
	},
	{
		ids: ["CECILL-C"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "CeCILL-C library-level weak copyleft.",
	},
	{
		ids: ["CERN-OHL-1.1","CERN-OHL-1.2","CERN-OHL-S-2.0"],
		share_alike: "strong", copyleft_kind: "software", copyleft: true, note: "Strongly reciprocal hardware design licence.",
	},
	{
		ids: ["CERN-OHL-W-2.0"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "Weakly reciprocal hardware design licence.",
	},
	{
		ids: ["ESA-PL-strong-copyleft-2.4"],
		share_alike: "strong", copyleft_kind: "software", copyleft: true, note: "ESA-PL strong copyleft.",
	},
	{
		ids: ["ESA-PL-weak-copyleft-2.4"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "ESA-PL weak copyleft.",
	},
	{
		ids: ["LiLiQ-Rplus-1.1"],
		share_alike: "strong", copyleft_kind: "software", copyleft: true, note: "LiLiQ-Rplus strong reciprocity.",
	},
	{
		ids: ["LiLiQ-R-1.1"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "LiLiQ-R file-level reciprocity.",
	},
	{
		ids: ["D-FSL-1.0","Frameworx-1.0","Hippocratic-3.0-core","MakeIndex","NGPL","OCLC-2.0","OSL-1.0","OSL-1.1","OSL-2.0","OSL-2.1","OSL-3.0","SMAIL-GPL","SimPL-2.0","TAPR-OHL-1.0","copyleft-next-0.3.0","copyleft-next-0.3.1","NPOSL-3.0"],
		share_alike: "strong", copyleft_kind: "software", copyleft: true, note: "Strong whole-work or derivative share-alike.",
	},
	{
		ids: ["Aladdin"],
		share_alike: "strong", copyleft_kind: "noncommercial-sa", copyleft: true, note: "Aladdin: strong whole-work share-alike with paid commercial distribution restrictions.",
	},
	{
		ids: ["PPL"],
		share_alike: "strong", copyleft_kind: "noncommercial-sa", copyleft: true, copyfarleft: true, note: "Peer Production License: CC BY-NC-SA derivative with worker-owned cooperative commercial rule (canonical copyfarleft).",
	},
	{
		ids: ["CC-BY-NC-SA-1.0","CC-BY-NC-SA-2.0","CC-BY-NC-SA-2.0-DE","CC-BY-NC-SA-2.0-FR","CC-BY-NC-SA-2.0-UK","CC-BY-NC-SA-2.5","CC-BY-NC-SA-3.0","CC-BY-NC-SA-3.0-DE","CC-BY-NC-SA-3.0-IGO","CC-BY-NC-SA-4.0"],
		share_alike: "strong", copyleft_kind: "noncommercial-sa", copyleft: true, note: "CC BY-NC-SA: share-alike on adaptations plus non-commercial restriction.",
	},
	{
		ids: ["CC-BY-SA-1.0","CC-BY-SA-2.0","CC-BY-SA-2.0-UK","CC-BY-SA-2.1-JP","CC-BY-SA-2.5","CC-BY-SA-3.0","CC-BY-SA-3.0-AT","CC-BY-SA-3.0-DE","CC-BY-SA-3.0-IGO","CC-BY-SA-4.0","CC-SA-1.0"],
		share_alike: "strong", copyleft_kind: "data-sa", copyleft: true, note: "CC share-alike on adaptations (collections not forced under share-alike).",
	},
	{
		ids: ["ODbL-1.0"],
		share_alike: "strong", copyleft_kind: "data-sa", copyleft: true, note: "ODbL share-alike on derivative databases (Produced Works and Collective Databases exempt).",
	},
	{
		ids: ["Abstyles","CDL-1.0","LAL-1.2","LAL-1.3","Latex2e","Latex2e-translated-notice","Linux-man-pages-copyleft","Linux-man-pages-copyleft-2-para","Linux-man-pages-copyleft-var"],
		share_alike: "strong", copyleft_kind: "data-sa", copyleft: true, note: "Documentation or artistic share-alike.",
	},
	{
		ids: ["CAL-1.0","CAL-1.0-Combined-Work-Exception","RPL-1.1","RPL-1.5","RPSL-1.0","SSPL-1.0","UCL-1.0"],
		share_alike: "network", copyleft_kind: "network", copyleft: true, note: "Network, service, or deployment-triggered reciprocity.",
	},
	{
		ids: ["BUSL-1.1"],
		share_alike: "flow-down", copyleft_kind: "flow-down", copyleft: true, note: "All copies and derivative works remain subject to BSL terms before Change Date (flow-down, not GPL copyleft).",
	},
	{
		ids: ["Sendmail","Sendmail-8.23","Sendmail-Open-Source-1.1"],
		share_alike: "flow-down", copyleft_kind: "flow-down", copyleft: true, note: "Redistributions must allow further use, modification, and redistribution under substantially the same terms.",
	},
	{
		ids: ["Noweb"],
		share_alike: "custom", copyleft_kind: "custom", copyleft: true, note: "Sale-triggered source availability for derived work and same-terms permission.",
	},
	{
		ids: ["TGPPL-1.0"],
		share_alike: "custom", copyleft_kind: "software", copyleft: true, note: "Delayed share-alike: distributed copies must be licensed under TGPPL no later than 12 months after distribution (grace period).", reciprocity: "share-alike",
	},
	{
		ids: ["Parity-6.0.0","Parity-7.0.0"],
		share_alike: "strong", copyleft_kind: "software", copyleft: true, note: "Parity: strong contribution obligation for software developed, combined with, or run with the licensed software.",
	},
	{
		ids: ["CPOL-1.02"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "Distribution of work/executables only under CPOL.",
	},
	{
		ids: ["EFL-1.0","Eurosym","FDK-AAC","FDK-MPEG-H","GCR-docs","OpenPBS-2.3","Sleepycat","TMate","TORQUE-1.1","TOSL"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "Weak or source-level reciprocity (source availability for modifications or dependent software).",
	},
	{
		ids: ["APSL-1.0","APSL-1.1","APSL-1.2","APSL-2.0","Artistic-1.0","Artistic-1.0-Perl","Artistic-1.0-cl8","Artistic-2.0","Artistic-dist","BitTorrent-1.0","BitTorrent-1.1","ClArtistic","ErlPL-1.1","FreeImage","GL2PS","Glide","Interbase-1.0","MMPL-1.0.1","MS-RL","MVT-1.1","Motosoto","NASA-1.3","NBPL-1.0","NOSL","NPL-1.0","NPL-1.1","Nokia","OCCT-PL","OLDAP-1.1","OLDAP-1.2","OLDAP-1.3","OLDAP-1.4","OPL-1.0","OSET-PL-2.1","QPL-1.0","QPL-1.0-INRIA-2004","RHeCos-1.1","RSCPL","Ruby","SISSL","SISSL-1.2","SNIA","SPL-1.0","SugarCRM-1.1.3","TPL-1.0","VOSTROM","Vim","Watcom-1.0","YPL-1.0","YPL-1.1","Zimbra-1.3","Zimbra-1.4","gSOAP-1.3b"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "File, module, or package-level weak reciprocity.",
	},
	{
		ids: ["Arphic-1999","IPA","OFL-1.0","OFL-1.0-RFN","OFL-1.0-no-RFN","OFL-1.1","OFL-1.1-RFN","OFL-1.1-no-RFN","Ubuntu-font-1.0"],
		share_alike: "weak", copyleft_kind: "weak", copyleft: true, note: "Font-level share-alike (modified fonts stay under licence; outputs unaffected).",
	},
	{
		ids: ["CDLA-Sharing-1.0"],
		share_alike: "weak", copyleft_kind: "data-sa", copyleft: true, note: "Data-level share-alike on Enhanced Data.",
	},
];

const OVERRIDES = {
	"ODC-By-1.0": { share_alike: "none", copyleft: false, note: "Attribution licence. Section 4.2(a) share-alike reading is disputed; classified not copyleft here." },
	"OPUBL-1.0": { share_alike: "none", copyleft: false, note: "Attribution and modification notice; optional author elections may remove commercial print or derivatives, but base text has no share-alike." },
	"any-OSI": { share_alike: "none", copyleft: false, note: "Placeholder entry: user chooses an OSI licence." },
	"any-OSI-perl-modules": { share_alike: "none", copyleft: false, note: "Meta-permission offering a choice of licences; no single share-alike term." },
	"LPL-1.0": { share_alike: "none", copyleft: false, note: "Allows distribution under other licences with disclaimers; no share-alike." },
	"LPL-1.02": { share_alike: "none", copyleft: false, note: "Allows distribution under other licences with disclaimers; no share-alike." },
	"LPPL-1.0": { share_alike: "none", copyleft: false, note: "Rename and notice conditions; other licences allowed; no share-alike." },
	"LPPL-1.1": { share_alike: "none", copyleft: false, note: "Rename and notice conditions; other licences allowed; no share-alike." },
	"LPPL-1.2": { share_alike: "none", copyleft: false, note: "Rename and notice conditions; other licences allowed; no share-alike." },
	"LPPL-1.3a": { share_alike: "none", copyleft: false, note: "Rename and notice conditions; other licences allowed; no share-alike." },
	"LPPL-1.3c": { share_alike: "none", copyleft: false, note: "Rename and notice conditions; other licences allowed; no share-alike." },
	"SMPPL": { share_alike: "none", copyleft: false, note: "Only original SMP source must be made available; modifications need not be released." },
	"OGTSL": { share_alike: "none", copyleft: false, note: "Artistic-derived notice conditions without reciprocity." },
	"psutils": { share_alike: "none", copyleft: false, note: "Original source availability only; modifications not covered." },
	"FSL-1.1-ALv2": { share_alike: "none", copyleft: false, note: "Non-compete restriction until two-year conversion to Apache-2.0; no share-alike." },
	"FSL-1.1-MIT": { share_alike: "none", copyleft: false, note: "Non-compete restriction until two-year conversion to MIT; no share-alike." },
	"Elastic-2.0": { share_alike: "none", copyleft: false, note: "Managed-service and key-circumvention restrictions with notices; no share-alike." },
	"SUL-1.0": { share_alike: "none", copyleft: false, note: "Internal/non-commercial use limits with notices; no share-alike." },
	"PolyForm-Noncommercial-1.0.0": { share_alike: "none", copyleft: false, note: "Non-commercial purpose restriction and notices; no share-alike." },
	"PolyForm-Small-Business-1.0.0": { share_alike: "none", copyleft: false, note: "Small-business size threshold and notices; no share-alike." },
	"Hippocratic-2.1": { share_alike: "none", copyleft: false, note: "Human-rights conduct conditions; modified works may carry other terms; no share-alike." },
	"UnRAR": { share_alike: "none", copyleft: false, note: "Archiver and reverse-engineering use restrictions with notices; no share-alike." },
	"O-UDA-1.0": { share_alike: "none", copyleft: false, note: "Attribution and disclaimer pass-through; redistribution terms of choice." },
	"C-UDA-1.0": { share_alike: "none", copyleft: false, note: "Recipients bound to C-UDA terms on redistributed Data only; modifications and Results are not share-alike." },
	"CECILL-B": { share_alike: "none", copyleft: false, note: "Permissive CeCILL variant with credit obligations; no share-alike." },
	"SGI-B-1.0": { share_alike: "none", copyleft: false, note: "Notice and patent conditions; alternative licence allowed." },
	"SGI-B-1.1": { share_alike: "none", copyleft: false, note: "Notice and patent conditions; alternative licence allowed." },
};

export function buildShareAlikeRules(allSpdxIds) {
	const idSet = new Set(allSpdxIds);
	const finalMap = {};
	for (const fam of FAMILIES) {
		for (const id of fam.ids) {
			if (!idSet.has(id)) throw new Error("Family rule references unknown SPDX ID: " + id);
			if (finalMap[id]) throw new Error("Duplicate family assignment for SPDX ID: " + id);
			finalMap[id] = {
				share_alike: fam.share_alike,
				copyleft: fam.copyleft,
				copyleft_kind: fam.copyleft_kind,
				copyfarleft: Boolean(fam.copyfarleft),
				note: fam.note,
				...(fam.reciprocity ? { reciprocity: fam.reciprocity } : {}),
			};
		}
	}
	for (const [id, rule] of Object.entries(OVERRIDES)) {
		if (!idSet.has(id)) throw new Error("Override references unknown SPDX ID: " + id);
		finalMap[id] = {
			share_alike: rule.share_alike,
			copyleft: rule.copyleft,
			copyleft_kind: rule.copyleft ? (rule.share_alike === "weak" ? "weak" : "software") : null,
			copyfarleft: false,
			note: rule.note,
		};
	}
	for (const id of allSpdxIds) {
		if (!finalMap[id]) finalMap[id] = { share_alike: "none", copyleft: false, copyleft_kind: null, copyfarleft: false, note: "Permissive, public-domain-like, or use-restricted licence with no share-alike." };
	}
	return finalMap;
}
