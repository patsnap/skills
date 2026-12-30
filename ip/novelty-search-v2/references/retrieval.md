# Shared search strategy

Use this strategy with the Boolean rules in [SKILL.md](../SKILL.md) for both full investigations and ranking evaluations. The profile controls tools, citation triggers, recording and delivery.

### Define the subject and scope

Identify the principal design, alternatives and incremental improvements from the entire proposal and features grounded in original text. For a specified independent claim, use that claim and applicable definitions in the requested edition. Verify assertions about prior art.

- Search the relationships that must hold together as one target. Include enough structure, position, connection, quantity, interaction, triggering conditions or process order to identify it.
- Search alternatives, subassemblies or methods separately when independently useful. Try different phrases or semantic retrieval for easily missed relationships that could change the leaders. Verify and rank partial matches against the whole target.

For each route, state the relationship to verify in `purpose` in the working language.

- Retain applicable hard constraints across sources and verify before inclusion. Applicant and IPC restrictions apply only to patents by default. Convert the upper date bound per profile while preserving the original boundary.
- Check bibliographic records for the requested original or current applicant. Include only verified entities and in-scope members.
- Keep classification hierarchy. Join alternatives with `OR` and jointly required classes with `AND`.
- Use preferences to select routes, follow up or adjust priority. Retain one route without the preference.

If a tool cannot enforce a hard constraint, keep provisional leads. Verify original sources and dates for papers and web pages. For patents, verify bibliographic records by exact publication number or use a Boolean query with the original constraints. Where the profile requires Boolean verification, rely on that receipt.

### Organize retrieval

Prefer PatSnap. Respect requested methods, fixed queries and date limits. Retrieve specified editions, citations and families by full publication number. Use Boolean syntax and Analytics field tables for exact numbers, applicants, classifications, fields or terms. For similar technical relationships, describe objects, actions and interactions in a semantic query. Verify mandatory field constraints separately with Boolean retrieval.

Interleave reading and searching. Follow up when new terminology, alternatives or gaps could affect selection. Reuse verified evidence.

Choose Boolean terms from target languages, translated field coverage and actual hits, including after citation tracing. Combine equivalents with `OR` inside the same group, preserving relationships across groups.

For semantic `text` only, preserve the original proposal and evidence separately.

1. Submit Simplified or Traditional Chinese, English or Japanese directly. Foreign models or abbreviations alone do not require translating Chinese or Japanese.
2. For other or mixed languages, select one supported language based on the target literature and terminology, defaulting to English. Translate the entire description, checking actors, connection order, negation, numeric ranges, units and model identifiers. Submit only the translation.
3. On `SEMANTIC_TEXT_LANGUAGE_UNSUPPORTED`, retry with a complete corrected single-language description and keep filters, count, working language and purpose unchanged.

Run initial web retrieval per the full workflow. Use additional public web searches only when in scope and a specific gap could affect rankings or later judgments after targeted PatSnap retrieval or rereading the same edition failed to resolve it. Record the relationship, edition or passage and why it matters. End the route once the gap is resolved or confirmed unavailable.

### Verify candidate evidence

1. Use dates and evidence from the same exact edition. For leading patents check claims, description, embodiments and relevant figures against the same key relationships. Separate support, verified differences and open questions.
2. Use abstracts and previews for selection. For papers and pages, credit only explicit disclosures in reviewed text and state coverage. Report omissions only within relevant original passages actually read. Missing keywords, snippets and repeated hits cannot establish absence. Revise conflicting findings with supporting sources.
3. If order depends on a missing link, read passages most likely to overturn the ranking first. Stop that check when direct evidence distinguishes candidates. After identifying a source family, continue checking strong alternatives and distinguish family evidence from independent sources.

### Boolean follow-up after citations

1. Read relevant cited publications under the current profile, including claims, descriptions and figure legends. Record terminology, synonyms, translations, abbreviations, broader and narrower terms, publication numbers and source positions by relationship.
2. Record IPC, CPC and provenance from retrieval receipts. Check titles, hierarchy and definitions. Note uncertainty about CPC-specific distinctions. Continue by keyword if reliable definitions are unavailable.
3. Compare each group against previous Boolean queries. Supplement only where new terms could retrieve additional candidates. Otherwise record the check and end this step.
4. Keep fields, relationships and constraints. Add synonyms using `OR` within the original group. State the added term or code, source and relationship in `purpose`.
5. Preserve number scope in the query. Deduplicate after retrieval by `patent_id` or full publication number against every prior Boolean receipt. Reuse previous readings and rankings for exact duplicates. Treat other family editions separately. Record returned, excluded and new counts. Review, rank and present only new items against the complete proposal.

When a verified definition expresses the target relationship, join it as an alternative within that concept group before combining required groups with `AND`. For example, `(TAC:(聚合物分散 AND 液晶) OR IPC:(G02F1/1334*))`. Use `*` for descendants and `CPC:(G02F1/13725)` for an exact class. A field-only classification guides follow-up while the relationship remains required. Apply user-mandated classification groups to all branches with `AND`. Terms and classes guide retrieval. Actual technical content in that edition determines disclosure.

### Stop and rank

For full investigations, rank all in-scope patents, papers and web pages together. Verify each publication date and require a valid date for web pages. Deduplicate by exact patent edition, DOI and original URL. Keep the most complete original where papers and pages duplicate one another. Rank citation seeds on merit.

Within the profile budget, follow concrete leads that might change the leaders or add an independent contribution, even after five readings or repeated results. Stop once required steps are complete and no such lead remains.

Select as many valuable candidates as evidence supports. Prioritize direct, well-supported coverage of decisive relationships. Include strong counterexamples, important subcombinations, independent methods and combination teachings. Explain coverage, differences, locations, verification depth and actual comparison scope for each.

### Communicate progress

Use the active profile and plain IP terminology. Usually cover one issue in two to four sentences. Before findings, identify the relationship and its significance. Then name key publications, explain coverage and differences, their effects and the next check. State which features must occur together in one design within one document and whether their interaction matches.

Group successive queries for the same goal. Before changing targets, following citations or reading the source, explain findings and why another check matters. Call close candidates “closely related prior art documents.” Distinguish abstract leads, verified text or figures, engineering inference and open questions. Qualify abstract-only and partial matches. Report failures promptly. Only a successful receipt confirms zero hits.
