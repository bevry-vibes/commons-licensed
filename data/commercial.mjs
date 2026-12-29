// SPDX-License-Identifier: RPL-1.5

// Overrides for commercial_use on non-OSI / non-FSF entries.
// Defaults in src/classify.mjs: OSI/FSF => allowed; known pure non-commercial => prohibited; otherwise allowed unless listed here.

export const COMMERCIAL_USE_RULES = {
	"PPL": "conditional",
	"BUSL-1.1": "conditional",
	"FSL-1.1-MIT": "conditional",
	"FSL-1.1-ALv2": "conditional",
	"SSPL-1.0": "conditional",
	"Elastic-2.0": "conditional",
	"SUL-1.0": "conditional",
	"PolyForm-Small-Business-1.0.0": "conditional",
	"Parity-6.0.0": "allowed",
	"Parity-7.0.0": "allowed",
	"TGPPL-1.0": "conditional",
	"DRL-1.0": "conditional",
	"DRL-1.1": "conditional",
	"MMPL-1.0.1": "conditional",
	"OPUBL-1.0": "conditional",
	"UnRAR": "conditional",
	"NCGL-UK-2.0": "prohibited",
};

export const COMMERCIAL_PREFIXES = {
	"CC-BY-NC": "prohibited",
	"PolyForm-Noncommercial": "prohibited",
};

export const TAG_EXTRAS = {
	"BUSL-1.1": ["business-source", "delayed-open", "change-date"],
	"FSL-1.1-MIT": ["fair-source", "functional-source", "delayed-open"],
	"FSL-1.1-ALv2": ["fair-source", "functional-source", "delayed-open"],
	"SSPL-1.0": ["service-copyleft", "market-gate"],
	"Elastic-2.0": ["market-gate"],
	"SUL-1.0": ["fair-code", "market-gate"],
	"PPL": ["copyfarleft", "peer-production", "class-gate"],
	"Parity-6.0.0": ["strong-copyleft", "contribution"],
	"Parity-7.0.0": ["strong-copyleft", "contribution"],
	"TGPPL-1.0": ["grace-period", "share-alike"],
	"Unicode-TOU": ["terms-of-use"],
	"any-OSI": ["placeholder"],
};
