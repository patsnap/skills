---
name: ip-design-fto-search-zhcn
description: "使用智慧芽 design-fto-search-mcp 完成跨境电商与商品知识产权防侵权筛查，覆盖外观专利检索/初筛/精排/单件比对/附图/LOC 预测/线稿生成、图片版权检索、文字与图形商标近似检索、商品材料预处理及 Word 报告导出。支持单点调用与跨维度自由串联，适配选品排雷、上架合规、侵权比对、查图版权、查标近似等多样化表达。"
---

# 智慧芽防侵权检索（外观专利 · 版权 · 商标）

## 1. 服务与工具总览

MCP 服务：`design-fto-search-mcp`（`https://connect.zhihuiya.com/937ec6/mcp`）。未连接时提示用户在客户端配置该 MCP；优先以 `tools/list` 实际暴露的工具与参数为准。

| 分类 | 工具 | 使用节点与地位 | 核心用途与计费/批次要点 |
|---|---|---|---|
| 免费辅助 | `create_image_upload_url` | 检索前 · 前置辅助（仅本地图必选） | 申请本地图片临时 PUT 上传地址（免费） |
| 免费辅助 | `get_task_status` | 异步任务中 · 轮询必选 | 按 `task_id` 查询工作流进度与阶段状态（免费） |
| 免费辅助 | `get_stage_result` | 异步任务中/后 · 取数与取报告必选 | 读取已完成阶段结果或 Word 下载地址（免费） |
| 素材准备 | `prepare_product_materials` | 检索前 · 多源前置（商品页/） | 从电商网页链接（或ASIN号）提取商品信息与专利/版权/商标待检素材，不执行检索（按次计费） |
| 外观套餐 | `submit_workflow` | 一键主入口 · 外观完整套餐（默认推荐） | 1–10 图 → 线稿 → 目标 200 篇图搜 → 标准初筛 → ≤20 篇精排 → Word（按次套餐，含步骤与报告） |
| 外观套餐 | `submit_quickscreen_workflow` | 一键主入口 · 外观轻量套餐（快筛替代） | 1–10 图 → 线稿 → ≤100 篇图搜 → 简易初筛 → Word 列表，无精排（按次套餐，含报告） |
| 外观单点 | `compare_design_patent` | 单点直达 · 指定专利一对一入口 | 跳过图搜，指定单个 `patent_number` 与商品图比对并出 Word（按次计费，含报告） |
| 外观单点 | `get_patent_full_images` | 检索后/单点 · 补充查图（可选） | 按内部 ID 或公开号查其他附图，每次 ≤50 件（按次计费） |
| 外观分步 | `convert_lineart` | 外观分步前置 · 推荐可选（提精度） | 提取商品线稿 `lineart_url`，配合原图提升图搜精度（按次计费） |
| 外观分步 | `predict_loc` | 外观分步前置 · 推荐可选（缩范围） | 需要有待检图片及商品描述，预测 LOC 分类号与检索关键词，提高图搜精度（按次计费） |
| 外观分步 | `image_search` | 外观分步第 1 步 · 必选核心 | 按图召回相似外观专利，每页 1–50 篇，候选池 ≤1000 篇（每 50 篇按批计费） |
| 外观分步 | `triage_candidates` | 外观分步第 2 步 · 与简易初筛二选一 | 标准初级 AI 重排，输出风险与理由（每 50 篇按批计费） |
| 外观分步 | `triage_candidates_lite` | 外观分步第 2 步 · 与标准初筛二选一 | 轻量初级 AI 重排，快速初筛（每 50 篇按批计费） |
| 外观分步 | `compare_candidates_in_detail` | 外观分步第 3 步 · 高级精排（可选） | 逐篇详比设计细节，通常仅查初筛中高风险，阶段名 `rerank`（每 20 篇按批计费） |
| 版权 | `search_copyright_image` | 版权主入口 · 单图同步核心 | 检索单张图片版权线索、风险等级与重点证据（按次套餐，含报告） |
| 商标 | `search_trademark` | 商标主入口 · 文字/图形同步检索 | 每次检索一个商标词或一张图，限一个国家或地区。每路 ≤60 条，支持 Word 报告（按次计费） |
| 报告 | `generate_report` | 流程收尾 · 独立导出 | 用已有外观、版权或商标结果导出 Word 报告，已有下载链接时直接交付 |

> 计费规则：按批计费的工具不足一批按一批计；套餐工具已包含其内部步骤与报告，实际扣费以 MCP 服务返回为准。

## 2. 意图识别与轻引导

- **尚无检索对象**：开场只用一句话邀请用户提供商品链接、ASIN、图片、品牌名、Logo 或专利公开号。不要提默认检索条件、展开流程、弹表单或启动超时计时。
- **已收到检索对象**：按用户意图选择工具或组合。商品链接或 ASIN 先按第 3 节调用 `prepare_product_materials`，展示候选，将候选勾选与缺失的检索条件合并到同一张表单。商品来源站点不能代替用户确认的销售市场。

| 用户典型说法 | 推荐路径 | 仅在缺失时引导确认 |
|---|---|---|
| “帮我查查这产品能不能上架 / 全面排雷 / 防侵权” | 多维度或推荐外观完整筛查或者更高精度筛查（例如覆盖幅度增加50%） | 需要查哪些维度（外观 / 版权 / 商标）？目标销售国家/地区？ |
| “发你个商品链接 / ASIN 号（如 B0xxxxxxx），帮我看看有啥侵权风险” | 必先 `prepare_product_materials` 提取图/文/素材 → 按需分派对应领域 | 重点查外观、版权还是商标？计划在哪些国家或地区销售？ |
| “帮我查下外观专利 / 选品快速过一遍” | 快筛 `submit_quickscreen_workflow` 或 完整 `submit_workflow` | 选快速初筛（100 篇列表）还是完整精排（200 篇+重点详比）？目标国家/地区？ |
| “查下有没有和这个专利号冲突 / 对比 USDxxx” | `compare_design_patent`（多件则 `compare_candidates_in_detail`） | 仅需商品原图与完整公开号 |
| “帮我搜 50/150 篇外观 / 只看高风险再精排” | 自定义分步组合，默认要走线稿和loc预测 | 是否走初筛/精排要问，是否导出word报告要问 |
| “看看这印花/卡通/主图有没有版权问题” | `search_copyright_image` | 明确具体图片（多图时确认查哪几张） |
| “查一下这个品牌名/Logo 能不能注册或使用” | `search_trademark` | 目标国家/地区、尼斯分类 |
| “这个产品属于什么 LOC 分类 / 看下专利全部附图 / 转个线稿” | 直接调对应单点工具 | 仅补齐必需的图片 URL 或公开号 |

### 检索条件确认与交互式表单

在正式发起检索前，若存在未指定的检索条件（尤其是商标的**尼斯分类** `nice_classes`、国家/地区 `countries`，外观的**筛查方案**、国家/地区 `country`、法律状态 `simple_legal_status`、申请日范围、`loc_items`、商品描述，版权的**用途** `intended_use`、图片类型 `input_image_type`，以及报告语言 `lang`），按以下方式引导确认：

1. **优先交互式可视化表单**：若当前客户端提供交互式提问/表单/面板工具，优先弹出可视化表单供用户勾选和微调，不要拆成多轮文字问答。
   - 选项型条件用单选/多选控件呈现（维度、外观方案、国家/地区、尼斯分类、法律状态、版权用途、报告语言）；日期范围、自定义分类号、补充描述用文本输入。
   - 表单中直接预填用户已给信息，并标注推荐/默认项；查商标时可结合商品品类在表单中预列 1–3 个常见尼斯分类供勾选，同时提供“不限分类”选项。
2. **无表单能力时的文字确认**：若当前环境不支持交互式表单，一次性用紧凑清单列出待确认条件及对应默认值，让用户确认或修改。
3. **确认与超时**：将确认表单的超时时间设为 **60 秒**，从表单展示时开始计时。在表单顶部明确提示“60 秒内未确认，将按当前预选项及默认条件自动开始检索。”
   - 用户提交后立即停止计时，按所选条件检索。用户取消则停止计时和检索。
   - 满 60 秒仍未确认、用户主动跳过确认或明确接受默认值时，按当前预选项自动检索。保留用户已做的修改，仅用下列默认值补齐未指定的条件。结果中列明实际生效条件。
   - **外观专利**：方案默认 `submit_workflow`（用户表达偏“快速过一遍/初筛”时默认 `submit_quickscreen_workflow`）；`country` 取已提目标市场（未提则不限地区）；`simple_legal_status="1,2"`（有效及审中）；申请日不限；有描述时 `auto_loc_enabled=true`；`lang="cn"`（支持 `cn`/`tw`/`jp`/`kr`/`en`）。
   - **商标近似**：`countries` 取已提目标市场（未提默认 `["CN"]`）；`nice_classes` 默认不限（省略或 `[]`，避免误漏）。
   - **图片版权**：`intended_use="product_promotion"`；`input_image_type` 按实际图片决定（整图 `original`、裁图 `crop`，无法判断取 `unknown`）；`lang="cn"`。
4. **免确认直通**：用户已明确检索对象（含具体候选或全部可用项）及全部检索条件，或仅调用入参完整的单点辅助工具时，直接执行。已提取的候选仍须展示并标明选中项。

## 3. 输入与素材准备

1. **本地图片上传**：仅有本地图片时，先调 `create_image_upload_url(content_type, file_extension)`，按返回的 `headers` 对 `upload_url` 执行 `HTTP PUT` 上传二进制，再将返回的 `url` / `image_url` 传给后续工具。尽量传 URL，避免大 Base64。
2. **商品链接 / ASIN 号必先调用 `prepare_product_materials`**：只要用户入参包含**电商商品页链接**（如 Amazon、Temu、SHEIN、速卖通、1688、淘宝等非图片直链 URL）或**亚马逊 ASIN 号**（10 位字母数字编号，常见 `B0` 开头），或同时给了大段商品文案与多张图需要跨领域拆解时，**第一步必须先调用 `prepare_product_materials`**（不要直接把网页链接或 ASIN 传给外观/版权/商标工具，也不要先绕道自行抓取）：
   - **商品页链接**：传入 `page_urls: ["<商品页URL>"]`（`page_urls` 与 `text` 合计最多 1 个页面链接）。
   - **ASIN 号**：先还原为对应站点的亚马逊商品页链接传入 `page_urls`（例如 `https://www.amazon.com/dp/<ASIN>`；若用户指定了目标站点，按站点映射为 `amazon.co.uk` / `amazon.de` / `amazon.co.jp` 等，未指定站点默认美站 `amazon.com`）；若同时提供了商品文字或图片直链，一并传入 `text` / `image_urls`。
   - **参数限制**：每次仅处理 1 个商品；`text` ≤20000 字符；`image_urls` ≤16 张图片直链（区别于商品页链接）；未使用的数组直接省略（不传 `null`）。
   - `domains` 可按需指定 `["patent"]` / `["trademark"]` / `["copyright"]` 或全选。
   - 检查返回的 `status`、`domains` 状态与 `issues`（`no_candidates` 不代表无风险）。
3. **多款商品区分**：同款多角度图可一起传入外观 `image_urls`（≤10 张）；发现包含多款不同商品时，先列出并请用户确认分别检索或指定款项。

### 候选预览与勾选

1. **先展示完整候选表**。即使有交互表单，也必须先在聊天框按以下表头输出 Markdown 表格。每个候选占一行，含不可用项，不合并、不截断，不用数量摘要代替明细。

   | 编号 | 检索类型 | 候选内容 | 图片预览 | 当前选择 | 说明 |
   |---|---|---|---|---|---|

   - 外观视图 `P1`、文字商标 `T1`、图形商标 `G1`、版权素材 `C1`，各组从 1 递增。同一素材跨组分别编号，表格、表单和后续回复始终沿用原编号。
   - 文字填写完整商标原文，预览列填“—”。图片写明视角、图案或裁图内容，按 `asset_id` 关联 `data.assets` 展示对应缩略图，无法内嵌时提供可点击的图片链接。
   - 当前选择按第 3 步填写“已选”“未选”或“不可选”。不可选项在表单中禁用，说明列写明该检索类型下的具体原因。
2. **邀请用户勾选或回复编号**。表下用本表实际可选编号示范“只查 P1、T2”“加查 C1”“取消 T2”“文字商标全选”。仅回复编号视为只查所列项，加查或取消只调整指定项。整组可按类型名称选择或跳过。
   - 调用交互式表单，每项复选框显示相同编号和候选内容，勾选状态与表格一致，支持组内全选、清空。结合商品信息推荐目标市场，同表确认第 2 节的检索条件。无复选框时请用户直接回复编号。
   - 涉及商标时，在确认区说明“每个商标词或每张图在每个国家或地区各检索一次”。展示预计检索次数 =（已选文字商标数 + 已选图形商标数）× 目标国家或地区数。选择变更后按最终范围重算。
3. **确定范围**：以用户明确指定的范围为准。未指定具体候选时，按以下规则预选并展示超时将检索的对象。
   - **文字商标**：默认勾选全部可用文字候选，包括品牌名、系列名和产品型号。不得因候选是型号、短词或字母数字组合而排除。
   - **其他组**：在用户要求的范围内预选可用的推荐项。
   - **执行**：提交后只查勾选项。超时或主动跳过确认时，按预选项和第 2 节默认条件执行，保留用户已做的修改。清空的组不查，全部清空则不发起检索。
4. **按原始标识传参**，展示编号只用于选择：
   - 外观：将选中的同款视图 URL 传入 `image_urls`，配合 `product_info` 作描述。
   - 商标：按第 4 节 C 逐项、逐市场调用。每次传完整 `data` 作为 `materials`。查文字时仅在 `text_candidate_indexes` 中放一个原数组零基索引，查图形时仅在 `visual_candidate_ids` 中放一个 `candidate_id`，另一路显式传 `[]`。
   - 版权：按所选 `asset_id` 取 `image_url` 或 `image_key`，逐张调用 `search_copyright_image`，裁图传 `input_image_type="crop"`。

## 4. 可自由组合的核心流程

### A. 外观专利

- **A1 一键套餐（推荐默认）**
  1. 提交 `submit_workflow`（完整）或 `submit_quickscreen_workflow`（快筛），保存顶层 `task_id`。有商品描述时传入 `description` 以启用关键词与自动 LOC；用户指定分类时传 `loc_items`。
  2. 间隔轮询 `get_task_status(task_id)`：`pending`/`running` 时仅轮询、严禁重提；`paused` 检查待确认项；`failed`/`cancelled` 停止并反馈错误。
  3. 需查看中间过程时，对应阶段完成后可调用 `get_stage_result(task_id, stage)`（完整：`convert_lineart` → `image_search` → `rerank` → `generate_report`；快筛：`convert_lineart` → `image_search` → `triage_lite` → `generate_report`）。
  4. `workflow_status="completed"` 后，调用 `get_stage_result(task_id, stage="generate_report", response_mode="summary")` 取 `data.report_export.download_url` 交付。

- **A2 自定义分步串联（按需裁切任意环节）**
  1. *可选预处理*：`convert_lineart` 取 `lineart_url`；`predict_loc` 取 `classifications[].id`（保留前导零与连字符，如 `"03-01"`）和 `retrieval_keywords`。
  2. *图搜*：`image_search` 传原图及可选 `lineart_url`/`loc_items`/`retrieval_keywords`/筛选条件，每页 `limit` ≤50；翻页保持图片 URL 与条件完全一致，`has_more=false` 时停止。候选池有效 1 小时，`CACHE_EXPIRED` 则从 `offset=0` 重查。
  3. *初筛*：调 `triage_candidates`（标准）或 `triage_candidates_lite`（简易），每批 ≤50。推荐传上游 `result_id`（或 `result_ids`）以节省上下文；若直接传 `patent_messages`，须传完整对象数组，禁止传摘要 `items`。
  4. *精排*：从初筛成功项中按需筛选（常用规则：排除 `triage_failed=true`，优先 `high` 再 `medium`，同档按 `similar_score` 降序，取 ≤20 篇），调 `compare_candidates_in_detail`。也可直接传 `patent_numbers` 批量精排。
  5. *导出 Word*：调 `generate_report`，传原图、匹配的 `stage`（`image_search` / `triage` / `triage_lite` / `rerank`）及 `result_id`/`result_ids`/`result_data`，可选 `search_context` 供报告展示条件。

- **A3 单点外观能力**
  - 指定单件比对：`compare_design_patent(patent_number, url/image_urls, product_description, report_lang)`，同步得 `data.comparison` 与 `data.report.download_url`。
  - 查专利附图：`get_patent_full_images`（ID 与公开号合计 ≤50，可用 `limit` 控每篇张数）。
  - 仅查分类或仅转线稿：直接调 `predict_loc` / `convert_lineart`。

### B. 图片版权

1. 对单张目标图片调用 `search_copyright_image(image_url, input_image_type, intended_use, lang)`。
   - 场景默认 `intended_use="product_promotion"`；非商品宣传或不确定时传 `other` / `unknown`。
   - 裁图传 `input_image_type="crop"`，整图传 `original`，不确定传 `unknown`。
2. 检查 `data.status`：
   - `error`：保留 `run_id` 与错误原因立即停止，不重复检索、不强行导出或拼装报告。
   - `done`：汇报 `risk_level`、`summary`、重点证据与来源链接；若 `completion_status="partial"`，必须注明 `uncompared_count` 条候选未比对。
3. 用户需要 Word 报告且 `data.report_available=true` 时，将 `data.report_request` 原样传给 `generate_report`（`stage="copyright"`, `run_id`，无需传原图、线稿、`search_context` 或 `result_id`）。

### C. 商标近似

1. 按第 2 节确认目标市场与 `nice_classes`（1–45 或不限），按第 3 节说明预计商标检索次数。已确认的条件直接复用。
2. 每个已选商标与每个目标市场的组合单独调用一次 `search_trademark`。`countries` 每次只传一个国家或地区代码，沿用已确认的尼斯分类。
   - **直接检索**：一次只传一个完整商标词 `text`（≤200 字符，保留词组）或一张图（`image_url` / `image_key` / `image_base64`，Base64 与 URL/Key 互斥）。
   - **材料包检索**：按第 3 节传 `materials` 和单个候选标识，不混传直接检索的文字或图片。
3. 按商标和市场记录各次结果，检查 `data.text_results[]` 或 `data.image_results[]` 中的 `status`、`error` 和 `data.records`。保留成功结果，逐项说明失败原因。
4. **商标 Word 报告**：随命中清单交付 `search_trademark` 实际返回的 Word 下载链接，保留完整签名参数，不重复导出。近似命中不等于风险评级。
5. 若仅返回 `data.result_id` 且需导出，确认 `generate_report` 支持 `stage="trademark"`。各路完成后，在 1 小时内用同一账号调用 `generate_report(stage="trademark", result_id=data.result_id)`，交付 `data.report_export.download_url`。每个 ID 一份，仅导出某一路时加传 `query_id`。

### D. 跨维度联合筛查

用户要求同时核查多项（如“发一个商品页/几张图，把外观、版权、商标都查一遍”）时：
1. 商品页、ASIN 或图文混合素材按第 3 节提取并确认候选，复用已确认的选择。
2. 仅执行选中的检索。若选了外观，先提交异步工作流或启动自定义步骤，等待期间可并行执行已选的版权、商标检索。
3. 按所选维度交付外观结果（含 Word）、版权结果（按需导出 Word）、商标命中清单及 Word 报告，标明各自的检索条件与未完成或失败项。

## 6. 输出与交付标准

每次执行后清晰呈现：
1. **检索范围与生效条件**（地区、品类/分类、法律状态、时间范围或检索词/图形对象）。
   - **外观专利检索关键词**：逐一列出 MCP 返回的全部关键词，保留原文和完整词组。完整筛查和快筛的结果摘要未列出关键词时，调用 `get_stage_result(task_id, stage="image_search")` 核对图搜阶段结果。
   - 区分实际用于图搜的关键词与 `predict_loc` 仅推荐的 `retrieval_keywords`。无法确认是否采用时标注“使用情况未确认”。未返回关键词时注明“MCP 未返回检索关键词”，不从商品描述自行补写。
2. **核心结论与重点发现**：
   - 外观：候选总数、重点专利公开号、相似点/差异点、风险等级。
   - 版权：风险等级、重点作品/角色/图案证据及来源链接、未比对数量（如有）。
   - 商标：按文字路/图形路分别列出近似命中关键信息与各路查询状态。
3. **交付物**：直接提供可点击的 Word 下载链接（保留完整签名参数）；若仅做前置步骤，给出简明的下一步可选操作（如是否继续精排、导出 Word或生成其他格式报告 或加查其他维度）。
4. **工具调用计数与积分消耗反馈**（每次执行结束必附）：以紧凑表格向用户反馈 MCP 服务返回的工具调用计数与积分消耗情况，**严格以 MCP 实际响应为准**，不自行估算价格或编造数值：
   - 列表字段：`工具名`、`调用计数（总次数 / 成功 / 失败）`、`关联标识`（如 `task_id` / `run_id` / `request_id`）、`积分消耗（MCP 返回值）`。
   - 汇总规则：
     - 如实提取 MCP 响应中返回的工具调用计数、积分消耗、计费状态及剩余额度（如有），并给出本次总调用次数与总积分消耗合计。
     - 某次响应未返回积分字段时，该项如实注明“MCP 未返回积分消耗”（免费工具标注“免费”），不自行换算金额。
     - 仅统计本次任务真实发起的调用；轮询类工具（如 `get_task_status`）合并展示总次数。
