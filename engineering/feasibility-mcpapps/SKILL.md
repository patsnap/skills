---
name: feasibility-mcpapps
description: "Check a proposed design against targets, generate a feasibility report and propose improvements."
license: Apache-2.0
metadata:
  display_name: "Engineering Feasibility"
  display_description: "Check a proposed design against targets, generate a feasibility report and propose improvements."
  icon: assets/icon.png
---

# Engineering Feasibility

**Use this Skill as the workflow guide.** Once loaded, skip the MCP `readme` tool, even if it is visible or recommended at startup or on resume. If context is lost, reload this local SKILL.md. Check the current business tool schemas for parameters and respect permissions and confirmation steps.

Share only approved, redacted material. Preserve sources and user edits. If a call fails, report the step and sanitized error, check authorization and resume from the last valid result. Never restart a billable workflow automatically.

Remove confidential details before external searches. Omit `domain_filters` unless verified field definitions are available. For a Boolean search, set `search_strategy=["boolean"]`. The reference expression is for display only.

Use this service to judge whether an engineering proposal can meet its targets and explain the evidence, key issues and next validation steps. For a complete task, prepare the proposal, establish and display the assessment basis, decompose the questions, retrieve evidence where needed, assess feasibility, check basis and evidence handoff, and generate a report. For an assessment-only request, deliver after the assessment and handoff check without automatically generating a report. Generate an optimized proposal afterward when requested.

The guide is selected at server creation: Chinese in CN deployments and English elsewhere. For business tools, infer the optional `language` from the current user request: `cn`, `en`, `jp`, or `tw`; omit it when uncertain. The language of cited material does not change the user's interaction language.

## 1. Prepare the proposal and select the requested task

Accept a natural-language proposal; the user need not prepare API parameters. Extract the system and operating principle together with the targets, comparison baseline, conditions, constraints, parameters and supplied material needed for the assessment basis below. When targets or conditions are missing, actively establish conventional engineering screening criteria suitable for the proposal. Retain unknown user-specific data without treating missing data as an absence of decision criteria.

- Separate user facts, targets, analysis assumptions and unknowns. Do not substitute another product's resistance, heat capacity or load for missing user-specific measurements.
- The calling agent reads accessible attachments and retains page, paragraph or table locations. This service has no general file-upload or document-parsing tool; never invent access or extracted content.
- Ask one essential question if missing information would change the technical route or assessment boundary. Carry other gaps into the analysis rather than requiring a complete form before starting.
- Reuse existing decomposition, evidence, assessment and reports for the same proposal, targets and boundaries. If these change, repeat only the affected stages and do not mix versions.

| User request | Execution |
| --- | --- |
| Decompose a problem or identify checks | Use `decompose_engineering_problem` and deliver the decomposition |
| Show keywords or a search plan only | Deliver questions, keywords, searches and planned counts; use clearly labeled draft questions unless actual decomposition was authorized, and do not run later tools |
| Assess whether a proposal can work | Use `assess_solution_feasibility`, with decomposition and evidence where needed; do not automatically generate a full report |
| Produce a complete feasibility report | Decompose, retrieve evidence as needed, assess, then use `generate_feasibility_report` |
| Optimize an existing proposal | Reuse its matching report; if only the proposal exists, assess it and generate its report before `generate_optimized_solution` |
| Local desktop calculation with MCP explicitly excluded | Deliver the calculation, boundary and gaps directly |

## 2. Establish and display the assessment basis

For a feasibility judgment, full report or optimization task, establish and independently display the assessment basis before decomposition or direct assessment. Use a concise table or short paragraphs. This is a caller-side step, not an additional mandatory MCP call or a confirmation gate. For decomposition-only or search-plan-only requests, retain relevant targets and boundaries without expanding the task into a full assessment.

| Basis element | Required content |
| --- | --- |
| Proposal and targets | Preserve the user's proposal version, metrics and units; when metrics are missing, derive checkable functional and performance screening criteria from the proposal's purpose |
| Original design and comparison baseline | Prefer the user's existing structure or strategy; otherwise propose a suitable conventional design or reference case under equivalent conditions, label it as model-proposed and do not invent achieved improvement percentages |
| System boundary and interfaces | Derive included/excluded components, interfaces and energy, material or signal inputs/outputs from the proposal's causal path; label inferred boundaries separately |
| Operating conditions | Prefer user conditions; otherwise propose representative and adverse conditions or ranges based on applicable sources or domain knowledge, explain the choice and label them as model-proposed screening conditions |
| Constraints | Preserve user constraints and establish applicable physical, normal-function and failure-response boundaries; retain unknown component limits for verification |
| Parameters and decision criteria | Give conservation, capacity, transfer or control relationships and calculable acceptance conditions; separate facts, derivations, screening assumptions and missing measurements rather than merely listing gaps |

The comparison baseline is the reference design; the assessment basis is the complete set of conditions above. Do not conflate them. When numerical targets are missing, actively provide engineering screening criteria sufficient to proceed rather than waiting for the user to complete a form. Preserve explicit user requirements while using verified applicable standards or component limits, reproducible physical relationships, published typical ranges or clearly labeled engineering assumptions. Verify formal standard identifiers, clauses and limits before citing them; model-proposed criteria are not regulations, mandatory industry standards or user commitments.

At minimum, explain whether the intended function and transfer path can work, supply/demand/losses can close, improvement provides a net benefit under equivalent conditions, and normal functions and failure responses can be maintained. Select the applicable checks for this proposal and give the quantity, comparator and acceptance relationship; explain inapplicable items. When numbers are needed without direct evidence, use reasoned ranges or assumed values for sensitivity checks and label their basis and scope as model-proposed engineering screening assumptions. Do not impose one percentage across domains or present another product's values as project measurements. Retain genuinely unassignable quantities for measurement while still giving parameterized acceptance conditions. Distinguish passing model screening from meeting user-confirmed requirements.

For example, if a waste-heat recovery proposal has no numerical savings target, model-proposed screening criteria can require lower combined PTC, existing heat-pump and pump electricity than a clearly labeled reference design under the same initial state, environment/load, heating targets and evaluation period. Recovered heat must not exceed extractable heat or exchanger capability, pump operating points must meet circuit resistance, battery and drive temperatures must remain within component limits, and electric heating must stop without coolant flow. Retain unknown temperature limits, pump curves and waste-heat profiles for measurement without omitting these criteria. This example does not impose universal temperature, savings or functional thresholds on other proposals.

Seek essential clarification only when reasonable assumptions cannot support a bounded judgment and the gap would change the route, baseline or safety conclusion. Otherwise proceed with the labeled model-proposed screening basis and state the required later validation.

Retain this basis in the caller's records and use the same proposal scope throughout decomposition, retrieval, assessment, reporting and optimization. If the user changes targets or boundaries, record the change and repeat affected stages without mixing earlier results. A `baseline_validity` verification question is not the basis itself, and the tool-generated `baseline_assumption` summary does not replace the full basis. Where the assessment schema exposes them, map targets and the comparison baseline to `target_requirements`, constraints to `constraints`, conditions and system boundaries to `boundary_conditions`, parameters to `known_parameters`, and pending criteria or gaps to `validation_points`. Keep assumptions labeled. Use the report tool's current schema for `assessment_context`; do not invent a `baseline` tool parameter.

The current report basis card reads the following `assessment_context` fields and displays them through `presentation.assessment_basis`. Populate the corresponding fields with separately labeled user inputs and model-proposed criteria or assumptions. Do not place the entire basis only in the `baseline_assumption` summary or expect `boundary_conditions` alone to populate the card:

| Card group | Report context fields |
| --- | --- |
| Targets and comparison baseline | `target_requirements`, `comparison_baseline` |
| Boundaries, conditions and constraints | `system_boundary`, `representative_conditions`, `worst_case_conditions`, `constraints` |
| Parameter closure | `known_parameters`, `derived_parameters`, `assumed_parameters`, `missing_parameters` |

Use strings or arrays of strings according to the actual schema, retaining the identity of model-proposed conditions, assumed values and screening criteria. Missing measurements do not justify inventing `known_parameters`; use the other parameter fields for derived relationships, assumptions and explicit measurement needs. Applicable card groups must contain proposal-specific decision content rather than all three being empty or containing only unspecified/pending placeholders.

## 3. Decompose engineering questions and form keywords

For an end-to-end report without matching decomposition, call once:

`decompose_engineering_problem(problem=engineering_problem, context=factual_context, language=interaction_language)`

Include the established targets, comparison baseline, operating conditions and key constraints in the schema-supported `problem`/`context`, retaining assumption labels so questions follow the actual basis.

Keep the returned `concepts` and complete `verification_gates`. Assign a local ID and evidence need to each original question before grouping questions by shared mechanism or evidence needs. Prioritize those that could change the decision. Groups must not replace or omit original questions. When a source supports several questions, explain the claim it supports for each one. Derive keywords from these questions and concepts; there is no additional mandatory keyword-decomposition tool.

Build queries around the object, mechanism, quantity to verify, and operating conditions or limits. The following lithium-ion battery pulse self-heating example illustrates query planning only; it is not a record of searches performed:

| Verification question | Keyword direction | Preferred evidence |
| --- | --- | --- |
| Can power and heating time meet the target? | Low-temperature pulse self-heating, resistance, energy balance, temperature rise | Mechanism/design precedents and quantitative experiments or models |
| Is temperature uniform, measurable and controllable? | Battery-pack temperature uniformity, temperature feedback, thermal boundary | System designs, gradient/control experiments and manufacturer data |
| What are the lifetime and safety limits? | Low-temperature pulse current, aging, failure conditions | Aging tests, counterexamples, safety requirements and applicability limits |

Do not invent company, date, jurisdiction, IPC or candidate-design constraints. One query may address several questions, but retain every original question.

## 4. Explain the search plan and retrieve in rounds

Use only retrieval tools actually exposed by the current host or aggregated service. If a tool is unavailable, disclose the limitation and continue with available sources or existing evidence; do not invent tools.

| Tool | Main purpose |
| --- | --- |
| `search_patent` | Patent precedents for structures, mechanisms and implementations |
| `search_literature` | Quantitative relationships, experimental results and applicability conditions |
| `web_search` | Manufacturer information, official standards entry points and primary engineering material |
| `build_patent_boolean_query` | Construct a patent Boolean query reference when needed; it does not retrieve patents |

Before searching, briefly show the verification question, keywords or natural-language query, selected tool, planned count and follow-up trigger. Map each question to a query, existing evidence or an applicable first-principles calculation, explaining when retrieval is unnecessary. Stop after this plan if that is all the user requested; otherwise continue the requested analysis.

For a multi-source task, the following candidate allocation can be adapted to the actual questions:

| Round | Patent searches | Literature searches | Web searches | Purpose |
| --- | --- | --- | --- | --- |
| Initial | 3 | 3 | 2 | Group the actual questions to obtain initial evidence; eight searches in this example |
| Follow-up if needed | Up to 3 | Up to 3 | Up to 1 | Address remaining gaps or conflicts, at most seven more |

This allocation of up to 15 searches is an example, not a minimum or a completion criterion. The default cumulative limit for one assessment task is 20 actual search calls; honor a lower user limit, and do not raise the total without an explicit user adjustment. Count `search_patent`, `search_literature`, `web_search` and substitute retrieval interfaces together, including failures, retries, pagination and dispatched in-flight calls. Continuing the task, changing tools or starting a follow-up round does not reset the count. Boolean construction is normally optional, zero or one call; count it separately from retrieval, as with decomposition, assessment, report and other non-search calls.

Early stopping must satisfy the per-question audit rules below. A closed-form calculation, sufficient supplied material or an explicit restriction on external retrieval may require no searches. Do not require a separate search for every question or force every tool category to be used. Multiple documents returned by one request are one call; query revisions, pagination and repeated requests are separate attempts. Check the remaining budget before dispatch, including concurrent batches. Stop retrieval at the limit and deliver the findings and unresolved questions rather than exceeding the budget to fill coverage.

Build arguments from the current tool schemas and preserve these requirements:

- Patent search: ordinary technical topics may combine `semantic` and `keyword`. Put the complete intent in `semantic_query` and complete technical concept phrases in `keywords`. When keyword languages are unspecified, provide equivalent Chinese, English and Japanese phrases; respect explicit restrictions. Use only user-stated filters.
- Literature search: natural-language questions belong in `semantic_query`; terms, methods and materials in `keywords`; author, institution, date and citation constraints in `filters`. Usually use three to eight keyword items, not sentences or a comma-joined string in place of an array.
- A selected `semantic`, `keyword` or `filter` strategy requires its corresponding argument; omit parameters for unselected strategies. Pass `filters` as an object, not serialized JSON text.
- Use patent Boolean retrieval for an explicit requirement or a genuinely necessary field combination. Preserve the user's complete intent in the builder's `text`; use an already executable query directly. Pass the returned `data.boolean_query` intact into patent search with exactly `["boolean"]`. Do not mix other strategy parameters, parse the reference or rewrite it.
- Professional-domain filters require the applicable `describe_search_capability` definition. If the connection does not expose it, do not invent fields; use general retrieval where suitable and state the limitation.
- Prefer primary web sources. Use time ranges, domains and content options only when needed and exposed by the schema. Do not claim to have read full text that was not returned, or treat promotional claims as measured performance.

After each round and before formal assessment, audit evidence coverage for every original question. Record the question, supporting or contradicting source IDs or calculations, applicable conditions, support level, remaining gaps and next action. Distinguish sufficient support, sufficient counterevidence, partial support and no effective evidence. These levels describe support for that question's claim, not validation of the entire proposal. Audit original questions rather than substituting question groups or total source counts.

Classify gaps as publicly retrievable evidence, user-specific parameters, required calculation/simulation/experiment, or inaccessible sources/tool limitations; several types may coexist. Missing user data is not a reason to stop looking for other publicly retrievable evidence. Structural patents, adjacent operating conditions, models with different critical components and general control descriptions provide only the support their obtained content warrants; they do not establish performance, integration or failure-risk control.

For gaps that could change the decision and can still be narrowed using public material, perform targeted follow-ups within budget and identify the question and evidence needed. Do not cancel a follow-up merely because related material exists when no effective evidence for the critical claim has been obtained. Reuse matching evidence instead of forcing another call. If two consecutive follow-ups for the same gap add no useful information, change source type or document the low yield and remaining gap before stopping; do not keep repeating synonyms.

Valid stopping reasons include sufficient support or counterevidence for critical claims; remaining gaps requiring user data or calculation/experiments; documented low-yield follow-ups or source/tool limitations; user scope restrictions; or an explicit call limit. A decisive counterexample may justify stopping further retrieval, but mark other questions as unfinished rather than claiming complete verification. Give a specific stopping reason for every unresolved critical question; search and source totals alone do not establish sufficient evidence.

Respect any user or host call limit and count failed, timed-out, retried and in-flight requests. At the current plan count or an explicit limit, report available results and the need for additional work instead of searching indefinitely. Never prefill success counts, elapsed times or citations in a plan.

## 5. Normalize evidence and assess feasibility once

Assign one stable positive `citation_id` to each actual source. Reuse its ID when it reappears. Patent families, versions of one paper and pages copying one source are not independent validation. Audit source deduplication separately from question coverage; a reused source needs an applicable claim and support boundary for each question.

Supply evidence using `citation_id`, `source_type`, `title`, `locator` and `text`. Titles and locators come from real results; include only obtained content and explain its object, operating conditions, metrics and support boundary. An abstract is not full text, and a patent's design claim is not an experiment. Keep other identifiers in the caller's records instead of adding undeclared fields.

Before `assess_solution_feasibility`, check the assessment basis and per-question coverage, addressing remaining critical public-evidence gaps under the rules above. Use the current schema to pass the original proposal, user requirements and labeled model-proposed screening criteria, comparison baseline, constraints, conditions and boundaries, known parameters, requested checks, unchanged `verification_gates` and normalized evidence. Model-proposed conditions and parameter assumptions must enter the assessment input with their labels, not appear only as additions to the final prose. Put question-level support and unresolved items in schema-supported context such as `validation_points`, without adding undeclared fields to evidence or gate objects. Without external evidence, `evidence=[]` remains valid for scoped physical relationships and engineering calculations, with explicit gaps. A scoped assessment may proceed with insufficient evidence; do not search indefinitely to force sufficiency.

Assess once for the same proposal, targets and boundaries. Preserve the returned calculations, issues and seven dimension judgments: principle validity, target performance, system integration, parameter closure, manufacturing/assembly/maintenance, constraints/boundary conditions, and reliability/failure risk.

After assessment, compare `baseline_assumption` and the calculations against the caller's retained targets, comparison baseline, conditions, constraints and assumptions. Identify omitted known basis, unknowns promoted to facts or changed reference designs; do not overwrite the original basis with the tool's summary.

Explain the returned feasible, conditionally feasible, not feasible or insufficient-evidence judgment, its basis, limitations and next validation conditions. If a decision conflicts materially with its calculations, identify the conflict and minimum verification needed, preserve the returned result, and do not silently rewrite or repeatedly sample for a preferred answer.

## 6. Generate the report and optimize when requested

For a full report, pass the assessment's complete `data` as `feasibility_assessment` to `generate_feasibility_report`, with the same proposal, full assessment basis and every cited source. Use the report tool's current schema for basis context; do not assume its structure is identical to the assessment tool's parameters. Do not pass a summary, defect list or outer App envelope, or discard an existing assessment to generate another preliminary judgment.

The report must independently display the assessment basis and make the feasibility decision, key calculations, seven dimensions, main issues and improvement directions, staged validation, evidence and missing information clear. Deliver the native report or its `report_markdown`, retaining its actual generation status and gaps.

After generation, check both the narrative and any structured basis actually returned, such as `presentation.assessment_basis` when exposed; do not assume every version has this field. If supplied targets, constraints or parameters return as empty arrays or text, record the handoff difference. Accepted arguments do not prove complete processing, and this difference alone does not establish whether the cause is server-side or rendering-side. When the basis is missing or not displayed, supplement it in the conversation using the caller's retained true inputs and label the caller-added material. Preserve the original tool result, do not claim server fields or UI have been fixed, and do not repeat assessment just for display loss. Check which evidence IDs the report actually cites; list newly supplied but unused evidence separately without claiming that the earlier assessment revalidated it.

When optimization is requested, pass the complete report `data` as `feasibility_report` to `generate_optimized_solution`. If only the proposal is available, prepare its assessment and report first; do not require the user to construct a report object.

Optimization provides a complete proposal, before/after changes and reasons, existing research findings, and pending confirmations or validation. Explain how required functions transfer when components are removed, merged or replaced. This tool does not search or reassess the new design; it preserves the original judgment and returns `proposed_unverified`. A new feasibility judgment is a separate user-requested assessment.

Reuse stable evidence IDs and available complete content across assessment, report and optimization. Omitting optimization evidence or passing null permits reuse only of cited, complete, untruncated report content; explicit `[]` disables reuse. The caller explicitly plans any additional evidence retrieval rather than automatically repeating the searches.

## 7. Delivery, reuse and recovery

Deliver the requested completed decomposition, assessment, report or optimized proposal. Assessment, report and optimization deliveries must retain a distinct assessment basis, not leave it only in an earlier progress message. Explain the key evidence, conditions and next actions. For tasks with retrieval, include a concise per-question coverage table with source IDs or calculations, support level, gaps and stopping reasons. Distinguish successful retrieval, related material and a sufficiently answered question. Include a concise call summary: planned versus actual counts by tool, failures/timeouts, unique adopted sources and unresolved questions.

Deliver the report in the conversation. Only mention an export option if the host actually provides one. Never claim a file was downloaded without confirmation.

Tools are stateless. The caller retains and passes complete inputs and stage results. Resume from the unfinished stage; do not reconstruct complete objects from page summaries or mix proposal versions.

- Correct argument errors using the actual validation message. Stop business retries on authentication or permission failures and explain the cause.
- Preserve successful upstream results after a downstream failure. Disclose an unresolved timeout or delivery state. Only when retrying is safe and within call limits, retry that stage once with the same input; stop if it fails again.
- Do not repeat a successful tool for formatting. Keep source-access failures, insufficient evidence and narrative fallback visible rather than relabeling them as success.
- Plan-only and explicit local-calculation tasks have zero actual MCP business calls. Do not invent timings, sources or completion records for steps not performed.

## Example requests

- Assess a 300 W resistance heater intended to heat 1 kg of water from 20 C to 60 C in five minutes. Use an ideal insulated vessel as the baseline, water specific heat 4180 J/(kg K), neglect vessel thermal mass. Decompose the engineering checks and distinguish the ideal energy lower bound from real heat losses. Break down the problem, assess feasibility and generate a report. Use the report to propose improvements for validation while preserving the original verdict.
- Assess an ideal RC low-pass filter with R=1 kohm and C=1 uF and a required cutoff between 150 and 170 Hz. Assume small signals, ideal components, and no load or tolerances. Use fc=1/(2*pi*R*C) as the baseline. Separate the ideal calculation from real tolerance verification. Break down the problem, assess feasibility and generate a report. Use the report to propose improvements for validation while preserving the original verdict.
- Assess steady-state cooling of electronics at ambient 40 C, continuous heat 20 W, and maximum junction temperature 85 C. Total junction-to-ambient thermal resistance is 4 K/W, with no active cooling. Assume the lumped thermal-resistance model applies. Calculate junction temperature and allowable thermal resistance. Break down the problem, assess feasibility and generate a report. Use the report to propose improvements for validation while preserving the original verdict.
