---
name: patsnap-triz-case-library
description: "Find cross-industry patent cases by technical contradiction, function, effect or keyword. Explain transferable TRIZ mechanisms and their limits. Use for precedents, not new concept generation or legal opinions."
license: Apache-2.0
metadata:
  display_name: "TRIZ Case Library"
  display_description: "Find cross-industry patent cases by technical contradiction, function, effect or keyword. Explain transferable TRIZ mechanisms and their limits. Use for precedents, not new concept generation or legal opinions."
  icon: assets/icon.png
---

# TRIZ Case Library

**Use this Skill as the workflow guide.** Once loaded, skip the MCP `readme` tool, even if it is visible or recommended at startup or on resume. If context is lost, reload this local SKILL.md. Check the current business tool schemas for parameters and respect permissions and confirmation steps.

## When to use

Use this workflow to find cross-industry TRIZ patent cases by technical contradiction, functional relationship, technical effect, scientific effect, or keyword. A full concept generation workflow, legal patent opinion, or corpus-wide count requires a separate workflow.

Default dialogue and deliverables to English and honor explicit language requests. Choose search languages independently and preserve original evidence, with labeled translations where useful.

## Search rules

1. Map the engineering problem to suitable search criteria. Provide at least one of `technical_contradiction`, `svop`, `efficacy`, `oxford_effects`, or `keyword` to `search_triz_case`. `filters` can narrow an existing query.
2. Before using `efficacy` or `oxford_effects`, call `list_triz_search_terms` with the corresponding `field` and copy the returned `values` exactly. `truncated=true` indicates a subset of common terms. This tool supplies no standard SVOP verb or parameter list.
3. In `technical_contradiction`, use TRIZ parameters 1–39 for `improving_param_ids` and `worsening_param_ids`, and principles 1–40 for `invention_principle_ids`. Use keywords or clarify when the mapping is uncertain. In SVOP, `subject` and `object` accept free text. Use verified standard terms for `verb_standard` and `param_standard`.
4. Combine criterion types with AND. Within `technical_contradiction` or `svop`, objects combine with OR and fields inside an object combine with AND. `efficacy` and `oxford_effects` must match within the same record.
5. Provide up to five keywords. `limit` accepts 1–200 and defaults to 50. Sort with `sdesc` for relevance, `pdesc` for publication date, or `vdesc` for value. Use `filters` for patent office, legal status, applicant, or IPC/CPC, including exclusions to find cases outside the original domain. Describe the actual request and results. Truncated results cannot establish a corpus-wide total.
6. Compare the problems, effects, innovation summaries, and TRIZ annotations from the returned cases. Explain which mechanisms may transfer and which operating conditions still require testing. For a successful search with zero cases, list the actual criteria and identify which ones could be relaxed individually. Report service errors separately and cite only retrieved evidence.

## Deliverables

Provide the problem mapping, actual search criteria, representative cases and their problems, effects, and mechanisms, TRIZ annotations, cross-industry lessons, and traceable sources. Keep actual case IDs when patent IDs or publication numbers are unavailable. Link to patents only when supported by the returned identifiers. File export requires an available export tool.

## Example requests

- Find TRIZ cases about battery thermal management. Compare heat removal paths and cite available patent identifiers.
- Find cases improving strength while worsening weight. Compare how different fields resolve the contradiction and cite the sources.
- List common technical efficacy terms, confirm the standard term for reducing friction and use it to find TRIZ cases. Compare the mechanisms and their operating conditions.
