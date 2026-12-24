---
name: deepcost-apps
description: "Build a cost baseline from a product or BOM, compare cost reduction options and report savings and risks."
license: Apache-2.0
metadata:
  display_name: "DeepCost Product Cost Reduction"
  display_description: "Build a cost baseline from a product or BOM, compare cost reduction options and report savings and risks."
  icon: assets/icon.png
---

# DeepCost Product Cost Reduction

**Use this Skill as the workflow guide.** Once loaded, skip the MCP `readme` tool, even if it is visible or recommended at startup or on resume. If context is lost, reload this local SKILL.md. Check the current business tool schemas for parameters and respect permissions and confirmation steps.

Share only approved, redacted material. Preserve sources and user edits. If a call fails, report the step and sanitized error, check authorization and resume from the last valid result. Never restart a billable workflow automatically.

Never make a private file public to obtain an upload URL.

Use comprehensive cost reduction by default; honor a user's explicit choice of methods.

Set optional `language` from the user's current input: Simplified Chinese → `cn`, English → `en`, Japanese → `jp`, Traditional Chinese → `tw`; omit it for other languages. Do not infer the interaction language from quoted evidence. Keep field names, enums, IDs, numbers and verbatim evidence unchanged.

## Choose the next step

Read only the linked instructions needed for the current step, before acting. Do not preload the full set. Resume with the latest valid inputs and results. Apply a confirmation to its pending decision. Never repeat a successful step just because the user says “continue”.

## Attachment priority

Decide the route before opening any attachment. For new or changed files, read [Input preparation](references/input-preparation.md) before uploading, extracting or parsing.

1. Upload XLSX/XLS with `upload_file` first. Pass the key as `standardize_bom` → `request.excel_key`, without `parts` or `raw_text`. For PDF, PNG, JPEG or WebP, including scans and screenshots, upload the original first and pass keys in `request.drawing_keys`. Drawings alone use `map_component_costs`. With a BOM, use `standardize_bom`.
2. Do not run OCR, inspect spreadsheets or transcribe supported attachments first. Reading raw bytes for programmatic Base64 upload is allowed. Use either `file_url` (public HTTPS) or `data_base64`, never both.
3. Parse unsupported formats locally when accessible. For supported files, only consider local fallback after an upload, transfer or attachment-read failure and follow the file-specific rules. If Excel mapping fails, ask for the rewrite choice and reuse the Excel key. Business warnings and downstream failures never justify switching to local parsing.

## Establish and confirm costs

- For new text or locally extracted content that needs classification, read [BOM classification](references/bom-classification.md) before deciding whether it contains a material list. Apply its output contract only within that decision. Skip classification for an unambiguous product request without a BOM or a valid existing baseline.
- Before preparing or changing a baseline, read [Baseline preparation](references/baseline.md). Without a BOM use `map_component_costs`. For a BOM use `standardize_bom`. For nonstandard input, wait for an explicit choice of `allow_rewrite` or `keep_raw` before proceeding. A request to organize the BOM does not authorize rewriting.
- Prepare once per input version. Show the baseline, estimates, missing data and warnings. Wait for confirmation before solving. A completed call does not imply approval. Preserve the entire confirmed `baseline`, its `baseline_id` and drawing references. Changes invalidate dependent results.

## Solve, evaluate and deliver

- Before generating candidates, read [Cost reduction methods](references/cost-reduction.md). For comprehensive analysis, use the same confirmed baseline and **start 10 independent calls in parallel**: the seven design and process methods, `triz_analyze_trimming`, `value_engineering` and `first_principles`. If the user specifies methods, run only those. Respect client concurrency limits and use sequential execution only when parallel calls are unavailable.
- Within TRIZ, run `triz_analyze_trimming` → `triz_retrieve_patents` → `triz_generate_solutions` strictly in order. Pass each result forward as soon as it is available, without waiting for unrelated branches.
- Wait for all started branches to finish before evaluating the collected candidate pools. Preserve successful results and report any failed branches.
- For candidate pools, an existing evaluation or a diagram request, read [Evaluation and delivery](references/evaluation.md). Use `evaluate_solutions` before `generate_report`. Reuse a matching evaluation and the same confirmed baseline. Stop if no proposal qualifies.
- On failure, timeout, partial retrieval or interrupted execution, read [Recovery](references/recovery.md) before retrying. Resume at the affected step only. For a report timeout retry at most once with the same inputs.

## Example requests

- Analyze this standard BOM and identify cost reductions: the protective cover assembly consists of 1 cover body (CNY 80), 2 brackets (CNY 15 each), and 8 screws (CNY 0.5 each). All quantities are per complete product. Annual production is 10,000 assemblies. Maintain protective performance. Establish the cost baseline and wait for my confirmation. Then compare fastening changes with first-principles alternatives, evaluate the options and produce a cost-reduction report.
- Analyze this standard BOM and identify cost reductions: the click pen consists of 1 refill (CNY 0.5), 1 lower barrel (CNY 0.3), 1 upper barrel (CNY 0.2), 1 spring (CNY 0.05), and 1 push button (CNY 0.1). All quantities are per complete product. Annual production is 1,000,000 pens. Maintain tactile feel and service life. Establish the cost baseline and wait for my confirmation. Then apply value engineering to functions and costs, evaluate the options and produce a cost-reduction report.
- Use the TRIZ trimming analysis in DeepCost to reduce the structural and assembly costs of a small fan while maintaining airflow, noise performance, and service life. Establish the cost baseline and wait for my confirmation. Then analyze trimming opportunities, retrieve patents and generate alternatives, evaluate the options and produce a cost-reduction report.
