# Data schema

Every record in `data/licenses.json` and `/api/v1/licenses.json` follows one schema. All fields below are always present.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | Canonical identifier. SPDX ID when SPDX-listed, otherwise the custom ID. |
| `spdx_id` | string or null | SPDX identifier, or null for non-SPDX records. |
| `spdx` | boolean | True when listed in the upstream SPDX snapshot. |
| `name` | string | Licence name. |
| `commons_licensed` | boolean | True when the licence passes the commons-licensed test. |
| `plebeian_licensed` | boolean | True when commons-licensed and free of pedestrian clauses. |
| `pedestrian_licensed` | boolean | True when commons-licensed and carrying at least one pedestrian clause. |
| `commons_reason` | string | Short reason for the commons-licensed decision. |
| `pedestrian_gates` | array of strings | Non-empty subset of `character_class`, `political_actor`, `conduct_ethical`, `political_purpose`. |
| `pedestrian_reason` | string or null | Short reason for the pedestrian gate decision. |
| `commercial_use` | string | `allowed`, `prohibited`, or `conditional`. |
| `share_alike` | string | `none`, `weak`, `strong`, `network`, `flow-down`, or `custom`. |
| `adaptation` | string | `allowed` or `disallowed`. |
| `reciprocity` | string | `none`, `share-alike`, `deployment`, `network`, `contribution`, `revenue`, or `mixed`. |
| `copyleft` | boolean | True for copyleft and share-alike licences. |
| `copyleft_kind` | string or null | `software`, `weak`, `network`, `noncommercial-sa`, `data-sa`, `flow-down`, or null. |
| `copyfarleft` | boolean | True for copyfarleft and class-reciprocity licences. |
| `osi_approved` | boolean or null | Upstream SPDX `isOsiApproved`, or null for non-SPDX records. |
| `fsf_libre` | boolean or null | Upstream SPDX `isFsfLibre` when present, or null. |
| `deprecated` | boolean | True when the SPDX identifier is deprecated. |
| `status` | string | `published`, `draft`, or `proposal`. |
| `url` | string | Reference URL for the licence text or definition. |
| `text_url` | string or null | Canonical licence text URL, SPDX text/JSON URL, or null for proposals without a text. |
| `summary` | string | Short description of the licence terms and shape. |
| `tags` | array of strings | Search keywords for families and gates. |

## Invariants

```text
commons_licensed === (plebeian_licensed || pedestrian_licensed)
!(plebeian_licensed && pedestrian_licensed)
pedestrian_licensed === (commons_licensed && pedestrian_gates.length > 0)
plebeian_licensed === (commons_licensed && pedestrian_gates.length === 0)
```
