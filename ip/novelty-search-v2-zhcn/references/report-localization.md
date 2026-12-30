# 按交付语言生成报告

完整查新按[入口](../SKILL.md)确定报告语言，写入 `task.json` 的 `language` 并核对生成的 `report-data.json`。工具调用、CC 和复核沿用工作语言。排序评测按[独立协议](ranking-evaluation.md)执行。

## 选择模板和词表

| 报告语言 | 出稿方式 |
|---|---|
| `zh-CN`、`en-US` | 使用共用模板和对应语言文案 |
| 日语 | 使用随包词表，设置 `ja-JP` 后直接出稿 |
| 其他语言 | 沿用默认模板结构，准备任务词表 `report-locale.json` |

报告语言需要自备词表时，按[统一出稿流程](prepare-report.md)在任务目录运行下列命令，将示例标签换成报告语言。先生成词表，逐项补齐空值，再出稿。同版同语种可复用已核实的词表。

```sh
node "$skill_dir/assets/report-author.mjs" --locale fr-FR > report-locale.json
node "$skill_dir/assets/report-author.mjs" report-data.json output/report.html report-locale.json
```

键为界面文案或标点，英文释义见 `assets/report-static.en.json`。值用纯文本，保留 `{n}` 数字位置、分隔符和必要空格。简中、英文以外的检索标签按[回执组装](prepare-report.md#任务清单)在清单填写 `searchLabels`。

材料不足的未决项按 RPT-25 用报告语言简述，逐篇评价、对照表和附录均不展示取材诊断。工作记录中的理由译文和原始引句仍按下文处理。

## 区分译文与原始证据

用目标语言撰写标题、关系简称、摘要、结论、逐项理由、读图观察、建议和附录说明。保留原始回执、引句及上下文、检索式、公开号、证据位置和原图字节。按下表填写展示副本。

| 内容 | 目标语字段与核对依据 |
|---|---|
| 专利标题 | 按[逐篇核对专利标题](prepare-report.md#逐篇核对专利标题)填写 `titleTranslation`。表头、正文和阅读器同版同题 |
| 完整特征 | 按原序填 `plan.feature_texts`。来源绑定沿用 `plan.features`、`feature_evidence[].feature` 及生效比对的原始特征键 |
| 矩阵摘要 | 按公开号和原始特征核对逐格草稿，译文填 `text` |
| 判断与复核理由 | 仅翻译语言不同或混有双语小标题的项。在 `documentAnalysis[公开号].reasonTranslations[原始完整特征]` 下填 `reason: {"source":"生效回执的完整理由","text":"报告语言的完整译文"}`，复核用 `reviewReason`。保留限定、否定、例外和原文短语，标题单用目标语。详情和全文阅读器共用译文 |
| 证据标签 | 生成器沿用原定位。正式段号保留方括号和前导零，如 `Description [0038]`。段序用 `Description · paragraph 24`，权项用 `Claim 1`。有原图印号依据才标图号，仅有页序时用目标语标图页 |

## 手工填写与回读

默认出稿使用生成器。仅在客户指定 HTML 样版时按 RPT-22 复制样版填写。设置 HTML 的 `lang` 与书写方向，翻译可见标签、无障碍说明、各章正文及矩阵、详情、证据页签和全文阅读器的导航。模板 head 中的 `<script type="application/json" id="report-locale">` 写入同份词表的 `words` 对象，按 JSON 编码并将小于号转义为 `\u003c`。保留阅读器脚本、CSP 和证据锚点。

按所选格式核验成品。交付 HTML 时检查封面、证据格、附图页签、弹窗的关闭、放大、返回及打印视图。对照词表核验动态控件，确认分析用目标语、引句与生效回执逐字一致、缩略图和弹窗指向标签对应的原图。生成器报语言或来源不符时按公开号和特征回查当前回执，修正展示译文、重新生成并复查。
