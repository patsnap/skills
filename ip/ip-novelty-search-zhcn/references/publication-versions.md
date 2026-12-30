# 完整查新的版本核验

选引证起点、合并同族、确定前五篇和逐篇比对前，核验各路命中及用户提供的版本。重试、续跑和交付前复核。原始命中、数量、分页、公告日期和回执原样保留。

## 按公布局和种类确定用途

结合智慧芽记录、年代和公报名称判断。下表左列只供追查，技术证据和比对名额留给核实的公开文本。完整公开号取自实际回执。

| 线索 | 同申请追查方向 |
|---|---|
| GB D0 / DK D0 / NO D0 | GB A、B / DK A、B 类 / NO A、B、C 类 |
| SE D0 | 可查阅的申请文本或 C2，核实开放日 |
| FI A0 / FI U0 | A、A7、B / U1 |
| HU D0 / HU V0 | A1、B / U |
| IT A0 / IT V0 | A1、B / U1、U3 |
| EP A3、A4 | 申请文本和引证 |
| EP C0 / DE D1、D2、A5 | 实际公开文本 |

- **逐件取证**。AP A0、D0 核对库内号码，IL A0、D0 查开放记录，BR D0、ES A0 查历史公报，AU A0、P0 查申请关系。仅纳入有公开记录的版本。
- **按实际披露核读**。SE L 限摘要。BE、RO、SE 的 A0、MD A0、U0 和 FR A3 可核查技术内容。缺机器文本时查同版扫描件、PDF 或案卷，记录实际开放日和位置。

## 查同申请并选版

1. 有 `version_selection` 时按 `candidate_ids` 从 `patents` 和 `supplements` 取候选。补查版单列，检索得分留空。`unresolved_notices` 留待补核。
2. 用户直接提供公告号或 ID 时，用 `get_patent_details` 取该记录。查同申请版本时，按检索或取文回执的 `version_checks` 核对公布局和申请号。仅有同族关系或单版记录时，列出已核实的版本和日期，说明其他版本尚未核实。按各版自身的公开日筛选，上表左栏的版本只作线索，其余按上节逐件核实。归属或日期不明、缺少合格正式版时记录缺口。其他申请和 WO 独立评价。
3. 在 `task.json` 填写下节记录，逐版核对公布局、公开日和用户硬限定。用该版 ID 调 `get_patent_details`，定位摘要、说明书、权项和附图。相同关系均充分公开时选较早版，仅 B 版证实时用 B 版公开日。日期缺失、冲突、缺材料、服务失败分项记录并补查。零命中以成功回执为准，否定新颖性须有充分公开证据。

## 选版记录与复核

- `publicationScope` 如 `{"offices":["GB"],"cutoff_date":"2023-08-16","inclusive":false}`。保留用户原始日期，严格早于填 `false`，含当天填 `true`，报告与此一致。
- 检索参数 `filter.publication_date` 用 `YYYY-MM-DD`，工具包含当天。要求严格早于某日时，检索上限取前一日。不限日期时省略两处日期及包含标记。
- 历史记录在 `publicationScope.evidence` 按规范公开号写入 `published`。未公布填 false，已公布填 true，附同版公开日 `date` 和依据位置 `locator`。
- 有申请人、IPC 等硬限定时，用拟选公开号与原条件做布尔补查，回执路径列入 `scopeReceipts` 数组。核对同号同 ID 命中、正文和分类，缺项补查。
- 将原始回执列入 `searches` 和 `details`，含直接取公告的回执。选引证起点和前五篇前，有 Node 时运行 `node "$skill_dir/assets/publication-policy.mjs" task.json` 查看逐版 `reason`。通过范围检查后核读正文。
- `publications` 按[任务清单](prepare-report.md#任务清单)混排全部定稿文献，专利填选定正式版的完整公开号，论文填 `paper:<paper_id>`，网页填 `website:<website_id>`。出稿和保存时脚本自动关联核验记录与同版取文回执。

## 引证与换版

`CITEORCITEDBY` 合并两个方向。逐篇依据明确标出引用方和被引用方的记录说明谁引用谁。仅有合并命中或公开日期时，标注“引证方向未核实”。

完整查新显式列出合格起点并设 `include_source_family=false`。逐页核对请求、`source_family.publication_numbers` 和实际执行的 `CITEORCITEDBY`，含零命中页。起点增漏或失格时归档旧回执，重查并替换 `searches` 失效项。

按正式版 ID 去重、重排、补位，数量不足据实交付。正式 CC 后换版按 HST-1、5 处理，仅更新受影响的比较和判断，额度不足时记录缺口。`searches` 保留原始命中，`details` 仅列专利取文回执，`publications` 仅列定稿对比版本。对话、建议、HTML、Word 的引文、图号、`detail_url` 和工作空间 ID 均与同版回执一致。工作空间另保留其他合格命中。
