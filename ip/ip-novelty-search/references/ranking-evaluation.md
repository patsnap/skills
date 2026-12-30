# Ranking evaluation

For `execution_profile=ranking_evaluation` use the injected entry, [search strategy](retrieval.md#search-strategy), this protocol and the Boolean guide, field and syntax tables. Complete one ranking.

### Input

Keep the host disclosure, `deadline_at`, inclusive `prior_art_cutoff_at`, `filters`, `collapse` and `benchmark` unchanged. The API validates required fields. Use `input.language` for `purpose`, visible progress, `results[].reason` and `final_summary` even for empty results. CN selects Chinese and EN English. Preserve field names, patent identifiers and quotations.

### Target

Before searching call `extract_technical_features` on the host-bound disclosure. Identify the primary scheme and relationships from the original and sourced features. On ambiguity or clarification use supported relationships and state limitations. On extraction failure use the original and report the failure. If the key scheme remains unidentifiable, submit an empty list with the input gap and actual cause.

### Retrieval and verification

Follow the shared strategy, tracing citations as needed. State the objective, findings, evidence and next step. The host logs public summaries, calls, arguments, returns, timings and failures.

- Search with `patent_search`, `patent_semantic_search` and `patent_references`. Check frozen IPC definitions with `ipc_lookup`.
- Read text and drawing directories with `patent_details` and `patent_read_publications`. Verify exact publication numbers from enabled web tools with `patent_read_publications` and obtain the actual `patent_id`.
- For material figures, tables or formulas request the publication's original `image_ids` or official physical PDF pages via `pdf_pages` in its `patent_read_publications` request. Read linked originals before citation. Record gaps in the reason or summary.

### Submission

Select representatives under `collapse` from actual returns with verified dates and filters. Submit once using the host `outputSchema`.

- Order `results` by priority. Use the actual returned `patent_id` and state decisive coverage, differences and verified same-edition locations in `reason`.
- Give scope, main findings and evidence limits in `final_summary`. Distinguish no candidates, inadequate input, tool failure and insufficient evidence for empty results.

Stop at submission. The host validates and projects the result to `final_results`, `full_result` and `execution_trace` or returns the validation error.
