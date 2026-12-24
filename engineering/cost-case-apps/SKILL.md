---
name: cost-case-apps
description: "Find existing cost reduction cases by function, component or current design. Compare structures, materials and processes before and after. Use for precedents, not new concept generation or verified cost estimates."
license: Apache-2.0
metadata:
  display_name: "R&D Cost-Reduction Case Library"
  display_description: "Find existing cost reduction cases by function, component or current design. Compare structures, materials and processes before and after. Use for precedents, not new concept generation or verified cost estimates."
  icon: assets/icon.png
---

# R&D Cost-Reduction Case Library

**Use this Skill as the workflow guide.** Once loaded, skip the MCP `readme` tool, even if it is visible or recommended at startup or on resume. If context is lost, reload this local SKILL.md. Check the current business tool schemas for parameters and respect permissions and confirmation steps.

## When to use

Use this workflow to find, compare, or display existing cost reduction cases, including designs filtered by industry, product, or method. Route new concepts, BOM standardization, and common cost estimates to the product cost reduction workflow.

Default dialogue and deliverables to English. Honor explicit language requests and preserve original evidence, with labeled translations where useful. Choose search terms independently of the delivery language.

## Search and display

1. Retain known functions, components, structures, materials, and processes. Define the search objective and leave unknown attributes unspecified.
2. Supply `query` and `embedding_field` to `search_cost_cases`. Use `function_only_vector` with a component-free query to search by function alone, `part_function_vector` for a component and its function, and `before_state_vector` for existing structure, materials, manufacturing, or fastening. `topk` defaults to 10 and accepts 1–100.
3. Follow the runtime `filters` schema. Entries combine with AND and values within `terms.values` with OR. Industry and product category use tokenized matching, while IDs and `applied_method_tag` use exact matching. Use the method values returned by the service, such as `MATERIAL_SELECTION` and `SUBTRACTION`. Avoid unsupported nested filters.
4. Run comparison searches as needed. Use complete cases to compare changes before and after optimization, similarities to the current goal, and limits. `total` counts the cases returned in the call. The tool provides no corpus-wide hit count or pagination. `score` measures relevance. Engineering feasibility, savings, and patent value require separate assessments.
5. Send only retrieved `cost_case_id` values to `render_cost_cases(case_ids, language)`, deduplicated in the selected order. This tool displays existing results without rerunning vector search. If no cases fit, pass an empty list or report that outcome. `score=null` is expected in display results.
6. Use `language=en` for English and `language=cn` for Chinese. The field controls display language and leaves the query and retrieval scope intact. Report `partial`, `warnings`, missing details, and unsuccessful patent lookups. Distinguish service errors from successful searches that return zero cases.

## Deliverables

Give the actual search criteria, selected cases, before-and-after comparisons of structure, materials and processes, transferable ideas, applicability limits, and sources. Include the rendered cases. Flag unconfirmed materials and manufacturing conditions. File export requires an available export tool.

## Example requests

- Find cost-reduction cases for a compressor base plate while retaining load support and vibration isolation, then display the selected cases. Compare the original and revised structures and their operating constraints.
- Find cost-reduction cases that reduce screw count and assembly steps in an electrical enclosure, focusing on DFA or fastening-process changes. Show the matching cases and identify the steps eliminated.
- Find fan-bracket cases that simplify the design through part consolidation. Filter for subtraction methods and compare applicability conditions. Display the filtered results with sources.
