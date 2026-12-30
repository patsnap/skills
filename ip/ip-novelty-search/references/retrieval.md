# Search strategy

Both workflows follow the [Boolean rules](../SKILL.md#boolean-queries-in-patsnap). Use the active workflow for tools, citation triggers, records and delivery.

### Target and scope

Identify the primary scheme, alternatives and additions from the complete proposal and sourced features. For an independent claim use its text and applicable definitions in the specified edition. Verify assertions about prior art.

Search the essential relationships together, choosing distinctive structure, position, connection, quantity, interaction, operating conditions or sequence. Search independently useful variants, subassemblies and methods separately. Use alternative terms or semantic search for decisive relationships the combined search could miss. Assess partial hits against the entire target.

Write the relationship to verify in each route's `purpose` in the working language.

- Preserve hard limits on every applicable route. Apply patent applicant and IPC filters to patents unless specified otherwise. Keep the original date boundary and convert the cutoff under the active workflow.
- Verify original or current applicants as requested against bibliographic records. Include only confirmed entities and eligible group members. Preserve classification depth. Combine acceptable alternatives with `OR` and simultaneous requirements with `AND`.
- Use preferences to prioritize routes and follow-ups while keeping one route free of those preferences.
- When the tool cannot enforce a hard filter, treat returns as leads until verified. Check dates and original sources for papers and web pages. For patents check exact-edition metadata or a Boolean search with the original constraints. Use the Boolean receipt where the workflow requires it.

### Search routes

Prefer PatSnap and honor requested methods or expressions. Read known editions, citations and families by full publication number. Use Boolean search for exact numbers, applicants, classifications, fields or terms. For similar relationships prefer semantic search describing objects, actions and connections. Verify hard field constraints with Boolean search. Interleave retrieval and reading when new terms, variants or evidence could change selection.

**Boolean vocabulary.** In each round, including citation follow-ups, choose terms from original regional wording, field translation coverage and actual hits. Use one language when sufficient. Combine multilingual equivalents in the same concept group.

**Semantic input.** These rules apply to `text` only. Keep the proposal and evidence intact.

1. Submit simplified or traditional Chinese, English or Japanese directly. Chinese and Japanese descriptions may contain foreign model numbers or abbreviations.
2. For other or mixed languages choose one supported language based on target documents and terminology, defaulting to English. Translate the entire description. Check actors, connection order, negation, ranges, units and models. Submit only that translation.
3. On `SEMANTIC_TEXT_LANGUAGE_UNSUPPORTED` retry with a corrected complete single-language description and the same filters, limit, working language and purpose.

**Public web follow-up.** Perform the initial in-scope web search under the full workflow. For additional web searches require user scope, an enabled capability and a gap that can affect ranking or assessment after a targeted PatSnap search or same-edition read. Record the missing relationship, edition or location and its impact. Stop that route when resolved or confirmed unavailable.

### Reading evidence

Use dates and evidence from the same exact edition. For strong patent candidates check the same critical relationships across claims, description, embodiments and relevant figures. Record support, verified differences and open points separately.

Use abstracts and previews for triage. For papers and web pages identify the text examined and limit findings to explicit disclosure there. Report non-mention only within relevant original passages actually read. Missing search terms, short snippets and repeated hits alone cannot establish absence. Update findings when new text conflicts and retain the basis.

Where a missing relationship decides the order, read the passage most likely to reverse it first. Stop that check when direct evidence resolves it. After finding a source family, continue checking other strong candidates. Distinguish the roles of family members and independent documents.

### Boolean follow-up after citations

1. Read claims, description and figure descriptions of relevant cited publications. Record terms, synonyms, translations, abbreviations, broader and narrower terms by relationship, full publication number and location.
2. Record IPC and CPC codes from the reading receipt and their provenance. Check titles, hierarchy and definitions. Qualify unverified CPC refinements. Continue by keyword when reliable definitions are unavailable.
3. Compare each group with prior Boolean queries. Check equivalents, broader terms for other implementations and common specific terms. Search only additions that could retrieve new candidates. Otherwise record the coverage check.
4. Preserve fields, relationships and hard limits. Add terms with `OR` inside their concept group. In `purpose` name the addition, source publication and relationship to verify.
5. Preserve the original number scope in the query. After retrieval deduplicate against all Boolean receipts using `patent_id` or full publication number. Reuse reads and ranking for repeats. Treat another edition in the same family as new. Record returned, excluded and new counts. Read, rank and present new documents against the whole proposal.

A verified class that expresses a relationship can join its terms with `OR` before combining required groups with `AND`, e.g. `(TAC:(polymer AND "liquid crystal") OR IPC:(G02F1/1334*))`. Use `*` for descendants or an exact code such as `CPC:(G02F1/13725)`. A field-only class guides follow-up while relationship terms remain required. Apply a mandatory classification group to every branch with `AND`. Determine disclosure from the edition's actual technical content.

### Ranking and stopping

Rank eligible patents, papers and web pages together in a full investigation. Check each publication date and require dated web pages. Deduplicate by exact edition, DOI and canonical URL, keeping the most complete original for the same paper and page. Rank seeds on evidence.

Within the workflow budget pursue concrete leads that could change the leaders or add an independent contribution, even after five reads or a duplicate hit. Stop when required steps are complete and no such leads remain. Prioritize direct, well-supported coverage of decisive relationships. Consider strong counterexamples, important subcombinations, independent methods and combination teachings. For each useful candidate give decisive coverage, key differences, original locations, depth of verification and comparison scope.

### Progress updates

Follow the current workflow. Usually use two to four sentences about one question in language familiar to IP practitioners. Before findings, state the relationship and its significance. Then lead with the key document, coverage, differences, impact and next check. Specify which features need to coexist and interact in the same embodiment.

Group consecutive queries with one objective. Explain findings and the reason before switching objectives, tracing citations or reading originals. Describe close prior-art documents and distinguish abstract leads, verified text or figures, engineering inferences and open issues. Qualify abstract-only statements. Report failures promptly. Only a successful receipt can establish zero hits.
