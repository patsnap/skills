# 完善产品／BOM 信息并确认

本服务提供 `map_component_costs` 和 `standardize_bom` 两个前置工具；可传上传后的文件键，或提供已有文本或结构化数据。分类只决定路由，不代表已完成改写、标准化、组件映射或用户确认。不要虚构 `ClassifyBomInput`、`PrepareBomInput`、`ShowAgentActions` 或 `CreateSubAgent` 等本服务未注册的工具。

**单次准备调用约束：同一份输入、同一个版本只调用一次对应的基线准备工具，不要先试跑再补字段重跑。上传路径直接传文件键，由服务端解析。仅在本地解析路径上，首次调用前须读完文件、完成字段映射并保留冲突和缺失。工具返回可用 `baseline` 且 `confirmation_required=true` 后，立即展示该结果并等待用户确认；`partial`、缺失字段、质量告警、字段别名或排版调整均不是再次调用的理由。用户点击或回复“确认并继续”时直接复用最新完整基线，不再调用准备工具。只有工具明确失败或返回的基线不可用，或用户明确修改输入时，才允许说明具体原因后重新调用；不得把成功返回后的重复准备当作自动校验步骤。

上传的 Excel 仅用 `request.excel_key` 指定 BOM 来源。以下使用 `parts` 的示例仅适用于已有结构化明细。

### 3.1 无 BOM：系统成本分析

仅当没有待处理的 BOM／表格，且分类为 NON_BOM 时调用：
`map_component_costs(request={user_problem, context_input, project_info, known_parts, sources, assumptions, missing_fields})`。
`user_problem` 必填，保留对象、目标和硬约束；其余字段可省略。`project_info` 是明确的项目事实；`known_parts` 只放已知组件及其明确属性，不提前自行推导组件或估价。`sources` 保留来源位置。图片提取内容仅作工程补充，不将图片价格、数量或年产量写入明确事实。

工具进行组件映射、成本估算与 ABC 分级；缺失年产量的推断须标记工程假设，不能冒充用户事实。返回 `COMPONENT_COST_MAPPING` 候选基线。

### 3.2 标准 BOM：BOM 信息完善与成本分级

Excel 调用方式：先 upload_file，再 standardize_bom(request={user_problem, excel_key: 上传返回的key})；可同时通过 drawing_keys 提供 PDF/图片，excel_key 不与 parts/raw_text 混用。服务端保留工作表与行来源，不执行宏或重新计算公式；公式使用保存的缓存值并返回告警。无法映射为标准 BOM 时，先询问用户，再以 input_type=NON_STANDARD_BOM、rewrite_choice=allow_rewrite 或 keep_raw、同一个 excel_key 继续；不得隐式授权或降级为组件推演。

只有能逐行忠实映射、无需改写物料行或推断层级时调用：
`standardize_bom(request={user_problem, input_type:"STANDARD_BOM", parts, project_info, sources, missing_fields, unmapped_columns, warnings})`。
`parts` 是完整解析行，每行需要名称及正数数量；保留原始价格、材料、约束和来源字段，不填零代替缺失价格。已有 `part_id` 必须非空且唯一，缺失时交由工具补全。嵌套行提供明确 `parent_id`；无法可靠映射层级时进入非标准 BOM 路径，不自行编造父项。`rewrite_choice` 省略或为 `not_required`。

每行的 `quantity_basis` 可省略；填写时只能是 `PER_PARENT`（相对直接父项的用量）或 `PER_PRODUCT`（相对整机的用量）。无法确定数量基准时省略该字段，将原始说明及不确定性写入 `warnings` 或 `missing_fields`，不要填写自然语言、空字符串或 null，也不要自行猜测枚举值。省略后工具按 `PER_PARENT` 假设处理，并在结果中保留假设提示，需核对确认。

工具校验结构，执行年产量、缺失参考价格与设计信息补全、ABC 分级、零件汇总和功能系统关系重建，返回 `BOM_STANDARDIZATION` 候选基线。来源数据和工程补全必须可区分。

### 3.3 非标准 BOM：先等待用户选择

任何改写前向用户展示“同意改写”与“保留原文直接分析”，解释改写可能重建物料行、层级与类型，后续可能估算缺失成本，但不修改源文件或原文。然后停止并等待回答；`explicitStandardizationRequest=true` 只表示整理意图，不能代替该选择。使用客户端交互或聊天完成选择。

以下示例适用于文本输入。Excel 复用原 `excel_key` 代替 `raw_text`，不得混传。用户回答后调用 `standardize_bom`，传 `input_type:"NON_STANDARD_BOM"`、非空 `raw_text`、完整来源及真实的 `rewrite_choice`；不同时传预先改写的 `parts`：

- `allow_rewrite`：仅在明确同意改写后使用。工具执行原文改写，再完成标准化，保留原文及改写标记；失败时停在该路径，不自动改走组件映射或 RAW。
- `keep_raw`：仅在明确选择保留原文后使用。工具保留原文作为 `RAW_BOM_INPUT`，不改写或补充原始数据。该选择本身完成 RAW 路径确认，不另加基线确认停点。

### 3.4 接收结果、确认及传给后续工具

面向用户使用以下文案：无 BOM 页面称“系统成本分析”，BOM 页面称“BOM 信息完善与成本分级”。无论是否编辑，确认按钮、继续消息及对话中的确认提示统一为：简体中文“确认并继续”、英语“Confirm and continue”、日语“確認して続行”、繁体中文“確認並繼續”。使用当前交互语言的对应文案。不要要求用户“确认 DeepCost 产品基线”，也不要在用户消息中拼接 `baseline` 等协议字段或工具调用指令。

收到确认消息时，读取随附的最新确认上下文，复用其中完整 `baseline`；不要仅根据短消息重建输入，不要重复调用准备工具，也不要退回旧版本。若用户修改内容，重新运行受影响的阶段，不沿用旧候选、评估与交付结果。用户在对话中另行纠正事实且没有完整更新结果时，按下文要求重算受影响内容。

**基线传递要求：** 用户确认后，后续调用必须原样传递最新完整 `baseline`。不得摘要重建、翻译润色、增删字段、修改数值或重排数组；不得手动修改 `baseline_id`。用户明确修改基线后，重新运行受影响的分析及下游阶段，不得复用旧结果。

使用工具返回的完整 `baseline` 继续后续步骤，不根据页面摘要重新构造。

`confirmation_required=true` 时展示当前组件／BOM、来源、已知与估算差异、年产量假设、缺失字段及告警，等待用户接受或修正。`completed` 只表示生成完成，不是用户已确认；`partial` 表示仍有告警或缺失，须向用户说明具体影响，不伪装为完整结果。工具失败或基线不可用时停止，不自行编造基线、成功状态或切换路径。用户纠正输入时将修正传回相应工具重算受影响内容，再确认新版本；仅“确认并继续”时直接复用本次返回的完整 `baseline`，不重复调用前置工具。保留用户的实际确认状态，不把生成完成当作已确认。

调用示例（数据仅用于说明参数结构）：
```json
{"tool":"map_component_costs","arguments":{"request":{"user_problem":"家用微波炉降本，容量不变","project_info":{"annual_volume":10000}}}}
```
```json
{"tool":"standardize_bom","arguments":{"request":{"user_problem":"保护罩降本，防护性能不变","parts":[{"part_id":"cover","part_name":"保护罩","quantity":1,"reference_unit_cost":80}],"project_info":{"annual_volume":10000}}}}
```
用户确认实际返回结果后，将该结果的 `baseline` 原样作为 `three_dimensional_cross_industry_benchmark` 等后续工具的 `baseline` 入参，同时传原始 `user_problem`；示例数值不能用作真实分析依据。

已确认的结构化或 RAW 完整基线可直接复用，无需调用准备工具。`baseline` 字段为 `kind`、`project_info`、`parts`、`raw_text`、`sources`、`assumptions`、`missing_fields`。结构化基线要求非空 `parts`，每项 `part_id` 非空且唯一；RAW 要求非空原文。三种 kind 互斥，一次分析只使用一个版本。基线变化后，旧候选、评估及交付结果不得与新基线混用。
