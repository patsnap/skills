# Standalone HTML authoring

Reuse the saved report draft, candidate ledger, comparison requests and receipts, Agent checks and originals from this task. Run the final checks in [Report data and commands](report-data.md) and use the validated export for authoring. Keep the original records for resumption. If validation fails, state the specific gap and fill the template directly for a partial report.

Use the [bundled HTML template](../assets/standalone/report-template.html). The author localizes the same template to English by default, or to the requested report language. Keep the embedded styles, logo and reader script. Output one UTF-8 HTML file.

## Author with Node

Run from the Skill directory. The author uses Node built-ins. Create the destination directory before running the command.

```sh
node assets/standalone/report-author.mjs /task/report-view.json /task/report.html /task/validated-report.json
```

For other languages, run `node assets/standalone/report-author.mjs --locale <language>` to generate a label file, complete its entries and append its path to the author command. You can also fill a localized template directly.

Use the [presentation example](../assets/standalone/report-view.example.json) for the shape of `report-view.json`. Fill it from this task's records:

- **Cover and overview.** State the actual publication cutoff, jurisdiction, rule source or version, assessment date and scope in `boundary` and `scope`. Keep the primary and other solutions and the complete feature list. Explain what each solution covers and which material is optional or background. Use `passages` and exact offsets when original locations are available. Use the saved quotation when it is the only source. Present original disclosure drawings with their associated features.
- **Findings and recommendations.** For each solution, explain what each document discloses, the decisive difference or shared arrangement, and date eligibility. Link to the corresponding `#comparison-d1-f1` or evidence anchor. Keep the X/Y/A roles, closest prior art, actual differences and effects, combination documents and sources, motivation, interactions, obstacles, expected success and outcomes. Give each solution a recommendation tied to its actual risks and the value of the change. Use `chapterNotes` for optional draft prose in the corresponding chapters.
- **Matrix and reader.** Preserve document and feature order. Copy the effective judgment to `fact` and give each cell a short `summary`. Use `judgment: null` and the actual explanation when material is insufficient. Keep each quotation or figure with its true locator in `refs`. Use unique IDs and share `sourceId` with the corresponding full-text or drawing row. Keep both original and effective evidence when a judgment changes. Use the saved check method, outcome and reading scope. Preserve the full compared text in source order, divided into abstract, claims and description when available. Annotate corresponding features to highlight the evidence.
- **Original figures.** Encode saved PNG and JPEG bytes as data URLs in `images`, keyed by SHA-256. Use the same hash for each thumbnail and full-size image, and retain the cited figure labels. Describe missing material in the affected cell or document and follow this Skill's media rules to recover it. Authoring reads local records and writes the report file.
- **Appendices.** Preserve the actual method, purpose, input and results for each search, in saved order. Reconcile cumulative returns, unique publication numbers, family groups and formal comparisons with the receipts and candidate ledger. Include scope, pagination, failures, reuse, citation directions and limitations. Record filing and publication dates, earlier-filed/later-published candidates, actual text and drawings read, and remaining gaps.

Before writing the report, the author binds document identity, feature findings, Agent checks, original text and search records to the validated export.

## Fill the template directly

When the host can write files but lacks Node, copy the complete template to the task directory and fill it with the same data. Keep its structure and embedded resources. Repeat rows and cards for the actual solutions, features, documents and searches, and remove sample content. Escape case text and attributes. Use unique in-page anchors and preserve reader data attributes. Encode verified image bytes in the embedded image map or place a data URL in the image element. Include the actual gaps and the final reconciliation result. If the host cannot write a standalone file, keep the finalized draft and receipts and identify the pending deliverable. For a non-Chinese report filled directly, set the page language and localize the visible template text using the bundled [English labels](../assets/standalone/report-static.en.json) or the labels for the requested language. Preserve original quotations.

Use the same findings, matrix, audit trail and evidence when filling a customer template.

## Read back the deliverable

Open the actual file offline in a browser when available. Check the cover, sections, complete document-by-feature matrix and both appendices. From an affected cell, open its evidence card and follow the quotation or drawing to the original reader. Check disclosure locations, original figures, Agent check provenance, solution switching, in-page anchors, narrow layouts and printing. Without a browser, inspect the actual HTML for these contents, link targets and embedded resources. Record the checks performed and deliver the file.
