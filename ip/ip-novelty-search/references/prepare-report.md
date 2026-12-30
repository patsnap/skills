# Preparing and checking the report

## Task manifest

Run the active package's scripts in the task root with `skill_dir` set to its absolute path. Use Node and Python 3 with the standard library. Keep requests, receipts, notes and analysis there and final files in the delivery directory. Use fresh paths for retries. Use the shared templates for both formats except where a customer specifies a replacement under RPT-22.

Use `en-US` for English and `zh-CN` for simplified Chinese. Replace the controlled identifiers and relative paths in this `task.json` example with the current task values.

```json
{
  "working_language": "en-US",
  "language": "en-US",
  "publications": ["CONTROLLED-A", "CONTROLLED-B"],
  "extract": "extract.json",
  "details": ["details.json"],
  "ccReceipts": [
    {"initial": "initial.json", "retries": [{"input": "retry-input.json", "receipt": "merged.json"}]}
  ],
  "searches": [{"input": "search-input.json", "receipt": "search.json"}],
  "analysis": "analysis.json",
  "notes": "notes.json"
}
```

Keep the same final decisions, source order, feature numbers and originals in both formats.

| Field | Contents |
| --- | --- |
| `working_language`, `language` | Conversation and workspace language, then report language. Follow the active workflow for `material_language`. |
| `extract` | Final `features` and `feature_evidence` with original keys. |
| `publications` | Final D1–D5 order. Use full patent numbers, `paper:<paper_id>` and `website:<website_id>` exactly as returned, including case and hyphens. Match keys in `documentAnalysis`, `novelty.documents[].publication` and `ccByPublication`. |
| `details` | Same-edition patent `sections` and `evidence_index.entries`, or `[]` without patents. For papers and pages use the effective comparison `result` or itemized `MaterialInsufficient` diagnostics, preserving actual text and positions. |
| `searches` | Every request and receipt in execution order, including failures. Supply translated `purpose` where needed and `search_type` of `paper` or `website` for those routes. Count actual returns separately from matches and deduplicate by typed ID. |
| `searchLabels` | Built in for simplified Chinese and English. Otherwise supply `semantic`, `boolean`, `references`, `matched`, `returned`, `added`, `partial`, `error`, `family`, `paper` and `website`. |
| `analysis`, `notes` | Current analysis and cell draft files. Update paths when regenerating. |

For restricted scope follow [version checks](publication-versions.md) for `publicationScope` and applicable `scopeReceipts`. The scripts read `version_checks` from searches and details. Resolve version, date or link conflicts against receipts. Reopen affected findings within HST-1 and HST-5 budgets and disclose outstanding limitations under CON-7.

The generator uses verified standardized current applicants (`ANCS`) from the first matching search with names, then `source.applicants` from the same patent ID and edition. Preserve names as supplied. Word links use the reading receipt's `detail_url`, then a verified same-edition preview. Omit unavailable names and leave unverified numbers as plain text.

### Effective receipts

- List each single comparison file in `ccReceipts`. For a retry chain record `initial` and all `retries` with input and receipt. The generator verifies `retry_from` and uses the final merged receipt.
- List independent follow-ups separately. Resolve repeated publications with `ccByPublication` pointing to the selected file. Bind independent reviews with `reviews[publication][originalFeature]` pointing to the review file.
- Check missing evidence against the original receipts. Under CMP-7 retain a null judgment and explain the impact when unresolved. With no eligible sources keep the search trail and use empty `publications`, `details` and `ccReceipts`.

### Draft and verify

1. Run `node "$skill_dir/assets/prepare-report-data.mjs" --draft task.json notes.json`. Match each cell by document, original feature and `fact_sha256`. Read the full current reason and judgment. Edit only `text` with a specific correspondence or gap in at most 100 Unicode characters. Preserve the object, negation, numbers and qualifications. Keep unresolved findings distinct from non-disclosure. After review regenerate to a fresh file and reuse a sentence only for the same language, document, feature and fact hash.
2. Prepare `analysis.json` using `assets/examples/report-data.json` for structure. Fill `title`, `scope`, `notice`, `overview`, `passages`, `plan.feature_labels`, `plan.solutions` and top-level `solutions` with both findings, routes and advice. Align `cutoff_date` (YYYY-MM-DD) with the confirmed boundary and state inclusivity. Use `feature_numbers` for decisive links or default to all scheme features. Supply `printedFigures`, `missingImages`, `supplement` and `locale` where applicable. Let the scripts assemble material, evidence, searches, `summaryByFeature` and links.
3. Apply [display translations](report-localization.md#display-text-and-evidence) before assembly. For each titled patent set `titleTranslation` in `documentAnalysis[publication]` with the exact `source` from that edition, report `language` and translated `text`. Cross-check `sourceTitle` in the draft. Recheck on edition or language change. Identify untitled patents by number. Use `relevance` only for selection rationale. For insufficient material put the RPT-25 sentence in `solutions[].novelty.documents[].difference` and discuss only consequential gaps in the overview.
4. Assemble the data and verify originals under HST-8 before rendering. Keep data and manifest together. For the unchanged final edition reuse the verified data and run the render command alone. For single-format export append `--html-only` or `--word-only`, retaining the HTML path for the output directory. The generator verifies receipts, quotes and images, runs `assets/check-report.py` on each temporary file and prints the published paths in HTML then Word order.

   ```sh
   node "$skill_dir/assets/prepare-report-data.mjs" task.json report-data.json
   mkdir -p output
   node "$skill_dir/assets/report-author.mjs" report-data.json output/report.html
   ```

5. Use the actual printed paths and inspect each requested format. For existing files substitute those paths in `python3 -I -S "$skill_dir/assets/check-report.py" report-data.json output/report.html "output/Example report · Word.docx"`. Apply [HTML checks](author-html.md) and RPT-29. Match every summary and decision to evidence. Confirm the scope, order, titles and findings agree across formats. Keep internal paper and page keys out of reader-facing text.

To prepare expected data in Node, call `prepareReportImages(input, directory)` from `assets/report-images.mjs` and pass the awaited result to `prepareDisplay` from `assets/report-author.mjs`.

### Word and retries

Check the cover, five chapters and appendices A and B. Scope the risk to the complete primary scheme. The HTML matrix shows all documents together. Word repeats the feature column for groups of up to three with continuous IDs, e.g. D1–D3 then D4–D5. Verify titles, numbers or sources, dates, features, judgments, short reasons, review markers and RPT-25 limits. Each cell uses the HTML summary, unique verified text locations and cited originals in proportion. Omit unavailable positions. Identify missing images. Show each page once per cell with its figure label and Appendix C reference. When images are embedded, check deduplicated originals in Appendix C and links back to their cells.

Verify plain chapter and appendix names in the Word contents, automatic footer page numbers, unique return bookmarks, plain D numbers and actual source links. Summarize semantic searches by purpose and preserve Boolean and citation inputs.

For failed checks repair data or restore files from the same package version, then regenerate and reopen only the affected format. Keep a verified HTML file if Word fails. Without Python 3, verify HTML structure and evidence separately after Node checks and state the independent check was unavailable. If Node or templates remain unavailable or retries fail, preserve the final record and evidence. Deliver only verified current formats and state the gap and which checks ran.
