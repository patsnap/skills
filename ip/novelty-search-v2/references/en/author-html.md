# English report wording

Follow the [shared report workflow](../prepare-report.md) with `language` set to `en-US` in `task.json`. Use [the common evidence and layout checks](../author-html.md) and [localization rules](../report-localization.md). The same commands, document order, figures and recovery rules apply to every report language.

For each patent with a title, add `documentAnalysis[publication].titleTranslation` to the analysis. Use `{"source":"原题示例","language":"en-US","text":"Example of an original title"}` as the shape. Copy the exact title from the material into `source`. Reuse the title in the report language for that publication if available, otherwise translate it faithfully. Leave untitled publications untitled. Check the same titles in HTML and Word, keeping evidence, applicants and actual queries intact.

Use [English report writing](report-writing.md) for the wording of findings, risks and limitations. Translate editorial text and labels only. Keep quotations, source IDs, original feature keys and printed captions intact. Display paragraph identifiers as `Description [0038]`, index ordinals as `Description · paragraph 24` and claims as `Claim 1`.

For verified figure designators use `Fig. 4, Fig. 5` or `Fig. 1–3` when all three are visible. For a catalog sheet with only an ordinal use `Drawing sheet N`. Keep the label consistent on the thumbnail, evidence tab and reader.
