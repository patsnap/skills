# Keeping and recovering evidence

### HST-1 Follow-up budget

Read the entire CC batch. Default to zero follow-up calls. First check the saved publication, citations, operating conditions and images. Reconcile conflicting values against the same object, units, context and original table. Keep any unresolved conflict.

Only pursue a specific publication, feature and missing passage or figure that could change a finding. Allow **one targeted round** at most.

- One batch of reads limited to the missing material.
- One batch of affected comparisons including HST-5 retries. Revisit successful items only with new evidence or corrected inputs affecting the finding.
- Five individual reviews meeting both CMP-7 conditions.

Count each request on dispatch, including failures. Only size-related splits under HST-4 share the original batch allowance. Carry usage across IDs, entry points and resumes. Keep tool timeouts without an overall deadline. Stop when the issue is resolved, there is no precise lead or new evidence, or the round ends. Record locations, findings and impact. Deliver under CON-6 and CON-7.

### HST-2 Responsibilities

The agent selects routes, reading depth and conclusions. Use native tools for evidence, CC and targeted review. Apply the [shared web search criteria](../retrieval.md#organize-retrieval) only before formal CC. After CC use HST-1. Keep web patent leads as publication numbers, relationships and verified findings. Apply the [chat citation rule](full.md#search-and-ranking) to report links. Cite non-patent sources directly.

Native paper and web search and CC retrieval of their originals are part of the normal workflow. Apply the external lookup limits to additional public searches. Use patent review only for patents.

### HST-3 Task files

Keep original inputs, scope, working and report languages, ordered feature plan and candidates, evidence index, review outcomes and final findings with their versions. Save the verified deliverables in the user-visible workspace under RPT-29.

Save complete inputs, raw receipts and attachments separately for each call. Follow HST-4 for reads and comparisons. Record the call ID, time and status. Read the original JSON and images from these files for analysis, retries, resumption and reporting.

### HST-4 Native results

**Reading and comparison.** Always use Code Mode for `get_patent_details` and `compare_technical_disclosure_to_solution`, including follow-ups, continuations and retries. If Code Mode is unavailable, defer these calls, report gaps and continue independent work.

1. Use [callSaved](../save-receipt.md) for each tool call in the same `exec`. The bundled `assets/save-receipt.mjs` writes the full input and raw result including errors and attachment descriptors to `calls/<ID>/request.json` and `response.json` in the task workspace. Only `RECEIPT_OK` confirms both files were reopened, parsed and matched byte for byte.
2. Give each actual call a new ID. On storage failure rewrite only the cached request and receipt with their original ID. Use verified files as evidence. Reject text marked `chars truncated`. If storage still fails, report the affected documents and gaps and continue independent work.
3. **Oversized receipt.** Split only when a verified receipt contains `structuredContent.error.code=PAYLOAD_TOO_LARGE`. Halve a multi-item `requests` (reading) or `patents` (comparison) array in order. Keep other inputs except for the `retry_from` update in step 4. Automatically retry both halves and recurse only on batches returning the same code. Stop on an oversized single document, check saved same-edition material, record a reading gap or comparison failure and continue with the other documents.
4. Keep successful batches and match exact editions in original candidate order. Interpret CC `index` within each independent batch and list its receipt separately in `ccReceipts`. For split same-group retries with `retry_from`, proceed sequentially using the latest complete merged receipt under HST-5. Handle per-document failures under HST-5.

If a card is unavailable or fails to display, explain the display gap, summarize what was checked and continue from the successful receipt.

Write each `purpose` in up to 500 characters. Save submitted and executed queries, constraints, pagination and preview gaps. Distinguish Boolean matches, semantic returns and documents actually read. Follow [shared progress guidance](../retrieval.md#communicate-progress).

Read 1–5 publications per `get_patent_details` call. Match batches to candidates and exact editions, check omissions and rank under CMP-3. Follow HST-1 for reads after formal comparison.

### HST-5 Resume and reuse

Check remaining HST-1 limits first. Resume from saved inputs and receipts. Preserve successful work and distinguish execution errors from missing material.

#### Pending work and reuse

While a call with a cell ID is running, wait 10–30 seconds at a time within the original deadline. Once a receipt requests further reading, follow PDF continuation below. Reuse verified originals by publication and fingerprint. Keep all retrieved figures, numbers and locations. When inputs, evidence, rules or model configuration affect a decision, retain history and update affected work only.

#### Partial CC failure

1. Check each `results[i].error`. For transient `retryable=true` failures reuse the original single identifier. For material errors supply missing or corrected same-edition evidence. Check invalid identifiers and exact-version misses before correcting them. After access or quota recovery, compare separately.
2. After formal CC, charge the retry against the single HST-1 comparison batch on dispatch and record the remaining budget. Retry within the group only with a `retry_token` and a unique match to a recoverable failed column. For papers and pages reuse the exact source metadata and text matching the returned hash. For eligible recovery without a token, unmatched corrections, changed sources or affected successes, use a separate batch within HST-1. For a group retry pass the latest complete business object containing `retry_token` unchanged as `retry_from`. Use `structuredContent.data` or legacy `structuredContent`, preserving signatures, defaults and table encoding. Keep the disclosure, features, languages and evidence mode.
3. Retain the request and receipt chain. Use `retried_indices` for original columns. For legacy dual identifiers without indices count a separate publication-number retry only if that column changed. Use the original request and receipt for successes and the actual retry request with the merged original `index` for retries.

#### Figures and PDF continuation

For supplied patent material obtain the same publication’s complete directory. Select `image_ids` by textual references. For known physical pages alone send `image_ids=[]` and `pdf_pages`. Verify actual originals, labels, views and hashes. Recover missing or invalid assets from the same publication.

When tool-assisted reading is necessary, fetch with `image_ids=[]` and `include_pdf=true`. For single CC or review send the same text and `original_reading={pdf_uri,pdf_ref}` with optional physical `pages`. Read top-level `reading` on the CC envelope or directly on the review receipt. When both CC statuses are `pending`, inspect the returned `reading.status` for the next step. On `continue` or `ready_to_compare` use the latest `reading.checkpoint` and original evaluation inputs. Finish CC from `results[0]` as `complete` or `failed`. Report gateway denials separately and leave affected cells open.

### HST-6 Finalize

Prefer complete successful receipts for the same publication and features. For equal completeness use the latest, logging replacements. Bind the chosen receipts and matching reviews in the [task manifest](../prepare-report.md#确定逐篇生效依据). Check material versions and relocate changed citations. Verify date eligibility, decisive differences, implications, effective findings under CMP-7 and remaining gaps per scheme. A verified complete counterexample settles its scope despite unrelated gaps. Apply CON-2 through CON-7 before writing the report.

### HST-8 Hand off original figures

For each effective image citation bind the publication, figure label, URI, MIME, size and SHA-256. Reuse verified originals. In CCH call worker.save_mcp_resource with server, uri, expected_size_bytes and expected_sha256 from the file descriptor. In Codex Code Mode, follow [Save original figures](../codex-images.md) to pipe full resource results to `assets/codex-image.mjs` before any chat output. Verify the saved relative path, size and digest. Share identical bytes across references. Fetch missing descriptors by image_ids on the same publication. For a missing original, identify the publication, figure and reason. Distinguish an image read during comparison but unavailable for embedding from an unread figure. Qualify only findings that depend on the missing evidence.
