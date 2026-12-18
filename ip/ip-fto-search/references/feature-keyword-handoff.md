# Feature and keyword handoff

Read for Steps 1–3.5. This reference governs source-fact coverage, feature extraction, keyword expansion and target-market language supplementation. Runtime MCP definitions still control call schemas.

## 1. Freeze source facts

Before feature extraction, inventory every explicit fact that can change retrieval, relevance or claim comparison: objects, components, actions/relationships, positions/directions, conditions, configurations, structures, algorithms, materials/processes, quantities/parameters and applications. Keep original order and text/page/figure locations. Mark incompatible configurations and independent risk directions.

Maintain:

`unit ID | source location | original fact | object/relationship/condition | configuration | retrieval purpose | status | feature pointer | term pointer`

Do not shrink this inventory to fit the tool response. Image interpretation is labeled interpretation, not quotation.

## 2. Feature extraction and coverage

Call `extract_technical_features` with the frozen product/configuration and traceable source facts. Reconcile every source unit:

- `tool_covered`: actual returned feature/evidence covers the same fact and roles;
- `source_corrected`: explicit locatable source fact omitted or distorted by the tool, adopted locally without changing the raw receipt;
- `unresolved`: unclear source, role drift or no lossless downstream representation.

Success, “complete,” feature count or prose summary does not establish coverage. String features are not automatically compatible expansion objects. For a summary-only receipt, do not invent unnamed features. In release regression or omission of explicit facts, rerun the exact same input at most once and keep both receipts; select by source coverage and relationships, not count. Continue only routes whose adopted facts can be carried losslessly. Block the whole case only when every formal route depends on the same unresolved fact or scope would change.

## 3. Lossless expansion handoff

Call `expand_patent_search_terms` using a runtime-compatible direct handoff when available. Preserve feature identity, order, source link and text.

If the downstream protocol declares open objects with no hidden required fields, a minimal mapping may use:

`{"element_description": "<verbatim adopted feature text>"}`

Store this mapping separately from both raw receipts. Do not guess `description`, parse opaque references, or invent element types, keyword levels, relevance scores, classifications or facts. If no declared field can carry the original text losslessly, stop affected routes.

Verify one response element per input and nonempty Chinese/English terms. An empty result caused by a wrong transfer key is `keyword_handoff_failed`; retry the same corrected lossless mapping at most once. Missing optional type/level fields or undefined numeric placeholders such as zero are “not provided.” Do not use them for deletion, weighting or logic.

## 4. Semantic-slot audit

For each source unit review all applicable slots:

- decisive object and technical role;
- action and relationship;
- direction, position or sequence;
- trigger/operating condition;
- quantity, parameter, material or exact chemical identity;
- mutually exclusive configuration;
- domain/context needed to avoid role drift.

Nonempty expansion is insufficient if it loses an exact compound, component role, relation, order or condition. Remove role-drifting terms and add only source-supported Chinese/English roots or verified patent expressions needed for missing slots. Candidate patents, GT, missed-hit titles, target PNs and general knowledge cannot add product facts.

Preserve raw output and record the adopted state separately:

- `tool_expanded`;
- `tool_nonempty_ai_corrected`;
- `tool_empty_ai_completed`;
- `root_only`;
- `failed`.

For corrections, list added/removed terms, reason and source location. Local additions are never tool output. Expanded terms remain search vocabulary, not product facts. Do not rerun merely for better wording.

An element is ready only when all decisive slots are covered, or unresolved slots and blocked routes are explicit.

## 5. Query logic handoff

Organize terms by retrieval unit:

- OR equivalent synonyms and language variants within one concept;
- AND distinct concepts necessary to the same technical relationship;
- normally OR independent risk directions and incompatible implementations;
- do not create exact long phrases by concatenating independent roots;
- classifications are supplementary branches, not unsupported global gates.

Preserve source-unit and receipt pointers for every adopted concept. Use the main Skill's direct Query construction reference for detailed Boolean and route rules.

## 6. Target-market languages

After freezing raw expansion, localize only for confirmed markets/search languages. EP routes normally review English, German and French; actual national routes use confirmed local languages and evidenced index coverage.

Record:

`source_element | source_term | source_language | target_language | translated_term | back_translation | technical_role | review_status`

Check back-translation, role, inflection, patent usage and ambiguity. Unreviewed literal translation, transliteration or ambiguous wording cannot enter formal queries. Do not overwrite raw receipts or product facts. Geography is never inferred from translation.

Freeze the adopted lexicon, pass it into Boolean intent and create independent target-language semantic QuerySpecs from the same facts. A report-only translation list is not executed language coverage.

## 7. Completion record

For each unit retain source status, feature receipt pointer, expansion pointer, slot coverage, corrections, adopted languages and dependent routes. The handoff is complete only when:

1. every frozen fact is covered/corrected/unresolved;
2. every carried unit has lossless identity and source linkage;
3. decisive semantic slots are covered or explicitly blocked;
4. raw tool output and local corrections remain distinguishable;
5. actual executed languages can be audited.

Scripts may validate local records when available but are optional, offline and non-authoritative. If scripts cannot run, perform and record the same checks manually.
