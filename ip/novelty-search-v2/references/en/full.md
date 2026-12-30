# Full prior-art search

Use one ordered list of technical relationships from search through comparison (CC), findings and report. Preserve the supplied text, filenames, locators, quotations and publication numbers. Keep diagnostics in the task record.

Answer questions about concepts or existing findings directly. For individual operations follow the [requested scope](../../SKILL.md#requested-scope) and stop after delivering the requested result. For multi-step work show the applicable milestones in a native plan or chat checklist. On first full delivery in CCH keep step 5 in progress through the findings and any applicable workspace card. Keep one active at most. Record progress and next steps at each transition. Explain scope or evidence changes, blockers and recovery attempts. Ask via native card when available, otherwise in chat. Resume under INT-8 and [RPT-33](report-writing.md).

## Intake and tools

1. **Confirm scope.** Apply [intake](intake.md) INT-1 through INT-4, then the relevant scope sections. For a specified claim follow [claim preparation](mcp-tool-guide.md#selected-claim) before extraction.

Read [receipts](mcp-tool-guide.md#receipts) and [HST-2–4](host-protocol.md) before tool use, then read by operation. Use HST-5 for waits, recovery, reuse and supplied materials.

- Record the [working and report languages](../../SKILL.md) separately as `working_language` and `language` in `task.json`. Use the working language for every tool's `language` (BCP 47), workspace card and `purpose`. Omit the tag only if unknown for fallback to site then region.
- For reading and comparison by identifier set `material_language` to the known report language, defaulting to tool `language`. Keep it on retry. Quote each section of that publication verbatim in the selected language. For missing translations use English then the original for descriptions, the original for other sections.
- Extract features and check their sources as specified in the [entry point](../../SKILL.md#requested-scope). Preserve the complete receipt. Reuse the original disclosure, images and unchanged ordered `features` for CC and review.

## Search and ranking

2. **Search and read.** Run independent first queries for in-scope sources in parallel. Apply the [shared strategy](../retrieval.md). Only when patents are in scope, check patent editions and apply the [full-search citation step](retrieval.md) and its follow-ups. Before Boolean search read [query guidance](analytics-query-builder.md). Follow [search and reading inputs](mcp-tool-guide.md#search-and-reading). Use [electronics and semiconductor search](electronics-semiconductor.md) when explicitly requested. Complete this step after citations and follow-ups or a recorded exception, once the shortlist is stable.

Use [date filters](publication-versions.md#record-and-verify-in-taskjson) and [image inputs](mcp-tool-guide.md#images) as applicable. [Check versions](publication-versions.md) before seeding, grouping families, selecting the top five and comparing. Listed notices such as GB D0 are leads only. Recheck on resume and delivery.

In chat link the full publication number or title to that edition’s `detail_url`. Check this task’s search, reading and comparison receipts, then look up the exact publication. If unverified, use the plain number. Apply HST-2 to web sources.

## Comparison and assessment

3. **Compare.** Follow [CMP-1 through CMP-4](comparison.md) for scope, selection and batching. Use [CC handoff](mcp-tool-guide.md#comparison). Check facts, original passages, figures and the combined arrangement under CMP-5 through CMP-7. For differing readings across documents or runs, check the original wording and each edition’s evidence. Record the impact. Clarify scope under INT-2 and verify decisive facts under CMP-7. Use CMP-8 and CMP-9 for display and interpretation.
4. **Assess.** Read the full batch and CON sections. Apply [HST-1](host-protocol.md#hst-1-follow-up-budget) to follow-ups and [review inputs](mcp-tool-guide.md#review-inputs) when CMP-7 triggers. Finalize each scheme under HST-6 with separate novelty and inventive-step findings, evidence, limits and advice.

## Delivery

5. **Generate and verify the reports.** Choose guides by report language. Read RPT-1, 9, 25 and 29. For a supplied template use RPT-12 and 22.

- English uses [report writing](report-writing.md) and [HTML checks](author-html.md).
- Chinese uses [Chinese writing](../report-writing.md) and [HTML checks](../author-html.md).
- For other languages follow [localized reporting](../report-localization.md).

Use the [shared workflow](../prepare-report.md) for all languages, retries and single-format exports. Apply HST-8 to original figures. Verify each requested file and its links. For HTML check every chapter 05 evidence card. Apply RPT-29 to the first full delivery workspace preview. When HTML is requested and no browser is available, check structure, targets, evidence and original image bytes and state that visual verification was not performed. Deliver the [applicant roadmap](applicant-roadmap.md) separately when selected.

**Deliver.** Within step 5 on first full delivery in CCH, send one visible progress message containing the [RPT-34 summary and advice](report-writing.md), applicable [company R&D invitation](company-focus.md) and verification scope. Immediately pass the unchanged nonempty patent or paper list to `prepare_workspace_save` once when available. Wait for the tool result only. A missing or failed card must not block delivery. Once all requested reports are verified and the card is handled or skipped, mark step 5 complete and immediately send only the verified file markers in the final reply, one per paragraph, HTML first and Word below it by default. For partial delivery, retain the actual progress and follow RPT-29. On other hosts follow their delivery protocol.

On first full delivery include this [company R&D invitation](company-focus.md) once if still due.

For advice tailored to **your company’s R&D priorities**, reply with the **company name**.

End the same findings message with “See the report for details.” and the actual verification scope. Start company research on acceptance. Follow [claim drafting](claim-drafting.md) for drafting offers and requests.
