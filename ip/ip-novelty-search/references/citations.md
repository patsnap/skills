# Citation search in a full investigation

Use the [shared search strategy](retrieval.md#search-strategy) for all routes. For a full search, rank all eligible sources together. Check publication dates for every source against the same cutoff. Exclude undated web pages. Deduplicate papers and pages by DOI or canonical URL and keep the most complete original. Patent citation seeds carry no guaranteed rank.

When patents are in scope, perform at least one citation search after the first Boolean or semantic patent search and before completing step 2. For other scopes record that patent citations are outside scope and finish ranking without this step. This step is separate from the HST-1 follow-up budget.

1. Select up to five date-eligible patent publications by decisive coverage, taking all if fewer. Add numbered background publications from the proposal. Apply [version checks](publication-versions.md) to each proposed seed, including individual family editions.
2. Call `get_patent_citations` with the verified full `publication_numbers` and `include_source_family=false`. Check execution and correct mismatches under [citations and replacements](publication-versions.md#citations-and-replacements).
3. Read relevant citations with `get_patent_details`. Apply [shared Boolean follow-up and deduplication](retrieval.md#boolean-follow-up-after-citations). Record seeds and returned, duplicate and new counts in Appendix A. Update rankings when new evidence changes selection.

A successful zero return counts. Skip only in one of these cases and record the reason in the task and Appendix A.

- Neither a close candidate nor a resolvable background number is available.
- Tracing the proposal’s description to the source and receipts still yields no complete publication number.
- The same request fails twice.
