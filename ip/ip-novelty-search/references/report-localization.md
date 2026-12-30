# Localizing the report

Record the delivery language as `task.json` → `language` and check it in `report-data.json`. Use the working language for tool calls, comparison and review. Follow the [shared workflow](prepare-report.md) for both formats.

## Templates and labels

Use the packaged templates and labels for `zh-CN`, `en-US` or `ja-JP`. For other languages run `node "$skill_dir/assets/report-author.mjs" --locale fr-FR > report-locale.json` in the task directory with the target tag. Fill every empty label using `assets/report-static.en.json` for meaning. Preserve `{n}`, separators and spacing in plain text. Pass `report-locale.json` after the HTML path in the shared render command. Reuse a verified dictionary for the same version and language. For languages other than simplified Chinese and English, provide [searchLabels](prepare-report.md#task-manifest).

## Display text and evidence

Write report titles, feature labels, summaries, findings, reasoning, observations, advice and appendix prose in the delivery language. Keep the original receipt, quotation and context, actual query, publication ID, evidence position and image bytes intact.

Before rendering, check the following in `analysis.json` against each effective comparison and review.

- **Titles.** For each titled patent bind `documentAnalysis[publication].titleTranslation` to the exact edition, source title and delivery language. Reuse a same-edition target title or translate the whole title. Preserve models, abbreviations, numbers and qualifications. Use source titles for papers and pages.
- **Features.** For translated requirements fill `plan.feature_texts` in the original order, one distinct complete relationship per entry. Put short display labels in `plan.feature_labels`. Keep `plan.features` and every evidence and comparison key in the original language.
- **Reasons.** When the effective explanation or its headings need translation, use `documentAnalysis[publication].reasonTranslations[originalFeature].reason`. For an independent review use `reviewReason` beside `reason`. Each object binds the exact current `source` to its full translated `text`. Include conditions, negation, exceptions and any quoted words. For a review resolved by reading the original, bind the full displayed explanation including the resolution and impact. Omit entries that need no translation.
- **Summaries.** In each draft cell write `text` in the report language using the matching document and original feature. For an unresolved cell follow RPT-25, keeping retrieval diagnostics in the task record.
- **Locations.** Use `Description [0038]` for a printed paragraph ID, `Description · paragraph 24` for an ordinal and `Claim 1` for a claim. Use a figure number only when verified on the original. Otherwise name the drawing sheet by ordinal.

Example of a display copy for one controlled feature, with the source keys unchanged.

```json
{
  "plan": {
    "feature_texts": ["The channel feeds the collector."],
    "feature_labels": ["Inlet"]
  },
  "documentAnalysis": {
    "CONTROLLED": {
      "reasonTranslations": {
        "Le canal alimente le collecteur.": {
          "reason": {"source": "Le canal débouche dans le collecteur.", "text": "The channel opens into the collector."}
        }
      }
    }
  }
}
```

## Verification

Check the actual HTML and Word text against the current receipts. Verify the matrix, feature details, review reasons and reader as well as the cover. Open evidence, switch figure tabs, zoom, close, return and inspect print view. Compare quotations verbatim and confirm thumbnails and dialogs show the same original. Resolve translation errors by publication and feature, regenerate and reopen the affected formats.

For a customer HTML template under RPT-22, work on a copy. Set `lang` and direction. Localize visible and accessible text, navigation and reader controls. Put the JSON-encoded `words` object in `<script type="application/json" id="report-locale">` in the head, escaping less-than signs as `\u003c`. Preserve scripts, CSP and evidence anchors.
