---
name: design-fto-search-mcp
description: "Use Patsnap design-fto-search-mcp for cross-border e-commerce and product design patent FTO screening. Covers full and quick design patent workflows, image search, standard/lite triage, detailed comparison, one-to-one patent comparison, full patent drawings, LOC classification prediction, line art conversion, local image upload, and Word report export. Supports standalone tool calls and custom step-by-step chaining for product vetting, pre-listing compliance, infringement checks, and patent comparisons."
---

# Patsnap Design Patent Infringement Search

## 1. Service & Tool Overview

MCP server: `design-fto-search-mcp` (`https://connect.patsnap.com/937ec6/mcp`). If not connected, ask the user to configure this MCP server in their client; always defer to the live tools and schemas returned by `tools/list`.

| Category | Tool | Role & Stage | Core Purpose & Billing/Batch Notes |
|---|---|---|---|
| Free utility | `create_image_upload_url` | Pre-search utility (required for local images only) | Request a 15-minute temporary HTTP PUT upload URL for one local image (free) |
| Free utility | `get_task_status` | Async workflow polling (required) | Track full or quick workflow progress and stage statuses by `task_id` (free) |
| Free utility | `get_stage_result` | Async result & report retrieval (required) | Read completed stage results or Word report download URL by `task_id` and `stage` (free) |
| Workflow package | `submit_workflow` | One-click primary entry / Full screening (default recommended) | 1-10 views -> line art -> ~200 candidates image search -> screening -> up to 20 detailed comparisons -> Word report (single package charge, includes steps and report) |
| Workflow package | `submit_quickscreen_workflow` | One-click primary entry / Quick screening (lightweight option) | 1-10 views -> line art -> up to 100 candidates image search -> lite screening -> Word shortlist, no detailed comparison (single package charge, includes report) |
| Direct tool | `compare_design_patent` | Direct one-to-one comparison | Skip search; compare 1-10 views of the same product against one known full `patent_number` and return a Word report (per-call charge, includes report) |
| Direct tool | `get_patent_full_images` | Post-search or standalone drawing lookup (optional) | Fetch full drawings for up to 50 patents by full publication number or internal patent ID (per-call charge) |
| Modular step | `convert_lineart` | Pre-search step / Recommended optional (improves recall) | Convert one product image into a line drawing (`lineart_url`) to pair with the original image for image search (per-call charge) |
| Modular step | `predict_loc` | Pre-search step / Recommended optional (narrows scope) | Predict Locarno classes (LOC) and `retrieval_keywords` from an image URL and optional product description (per-call charge) |
| Modular step | `image_search` | Modular step 1 / Core search (required) | Search similar design patents by product image; 1-50 results per page, candidate pool up to 1,000 for 1 hour (billed per batch of up to 50) |
| Modular step | `triage_candidates` | Modular step 2 / Standard screening (alternative to lite) | Standard AI screening outputting risk levels, similarity scores, and reasoning (billed per batch of up to 50) |
| Modular step | `triage_candidates_lite` | Modular step 2 / Quick screening (alternative to standard) | Lightweight AI screening for fast similarity and risk triage (billed per batch of up to 50) |
| Modular step | `compare_candidates_in_detail` | Modular step 3 / Detailed comparison (optional) | Side-by-side design feature comparison, typically for high/medium-risk triaged patents; report stage name `rerank` (billed per batch of up to 20) |
| Report export | `generate_report` | Final step / Standalone export | Export existing design patent results (`image_search`, `triage`, `triage_lite`, or `rerank`) to Word; skip if a download URL is already returned |

> Billing rule: Batch-billed tools count any partial batch as one full batch. Workflow packages already cover their internal stages and Word report. Always rely on the actual usage and credit consumption returned by the MCP server.

## 2. Intent Routing & Light Guidance

- **No search target provided yet**: Open with a single sentence inviting the user to share 1-10 product images (URLs or local files) and, if applicable, a product description or design patent publication number. Do not mention default search parameters, outline workflows, display a form, or start a timeout timer yet.
- **Search target received**: Select the best tool or workflow based on user intent. Do not assume a product's source marketplace represents the user's target sales jurisdiction.

| Typical User Request | Recommended Path | Clarify Only If Missing |
|---|---|---|
| "Check if this product is safe to list / full design patent FTO / infringement risk check" | Full screening `submit_workflow` (or custom broader search if higher coverage is requested) | Target countries/regions? Screening depth (full vs. quick)? |
| "Quickly screen this product / shortlist similar designs before sourcing" | Quick screening `submit_quickscreen_workflow` (up to 100 shortlist) or `submit_workflow` | Quick shortlist (100) vs. full comparison (200 + up to 20 detailed)? Target jurisdictions? |
| "Does this infringe patent USDxxx / compare against publication number X" | `compare_design_patent` (or `compare_candidates_in_detail` for multiple known patents) | Product image(s) and full publication number(s) |
| "Search 50/150 similar designs / screen first and only compare high-risk ones" | Modular chain (default to including `convert_lineart` and `predict_loc` when helpful) | Whether to run triage/detailed comparison and whether to export a Word report |
| "What LOC class is this / get all drawings for patent X / make a line drawing" | Call `predict_loc`, `get_patent_full_images`, or `convert_lineart` directly | Required image URL or publication number only |

### Search Condition Confirmation & Interactive Form

Before launching a design patent search, if key parameters are unspecified (especially **screening mode**, **target jurisdictions** `country`, **legal status** `simple_legal_status`, **application date range** `apply_start_time` / `apply_end_time`, **LOC classes** `loc_items`, **product description** `description`, or **report language** `lang`), confirm them as follows:

1. **Prefer an interactive visual form**: If the client supports interactive forms/question panels, show one compact form instead of multi-turn text questions.
   - Use single/multi-select controls for choice fields (screening mode, jurisdictions, legal status, report language) and text inputs for date range, custom LOC codes, and product description.
   - Pre-fill anything the user already stated and label recommended defaults.
2. **Text confirmation when no form UI exists**: Present one compact checklist of unspecified parameters and their defaults so the user can confirm or adjust in a single reply.
3. **Confirmation & 60-second timeout**: Set the confirmation timeout to **60 seconds**, starting when the form is shown. Display at the top: `"If not confirmed within 60 seconds, the search will start automatically using the current selections and default settings."`
   - Stop the timer immediately on user submission and run with the selected parameters. Cancel cleanly if the user cancels.
   - If 60 seconds elapse without confirmation, or if the user skips confirmation / accepts defaults, run automatically while keeping any edits the user already made and filling only unspecified fields with these defaults:
     - **Mode**: `submit_workflow` (or `submit_quickscreen_workflow` when the user asks for a quick pass/shortlist).
     - **Jurisdictions (`country`)**: User-mentioned target markets; omit (unrestricted) if none specified.
     - **Legal status (`simple_legal_status`)**: `"1,2"` (active and pending).
     - **Application date range**: Unrestricted (`apply_start_time` / `apply_end_time` omitted).
     - **Auto LOC (`auto_loc_enabled`)**: `true` when a product description is provided.
     - **Language (`lang`)**: `"en"` (supports `en`, `cn`, `tw`, `jp`, `kr`).
   - Always list the actual effective conditions in the final output.
4. **Skip confirmation when complete**: Proceed directly if the user has already specified the target product image(s) and all relevant search parameters, or when invoking a standalone utility/direct tool with complete inputs.

## 3. Input & Image Preparation

1. **Local image upload**: When the user provides local image files rather than accessible URLs, call `create_image_upload_url(content_type, file_extension)`, upload the raw image bytes via `HTTP PUT` to `upload_url` with the returned `headers`, and pass the resulting `url` to search tools. Always prefer URLs over large Base64 payloads.
2. **Product links / ASINs**: This MCP server does not include a product-page extractor (`prepare_product_materials` is unavailable on this endpoint). If the user only sends a store URL or ASIN without product images, ask them to upload 1-10 product images or share direct image URLs before running the search.
3. **Multiple distinct products**: Up to 10 views of the **same product** can be passed together in `image_urls` for `submit_workflow`, `submit_quickscreen_workflow`, or `compare_design_patent`. If the user uploads images of multiple different products, list them in a compact table (numbered `P1`, `P2`, ...) and confirm whether to search them separately or focus on specific items.
4. **Scope boundary**: This MCP server covers **design patents only** (copyright and trademark search tools are not available on this server). If the user asks for copyright or trademark checks, state clearly that this MCP server only runs design patent FTO screening and offer to proceed with the design patent check.

## 4. Composable Workflows

### A. One-Click Workflow Packages (Recommended Default)

1. Submit `submit_workflow` (full) or `submit_quickscreen_workflow` (quick) with 1-10 views of the same product and save the top-level `task_id`. Pass `description` when available to enable keyword and automatic LOC prediction; pass `loc_items` if the user specifies Locarno classes.
2. Poll `get_task_status(task_id)` at intervals:
   - `pending` / `running`: keep polling; never resubmit the workflow.
   - `paused`: inspect pending confirmation items.
   - `failed` / `cancelled`: stop and report the error.
3. To inspect intermediate outputs once a stage finishes, call `get_stage_result(task_id, stage)` (full stages: `convert_lineart` -> `image_search` -> `rerank` -> `generate_report`; quick stages: `convert_lineart` -> `image_search` -> `triage_lite` -> `generate_report`). Use `data.page.next_offset` to paginate summaries, or `response_mode="full"` (without pagination params) to retrieve full candidates.
4. When `workflow_status="completed"`, call `get_stage_result(task_id, stage="generate_report", response_mode="summary")` and deliver `data.report_export.download_url`.

### B. Custom Step-by-Step Pipeline (Mix & Match Any Stages)

1. **Optional preprocessing**:
   - `convert_lineart`: extract `lineart_url` (or `lineart_base64`) from `data.result_data` to pair with the original image.
   - `predict_loc`: read `data.classifications[].id` exactly as returned (preserve leading zeros and hyphens, e.g., `"03-01"`) and `data.retrieval_keywords`.
2. **Image search**:
   - Call `image_search` with the original image plus optional `lineart_url`, `loc_items`, `retrieval_keywords`, and filters.
   - Page size `limit` is up to 50. Keep the image URL(s) and all filters identical across pages, changing only `offset` and `limit`, and stop when `has_more=false`.
   - The candidate pool (up to 1,000 patents) stays cached for 1 hour; on `CACHE_EXPIRED`, restart from `offset=0`.
3. **Screening (triage)**:
   - Call `triage_candidates` (standard) or `triage_candidates_lite` (quick), up to 50 candidates per call.
   - Prefer passing upstream `result_id` or `result_ids` (1-20 batches from the same image and stage) to save context. If passing `patent_messages` directly, pass full candidate objects rather than summary `items`.
4. **Detailed comparison**:
   - Select candidates from successful triage items (typical rule: exclude `triage_failed=true`, prioritize `high` then `medium`, sort by `similar_score` descending, cap at 20 per call) and invoke `compare_candidates_in_detail`. Can also run directly on `patent_numbers`.
   - Check `partial` and `failed_count` for incomplete comparisons.
5. **Word report export**:
   - Call `generate_report` with the original image, matching `stage` (`image_search`, `triage`, `triage_lite`, or `rerank`), and one result source (`result_id`, `result_ids`, or `result_data`), plus optional `search_context`. Deliver `data.report_export.download_url`.

### C. Standalone Direct Tools

- **One-to-one comparison**: `compare_design_patent(patent_number, url/image_urls, product_description, report_lang)` returns `data.comparison` and `data.report.download_url` synchronously.
- **Full patent drawings**: `get_patent_full_images` accepts up to 50 total patent IDs / full publication numbers (`limit` controls drawings per patent). Read `data.patents[].images` (`image_id`, `url`) and check per-patent status in `data.items`.
- **Standalone LOC or line art**: Call `predict_loc` or `convert_lineart` directly.

## 5. Output & Delivery Standards

Include these four sections after every run:

1. **Search Scope & Effective Conditions** (jurisdictions, LOC classes, legal status, application date range, screening mode, and report language).
   - **Design patent retrieval keywords**: List every keyword returned by the MCP verbatim, preserving exact multi-word phrases. If a full or quick workflow summary omits them, call `get_stage_result(task_id, stage="image_search")` to inspect the search stage output.
   - Clearly distinguish keywords actually used in `image_search` from `retrieval_keywords` only suggested by `predict_loc`. If adoption cannot be verified, mark `"Usage unconfirmed"`. If none were returned, state `"No retrieval keywords returned by MCP"` and never fabricate keywords from the product description.
2. **Core Findings & Risk Summary**:
   - Total candidate count, key patent publication numbers, visual similarities and differences, risk levels, and any incomplete/failed comparison counts.
3. **Deliverables & Next Steps**:
   - Provide clickable Word report download URLs intact (preserve all query/signature parameters). For partial or standalone runs, suggest concise optional follow-ups (e.g., detailed comparison on high-risk hits, fetching full drawings, or exporting a Word report).
4. **Tool Call Count & Credit Usage Summary** (mandatory at the end of every run): Present a compact table strictly reflecting actual MCP responses; never estimate prices or invent numbers:
   - Columns: `Tool`, `Calls (Total / Succeeded / Failed)`, `Reference ID` (`task_id` / `request_id` / `result_id`), `Credits Used (MCP Reported)`.
   - Rules:
     - Extract exact call counts, credit consumption, billing status, and remaining balance (if returned) from MCP responses, plus a total row for calls and credits.
     - If a response omits credit fields, write `"Not returned by MCP"` (mark free utilities `"Free"`). Never convert credits to currency.
     - Count only tool calls actually executed in this task; aggregate repeated polling calls (such as `get_task_status`) into a single row with the total count.
