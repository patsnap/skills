# 整案操作

脚本路径相对于本技能目录，工作目录使用独立、可写的绝对路径。请在已授权的环境运行。入口按需在工作目录创建 Python 环境并安装所列依赖。只交付最终申请文件，不打包工作目录。

## 准备材料

执行 `python3 scripts/run_case.py init --case-dir "<工作目录>"`。创建项目用 `project_create`，项目类型为 `sep_drafting_mcp`。保存本次返回的项目编号，恢复任务时核对项目归属，避免重复创建或跨案混用。

未提供权利要求时用 `draft_claim_set`，以 `text` 提供本案事实，按需另传标准和提案原文。按本案实际工具声明填写。检查业务成功且有正文，核对后将从 1 连续编号的权利要求全文保存为 `claims.md`，不混入评语。

准备[实施例输入](single-example.md)及下列 `case.json`。示例值替换为本案真实材料。没有确认的可选信息直接省略。

```json
{
  "project_id": "本案项目编号",
  "chapters": {
    "title": {"text": "方案的核心处理"},
    "technical_field": {"title": "核定题名"},
    "background": {"text": "技术领域、已有做法及其问题"},
    "summary": {"confirmed_effects": "已确认的效果"},
    "abstract": {"representative_claim_no": 1}
  },
  "abstract_figure_no": 1,
  "output": "申请文件.docx"
}
```

摘要选择能代表主要方案的独立权利要求及附图。脚本将权利要求全文传给实施例和发明内容，将所选独权原文传给摘要。技术领域传题名，附图说明取实际图件信息，无须给这四章补传空白或重复的 text。可按需要在 case.json 中选用[开头与结尾段落](embodiment-opening-closing.md)，在 case.json 的 embodiment_boilerplate 中指定领域与段落标题，例如 `{"domain":"3GPP 无线接入网","opening":["附图引导"],"closing":[]}`。只选有依据且不与正文重复的段落。

## 生成与检查

每步执行 `python3 scripts/run_case.py <阶段> --case-dir "<工作目录>"`，根据材料进度依次替换阶段名。

- `text` 生成各章及实施例。逐项核对正文，清除正文之外的说明。只改受影响的内容。实施例修订按单例说明保存。其他章节需要修订时可在 case.json 的 chapter_files 中将章节名映射到工作目录内的修订文件名。
- `figures` 根据[单幅图规格](figure-reference.md)生成并下载图片。若已出图但下载中断，保留原回执和输入，在同一工作目录重跑 `figures`，只补下载缺失或校验不通过的图片。不要为重试下载而重新出图。打开每幅图核对，尤其检查判断出口、消息方向、时域区间及边界。改图后只重跑受影响的请求。
- `word` 按实际图件撰写附图说明，用[申请文件模板](../assets/cn-application-template.docx)装配。检查图题顺序与图号、跨章节术语和引用。若需修改，保留原稿并指定新的输出文件名再装配。
- `finish` 核对成稿是否与当前材料一致。结构检查不能代替内容和图面核对。

仅复核并重新交付同一成稿时，直接对原工作目录执行 finish，不新建项目。检查通过后，使用客户端附件功能（如 present_files）仅展示最终 Word，文件位置只用于定位附件。用一句话确认，内容按主技能的“最终回复”执行。

等待出图时，可运行 `python3 scripts/run_word.py --case-dir "<工作目录>" --prepare-only` 提前准备 Word 依赖。此步无需正文或图片，不生成 Word。整案仍按上述 `word` 和 `finish` 步骤完成。若只需从齐全的本地材料独立装配，可运行 `python3 scripts/run_word.py --case-dir "<工作目录>" --output "<新文件的绝对路径.docx>"`。两种装配方式都复用该工作目录的环境。

`run_case.py` 的生成阶段加 `--prepare-only` 只在本地校验请求参数，不安装依赖。调用失败先检查原因，确认可以重试时用 `--retry-failed` 补做失败项。已成功且输入未变的请求沿用原结果。不可用时说明受影响的部分，不自行修改配置或绕过校验。工作目录含案卷与回执，勿对外分享。

仅处理单个阶段时，按请求使用对应工具。批量处理可执行 `python3 scripts/run_batch.py --kind <类别> <输入文件> --output <新回执文件>`。类别使用章节名、embodiments 或 figures。实施例、发明内容、摘要还需指定 `--claims-file <完整权利要求文件>`。仅撰写一章时，在输入文件中并列填写 project_id 和以章节名为键的实际请求对象。
