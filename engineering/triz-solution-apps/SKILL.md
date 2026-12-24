---
name: triz-solution-apps
description: "Analyze engineering contradictions, retrieve patent evidence and compare new TRIZ concepts."
license: Apache-2.0
metadata:
  display_name: "TRIZ Concept Generation"
  display_description: "Analyze engineering contradictions, retrieve patent evidence and compare new TRIZ concepts."
  icon: assets/icon.png
---

# TRIZ Concept Generation

**Use this Skill as the workflow guide.** Once loaded, skip the MCP `readme` tool, even if it is visible or recommended at startup or on resume. If context is lost, reload this local SKILL.md. Check the current business tool schemas for parameters and respect permissions and confirmation steps.

Share only approved, redacted material. Preserve sources and user edits. If a call fails, report the step and sanitized error, check authorization and resume from the last valid result. Never restart a billable workflow automatically.

Only the App may call `read_export_image` for an existing `image_object_key` during export. The model must not call it or pass arbitrary URLs. Label additional validation suggestions separately from returned details.

Use this service to understand a product and its technical problem, identify causes that can be addressed, develop concepts informed by patents, and expand a selected solution.

## 1. Complete workflow and tool order

`analyze_components` → user calibrates the function model → `analyze_causal_chain` → user selects up to 3 key problems → `search_solution_evidence` → `generate_concept_solutions` → user selects a solution → `generate_solution_detail`.

This is the recommended full journey from problem analysis to solution details. For a narrower request, use the independent entry points in section 3 rather than forcing every stage.

### Understand the task and boundaries

- Identify the product or system, current technical problem or improvement goal, operating conditions, performance limits, components that must remain unchanged, and approaches the user has ruled out.
- Start when the object and boundaries are sufficiently clear. Ask a short clarification only when missing information would change the product, component scope or failure boundary. Parameters that only affect ranking or later verification can remain explicitly unconfirmed.
- Separate supplied facts from working assumptions. Keep the original problem and latest objective in `user_problem`; use `context_input` for current structure, conditions, constraints and user corrections, not obsolete conclusions or the entire conversation.

### Component and function model: analyze_components

- Build and display the components, target objects and functional relations.
- In the full workflow, pause for function-model calibration. Briefly highlight the abnormal relations most relevant to the goal and ask the user whether the model represents the real product, allowing corrections.
- Continue with the latest edited or calibrated model after the user confirms. This checks product facts; it is not the key-problem selection stage. “Continue” accepts proceeding with the current working model, not proof of every assumption.

### Causes and key-problem selection: analyze_causal_chain

- Start from the original user problem or final engineering objective. When a component model is available, pass its complete user-confirmed or edited `data` as `component_analysis`, together with the latest facts and constraints.
- Display the causal chain and recommend the problems to address first, with reasons. Wait for selection before the solution stages; explicit authorization to proceed with recommendations uses those recommendations.
- Select at most 3 key problems per request. If the user asks to see all and there are more than 3, show the candidates and ask them to choose, rather than sending an oversized selection.
- Pass complete selected objects as `key_problems`, retaining real `node_id` values, problem descriptions, `problem_statement`, and the complete root-to-node `causal_path`. Do not pass IDs alone or lose global constraints and restrictions along the selected path.

### Technical evidence: search_solution_evidence

- Search for patents and transferable technical evidence for the selected problems, retaining the same `user_problem`, `key_problems`, background and constraints.
- Show the evidence actually found and its applicability boundaries. Disclose missing evidence and partial search failures; absence of evidence is not patent support.
- The full workflow may proceed from evidence to concept generation without adding another mandatory confirmation. Stop here when the user only requested evidence.

### Concept solutions: generate_concept_solutions

- Retain the confirmed problems and pass the previous result's `data.evidence` unchanged as `evidence`. Do not replace it with the entire search response or put rewritten evidence into `context_input`.
- This tool can also be called directly without a separate evidence call; it performs the necessary search. Reuse available matching evidence to avoid repeating a search.
- Present each concept's core change, principle, references and tradeoffs against user constraints. `count` is a maximum per key problem, from 1 to 5, default 5, not a guaranteed number of results.
- Preliminary scores, feasibility assessments and concept images do not establish engineering validation. Preserve evidence limitations and never invent references.
- After presenting concepts, wait for the user's selection or request for another batch. Do not automatically expand every concept.

### Selected solution details: generate_solution_detail

- When the user chooses a number, name or detail action, locate the selected object in the latest `data.solutions`. If the choice is ambiguous, ask which solution instead of guessing.
- Pass the complete object as `solution`, retaining its real identifiers, content, patent references, scores and image object keys. Where applicable, also supply the complete matching `key_problem`, preserving its causal path and the current constraints.
- Show the selected concept and the added key defect, expected effects, secondary issues, technology readiness assessments and their basis. Do not present a rewritten concept summary as a tool-generated detail result, or claim that a complete implementation design or validation conclusion has been provided.
- For a user's own proposal, call this tool directly with `solution_description`; there is no need to generate concepts first. Prefer an available structured `solution` over a text description.

## 2. Continue, correct or request another batch

- Bind “continue” and App confirmations to the pending stage and its attached latest complete context. Do not treat them as a new task or repeat completed stages that remain applicable.
- Carry factual corrections and constraints that do not change the system boundary into subsequent analysis. If the product, boundary or original goal changes, restart from the earliest affected stage and discard conclusions or evidence that no longer apply.
- Changed causal evidence calls for renewed causal analysis and key-problem selection. Changed selected problems require matching evidence and concepts, rather than unrelated prior results.
- “Another batch” or “other ideas” means calling `generate_concept_solutions` again for the current problems, optionally reusing evidence that still matches. Do not merely rename old concepts. A request to see previously hidden concepts only needs presentation of existing results.
- Do not redo component or causal analysis just to generate more ideas unless the relevant problem or constraints changed. Viewing another concept's details requires the detail tool, not regenerating concepts.
- Preserve successful results when part of a request fails and explain the affected scope. Retry only failed or invalidated work. Do not restart the whole journey for a partial failure or describe failure or an empty result as success.

## 3. Independent entry points

| User intent | Tool and stopping point |
| --- | --- |
| Components or function relations only | `analyze_components`; stop after presenting the model |
| Causes or root-cause investigation only | Directly `analyze_causal_chain`; an existing component model is optional, not a prerequisite; stop after causes and key problems |
| Patents or technical evidence only | Directly `search_solution_evidence`; do not automatically generate concepts |
| New technical solutions directly | Directly `generate_concept_solutions`; do not force prior analysis when causal investigation was not requested and there are no selected problems |
| Both causes and solutions | Analyze causes and confirm key problems before evidence and concepts; reuse already confirmed problems when available |
| Expand an existing idea | Directly `generate_solution_detail` with the selected concept or the user's description |

## 4. User-facing interaction

Explain the results, reasons for recommendations and choices that need confirmation. Only report a stage as complete after its tool returns. File export is optional.

- Omit endpoints, call sequences, internal fields and retry counts unless the user asks for technical details. Explain limitations in plain language. Identify solutions with missing scores and exclude placeholder zeros from rankings.
- Skip images already shown in an App card. Otherwise, embed the solution diagram below each concept using Markdown. If the host cannot embed images, use a link labeled “View solution image”.
- For the image or link, use the first complete signed URL from the corresponding solution’s `data.solutions[].image_urls` or the detail’s `data.image_urls`. Preserve all parameters and percent encoding. Never display a bare URL or wrap the image or link in backticks or a code block.
- If the URL is missing or you cannot preserve it exactly, present the solution as text without regenerating the image or reconstructing the link.
- When calling `generate_solution_detail` with an existing solution, pass the complete object as `solution`. Keep `image_object_keys` and omit temporary image links.

## Example requests

- Analyze the causal chain of hair entanglement in a robot vacuum brush, separating surface wrapping from shaft-end ingress, and recommend priority problems. Maintain cleaning performance without increasing cleaning frequency. Use component relationships and causal analysis to identify the key issue. Retrieve evidence, compare concepts and detail the best fit including expected effects and secondary problems.
- Build a component and functional relationship model for a battery pack with slow warm-up and uneven temperature in cold conditions, including cells, cooling plate, coolant and heater. Balance heating speed, temperature uniformity and energy use. Use component relationships and causal analysis to identify the key issue. Retrieve evidence, compare concepts and detail the best fit including expected effects and secondary problems.
- Analyze warpage in thin sections of an injection-molded housing with uneven wall thickness and constrained cooling-channel placement. Identify causal relationships and key problems. Keep the existing mounting interfaces. Use component relationships and causal analysis to identify the key issue. Retrieve evidence, compare concepts and detail the best fit including expected effects and secondary problems.
