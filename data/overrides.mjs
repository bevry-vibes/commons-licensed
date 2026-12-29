// SPDX-License-Identifier: RPL-1.5

import { NON_COMMONS as NC, ADAPTATION_DISALLOWED as AD } from "./non-commons.mjs";
import { PEDESTRIAN as PED } from "./pedestrian.mjs";
import { COMMERCIAL_USE_RULES as CU, COMMERCIAL_PREFIXES as CP, TAG_EXTRAS as TE } from "./commercial.mjs";
import { buildShareAlikeRules } from "./share-alike.mjs";
import spdxSource from "./spdx-source.json" with { type: "json" };

export const NON_COMMONS = NC;
export const ADAPTATION_DISALLOWED = AD;
export const PEDESTRIAN = PED;
export const COMMERCIAL_USE_RULES = CU;
export const COMMERCIAL_PREFIXES = CP;
export const TAG_EXTRAS = TE;
export const SHARE_ALIKE_RULES = buildShareAlikeRules(spdxSource.licenses.map((x) => x.licenseId));
