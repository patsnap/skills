# Verify publication versions in a full search

Check all routes and supplied documents before choosing citation seeds, grouping families, selecting the top five or comparing. Recheck on retry, resume and delivery. Preserve hits, counts, pagination, notice dates and receipts.

## Decide by office and kind

Check PatSnap records, era and gazette title. The left column supplies leads only. Reserve evidence and comparison slots for verified publications. Use full numbers from receipts.

| Lead | Follow within the same application |
|---|---|
| GB D0 / DK D0 / NO D0 | GB A,B / DK A,B series / NO A,B,C series |
| SE D0 | Accessible application or C2 with verified opening date |
| FI A0 / FI U0 | A,A7,B / U1 |
| HU D0 / HU V0 | A1,B / U |
| IT A0 / IT V0 | A1,B / U1,U3 |
| EP A3,A4 | Application and citations |
| EP C0 / DE D1,D2,A5 | Actual publication |

- Verify AP A0,D0 numbering, IL A0,D0 access records, BR D0 and ES A0 gazettes, AU A0,P0 application links individually. Exclude unpublished placeholders.
- Limit SE L to its abstract. Check BE/RO/SE A0, MD A0,U0 and FR A3 for technical disclosure. For missing machine text check the same edition's scan, PDF or file, access date and locator.

## Select a version

1. When present, resolve `version_selection.candidate_ids` against `patents` and `supplements`. Keep supplements separate and unscored. Follow up `unresolved_notices`.
2. For a notice number or ID from the user, read that record with `get_patent_details`. Match the office and application number in `version_checks` on search or detail receipts. With only a family link or a single record, list the verified editions and dates and state that other editions remain unverified. Apply the cutoff to each version’s own date. Use left-column editions as leads only. Verify other editions individually and record gaps in identity, dates or eligible versions. Evaluate other applications and WO independently.
3. Record scope below and reapply all limits. Call `get_patent_details` by that version's ID. Locate the abstract, description, claims and figures. Prefer earlier equally supported disclosure. Use B's date for B-only evidence. Log and recheck missing or conflicting dates, missing material and service errors separately. Zero hits require a successful receipt. A negative novelty finding requires sufficient disclosure.

## Record and verify in task.json

- `publicationScope` example `{"offices":["GB"],"cutoff_date":"2023-08-16","inclusive":false}`. Omit unrestricted filters. Keep the requested date. Set `inclusive` to `false` for strictly before or `true` to include that date. Match the report boundary.
- Search filters use an inclusive `filter.publication_date` in YYYY-MM-DD. For strictly before, send the preceding day as the filter. With no limit omit both dates and the inclusion flag.
- Key historical `publicationScope.evidence` by normalized number. Set `published` to false for unpublished records or true with matching public `date` and `locator`.
- For applicant, IPC or similar limits, run Boolean searches combining exact numbers and original filters. List receipt paths in `scopeReceipts`. Match both number and ID, verify text and classification and fill gaps.
- List raw search and detail receipts in `searches` and `details`, including direct notice reads. With Node run `node "$skill_dir/assets/publication-policy.mjs" task.json` before seeding and top-five selection. Review each `reason`, then read eligible versions.
- List all final documents together in rank order in [publications](prepare-report.md#task-manifest). Use the exact full publication number for patents, `paper:<paper_id>` for papers and `website:<website_id>` for web pages. Report and workspace checks automatically match them to the verified versions and the corresponding detail receipts.

## Citations and replacements

`CITEORCITEDBY` combines both directions. State who cites whom only for a record that identifies both the citing and cited publication. With only a combined hit or publication dates, mark the direction as unverified.

For a full search list eligible seeds explicitly with `include_source_family=false`. Match the request, `source_family.publication_numbers` and executed `CITEORCITEDBY` on every page including empty ones. For invalid or mismatched seeds archive the receipt, rerun and replace the affected entry in `searches`.

Deduplicate by selected ID, rerank, refill and deliver fewer if needed. After formal CC apply HST-1 and HST-5 to affected comparisons and findings. Record gaps when the budget is exhausted. Keep raw hits in `searches`, patent reading receipts only in `details` and final comparisons only in `publications`. Match chat, advice, HTML, Word, quotes, figures, `detail_url` and workspace IDs to the selected receipts. Keep other eligible workspace hits.
