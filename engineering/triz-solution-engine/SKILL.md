---
name: triz-solution-engine
description: "Generate concepts for engineering trade-offs or product cost reduction using TRIZ and DFMA. Compare candidates and expand the selected concept. Use for new designs, not case lookup alone. Submit up to 500 characters per problem."
license: Apache-2.0
metadata:
  display_name: "TRIZ Solution Engine"
  display_description: "Generate concepts for engineering trade-offs or product cost reduction using TRIZ and DFMA. Compare candidates and expand the selected concept. Use for new designs, not case lookup alone. Submit up to 500 characters per problem."
  icon: assets/icon.png
---

# TRIZ Solution Engine

Apply TRIZ (Theory of Inventive Problem Solving) to engineering contradictions and product innovation. Analyze the technical problem, identify its main contradictions, and produce patent-backed concepts for review.

Default dialogue and deliverables to English. Honor explicit language requests, and preserve original evidence with labeled translations where needed.

**What you get**

- Structured TRIZ analysis, including system modeling, functional analysis, and contradiction identification
- Concept solutions with working principles and implementation guidance
- Patent-based ideas for adapting technology to each solution
- Cost reduction options using Design for Manufacture and Assembly (DFMA)

**When to use**

- Technical contradictions, such as improving X at the expense of Y
- Product redesign or performance improvements
- Component trimming and cost reduction using DFMA
- Cross-industry innovation and technology transfer

## Before calling the service

Keep the submitted problem description within 500 characters for either workflow. Condense background first. Preserve the goal, numerical targets, units and constraints. If those cannot fit, ask which requirements to prioritize before starting the task.

Extract what you can from the user's input.

- Product or system and its boundaries
- Core problem and current design
- Improvement or cost reduction target
- Hard constraints
- Elements that must remain as designed
- Measurable acceptance criteria

Proceed when the input is sufficient. Ask only when missing information materially affects workflow selection or solution direction. State assumptions for noncritical gaps and avoid inventing facts.

Keep `user_input` concise. Retain the problem, goal, hard constraints, prohibited changes, and acceptance criteria. Remove conversational filler before compressing technical details.

## Workflow

1. Choose one task branch and use it throughout.
   - Use `run_triz_innovation_task` for innovation, technical contradictions, product improvements, or functional optimization.
   - Use `run_triz_reduction_task` for cost reduction, component trimming, DFMA, or simpler manufacturing and assembly.
2. Call the selected task creation tool once. It normally returns `status=accepted`, `job_id`, and `next_tool`.
   - Briefly state any assumptions before starting.
   - Save the returned `job_id` and call the stream tool specified in `next_tool` for the same branch, either `fetch_triz_innovation_task_stream` or `fetch_triz_reduction_task_stream`.
   - Once you receive a `job_id`, tell the user the service accepted the job. Candidate generation is the longest stage and may take several minutes. Avoid promising a completion time or asking for a reply.
   - Native MCP clients may show progress notifications. Some HTTP callers return only the final response.
   - If the host returns a process or terminal `session_id`, use it only to read that same local process. Track the MCP job with `job_id` and omit the local session ID from solution results.
3. Allow up to 15 minutes for candidate generation. Track local process reads independently of MCP request retries.
   - If the host returns a `session_id` and the HTTP process is running, continue reading the same process as needed. These reads do not count as stream retries. Long jobs may require more than three reads.
   - If the host actually terminates the HTTP request, call only the same stream tool with the same `job_id`. Let `T` be the effective per-request host timeout in seconds. Make at most `ceil(900 / T)` stream calls including the first, and stop at 15 minutes total.
   - If a stream call returns an immediate empty response, retry the same stream tool at most twice. After three consecutive empty responses, stop and follow [Service failure](#service-failure).
   - Recover stream failures through the original job. If task creation fails before returning a `job_id` and acceptance is uncertain, ask the user before creating a replacement.
4. Check the final result of the creation or streaming call. Treat candidate generation as finished only when `status=completed`. Record `job_id` and each candidate's `idea_id` for detail retrieval. For `status=failed`, report `terminal_event_type` and available details, stop, and follow [Service failure](#service-failure). For unresolved timeouts or transport failures, explain whether retrying the same stream is safe and whether recreating the job could produce a duplicate.
5. Show the candidate identified by `recommended_idea_id` by default and present up to four candidates in total. Use only scores and ranking reasons supplied by the service.
6. Invite the user to choose a candidate, see more from the same batch, generate another batch, or compare ideas.
7. Act on the user's choice.
   - **Show more**. Present unseen entries from the same `candidate_ideas`. If `candidate_ideas_truncated=true`, explain that the response contains only the first 50 candidates and the current tool offers no pagination.
   - **Generate another batch**. Submit the same problem to the task creation tool and use the new `job_id`.
   - **Compare**. Cover working principles, benefits, risks, how each candidate meets constraints, and implementation difficulty.
8. When the user selects a candidate or asks for its details, call the detail tool for the original branch with the original `job_id` and selected `idea_id`.
   - Use `fetch_triz_innovation_solution_detail` for innovation.
   - Use `fetch_triz_reduction_solution_detail` for cost reduction.
   - Verify that both IDs and the detail tool belong to the same branch.
   - Tell the user you will reuse the existing job and idea. Detail generation is a separate, potentially long call that usually takes less time than candidate generation. Avoid a specific time commitment.

## Progress updates for long calls

- Briefly explain the operation before each long call and say it may take several minutes.
- During the call, send updates when the host requires them or the observable status changes. If a periodic update is required and status is unchanged, report elapsed time at the required cadence.
- Report confirmed facts such as “The same call is still running” or “The final response has yet to arrive.” Avoid speculation about internal stages and avoid repeating the problem description or waiting messages.
- Poll or read the running process as needed within 15 minutes. Only a new HTTP stream request counts as a retry. Keep the original job when a stream or detail call provides no immediate feedback.

## Present results

Read candidates from `candidate_ideas`. When available, show `idea_title`, `idea_id`, `idea_summary`, `problem`, `analysis_method`, `triz_principle`, `cost_reduction_amount`, `dfma_strategy`, `evaluation`, and `score_overall`. Include `job_id`. Omit absent optional fields and summarize significant gaps once. Show images from candidate `images` or top-level `solution_images` when provided.

Innovation results may also contain `system_component_analysis`, `component_touch_analysis`, `functional_modeling`, `system_structure_analysis`, and `causal_chain_analysis`. Cost reduction results may contain `component_cost_mapping`, `cost_component`, `cost_trim`, `dfma_component`, `dfma_directions`, and `dfma_concept_solutions`. These fields are optional. Use task status to determine whether the job failed.

Require `status=completed` from detail calls. Prefer `resolved_idea_id` when checking the actual solution. Use `detail_source`, `solution_detail`, and `display_markdown` to check completeness. Prefer `display_markdown` for presentation and retain structured facts from `solution_detail`. Attribute tool results and your own inferences separately.

## Service failure

If an HTTP, JSON-RPC, MCP, or job failure, empty response, invalid JSON, or unrecoverable timeout prevents a usable result, report the actual error and explain whether another attempt could create a duplicate job.

## Examples

### Native MCP client

Call these MCP tools directly.

- Call `run_triz_innovation_task` with `{"user_input": "Improve heat dissipation without increasing the enclosure size."}`.
- Call `fetch_triz_innovation_task_stream` with `{"job_id": "<job-id>"}`.
- After the candidate stream returns, call `fetch_triz_innovation_solution_detail` with `{"job_id": "<job-id>", "idea_id": "<idea-id>"}`.
- Call `run_triz_reduction_task` with `{"user_input": "Reduce assembly cost by 15% while retaining the IP67 rating."}`.
- Call `fetch_triz_reduction_task_stream` with `{"job_id": "<job-id>"}`.
- After the candidate stream returns, call `fetch_triz_reduction_solution_detail` with `{"job_id": "<job-id>", "idea_id": "<idea-id>"}`.
