# Ranking evaluation protocol

The host sets `execution_profile=ranking_evaluation`. Complete the ranking in one run using the injected `SKILL.md`, `references/retrieval.md`, Boolean guidance and the field and syntax tables.

## Read the request

Preserve the disclosure, `deadline_at`, `prior_art_cutoff_at`, `filters`, `collapse` and `benchmark` supplied by the host. The cutoff includes the specified day. Use it directly. The interface checks required parameters.

Write `purpose`, public updates, `results[].reason` and `final_summary` in `input.language` even for an empty result. Use Chinese for CN and English for EN. Preserve field names, patent identifiers and verbatim quotes.

## Define the subject

Before searching, call `extract_technical_features` on the original task disclosure. Use the source text and supported features to establish the principal design and the relationships each route needs to verify.

- If some points are ambiguous or require clarification, continue with supported relationships and report limitations in the summary.
- If extraction fails, use the original disclosure and report the failure in the summary.
- If the essential design remains unclear, submit an empty list immediately with the input gaps and actual reason.

## Search and verify

Use the shared rules to select routes, verify sources and decide when to stop. Follow citations as needed. Explain the target, findings, evidence and next steps publicly. The host records public summaries, calls, arguments, results, duration and failures.

- Search with `patent_search`, `patent_semantic_search` and `patent_references`. Verify classifications against frozen definitions using `ipc_lookup`.
- Use `patent_details` and `patent_read_publications` for text and drawing indexes. For exact publication numbers found on the web through the host, first verify via `patent_read_publications` and obtain the actual `patent_id`.
- When figures, tables or formulas might affect ranking, retrieve original images for one publication via `image_ids`, or specify physical official PDF pages in the corresponding `pdf_pages` request to `patent_read_publications`. Read linked resources before citing them. Flag remaining gaps in the rationale or summary.

## Submit and stop

Select representatives according to `collapse` from actual results of this run with verified publication dates and matching filters. Use evidence from the selected edition. Include only as many as qualify.

Submit both fields once under the host's `outputSchema`.

- Order `results` by final priority. Use the actual `patent_id` returned in this run. Summarize decisive coverage, differences and verified source locations in `reason`.
- In `final_summary`, explain scope, findings and limitations. Distinguish no candidates, insufficient input, tool failure and insufficient evidence when empty.

Stop after submission. On successful validation the host projects the submission into API fields `final_results`, `full_result` and `execution_trace`. Validation failure ends the task with the corresponding error.
