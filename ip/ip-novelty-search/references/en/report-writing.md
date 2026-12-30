# Writing the prior-art report

### RPT-1 Audience and wording

Write for an IP professional deciding what to file or investigate. Lead with the conclusion, its decisive technical basis and its impact. Describe concrete relationships, conditions and changes. Define abbreviations at first use. State the assessed relationships, date boundary and unevaluated alternatives. Tie each recommendation to a specific difference or effect and identify the drawings or tests needed. Keep novelty and inventive step separate. Use the report language for all editorial text, including explanations, scope, recommendations, matrix summaries and link labels. Preserve verbatim quotations, actual queries, publication identifiers and original figure labels.

For a CON-5 finding of `risk_identified`, use “Inventive step at risk” on the cover, in the assessment and in the delivery message. Name the documents and the reason to combine them in one sentence. Discuss compatibility and expected effects in the body.

### RPT-25 Evidence binding

Keep patents, papers and web pages in the same D sequence and feature matrix. Cite each paper or web page by number, title, publication date and journal, DOI or domain, with the original link when available. Quote the text actually compared. Identify abstracts, excerpts, extracted text and full text, including any truncation. Absence from a partial text cannot establish a difference for the entire work.

For insufficient material keep all other supported findings and evidence. Retain “Insufficient material to judge” and the existing localized detail for the affected cell. Use this sentence in the individual assessment in both HTML and Word. “The available source material is insufficient to determine whether this feature is disclosed.” Keep the selection rationale and actual reading scope in the appendix. If a limitation is needed there, use only “Insufficient source material”. Keep retrieval, missing image and processing details in working notes. Preserve verbatim quotations.

Mention an unresolved feature in the overview, overall assessment or limitations only if it affects the finding. In that case identify the unresolved technical relationship and its impact under CON-6. Use equivalent wording in the report language.

For each scheme bind the decision to the effective comparison receipt, precise publication, feature and located quote or original figure. Preserve the original and effective review states. Text offsets, quotations and image hashes refer to the original language. Present an English interpretation separately from a Chinese quote. State the conflicting fact, actual reading coverage or specific missing material as applicable. Recheck locations after reversals. Record separately any figures read outside CC. Apply the same interpretation across documents and explain any consequential differences.

### RPT-9 Generation and feedback

Follow the [shared report workflow](../prepare-report.md) for every language. Apply RPT-22 to a customer template. Recheck affected decisions and links after an evidence change.

### RPT-29 Delivery check

Use the [shared generation and verification steps](../prepare-report.md) for both editions, single-format exports and retries. The Word template is `assets/report-template.docx`. Check the actual files and report the verification performed.

A full delivery covers every requested format, including a single format if specified. For the first full delivery, after verification run `node <skill>/assets/prepare-workspace.mjs task.json workspace-input.json` with the actual paths. List all rounds in search order in `searches` and the final comparison documents in `publications`. The script includes returned patents and papers in first-seen order, including uncited results, and skips websites. Keep exact `paper:<paper_id>` identifiers. Use one card even for papers alone. Skip the card for partial delivery, redelivery and ranking evaluations.

For first full delivery in CCH, keep plan step 5 in progress while sending the findings and handling the card.

1. Send the RPT-34 text once in a visible progress message without report file links.
2. Immediately call `prepare_workspace_save` once with the generated JSON unchanged for a positive count. Wait only for the tool result. Leave folder selection and saving to the user. For missing or empty inputs, an unavailable tool or a failed card, record the reason and continue.
3. Once all requested reports are verified, mark step 5 complete and immediately send only the verified file markers in the final reply. For partial delivery, keep the actual progress and follow the fallback below.

Check both primary findings against CON-6. For “Inventive step at risk”, verify that the cover and chapter 03 show the same finding and trace the combination rationale to its sources. Apply CON-7 to any remaining decisive gap.

Check citation records or the reason for skipping citations in Appendix A for each format. For HTML apply [the shared HTML checks](../author-html.md) to the saved file. Check original quotations, figure labels and effective findings against their sources. With an HTML preview, follow a matrix link, inspect its evidence and return to the same feature. Review the print layout when available.

Deliver each verified workspace file exactly once. When CCH requires a file citation, put each marker in its own paragraph outside code blocks. Use the actual relative paths printed by the generator. Put HTML first, e.g. `:codex-file-citation{path="output/report.html" purpose="output"}`, then Word below it, e.g. `:codex-file-citation{path="output/Example report · Word.docx" purpose="output"}`. If a requested format fails, repair the input and retry that format. If still blocked, deliver the verified files and explain the specific remaining failure and a feasible alternative.

### RPT-33 Resume

Restore the scope, language choices, input versions, receipts, ordered documents and features, effective judgments, material index, file path and whether the company R&D invitation has already been sent. Reuse an existing verified file of the requested version and format. Generate any missing formats from the saved report and evidence.

### RPT-34 Chat conclusion summary

After the RPT-29 check, use the working language for the chat summary, recommendation label and invitation, even when the report is in English. For Chinese chat follow [Chinese delivery](../full.md#报告和交付). Aim for 120–180 English words or 200–300 Chinese characters across all schemes and recommendations. Leave detailed evidence tables in the report.

1. **One paragraph per assessed scheme.** Check the finalized list, including non-primary schemes. For a single scheme, write one paragraph. Bold the scheme name and key technical relationship, then bold the novelty and inventive-step findings. Name the decisive documents and briefly explain the complete disclosure, difference or reason to combine. Link publication numbers using the [chat citation rule](full.md). If no relevant document was found, state the scope and limitations.
2. **Recommendations.** In one separate paragraph starting with “**Recommendations:**”, give the one or two most important actions from the report. Specify the scheme when advice differs.
3. On first full delivery include the [company R&D invitation](company-focus.md) once if still due. In the same findings message write “See the report for details.” on a new line, state the verification actually performed and follow RPT-29 for file delivery.

Preserve each scheme's assessed scope, conditions, unresolved facts and strength of findings under CON-5 to CON-7, including “Inventive step at risk”, provisional support and inconclusive findings. Shorten evidence first and exceed the target length if necessary. If no report can be delivered, give only provisional findings, the failed step and the remaining gap. Omit the invitation and links.

Fictional format example

```markdown
**Base scheme — bonding the cover feet to the circuit board.** The evidence **supports neither novelty nor inventive step**. Document A discloses both the adhesive joint at the foot of each support and the ring that limits lateral movement of the cover in the same embodiment.

**Preferred scheme — leaving an expansion gap between the feet and the ring.** **Novelty supported. Inventive step at risk.** Document A lacks the gap. Document B teaches adding clearance to relieve thermal stress, but whether the combination would maintain positioning accuracy remains debatable.

**Recommendations:** Specify how the gap relates to thermal expansion of the feet. Compare positioning accuracy after thermal cycling across several gap sizes, including a control with no gap under the same conditions.
```

### RPT-12 Custom text and images

Apply presentation changes to a copy. Preserve scope, original figures, exact quotations, receipt bindings and effective findings. Translate editorial text and keep citations linked to the original.

### RPT-22 Customer template

Use the supplied template and its ordering, expressing the same evidence and scoped conclusions in its fields. Note genuine missing material and unresolved conclusions. For an HTML delivery keep the offline file accessible and verify the delivered copy.
