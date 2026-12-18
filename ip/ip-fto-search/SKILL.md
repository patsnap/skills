---
name: ip-fto-search
description: "Use for freedom-to-operate research on a confirmed product and its target countries. Screen candidate patents, let the user choose which ones go into claim analysis, build claim charts, and produce a risk report with sources and coverage gaps. Does not guarantee non-infringement."
metadata:
  version: "2.0.1"
---

# FTO Search

Run a source-traceable FTO workflow for one frozen product/configuration and confirmed activities, countries and assessment date. This Skill coordinates retrieval, Screening, client selection, Claim Charts and reporting; it does not guarantee clearance or replace professional legal review.

## Runtime and evidence boundary

The runtime Patsnap MCP definitions are the sole source for tool names, inputs, outputs, enums, limits, pagination and response structure. Use only fields declared at runtime. This Skill defines business order, evidence gates and stopping rules, not MCP schemas.

Use the Patsnap connection chosen by the user, otherwise the plugin-configured connection. Find tools by the short names below and call the full identifier exposed by the host. If more than one connection matches and provenance is ambiguous, ask the user to choose. If a required tool is absent or incompatible, name the missing capability and stop only dependent work.

| Stage | Tool | Business purpose |
|---|---|---|
| Features | `extract_technical_features` | Extract traceable solution features |
| Expansion | `expand_patent_search_terms` | Expand Chinese/English search expressions |
| Boolean | `build_patent_boolean_query` | Build an opaque executable Boolean reference from reviewed intent |
| Retrieval | `search_patent` | Execute supported Boolean, semantic, keyword and scoped routes |
| Full text | `fetch_patent` | Obtain identity, bibliography, claims and descriptions |
| Lifecycle | `fetch_patent_lifecycle` | Verify current rights, events and claim-version basis |
| Screening | `screen_patents_for_FTO` | Rank/filter candidates for possible claim coverage |
| Claim Chart | `build_claim_chart` | Compare adopted claims with frozen product facts |

Before first use and after protocol changes, read [Tool usage](references/tool-usage.md). Save complete requests, connection/tool provenance, input versions and raw receipts. Tool success, business completion and evidence sufficiency are separate.

Local scripts are optional standard-library validators, never MCP substitutes or required runtime dependencies. They must not call the network or MCP. If scripts cannot run, perform the same identity, set, hash/version, batch and completeness reconciliation manually and record that manual route.

## Scope and entry

Default path:

`scope card → feature/keyword handoff → Boolean + semantic recall → scoped candidate union → Screening → client chooses CC scope and evidence depth → lifecycle/text gate → Claim Chart → HTML preview → confirmed final format`

Read [Input and entry points](references/input.md) and [Customer prompts](references/customer-prompts.md). Accept a technical solution, executable query, client patent-number list, specified-patent comparison, existing CC or existing report. Preserve supplied rows, order and versions. A report review does not authorize a new search; a specified-patent comparison may bypass Screening only after identity/full-text verification and must say Screening was not run.

Before formal retrieval, show one plain-language scope card:

- one product/configuration and sourced facts;
- manufacturing, import, sales and use activities with countries;
- search authorities, assessment date and evidence cutoff;
- input, output and search languages;
- existing assets, unresolved matters and intended deliverable.

Reuse answered facts. Ask one combined question only for unresolved choices that change jurisdiction, rights scope or downstream work. “Europe,” EU, EPC, EP documents, unitary effect and national rights are not interchangeable. Language or user location never defaults geography to CN. Unconfirmed geography permits labeled technical exploration only, not formal jurisdiction pooling, Screening or CC.

Verify referenced attachments are readable and cite page/figure/text locations. A filename, summary or path is not proof of reading. Missing or undecodable material blocks only dependent facts/routes.

After scope confirmation, let the user choose continuous execution or stage-by-stage confirmation. Continuous execution pauses at the mandatory gates below, material scope/product changes and consequential gaps. Stage-by-stage mode additionally confirms each major stage. Apply [Plain language](references/plain-language.md) to every client-facing question, status, table and conclusion.

## Mandatory gates

1. **Scope gate:** freeze product/configuration, activities, jurisdictions, assessment date and languages before formal retrieval.
2. **Feature/term readiness:** every retrieval-changing source fact is tool-covered, source-corrected with a location, or unresolved with dependent routes blocked.
3. **Formal-pool gate:** only identity-verified objects from routes with verified scope/status behavior enter formal Screening.
4. **Screening handshake:** record protocol checked, request accepted, server mode evidence and object-processing reconciliation separately.
5. **Client strategy gate:** after the complete lightweight Screening catalogue, obtain both (a) all/subset candidates for CC and (b) claims-only/full-description evidence depth. Never default to all, top-N, silence or timeout.
6. **Lifecycle/text gate:** every selected object needs target-jurisdiction/date lifecycle evidence and the adopted claim text/version before CC.
7. **Strong-evidence gate:** complete claim originals, translations, dependencies, product evidence, interpretation conditions and unknowns must reconcile before adopting conclusions.
8. **Delivery gate:** issue a self-contained HTML content preview first; final format follows explicit client confirmation.

## Evidence invariants

- Version the solution, scope, query plan, candidate window, Screening catalogue and selection. Downstream work uses frozen versions.
- Keep product facts, tool output, local correction, patent evidence and local interpretation distinct.
- Default FTO candidates are pending applications and potentially active grants at the assessment date. Search filters reduce noise but never replace lifecycle review.
- Separate language from geography. Execute Boolean, semantic and keyword routes according to their meanings; union identities without score fusion.
- Establish retrieval units and logic before queries: OR synonyms within one concept, AND distinct necessary concepts within a unit, normally OR independent risk directions. Do not AND every product feature.
- Preserve complete receipts before deriving counts. A truncated chat display is not a complete response. Use a saved/immutable full receipt; otherwise mark `receipt_incomplete`, record the visible boundary and do not infer unseen identities or totals.
- Count database hits, retrieved/verified objects, submitted objects, explicitly processed objects, Screening returns, selected objects and completed CCs separately.
- Batch success does not prove every input was processed. Nonreturned, unresolved, failed, unknown-status, unselected or window-external objects are not low risk.
- Never silently merge application/grant versions, national rights, divisionals, continuations or families. Verify mappings row by row.
- Screening order is a receipt-specific priority, not a stable legal-risk ranking. Tool labels, scores and summaries are not final legal opinions.
- Failure is not zero results. Preserve successful independent work and stop affected dependencies.

## Workflow

### 0. Freeze source facts

For difficult material, organize use/object, components/relationships, operation/conditions, problem/effect, configurations and unknowns. Preserve originals and locations; image interpretation is not verbatim evidence. Create a case ID for local audit only.

### 1–3. Features, terms and market languages

Follow [Feature and keyword handoff](references/feature-keyword-handoff.md).

Freeze source facts before extraction. Reconcile the actual feature receipt item by item as `tool_covered`, `source_corrected` or `unresolved`. A success flag, feature count or summary-only receipt does not establish coverage. Preserve raw output; never rename a local source correction as tool output.

Transfer actual features to expansion only through a lossless runtime-supported form. If open objects accept a minimal text field, use `element_description` one-to-one with original order and evidence; do not guess `description` or invent types, levels, scores or classifications. Stop when no lossless handoff exists.

Nonempty terms can still omit an exact compound, relationship, sequence, condition or role. Audit decisive semantic slots for every element. Missing optional types/levels or an undefined numeric zero are “not provided,” not failure or weighting evidence. Preserve raw expansion and separately label source-supported corrections.

Localize only for confirmed markets, recording source term, translation, back-translation, role and review state. Translation does not create product facts or authorize geography.

### 4. Build and execute retrieval

Read [Query construction](references/query-construction.md) and [Semantic retrieval](references/semantic-retrieval.md). Freeze independent retrieval units, languages and route purposes. Boolean intent contains concepts, fields, logic and classifications, not jurisdiction/status/date syntax. Pass opaque builder references unchanged.

Apply confirmed structured geography/date/status only where the runtime route supports it. Exclusive or filter-ignored Boolean is unrestricted technical diagnosis outside the formal pool. Never edit an opaque reference to add filters.

For every page verify actual identity, jurisdiction and legal status; requested filters alone prove nothing. Record requested statuses, raw count, eligible count, scope/status leaks and unknowns. Leaks do not consume the frozen eligible window. Continue within the planned/runtime boundary; disclose unretrieved windows. An all-leak nonempty page degrades that route instead of triggering blind paging.

Run semantic QuerySpecs independently from frozen product facts, feature/term receipts and documented public-patent probes—never GT, missed titles, target PNs or client conclusions. Union with Boolean by identity only.

Keyword convergence may reprioritize only an already frozen semantic pool. If runtime cannot constrain the exact PN/ID pool, tier locally from traceable text. Missing words do not delete a candidate. Show actual semantic sentences, relationship phrases, scope, pool count/version, method and retained remainder. New whole-database mixed search is a separate recall route.

Routes may degrade independently. Continue without a failed Boolean/other route only when the replacement-sufficiency gate in [Semantic retrieval](references/semantic-retrieval.md) passes; otherwise ask whether to accept limited scope or wait. Read [Query iteration](references/query-iteration.md) only when optimization is requested.

### 5. Prefilter and candidate window

Follow [Scope, Screening and selection](references/screening-selection.md). Apply pending/active status by default and only client-confirmed hard restrictions. Assignee/classification/authority/date priorities do not silently delete the remainder. Unknown metadata remains unknown.

Freeze planned window, actually retrieved eligible objects, submitted objects and unretrieved remainder separately. Sharding must use supported, auditable and coverage-preserving boundaries. Overlaps require identity deduplication with provenance.

For client PN lists, build an exact OR from original numbers, execute it, verify actual identities and disclose blanks, malformed rows, duplicates, mappings, unresolved and out-of-input results. Do not expand or silently substitute family members.

### 6. FTO Screening

Call `screen_patents_for_FTO` only with retrieved, identity-verified, status-gate-passing candidates and the frozen solution. Do not substitute search rank, local relevance, another similarly named service or fabricated input fields.

Record `protocol_checked → request_accepted → mode_acknowledged → processing_reconciled`. Requested Pro with no server `effective_mode` or equivalent is `pro_requested_unverified`, never Pro confirmed. A mismatch blocks dependent work.

Reconcile submitted, explicitly processed, returned, unresolved, nonreturned, out-of-input and remapped objects. Candidate-only receipts do not prove processing for absent inputs. Verify changed PNs by same-application or explicit relationship evidence, not title/family proximity. After at most one same-input compensating subbatch, preserve remaining gaps as processing status not obtained.

Do not repeat production requests to accumulate candidates or choose favorable ranks. On installation/protocol/binding changes or suspected ranking faults, use the controlled [Screening acceptance](references/screening-acceptance.md); it tests only that frozen list, not production recall or legal risk.

### 6.5. Client selection

Freeze a lightweight catalogue containing every returned candidate’s stable ID, PN, title, assignee, jurisdiction/status, original order/group, brief selection reason and receipt completeness. Keep unresolved/nonreturned inputs outside the candidate list but in reconciliation. Unselected means “not included in this CC,” not no risk.

Obtain both client choices: all/subset and `claims`/`fulltext`. Then verify selected objects through lifecycle and adopted-text receipts. Inactive rights move to evidenced exclusions; unknown status, national effect or current text blocks CC. Do not silently replace an object with an active family member.

`scripts/select_cc.py` may prepare/confirm/validate local records with Python standard library only. It does not authenticate a human, read MCP, prove server processing, market coverage, evidence authenticity or legal conclusions. If unavailable, manually reproduce its catalogue-set, version/hash, user-choice, lifecycle, evidence-mode and batch checks. Details and record formats are in [Scope, Screening and selection](references/screening-selection.md).

### 7. Claim Chart

Call `build_claim_chart` only for the frozen selected list that passed lifecycle/text gates, in stable local batches. Save and reconcile every object/error. Full-description mode first follows [Full-text review](references/fulltext-review.md).

Apply [Strong-evidence Claim Charts](references/claim-chart.md): adopted complete claim original before decomposition/translation; lossless row reconstruction; dependencies and alternative branches; complete translations with provenance; product facts and counterevidence; description/prosecution support where material; interpretation and equivalence conditions; unknowns and local opinions.

Keep official output and local review separate. Unsupported `IMPLIED`, `HYPERNYM`, functional/equivalence reasoning, unknown product facts or label–row–conclusion conflicts suspend the affected conclusion. No score, risk flag, `include_in_report` or summary cures missing evidence.

### 8. Preview and delivery

Use [Report template](assets/report-template.md), [HTML preview](assets/html-report-preview.html) and [Report format](references/report-format.md). The preview must state scope, facts, routes/queries, actual windows, count reconciliation, Screening mode/completeness, selected/unselected/pending objects, lifecycle/text basis, itemwise CCs, conditional conclusions and gaps.

Create patent links only from verified URLs actually returned by tools/evidence; never synthesize URLs from PNs. Label the HTML as a preview and ask for content confirmation plus HTML, Word, PDF, Markdown or an explicit combination. Format-only changes do not rerun tools; factual/scope/query/selection/evidence changes invalidate affected nodes.

Identify unsearched, unretrieved, nonreturned, unselected, CC-failed and evidence-pending objects. Completed CCs do not establish worldwide or product clearance.

## Recovery

- Retry harmless reads once. Before resubmitting unknown Screening/CC work, inspect saved receipts.
- If optional full-text relationships fail and are unnecessary, preserve the failure and retry basic text once; never call the failed response empty full text. Necessary relationship evidence remains a gap.
- Reuse identical completed nodes. Product, scope, query or candidate-version changes redo only affected downstream nodes.
- Mark every stage complete, reused, not run, awaiting user choice, degraded or blocked, with the evidence location and effect.
