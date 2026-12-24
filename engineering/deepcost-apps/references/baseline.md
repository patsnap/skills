# Complete and confirm product / BOM information

This server provides two preparation tools: `map_component_costs` and `standardize_bom`. Supply uploaded file keys or existing text or structured input as appropriate. Classification selects a route; it does not perform rewriting, preparation or user confirmation. Never invent calls to unregistered tools such as `ClassifyBomInput`, `PrepareBomInput`, `ShowAgentActions` or `CreateSubAgent`.

**Single preparation call: for the same input and version, call the applicable baseline-preparation tool only once. Do not make a trial call and then rerun with added fields. For uploads, send file keys for server-side parsing. Only on the local parsing path, read all source material and finish field mapping, retaining conflicts and missing data, before the first call. Once a usable `baseline` with `confirmation_required=true` is returned, present it and wait for user confirmation. A `partial` status, missing fields, quality warnings, field aliases or formatting changes do not justify another preparation call. A confirmation click or message reuses the latest complete baseline without calling preparation again. Retry only after an explicit tool failure or unusable baseline, or when the user explicitly changes the input; explain the specific reason. Never treat repeated preparation after a successful return as an automatic validation step.**

For uploaded Excel files, use `standardize_bom` with `request.excel_key` alone as the BOM source. The examples using `parts` below apply to existing structured rows only.

### 3.1 No BOM: System Cost Analysis

Only when no BOM/table input is pending and classification is NON_BOM, call:
`map_component_costs(request={user_problem, context_input, project_info, known_parts, sources, assumptions, missing_fields})`.
`user_problem` is required and preserves the product, objective and hard constraints; other fields are optional. `project_info` contains explicit project facts. `known_parts` contains only known components and their explicit attributes; do not pre-infer a component list or prices. `sources` records provenance. Extracted image content is supplemental engineering evidence; do not promote image-derived prices, quantities or annual volumes into explicit facts.

The tool performs component mapping, costing and ABC classification. Treat inferred annual volume as an engineering assumption, not a user-provided fact. The result contains a candidate `COMPONENT_COST_MAPPING` baseline.

### 3.2 Standard BOM: BOM Information Completion and Cost Classification

Only when rows can be mapped faithfully without rewriting material lines or inferring hierarchy, call:
`standardize_bom(request={user_problem, input_type:"STANDARD_BOM", parts, project_info, sources, missing_fields, unmapped_columns, warnings})`.
`parts` contains every extracted row, with a name and positive numeric quantity. Preserve original prices, materials, constraints and row provenance. Never use zero for an unknown price. Supplied `part_id` values must be nonempty and unique; leave missing IDs for the tool to complete. Nested rows require explicit `parent_id`; if hierarchy cannot be mapped reliably, use the nonstandard route rather than inventing parents. Omit `rewrite_choice` or use `not_required`.

Each row's `quantity_basis` is optional. When supplied, use only `PER_PARENT` (quantity per immediate parent) or `PER_PRODUCT` (quantity per complete product). If unknown, omit the field and record the original explanation and uncertainty in `warnings` or `missing_fields`. Do not supply prose, an empty string or null, or guess an enum value. When omitted, the tool assumes `PER_PARENT` and retains an assumption notice in the result for review and confirmation.

The tool validates structure, completes annual volume, missing reference prices and design inputs, applies ABC classification, materializes part summaries and reconstructs functional-system relationships. It returns a candidate `BOM_STANDARDIZATION` baseline while distinguishing source facts from engineering enrichment.

### 3.3 Nonstandard BOM: wait for an explicit user choice

Before rewriting, offer “Allow rewriting” and “Preserve source text and analyze”. Explain that rewriting may reconstruct rows, hierarchy and types and later estimate missing costs; original files and text remain unchanged. Stop and wait for the answer. `explicitStandardizationRequest=true` indicates organization intent, not independent rewrite authorization. Use client interaction or chat to collect the choice.

The following examples use text input. For Excel, reuse the original `excel_key` in place of `raw_text`. Never combine them. After the answer, call `standardize_bom` with `input_type:"NON_STANDARD_BOM"`, nonempty `raw_text`, complete provenance and the actual `rewrite_choice`. Do not also pass pre-rewritten `parts`:

- `allow_rewrite`: only after explicit permission. The tool rewrites the original text and then standardizes it, retaining the text and rewrite marker. A failure remains on this route; never silently switch to mapping or RAW.
- `keep_raw`: only after the user chooses preservation. The tool preserves the original text as `RAW_BOM_INPUT` without rewriting or enriching it. The choice itself confirms the RAW route; do not add another baseline-confirmation stop.

### 3.4 Receive, confirm and pass results downstream

Use the following wording for user-facing interactions: name the no-BOM page "System Cost Analysis" and the BOM page "BOM Information Completion and Cost Classification". Whether or not the user edits the data, use the same wording for the confirmation button, continuation message, and confirmation prompt in chat: Simplified Chinese "确认并继续", English "Confirm and continue", Japanese "確認して続行", Traditional Chinese "確認並繼續". Use the label matching the current interaction language. Do not ask users to "confirm the DeepCost product baseline" or append protocol fields such as `baseline` or tool-calling instructions to user messages.

On receiving confirmation, read the latest attached confirmation context and reuse its complete `baseline`. Do not reconstruct input from the short message, repeat preparation tools, or revert to an earlier version. If the user changes the content, rerun affected stages without reusing earlier candidates, evaluation or delivery. Corrections made separately in chat without a complete updated result require recomputing affected preparation data as described below.

**Baseline forwarding:** After user confirmation, pass the latest complete `baseline` unchanged to every subsequent call. Do not summarize, reconstruct, translate, polish, add or remove fields, change values, or reorder arrays. Never edit `baseline_id`. After an explicit user change, rerun affected analysis and downstream stages; do not reuse old results.

Use the complete returned `baseline` downstream; do not reconstruct it from the displayed summary.

When `confirmation_required=true`, present the components/BOM, provenance, explicit versus estimated values, annual-volume assumptions, missing fields and warnings, then wait for acceptance or corrections. `completed` means generation finished, not user confirmation. Explain the concrete limitations of `partial` rather than presenting it as complete. If a tool fails or the baseline is unusable, stop; never fabricate a baseline, success or alternate route. When the user corrects facts, pass the corrections to the relevant preparation tool to recompute affected data and confirm the new version. A simple “confirm and continue” reuses the returned complete `baseline` without another preparation call. Retain the actual user confirmation; generation completion is not confirmation.

Parameter examples only (these values are not evidence for a real analysis):
```json
{"tool":"map_component_costs","arguments":{"request":{"user_problem":"Reduce household microwave cost without changing capacity","project_info":{"annual_volume":10000}}}}
```
```json
{"tool":"standardize_bom","arguments":{"request":{"user_problem":"Reduce cover cost without changing protection","parts":[{"part_id":"cover","part_name":"Cover","quantity":1,"reference_unit_cost":80}],"project_info":{"annual_volume":10000}}}}
```
After the user confirms an actual returned result, pass that result's `baseline` directly as the `baseline` argument to `three_dimensional_cross_industry_benchmark` and other downstream tools, along with the original `user_problem`.

Reuse a confirmed complete structured or RAW baseline without calling preparation tools. The complete baseline fields are `kind`, `project_info`, `parts`, `raw_text`, `sources`, `assumptions`, `missing_fields`. Structured baselines require nonempty parts and unique, nonempty `part_id`; RAW requires nonempty original text. The three kinds are mutually exclusive; use exactly one version. Never mix old candidates, evaluation or delivery with a changed baseline.
