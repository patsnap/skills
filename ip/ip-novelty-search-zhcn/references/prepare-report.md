# 从本次任务的回执组装报告

## 统一出稿流程 / Shared report workflow

所有语言、首次出稿和补发都按本页执行。报告语言写入 `task.json` 的 `language`，简体中文用 `zh-CN`，英文用 `en-US`。工具的 `language` 取 `working_language`，取文和按编号比对的 `material_language` 按完整查新入口设置。两版共用回执、定稿、文献顺序、特征编号、附图和核验规则。生成器从同一个 `assets/report-template.html` 和 `assets/report-template.docx` 出稿，仅翻译界面与写作内容。原文引句、用户输入、来源定位和图像保持原样。

Use this workflow for all default editions. Set `task.json` language before drafting. Use `zh-CN` or `en-US` for Chinese or English. Keep original text, evidence and document order intact. The commands below are shared. Do not fill a default template by hand or build a replacement script. Only an explicit customer template overrides its own format under RPT-22.

在任务根目录运行本次加载的 Skill 脚本，`skill_dir` 指向该包的根目录。生成器使用 Node 和 Python 3 标准库。请求、回执、逐格草稿和分析文件保存在任务目录，交付目录仅放成品。默认报告不手填、不另写脚本拼装、不覆盖已交付的文件。客户明确指定样版时，仅对应格式按 RPT-22 填写和核对。

## 任务清单

**混合文献也使用同一份清单。** 按最终 D1～D5 顺序填写 `publications`。专利用完整公开号，论文用 `paper:<paper_id>`，网页用 `website:<website_id>`。代码直接从 CC 的 `source` 拼接原始 ID，保留大小写和连字符。相同的键用于 `documentAnalysis`、`novelty.documents[].publication` 和 `ccByPublication`，不在面向读者的段落里展示。只有专利需要写入 `details`，无专利时传空数组。非专利从生效 CC 的 `result` 或有逐项判断的 `MaterialInsufficient` 诊断读取同版文字及位置，不能从搜索片段重建补取过的正文。组装报告只读已核验的回执。

`searches` 按调用顺序列出全部路线。论文和网页记录分别带 `search_type` 为 `paper`、`website`，失败时也能识别路线。检索数量按各路实际返回和分类型标识去重统计，不把返回量当作总命中量。

HTML 和 Word 的在先文献、对照表和附录列表自动展示标准化当前申请人（`ANCS`）。脚本按完整公开号和专利 ID 复用首次核验且有申请人的检索回执，缺失时读取取材回执的 `source.applicants`。两处都缺失时省略，不从正文推断，也不手填或翻译名称。

Word 列表和正文中的正式专利公开号复用同版取文回执的 `detail_url`，缺失时从同一公开号和专利 ID 的已核验检索预览补齐。没有对应链接时保留纯文本。HTML 的逐项证据按特征编号定位，同一行的重复目标只展示一次。

将本次实际文件写入 `task.json`。以下为受控路径示意，公开号逐字使用取文回执的完整版本，按最终入选顺序排列。

```json
{
  "working_language": "ko-KR",
  "language": "zh-CN",
  "publications": ["示例甲", "示例乙"],
  "extract": "extract.json",
  "details": ["details.json"],
  "ccReceipts": [
    {"initial": "initial.json", "retries": [{"input": "retry-input.json", "receipt": "merged.json"}]}
  ],
  "searches": [{"input": "search-input.json", "receipt": "search.json"}],
  "analysis": "analysis.json",
  "notes": "notes.json"
}
```

| 字段 | 填写依据 |
|---|---|
| `working_language` / `language` | 分别为会话与工作空间卡片语言、报告语言 |
| `extract` | 定稿特征和出处，可用 `{features, feature_evidence}` |
| `publications` / `details` | 依最终排名列文献键。仅专利逐篇提供同版 `sections` 和 `evidence_index.entries` |
| `searches` | 按执行顺序列全部检索输入和回执，包括失败项。译后的目的写入该项 `purpose` |
| `searchLabels` | 简中、英文用内置标签。其他报告语言逐项填写 `semantic`、`boolean`、`references`、`matched`、`returned`、`added`、`partial`、`error`、`family`、`paper`、`website` |

有限定时按[公开版本核验](publication-versions.md)填写 `publicationScope` 和适用的 `scopeReceipts`。脚本从 `searches` 和 `details` 自动读取 `version_checks`。版本、日期或链接冲突时先核对原回执。仅缺链接时按上文保留纯文本。影响判断时回到 HST-1、5，在剩余额度内补证并更新受影响的判断，再按新定稿组装。仍未解决时按 CON-7 说明局限。

### 确定逐篇生效依据

- **单次 CC**。直接列 `"ccReceipts":["batch.json"]`。
- **同组重试**。按示例列初次回执和完整重试链。脚本核对 `retry_from` 后取末次合并回执。
- **独立补证**。另列在 `ccReceipts`。同篇出现多次时用 `"ccByPublication":{"示例乙":"single.json"}` 指定生效回执。
- **独立复核**。按 `"reviews":{"示例甲":{"原始完整特征":"review.json"}}` 绑定。缺逐格诊断或同版引文时先核对已有材料和回执。按 CMP-7 处理未决格，判断留空并说明影响。
- **无合格文献**。`publications`、`details`、`ccReceipts` 均填空数组，保留检索记录。

## 逐篇核对专利标题

在 `analysis.json` 的 `documentAnalysis[完整公开号]` 下填写 `titleTranslation`。受控示例为 `{"source":"集水装置示例","language":"de-DE","text":"Beispiel einer Wassersammelvorrichtung"}`。

1. `source` 逐字取该版取文标题，草稿首格的 `sourceTitle` 供核对。`language` 填报告语言。无标题时省略该项，以公开号标识。
2. `text` 优先用同版目标语标题，原题符合时照录。否则忠实翻译完整标题，保留型号、缩写、数值及限定。论文和网页用来源题名。原件、引句、申请人和检索式保持原样。
3. 换版或换交付语言后重核。生成器检查来源绑定和部分文字混用。逐篇核实译义，在所选格式的矩阵、逐篇分析和适用的 HTML 阅读器中确认同号同题。

## 逐格概括与出稿 / Draft, render and verify

1. 运行 `node "$skill_dir/assets/prepare-report-data.mjs" --draft task.json notes.json`。按文献键、完整特征和 `fact_sha256` 定位，逐格核读返回的文献、原特征、判断和完整理由。**只改 text**，以该格证据写一句具体对应或缺口，每格最多 100 个 Unicode 字符。已判格的短理由可直接沿用。不得按数组下标分配摘要、套用 02 章的两列、截断长理由或把未决改写成未公开。补证或复核后重新生成不同名的草稿，按同一语言、文献、特征、事实指纹复用未变的短句。原图仍按 HST-8 保存。
2. 参考 `assets/examples/report-data.json` 准备两版共用的 `analysis.json`。按 RPT-25 保留已确认的事实。因材料不足待核实的文献，在 `solutions[].novelty.documents[].difference` 按报告语言写 RPT-25 的固定短句。`documentAnalysis[文献键].relevance` 只写纳入依据。仅影响结论时在总览或局限中说明影响。以上字段均用报告语言，勿复制未决格的诊断原因。

   保留 `title`、`scope`、`notice`、`overview`、`passages`。在 `plan` 填写 `feature_labels` 和 `solutions`，在顶层 `solutions` 逐方案写两项判断、路线和建议。有截止日时 `cutoff_date` 用用户确认的 YYYY-MM-DD，与 `publicationScope` 一致，正文说明是否含当天。按需保留 feature_texts、reasonTranslations、printedFigures、missingImages、supplement、locale。逐篇判定可用 feature_numbers 指定决定性特征，省略时链接本方案全部特征。无需抄写材料、特征原文、证据、检索记录、摘要数组或逐篇判定的 references。
3. 在任务根目录组装，按 HST-8 核对引用原图，最后执行生成命令。组装脚本只新建文件，重跑用新文件名，底稿和清单放在同一目录。更换 notes 文件时同步更新清单。已保存同版定稿时，追加导出直接从生成命令开始。

   ```sh
   node "$skill_dir/assets/prepare-report-data.mjs" task.json report-data.json
   mkdir -p output
   node "$skill_dir/assets/report-author.mjs" report-data.json output/report.html
   ```

4. 生成器先核对回执、引文和原图，再逐份回读临时成品并自动运行 `assets/check-report.py`。每份通过后才移到交付路径并打印文件名。默认先 HTML、后 Word。指定单一格式时，在生成命令末尾加 `--html-only` 或 `--word-only`，只出 Word 时仍传 HTML 路径用于确定目录。使用实际打印的文件名。

   Draft notes with step 1, editing only each cell’s `text` (up to 100 Unicode characters). Prepare the analysis and verified originals, then run step 3. Use only the printed paths. The renderer checks the files before publishing them. Inspect the actual output against the evidence. For a single format or retry append `--html-only` or `--word-only` to the same render command.

5. 仅核验实际输出的格式。HTML 按[HTML 核对](author-html.md)执行，Word 按下方规则执行。各格式均逐项核对判断和证据。来源指纹不能代替逐格核读，须确认短句中的对象、否定、数字和限制与生效理由相符。续做旧稿时可读旧 summaries 数组，新稿统一使用脚本生成的 summaryByFeature。沿用已有文件时，以实际路径运行 `python3 -I -S "$skill_dir/assets/check-report.py" report-data.json output/report.html "output/Example report · Word.docx"`（按实际交付格式替换文件名），再按 RPT-29 交付。结构检查不代表浏览器、打印或原生 Word 已核验。

## 成品要求与重试 / Output and retry

HTML 屏幕矩阵按定稿顺序并列全部入选文献，五篇时同表五列。Word 分组不改变文献顺序、逐格短句或证据归属。两个版本不得展示论文、网页的内部键。

Word 保留封面、正文五章、附录 A 和 B。有已嵌入的附图时，在附录 C 按原图去重展示大图，标注来源及对应特征，大图可返回对照表的对应单元格。封面明确风险针对主评方案的完整组合。矩阵每组最多并列三篇，五篇时按 D1–D3、D4–D5 分两表，重复特征列并保持文献编号连续。每格保留判断状态、与 HTML 一致的短句和已有的复核标记。专利列表展示已核验的标准化当前申请人，公开号链接至同版智慧芽详情页。缺失的信息省略。逐篇对照保留文献标题、公开号或来源、公开日、技术关系、判断与简要理由。长理由用已核对的矩阵短句概括，按 RPT-25 保留材料不足的限制及复核记录。短句下方列出本格生效文字引文的来源位置，如“说明书[0012]、权利要求3”。同格重复位置只列一次，按报告语言展示。没有文字定位时省略，不推测段号。来源位置下方按比例嵌入该格生效判断实际引用且已核验的附图，图下用纯文本标注原图号和对应的附录编号（如“图1 · 附录 C1”）。同格同页只放一次，缺图写明原因，无图不补示意图。专利原文和读图说明在 HTML 展开。Word 目录仅列出链接到对应一级标题的章节和附录名称。正文页脚保留自动页码。核对目录和返回对照表的链接均指向唯一书签。正文用 D1、D2 等纯文本编号标注文献，外部来源保留链接。语义检索用检索目的概括，布尔和引证检索保留原始输入。核对两版的结论和评价范围一致。

文件检查失败时按报错修正底稿或恢复当前包的同版文件，重新生成对应格式，再打开核对。Word 失败保留合格的 HTML，重试只出 Word。缺少 Python 3 时，Node 仍可核对 HTML 模板、脚本及写入内容，须另行核对实际结构和证据并说明未运行独立检查。缺少 Node、模板无法恢复或仍失败时，保留定稿和证据，只交付核验过的格式并说明缺口。不得改用简版报告或把旧稿当作本次成品。
