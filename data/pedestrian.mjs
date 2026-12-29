// SPDX-License-Identifier: RPL-1.5

// SPDX identifiers with a pedestrian clause (political, character, or moral-conduct gate).
// Verified by manual reading of all candidate matches. Economic non-commercial limits,
// firm-size limits, market gates, share-alike, attribution, and warranty disclaimers are excluded.

export const PEDESTRIAN = {
	"BSD-3-Clause-No-Military-License": {
		gates: ["political_purpose"],
		reason: "States the software is 'NOT DESIGNED, LICENSED OR INTENDED FOR USE' in the design, construction, operation, or maintenance of any military facility.",
	},
	"BSD-3-Clause-No-Nuclear-License": {
		gates: ["political_purpose"],
		reason: "States the software is 'not designed, licensed or intended for use' in a nuclear facility.",
	},
	"BSD-3-Clause-No-Nuclear-License-2014": {
		gates: ["political_purpose"],
		reason: "States the software is 'not designed, licensed or intended for use' in a nuclear facility.",
	},
	"CPOL-1.02": {
		gates: ["conduct_ethical"],
		reason: "Restricts use 'for illegal, immoral or improper purposes' or on pages containing such material (moral conduct gate).",
	},
	"Hippocratic-2.1": {
		gates: ["conduct_ethical"],
		reason: "Conditions rights on ongoing compliance with Human Rights Principles and Human Rights Laws.",
	},
	"Hippocratic-3.0-core": {
		gates: ["conduct_ethical"],
		reason: "Conditions rights on ongoing compliance with an Ethical Standards code based on international human-rights instruments.",
	},
	"JSON": {
		gates: ["conduct_ethical"],
		reason: "Restricts use with the clause 'The Software shall be used for Good, not Evil'.",
	},
	"PPL": {
		gates: ["character_class"],
		reason: "Restricts commercial use to worker-owned businesses or collectives that distribute surplus among worker-owners (class gate).",
	},
};
