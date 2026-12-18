# FTO semantic retrieval strategy

Read for semantic supplementation of a new solution, requested expression coverage, or GT/missed-hit diagnosis. This extends Steps 2–4; Boolean queries are built independently under `query-construction.md`. Runtime MCP alone defines invocation, pagination and window capabilities.

## Contents

- [Objective and boundaries](#1-objective-and-boundaries)
- [Semantic facts](#2-semantic-fact-sheet)
- [QuerySpec axes](#3-queryspec-expression-axes)
- [Expressions and probes](#4-expanded-terms-and-real-probes)
- [Execution and windows](#5-execution-and-windows)
- [Merge and submit](#6-merge-tier-and-submit)
- [GT evaluation](#7-gt-and-evaluation)
- [Extensions](#8-register-extensions)

## 1. Objective and boundaries

Convert the same product facts into complementary, traceable, single-focus natural-language queries to find patents with similar technical relationships but different titles, terms or classifications. Similarity is neither infringement analysis nor claim coverage.

- Generate only from the adopted solution, feature receipts, frozen keyword-expansion receipts, reviewed Step 3.5 target-language lexicon and verified public-patent probes. Do not feed GT, missed-hit lists, client conclusions or target-patent titles into generation or translation.
- Use GT for evaluation only after freezing and hashing QuerySpec; record exact hits and family-only hits separately.
- Execute/rank semantic and Boolean routes independently and union by identity only. Do not fuse scores or present one route's rank as global rank.
- Separate scope and language. Reuse confirmed jurisdiction/date scope, omitting unconfirmed geographic restrictions without inferring CN from language. Consistently apply the default pending/active-grant status gate where runtime supports it; otherwise mark status unverified without guessing enum codes.

## 2. Semantic fact sheet

Keep feature/expansion receipts unchanged and create local `semantic-factsheet.json`:

| Dimension | Record |
|---|---|
| Elements | Product, module, component, material, data object |
| Relationships | Connection, position, motion, action direction, sequence, conditions and quantity roles |
| Attributes | Shape, material, position, parameters, state; unknown remains unknown |
| Functions | Actual functions of components and combinations |
| Problem/effect | Explicit original problems/effects; separate inference |
| Domain/context | Technical field, application object and conditions |

Also mark solution-specific names, component-level concepts, decisive relationships and claim form (product/method/use/unknown). For cross-level discovery, optionally map N0 whole device/terminal, N1 system/assembly, N2 component/element, N3 material/process, locating the solution and its host object. Do not automatically add whole-device terms to every query.

Each fact retains `source_quote/location/feature_pointer/keyword_pointer/fact_status`. Expanded terms are candidate vocabulary; synonyms, classifications and inferred effects do not become product facts.

## 3. QuerySpec expression axes

Save `query_id/group/layer/language/source_units/translation_pointer/hypothesis/text/applicable_when` for each query. Use one semantic focus in complete natural-language sentences without field codes, AND/OR, classification expressions or publication numbers. Non-Chinese/English routes must trace to Step 3.5 translations, back-translations, roles and review status.

| Group | Axis | Generation rule | Default layer |
|---|---|---|---|
| Q1 | Generalized inventive concept | Summarize object, decisive relationship and objective without coined solution terminology | L2 |
| Q2 | Expression variants | Separate original-name, broader-name, functional and attribute sentences; no synonym piles | Broader L1, others L2 |
| Q3 | Problem/effect | Problem/effect + decisive relationship + domain, with source-supported causality only | L1 |
| Q4 | Concrete implementation | One per independent risk unit, preserving entity roles, structure and relationships | L2 |
| Q5 | Broader nouns | Peer terminology verified by expansion receipts or actual patent probes | L3 |
| Q6 | Narrower nouns | Substructures, equivalent implementations or other paths for key components | L3 |
| Q7 | Relationship rephrasing | Peer wording, active/passive or structural/functional expression of the same relationship | L3 |
| Q8 | Technical routes | One per mutually exclusive implementation; do not imply coexistence | L3 |
| Q9 | Method/use | Only when solution or actual domain evidence supports it; otherwise empty | L3 |
| Q10 | English complement | Complete English sentences for core relationships, broader expressions and applicable methods | L3 |
| Q12 | Supply-chain nodes | Add only when N0/N2/N3 expressions may form independent protection directions | L3 |
| Q13 | Target-market language complement | For confirmed priority languages only, express the same frozen facts in complete local-language sentences without term piles | L3 |

Q11 is reserved for Boolean supplementation, still generated by the layered construction plan and `build_patent_boolean_query`. Do not handwrite executable field expressions or mix it into semantic QuerySpec.

### Query budgets

| Mode | Use | Size |
|---|---|---|
| compact | Local trial, limited budget, supplement existing candidates | 6–10; Q1/Q3/Q4/Q10 backbone |
| standard | Semantic complement for ordinary complete FTO | 12–20; add applicable Q2/Q5/Q7/Q8/Q13 |
| extended | Explicit high-recall, GT benchmark or missed-hit research | Up to 27–34; applicable Q6/Q9/Q12/Q13, potentially 2–3 independent batches |

Counts are ceilings, not quotas. Unsupported/inapplicable groups stay empty; do not fill budgets with duplicate paraphrases.

## 4. Expanded terms and real probes

Build Chinese/English QuerySpecs from feature/expansion receipts first. For other confirmed languages, generate only from frozen facts and the reviewed Step 3.5 lexicon, without reverse-engineering translations from GT, missed titles or target PNs. For unresolved coined/broader terms, relationships or routes, use bounded real-patent probes:

1. Read actual titles/abstracts from a broad contextual semantic/keyword query.
2. Use `fetch_patent` on a few representative documents to inspect how independent claims name objects/relationships.
3. Record `probe request → PN/title/original excerpt → candidate expression → adoption/rejection reason`.
4. Adopt only equivalent meanings without entity-role drift.

Do not invent DF, keyword frequencies, TSE or IPC probe numbers when such tools are unavailable. Real counts may compare local breadth, but query totals do not measure term quality or GT gain. Preserve scheme/source for classifications from expansion receipts and use them in Boolean supplementation, not as syntax in semantic sentences.

## 5. Execution and windows

Execute each semantic query and each target-language QuerySpec independently, preserving its language, ranks and window. Union identities with Chinese/English routes without score/rank fusion. Reuse confirmed jurisdiction/date scope only. Apply the pending/active-grant gate consistently where supported, otherwise mark status unverified without guessing enums. Sentences do not inherit other implicit filters.

Runtime definitions and receipts determine page size, reachable depth and query windows, without fixed Skill limits. Compact normally retrieves the first actual window per route; standard continues important L1/L2 routes by quality/budget; extended may expand adopted routes within runtime/case resources. Multiple-query unions may exceed a single-route window but must be labeled a multi-route union, not deeper ranks from one query. Total candidate caps are local post-union budgets, without changing original hits or unretrieved windows.

The same QuerySpec may generate 2–3 independent batches to test expression stability. Union batches without score fusion; do not rerun identical queries.

### 5.1. Keyword convergence within the frozen semantic pool

This step improves processing density within already retrieved, frozen semantic candidates; it does not create new whole-database candidates. Preserve semantic provenance, original rank, page and window first. Derive relationship phrases from frozen objects, decisive relationships and context, avoiding isolated broad words, cross-unit term piles or one long mixed-language request.

Separate inputs by language and enable market languages only for confirmed markets. Every phrase traces to `source_units`, expansion receipts or verified public-patent probes, without GT/missed titles/target PNs. Classify visible text as explicit occurrence, absent with incomplete text, or meaning conflict. Absence is not nonexistence.

Choose execution in this order:

1. If runtime can explicitly constrain all original PNs/IDs as a fixed pool, rerank there using semantic/keyword strategy. Reconcile input/output sets and remove/record outsiders.
2. If runtime cannot freeze the pool, or splitting creates incomparable batches, locally tier traceable title/abstract/claim snippets by relationship coverage. Server ranks from separate batches cannot become global ranks.
3. Convergence changes priority only. Preserve original semantic ranks, never hard-delete by missing words, and save candidates outside submission resources as a remainder, not low risk.

At minimum use tiers: relationship largely complete, relationship partially stated, insufficient visible text, explicit meaning conflict. Within a tier retain higher original ranks; round-robin across languages/QuerySpecs without score fusion. Status and rights types use separate gates/tracks.

Before execution, show the customer a convergence input card:

| Item | Visible content |
|---|---|
| Broad-query originals | Every actually executed semantic sentence by language |
| Relationship phrases | Actual object + relationship + context phrases, not hashes/internal IDs |
| Input pool | Actual count, source routes, windows, version; downloadable full PN/ID list if long |
| Fixed scope | Confirmed countries/dates/statuses with sources, or explicit unrestricted scope |
| Method | Fixed-pool tool reranking or local relationship tiers, with no hard deletion for missing words |
| Handoff | Submission count, retained remainder and separate design-right tracks |

The card is transparent disclosure, not a new confirmation gate. Pause only for disagreement with confirmed facts/markets/languages. Separately report original count, tiers, submissions, retained count, outsiders and status leaks. New whole-database mixed-search objects belong to a separately recorded supplementary recall route, not this fixed-pool step.

## 6. Merge, tier and submit

Maintain local `CandidatePool`, not an MCP response schema:

```text
patent_id | PN/version | query_id | group | layer | language | batch | original rank/page
query_text_hash | jurisdiction/status scope version | title/abstract evidence | convergence_tier/reason | identity_remap
```

Check internal ID and complete PN. Do not silently merge publication/grant versions, divisionals, continuations or families. Multi-route hits retain every source and the lowest layer number, without fabricated fused scores.

If the pool exceeds Screening budget, first disclose complete union size and each unretrieved window and convergence input card, then apply frozen selection:

1. L1 before L2/L3.
2. Round-robin query_ids within a layer; within each route use convergence tier then original semantic order, preserving original ranks.
3. Stop at budget after deduplication and save the remainder.
4. User market/module/route priorities create a new selection version rather than overwriting the original pool.

`screen_patents_for_FTO` processes only submitted candidates. Returned counts do not prove complete recall. Retain unsubmitted, nonreturned and unscreened candidates; do not label them low risk.

### 6.1. Replacement-sufficiency gate

If Boolean or another recall route degrades, semantic pooling may continue to Screening only when all hold:

1. Input language, English and confirmed market languages have independent QuerySpecs and actual receipts. Do not duplicate the same language; record any verified index alternative.
2. Every frozen independent risk unit is covered by an executed semantic route without relationship/role drift.
3. Per-object checks establish target jurisdictions and pending/active grants; remove leaks and hold unknowns.
4. Adopted routes reach frozen windows or runtime boundaries. Identity union, provenance, ranks and unretrieved windows are traceable.
5. Disclose failed routes as `route_degraded` without claiming semantic/Boolean equivalence or complete recall from counts.

Passing means a single-route failure need not block the entire workflow. Otherwise, if continuation narrows authorized scope, let the client choose limited routes or wait.

## 7. GT and evaluation

Evaluate only with independent GT and frozen QuerySpec:

- Record Boolean/semantic queries retrieving each GT, original ranks and family-only hits.
- Report Boolean-only, semantic-only, both, union and respective reachable windows.
- Separate human GT, pipeline-generated GT and client-defined GT.
- If generation read GT titles, claims or missed-hit causes, label the round a diagnostic experiment rather than a blind test.
- Search totals, semantic similarity, Screening ranks and local sample coverage do not replace true recall.

## 8. Register extensions

Register new axes in QuerySpec: `route_id | technical hypothesis | source facts | applicability | language | default layer | maximum queries | evidence threshold | difference from existing axes`. Only axes explaining an independent technical blind spot without GT enter production plans. Case-specific temporary rewrites remain local experiments, not general rules.

Case figures, fixed row counts, interface conclusions without raw probes and special executor constraints in attachments are research background, not overrides of runtime MCP. Adopt strategies based on actual case receipts and verifiable gains.
