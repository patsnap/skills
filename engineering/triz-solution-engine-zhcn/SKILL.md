---
name: triz-solution-engine-zhcn
description: "针对工程技术矛盾或产品降本目标，用 TRIZ 和 DFMA 生成候选方案，比较后展开用户选定的方案。适合需要新方案的任务，不用于单纯查找案例。每次提交的问题描述最多 1,000 个字符。"
license: Apache-2.0
metadata:
  display_name: TRIZ概念方案生成
  display_description: "针对工程技术矛盾或产品降本目标，用 TRIZ 和 DFMA 生成候选方案，比较后展开用户选定的方案。适合需要新方案的任务，不用于单纯查找案例。每次提交的问题描述最多 1,000 个字符。"
  icon: assets/icon.png
---

<!-- 从智慧芽研发专家套件 v1.1.1 中文版导入，标识增加 -zhcn 后缀，图标移至本目录。 -->

# TRIZ概念方案生成

运用 TRIZ（发明问题解决理论）解决工程矛盾和产品创新难题。本技能会分析技术问题、识别核心矛盾，并生成有专利文献支撑、可供评审的概念方案。

**可获得的结果**

- 结构化 TRIZ 分析，包括系统建模、功能分析和矛盾识别
- 包含工作原理和实施指导的概念方案
- 每个方案对应的、基于专利的技术嫁接思路
- 用于优化制造和装配的 DFMA（面向制造与装配的设计）降本路径

**适用场景**

- 解决技术矛盾，例如“改善 X 会导致 Y 变差”
- 产品重新设计与性能改进
- 部件裁剪与降本（DFMA）
- 跨领域创新与技术迁移

## 调用服务前

创新和降本任务每次提交的问题描述最多 1,000 个字符。超长时先精简背景，保留目标、数值、单位和约束。若关键信息仍放不下，先请用户明确优先级，避免直接截断。

尽可能从用户输入中提取以下信息。

- 产品或系统及其边界
- 核心问题与当前设计
- 改进或降本目标
- 必须满足的约束
- 禁止改动的要素
- 可量化的验收标准

信息充分时直接调用服务。只有信息缺失会显著影响分支选择或方案方向时，才向用户询问。对于非关键的信息缺口，明确标注所采用的假设，避免编造事实。

保持 `user_input` 简洁，保留问题、目标、硬性约束、禁止改动项和验收标准。需要缩短输入时，先删去对话赘语，再压缩技术表述。

## 工作流程

1. 选择一个任务分支，后续操作沿用该分支。
   - 创新、技术矛盾、产品改进或功能优化使用 `run_triz_innovation_task`。
   - 降本、部件裁剪、DFMA 或制造与装配简化使用 `run_triz_reduction_task`。
2. 调用一次所选的任务创建工具。工具会创建任务，通常返回 `status=accepted`、`job_id` 和 `next_tool`。
   - 开始前简要说明采用的假设。
   - 保存返回的 `job_id`，然后调用 `next_tool` 指定的同一分支的流式工具，即 `fetch_triz_innovation_task_stream` 或 `fetch_triz_reduction_task_stream`。
   - 收到 `job_id` 后，告知用户任务已受理，并说明候选方案生成是耗时最长的阶段，可能需要几分钟。避免承诺完成时间或要求用户回复。
   - 原生 MCP 客户端可能会在流式调用期间显示进度通知。
   - 如果宿主命令执行器返回进程或终端的 `session_id`，仅用它继续读取同一个本地进程。MCP 和 PatSnap 不使用这个字段标识任务，因此应继续使用 `job_id` 标识任务，且不在方案结果中展示该字段。
3. 候选方案生成最多等待 15 分钟，分别处理本地进程读取和 MCP 请求重试。
   - 如果宿主返回进程或终端的 `session_id`，且 HTTP 进程仍在运行，按需继续读取同一个进程。这些读取不计入流式调用的重试次数。任务耗时较长时，读取超过三次属于正常情况。
   - 如果宿主实际终止了 HTTP 请求，只能使用相同的 `job_id` 调用同一个流式工具。设 `T` 为宿主实际生效的单次请求超时时间，单位为秒。累计流式调用最多 `ceil(900 / T)` 次，含首次调用，总耗时达到 15 分钟时停止。
   - 如果一次流式调用立即返回空响应，最多再重试同一个流式工具两次。连续三次收到空响应后停止，并按下文的服务失败处理规则说明错误。
   - 流式调用出现问题时，禁止通过再次调用任务创建工具来恢复。如果任务创建请求在返回 `job_id` 前失败，且无法确认服务是否已收到请求，应先询问用户，再创建替代任务。
4. 检查任务创建工具或流式工具的最终结果。仅在 `status=completed` 时视为候选方案生成完成。记录返回的 `job_id` 和各候选方案的 `idea_id`，以便后续查询详情。如果 `status=failed`，展示 `terminal_event_type` 和可用信息，停止流程并说明重试是否可能创建重复任务。如果超时或传输故障尚未解决，说明重试同一流式调用是否安全，以及重新创建任务是否可能导致重复任务。
5. 默认展示 `recommended_idea_id` 指定的候选方案，合计最多展示四个。仅使用服务提供的分数和排序理由。
6. 展示候选方案后，引导用户选择下一步，可以选定一个方案、查看更多方案、换一批方案，或比较方案。
7. 根据用户在查看候选方案后的意图继续操作。
   - **“查看更多”或查看剩余方案**。从同一批 `candidate_ideas` 中展示尚未展示的候选方案。如果 `candidate_ideas_truncated=true`，说明响应只保留前 50 个候选方案，当前工具无法分页获取其余方案。
   - **“换一批”或生成新方案**。使用相同的问题再次调用任务创建工具，以生成一批新的候选方案。新任务会获得新的 `job_id`，请使用新 ID。
   - 如果用户要求比较方案，从工作原理、收益、风险、约束满足程度和实施难度几个方面比较。
8. 用户选定某个方案或要求展开其详情后，使用原任务的 `job_id` 和选定方案的 `idea_id` 调用同一分支的详情工具。
   - 创新任务仅使用 `fetch_triz_innovation_solution_detail`。
   - 降本任务仅使用 `fetch_triz_reduction_solution_detail`。
   - 所用 ID 和详情工具必须属于同一个分支。
   - 调用前告知用户将复用现有任务和选中的方案，无需新建任务。说明详情生成也是一次耗时较长的调用，通常作为独立阶段，耗时短于候选方案生成。避免承诺具体时长。

## 长耗时调用的进度沟通

提供有用的进度信息，控制消息频率。

- 每次长耗时调用前，简要说明正在执行的操作，以及可能需要几分钟。
- 调用期间，仅在宿主要求更新或可观察状态发生变化时发送更新。如果宿主要求定期更新，但状态没有变化，简短告知已等待的时间即可，发送频率以满足宿主要求为限。
- 只报告经过确认的事实，例如“同一次调用仍在运行”或“尚未收到最终响应”。避免臆测内部阶段，也无需重复问题描述或等待提示。
- 在 15 分钟的窗口内，可按需多次轮询或读取仍在运行的本地进程。仅发起新的 HTTP 流式请求才计为重试。流式调用或详情调用暂时没有反馈时，禁止为此重新创建任务。

## 结果展示

候选方案来自 `candidate_ideas`。在相应字段存在时，展示 `idea_title`、`idea_id`、`idea_summary`、`problem`、`analysis_method`、`triz_principle`、`cost_reduction_amount`、`dfma_strategy`、`evaluation` 和 `score_overall`。明确展示 `job_id`。省略缺失的可选字段，并集中说明一次重要信息的缺失情况。避免自行补写缺失内容。如果候选方案的 `images` 或顶层 `solution_images` 非空，可以展示服务返回的图片。

创新结果还可能包含顶层字段 `system_component_analysis`、`component_touch_analysis`、`functional_modeling`、`system_structure_analysis` 和 `causal_chain_analysis`。降本结果还可能包含 `component_cost_mapping`、`cost_component`、`cost_trim`、`dfma_component`、`dfma_directions` 和 `dfma_concept_solutions`。这些结构化分析字段均为可选字段，依据任务状态判断任务是否失败。

调用详情工具后，也要确认 `status=completed`。核对实际生成的方案时，优先使用 `resolved_idea_id`。结合 `detail_source`、`solution_detail` 和 `display_markdown` 判断详情是否完整。展示时优先使用 `display_markdown`，同时保留 `solution_detail` 中的结构化事实。明确区分 MCP 返回的内容和智能体自身的推断。

## 服务失败处理

如果 HTTP、JSON-RPC、MCP 工具、任务本身、空响应、无效 JSON 或无法恢复的超时导致流程无法返回可用结果，先说明实际错误，以及重试是否可能创建重复任务。

## 示例

### 原生 MCP 客户端

直接调用以下 MCP 工具。

- 调用 `run_triz_innovation_task`，传入 `{"user_input": "在不增大外壳尺寸的前提下改善散热。"}`。
- 然后调用 `fetch_triz_innovation_task_stream`，传入 `{"job_id": "<job-id>"}`。
- 流式调用返回候选方案后，调用 `fetch_triz_innovation_solution_detail`，传入 `{"job_id": "<job-id>", "idea_id": "<idea-id>"}`。
- 调用 `run_triz_reduction_task`，传入 `{"user_input": "在保持 IP67 防护等级的前提下，将装配成本降低 15%。"}`。
- 然后调用 `fetch_triz_reduction_task_stream`，传入 `{"job_id": "<job-id>"}`。
- 流式调用返回候选方案后，调用 `fetch_triz_reduction_solution_detail`，传入 `{"job_id": "<job-id>", "idea_id": "<idea-id>"}`。
