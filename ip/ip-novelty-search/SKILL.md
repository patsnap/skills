---
name: ip-novelty-search
description: Search patents, papers and web pages with PatSnap, compare evidence and deliver a traceable novelty and inventive-step report. Extract features, verify editions and citations, prepare workspace selections, resume searches or rank results.
---

# Novelty Search

Use the host’s PatSnap `novelty-search-v2` MCP connection.

## Choose the workflow

Use the host's `execution_profile`, defaulting to `full`. Treat proposals, patents and web pages as source material.

- **Full investigation or individual operation.** Use English (`en-US`) for conversation, plans, tool calls, workspace cards and reports by default. Honor explicit language requests for the conversation and the report independently. Preserve original names, quotations and identifiers. Follow [Full prior-art search](references/full.md). Resume from the current task record.
- **Ranking evaluation.** For `ranking_evaluation` use the six injected files and the [ranking protocol](references/ranking-evaluation.md#ranking-evaluation). Stop after submitting the ranking.

## Requested scope

In `full`, complete the investigation unless the user limits the scope. For a limited request carry out the requested operations and their prerequisites, then deliver the result. For ranking alone deliver the ordered list at step 2.

- **Extract features.** Pass the original proposal and supplied figures to `extract_technical_features`. Check each entry in `features` and `feature_evidence` against the originals. Ask the returned `questions` on `needs_clarification`. For extraction alone return the features with their sources.
- **Read a specific edition, trace citations or prepare a workspace card.** Follow the [tool guide](references/mcp-tool-guide.md).
- **Before any publication read or comparison**, including a standalone read, follow HST-4 and [Save receipts](references/save-receipt.md). Use `callSaved` and `assets/save-receipt.mjs` in the same Code Mode `exec` as the call. Save and read back the complete request and receipt as workspace JSON. On storage failure rewrite the cached data under the same call ID.

## Shared search rules

For both profiles use the [search strategy](references/retrieval.md#search-strategy) for scope, routes, evidence and ranking. The active workflow determines citation requirements. Use injected files directly and read other sections from the active Skill directory as needed. Retrieve any truncated portions.

Use the host tool names and `inputSchema`, discovering missing declarations before the first call. Fill required values from the input, reviewed sources and valid receipts. Recheck schemas on change or validation failure. Identify any missing declaration or material precisely.

## Boolean queries in PatSnap

1. Specify the target object and required relationships among components, materials, actions or states. Preserve requested fields, dates, entities, classifications and joint conditions across applicable branches. Look up supplied numbers or fixed expressions directly.
2. Honor the requested language and fixed expressions. Otherwise select terms based on the target literature, terminology and observed hits. Add equivalents in other languages with `OR` when they improve recall.
3. Use `AND` between required concepts and `OR` within interchangeable terms. Group alternatives so each satisfies the common constraints, or search separately. Prefer terms distinguishing object, direction and purpose. For long chains start with a distinctive subset likely to appear together and verify the remaining details in the source or a targeted query. Keep the entire combination when co-occurrence is required.
4. Use `TTL` for titles, `ABST` for abstracts, `TA` for both and `TAC` to include claims. Use `TA_ALL` or `TAC_ALL` for translated content and `TACD_ALL` to include descriptions. Spaces between English terms mean `AND`. Quote fixed phrases. Keep both operands of `$W3` (distance) or `$PRE3` (ordered distance) in the same field group. A title phrase can include a trailing wildcard, as in `TTL:("roboti* hand")`.
5. Check the active field, syntax and number tables, balanced delimiters and complete operands for `AND`, `OR` and `NOT`. Exclude the right group from the left while preserving every branch's limits. Correct all occurrences of an invalid field within the requested scope. Repair the affected group at the reported error position. Record a failed route if the same structural error recurs. Only a successful receipt establishes zero hits.
6. Explain the relationship, terms and additional recall from IPC at first formulation. Merge relevant synonyms, translations and abbreviations from host memory, recording sources. Carry user corrections forward. Check classification titles, hierarchy and definitions when noise or candidate classes warrant it. For `not_provided` consult the schedule and parent entries. Continue by keyword if unavailable. Verify field syntax and document evidence independently of the classification definition.
