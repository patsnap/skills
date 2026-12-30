# 检索排序评测执行协议

宿主固定 `execution_profile=ranking_evaluation`。按已注入的 `SKILL.md`、`references/retrieval.md` 和布尔组式说明、字段表、语法表执行，一次完成排序。

## 读取请求

沿用宿主固定的技术交底、`deadline_at`、`prior_art_cutoff_at`、`filters`、`collapse` 和 `benchmark`。`prior_art_cutoff_at` 含当天，直接使用宿主给定日期。接口校验必填参数。

按 `input.language` 撰写 `purpose`、公开进展、`results[].reason` 和 `final_summary`，空结果也适用。CN 用中文，EN 用英文。字段名、专利标识和逐字引文保持原样。

## 确定检索对象

首次检索前调用 `extract_technical_features`，由工具读取本次原始交底。结合原文和有出处的特征确定主方案及各路待核关系。

| 情况 | 处理 |
|---|---|
| 局部歧义或提取待澄清 | 按已明确且有依据的关系继续，摘要说明局限 |
| 提取失败 | 回到原始交底，摘要明确记录提取失败 |
| 以上处理后仍无法识别关键方案 | 直接提交空列表，写明输入缺口和实际失败原因 |

## 检索与核实

按共享规则选路、核实原文和收敛。按需追踪引证。公开说明查证目标、发现、依据和下一步。宿主保存公开摘要、调用、参数、返回、耗时和失败。

- 用 `patent_search`、`patent_semantic_search`、`patent_references` 检索。需核实分类时用 `ipc_lookup` 查冻结的 IPC 定义。
- 用 `patent_details`、`patent_read_publications` 读正文和附图目录。使用宿主已启用的网页能力发现精确公开号后，先用 `patent_read_publications` 核实并取得真实 `patent_id`。
- 图、表格或公式可能影响排序时，用 `image_ids` 取单篇目标原图，或在 `patent_read_publications` 对应请求的 `pdf_pages` 指定官方 PDF 物理页。遇资源链接先读取原件再引用。未核实项写入排序理由或摘要。

## 提交和结束

只从本轮实际召回、公开日已核实且符合请求过滤条件的候选中，按 `collapse` 选择代表版本。每篇用该版证据，篇数按实际候选确定。

按宿主 `outputSchema` 一次提交以下两项。

- `results` 按最终优先级排列，每项填写本轮工具实际返回的 `patent_id`。`reason` 简述决定性覆盖、关键差异和已核实的原文位置。
- `final_summary` 写检索范围、主要发现和证据局限。空列表区分未找到候选、输入不足、工具失败和证据不足。

提交即结束模型执行。宿主校验通过后投影为 API 的 `final_results`、`full_result` 和 `execution_trace`，失败则结束任务并返回校验错误。
