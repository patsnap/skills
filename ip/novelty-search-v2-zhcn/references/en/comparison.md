# Comparing and assessing the proposal

### CMP-1 Scope of each scheme

Recover the necessary combination and supported alternatives from the complete disclosure. Record inclusions, exclusions and their basis. For an identified claim use its exact version and number, applicable definitions, all necessary relations, quantities, ranges, exclusions and sequence. Preserve alternatives and the dependency chain of dependent claims. Use examples to interpret the effective limitations. Assess products and methods separately. Keep the base scheme when assessing an optional implementation.

### CMP-2 Stable relationships

Use one ordered list across retrieval, comparison, findings and the matrix. State each feature as a complete relation with its necessary conditions. Bind it to a verbatim disclosure passage or identified drawing. Separate necessary limitations, background and effects, optional implementations and material ambiguity. Keep unspecified details open. Do not ask the user to choose among allowed implementations. Verify the combined arrangement separately.

### CMP-3 Selection

Rank patents, papers and web pages together. Use the available abstracts and excerpts for initial selection. Submit each selected paper or page as a source under the [tool guide](mcp-tool-guide.md). Check the actual text returned by CC. Retain usable partial evidence and report the actual reading scope. Reserve review_patent_comparison for patents.

Rank the exact publications after reading, prioritizing the closest reference, strongest counterexample and independent method. Save the ordered `candidate-selection.json`, selection reasons and stopping basis before CC. Compare up to five documents in total across all sources, taking all eligible documents if fewer. Patent citation seeds compete for these slots on the same ranking. Use one identifier per patent, preferring `patent_id`. Group documents sharing the disclosure and features in one `patents` array, up to ten per call. The ten-item call limit does not expand the shortlist. Submit patents needing PDF localization with `original_reading` individually. Under HST-1 and HST-5 recover affected items only. Preserve the old ranking and reasons for changes when decisive new evidence changes the shortlist.

### CMP-4 Formal comparison

Once ranking is stable, save the common feature list, obtain the selected patent descriptions and prepare the eligible paper and web materials under the [tool guide](mcp-tool-guide.md). Use `evidence_mode=positions-v1` for new tasks. Have the tool compare every required relationship against each selected publication. Retain the original disclosure, feature list, document text, figures and returned positions. Correct baseline omissions before updating affected comparisons.

### CMP-5 Facts and statuses

| Verified basis | Cell |
|---|---|
| Express disclosure or a necessary implication in context | `disclosed`. Preserve explicit, implicit or mixed type as returned and record any derivation separately |
| Specific conflict with a required limitation after checking other relevant embodiments | `not_disclosed`. Locate the conflicting fact |
| Relevant material read, relationship neither recorded nor necessarily implied | `not_mentioned`. State the coverage and missing relationship |

Leave the cell open for missing decisive material or unresolved factual ambiguity. Record service errors separately and recover under HST-5.

### CMP-6 Whole arrangement

Check objects, connections, definitions, operating states and step order, including counterevidence in other embodiments. Distinguish inherent product capability from actual method steps. In `trigger_checks` link each trigger to the actual condition and supporting evidence index in the same arrangement. Recheck after a component change. Inspect the original drawings and labels. Use documented measurements for dimensions, forces or timing. Check the official PDF page for missing tables or values.

Verify cooperation even within a single embodiment. Across passages quote the document’s own link and verify compatibility. For mutual exclusion cite at least two locations and the concrete conflict. With neither established, record an unconfirmed arrangement.

### CMP-7 Decisive cells and review

Before relying on a decisive difference or missing evidence, check whether the target requires that condition. If an implementation without it can still satisfy the target, remove the added requirement and reassess the evidence and affected findings. Apply the same requirements across documents and reviews.

**Default to zero reviews.** Verify dates, every effective limitation and the common arrangement, even for wholly explicit counterexamples. Adopt reasoned CC findings with located evidence or documented reading coverage. Verify decisive implications yourself, including definitions, inputs, units, conditions, calculations and inevitability. Keep unverified counterexamples open.

For papers and web pages check the same-version evidence and qualify unresolved decisive issues under CON-6. For successful patent comparisons use [review inputs](mcp-tool-guide.md#review-inputs) within HST-1 only when **both** conditions hold.

1. Changing this cell would reverse a scheme or publication finding.
2. A specific conflict or critical ambiguity persists after reading the cited passage or figure in that exact publication.

Preserve both requests, receipts and original quotes. Match the original judgment and `comparison_sha256`. Reassess affected items when inputs or evidence change.

- For `upheld` or `overturned`, adopt the cell’s `reviewed_comparison` and evidence. Recompute affected differences, implications, arrangement and findings. Check any arrangement issue in `reason` or `coverage.limitations` separately. Review establishes only the cell fact.
- For `material_insufficient` or failed review, retain the actual status and set `judgment` and `disclosure_type` to `null`. Recover under HST-5. Only if the same original supports retaining CC, attach `resolution: {source_id, reason, impact}` citing cell evidence. Reversal requires valid review.

Refer a still undecidable fact for manual review after reading relevant claims, passages and decisive figures or tables, checking the same sample and arrangement, and completing triggered review. Record the publication, feature, locations, criterion, missing proof and impact. Apply CON-6 at the budget limit.

### CMP-8 Display scope

Distinguish main and additional schemes and state their applicable feature numbers. Show the same scoped decisions in the cover, chapters and matrix.

### CMP-9 Interpreting differences

Test what the reference actually requires or permits under the same conditions. A different name can describe the same relation. Verify the relationship against the actual objects, functions and embodiment links.

### CON-1 Direct conventional substitution

For each actual difference with a counterpart, first establish from date-eligible prior art that the means were known interchangeable in this use. Identify original cooperation, adjustments and effects. Local adaptation can preserve cooperation. Substantial changes elsewhere ordinarily preclude direct substitution.

Verify all differences, combined compatibility and the original means within the same arrangement. Preserve CC facts and record the substitution evidence separately. Recheck newly decisive cells under CMP-7 and revisit affected substitutions. Explain why the strongest proposed substitution fails when supporting novelty.

### CON-2 Novelty

Assess each scheme against each date-eligible publication individually. Require all necessary relationships together in one arrangement or substantiate the separately applicable direct-substitution reasoning. Identify a verified decisive difference when one exists. Preserve qualified interim findings in the working record when a potentially decisive gap remains.

If the claim allows alternatives, one fully disclosed branch can suffice. Verify the actual configuration and all required steps for a special case or algebraic equivalence. For a product defined by its process, identify the resulting distinguishable structural or material property. If a single parameter determines a positive finding, check that it is mandatory for the precise scheme. Final support requires complete selected comparisons, a verified remaining necessary difference for each eligible candidate and resolution of all decisive gaps.

### CON-3 Inventive step

Use the same scheme and scope as novelty. If novelty fails, record inventive step as not_supported for that scope and explain why. For a novel scheme, investigate how the specific remaining differences could be reached from the closest starting point.

### CON-4 Modification routes

Describe the starting document, its actual teaching, the difference, technical effect and resulting problem. For each change identify its teaching, contemporaneous motivation and compatibility with the other necessary changes. Explain obstacles, dependencies and expected effects. Separate documented teaching, verifiable common knowledge and engineering inference. Establish motivation independently of feasibility. Check interacting changes together, including compensation to preserve original functions. Treat `routine` as local reasoning.

### CON-5 Conclusions and follow-up

For a novel scheme, test the strongest combination and any other route that could change the finding.

- A route covering every decisive difference with verified motivation and compatibility (`established`) warrants `not_supported`.
- When a fully examined route falls short (`not_established`), use `risk_identified` if the documents teach a specific change and a reason to combine them, but cooperation or the resulting effect remains debatable. If the relevant teaching is absent or a concrete obstacle defeats the route, use `supported` and explain why.
- For a missing decisive source or fact (`unresolved`), reread available originals first, then target the gap under HST-1. Apply CON-7 if it still affects the finding.

### CON-6 Finalization

Use `supported` or `not_supported` for definitive findings. Inventive step also permits `risk_identified` under CON-5. A verified eligible single-document counterexample settles novelty despite unrelated gaps. If novelty fails, both findings are `not_supported`. A verified decisive difference may rule out a publication even with unrelated unknown cells.

End evidence gathering when HST-1 closes. For `provisional_support`, first cite actual reading locations and verified supporting facts. Require documented sufficient checks with only specific residual uncertainty. Use `inconclusive` when a critical reference cannot be ruled out or evidence is too limited, including a decisive timeout or material gap without documented sufficient checks. With no relevant references, describe the scope searched and the absence of an identified counterexample. Where novelty remains uncertain, qualify inventive step separately. An unresolved inventive-step route alone limits only that finding.

### CON-7 Completion and failures

Deliver the finding, its evidence, the precise remaining gap, its possible impact and actionable advice. Report outages immediately with affected documents and next action. Preserve successful work, recover failed items under HST-5 and update affected conclusions. If search could not run, report incomplete work and available evidence.

### CON-11 Filing advice

Explain in ordinary language whether the current scheme can proceed. Tie proposed changes or additional evidence to the exact relationship and source. Keep the agreed date scope. Separate an actionable suggestion from a supported limitation or a finding about patentability.
