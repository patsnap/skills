#!/usr/bin/env python3
"""Assemble a SEP application from completed local materials without calling MCP."""

import argparse
import hashlib
import json
import re
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
from example_content import example_label, EXAMPLE_HEADING, markdown_label, example_body


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def read_text(path):
    return path.read_text(encoding="utf-8-sig").strip()


def check_manuscript(text):
    """Reject drafting notes without discarding a technical passage after them."""
    for line in text.splitlines():
        label = markdown_label(line).strip("【】[]* \t")
        if re.match(r"^(?:正文外说明|撰写说明|供核对|待发明人确认|需发明人确认的事项|"
                    r"使用提示|撰写建议|内部备注|调用回执|待确认事项|本例撰写说明|"
                    r"权利要求支持性分析)(?:$|[：:（(，,。 ]|以下)", label):
            raise ValueError("正文中含有工作备注，请将其与技术正文分开，核对修订稿后再生成。")
    return text


def load_case(case):
    chapters = read_json(case / "chapters.json")
    for key in ("title", "technical_field", "background", "summary", "abstract"):
        if not chapters.get(key, "").strip():
            raise ValueError(f"Missing chapter: {key}")

    claims = re.sub(r"\A\s*#{1,6}\s*权利要求书\s*\n", "", read_text(case / "claims.md"), count=1)
    if not claims.strip():
        raise ValueError("claims.md has no claims text")
    results = read_json(case / "embodiments-receipt.json")["results"]
    figures_input = read_json(case / "figures-input.json")["figures"]
    titles = {item["figure"]["figure_no"]: item["figure"]["title"].strip() for item in figures_input}
    if not results or set(results) != {str(i) for i in range(1, len(results)+1)}:
        raise ValueError("实施例须从 1 连续编号")
    expected = {str(i) for i in range(1, len(figures_input)+1)}
    if not titles or set(titles) != expected or not all(titles.values()):
        raise ValueError("附图须从 1 连续编号且每张都有图名")
    examples = []
    pictures = []
    for i in range(1, len(results)+1):
        revised = case / f"embodiment-{i}-revised.md"
        if revised.exists():
            text = read_text(revised)
        else:
            item = results[str(i)]
            if item["status"] != "success":
                raise ValueError(f"Embodiment {i} has no successful result")
            text = item["response"]["data"]["content"]
        text = example_body(check_manuscript(text), i)
        if not text.strip():
            raise ValueError(f"Embodiment {i} has no body text")
        examples.append(text)
    for i in range(1, len(titles)+1):
        image = case / "figures" / f"fig{i}.png"
        if not image.is_file():
            raise ValueError(f"Missing image: {image.name}")
        pictures.append((titles[str(i)], image))

    drawing_description = chapters.get("drawing_description", "").strip()
    if not drawing_description:
        drawing_description = "\n\n".join(
            f"图{i}：{title}" for i, (title, _) in enumerate(pictures, 1)
        )
    for value in (claims, drawing_description, *(chapters[k] for k in ("title", "abstract", "summary", "background", "technical_field"))):
        check_manuscript(value)
    return chapters, claims, drawing_description, examples, pictures


def without_section_heading(text, *names):
    lines = text.strip().splitlines()
    while lines:
        label = re.sub(r"^#{1,6}\s*", "", lines[0].strip()).strip("* ").rstrip("：:").strip()
        if label and label not in names:
            break
        lines.pop(0)
    return "\n".join(lines)


def load_boilerplate(selection):
    if selection is None:
        return {"opening": [], "closing": []}
    if not isinstance(selection, dict):
        raise ValueError("embodiment_boilerplate must be an object")

    reference = SCRIPT_DIR.parent / "references/embodiment-opening-closing.md"
    passages = {}
    domains = set()
    domain = group = entry = None
    for line in reference.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            domain = line[3:].strip()
            domains.add(domain)
            group = entry = None
        elif line.startswith("### "):
            group = {"开头": "opening", "结尾": "closing"}[line[4:].strip()]
            entry = None
        elif line.startswith("#### "):
            entry = (domain, group, line[5:].strip())
            passages[entry] = (domain, group, [])
        elif entry and line.strip() and not line.startswith("适用条件："):
            passages[entry][2].append(line.strip())

    domain = selection.get("domain")
    if not isinstance(domain, str) or domain not in domains:
        raise ValueError("embodiment_boilerplate.domain must match a reference domain")
    # Accept existing case manifests while new manifests use the visible headings.
    prefix = {"3GPP 无线接入网":"ran", "3GPP 核心网":"core", "Wi-Fi 无线局域网":"wifi",
              "音视频编解码与媒体处理":"media", "无线电能传输":"wpt"}[domain]
    aliases = {prefix + "-" + k: v for k, v in {'opening-figure-guide': '附图引导', 'opening-example-relationship': '实施例之间的关系', 'closing-device': '装置实现', 'closing-medium': '存储介质'}.items()}
    result = {}
    for group in ("opening", "closing"):
        identifiers = selection.get(group, [])
        if not isinstance(identifiers, list) or not all(isinstance(i, str) for i in identifiers):
            raise ValueError(f"embodiment_boilerplate.{group} must be a list of passage IDs")
        identifiers = [aliases.get(i, i) for i in identifiers]
        if len(set(identifiers)) != len(identifiers):
            raise ValueError(f"Duplicate embodiment boilerplate ID in {group}")
        result[group] = []
        for identifier in identifiers:
            passage = passages.get((domain, group, identifier))
            if not passage or passage[:2] != (domain, group) or not passage[2]:
                raise ValueError(f"Unknown or incompatible {group} passage for {domain}: {identifier}")
            result[group].append(" ".join(passage[2]))
    return result


CLOSING_COVERAGE = {
    "device": re.compile(
        r"(?:装置|设备|硬件|芯片)(?:的)?(?:实现|实施例|实施方式|结构)"
        r"|(?:终端|基站|网元|站点|装置|设备|控制器|芯片).{0,30}(?:包括|包含|设有)"
        r".{0,85}(?:处理器|处理单元|处理电路|控制电路|存储器)"
    ),
    "medium": re.compile(
        r"(?:计算机可读)?存储介质.{0,35}(?:存储|记录|承载|包含|包括|保存|执行|实现)"
        r"|(?:存储|记录|保存)于.{0,20}存储介质"
        r"|(?:程序产品|计算机程序).{0,38}(?:存储|执行|实现|指令)"
    ),
}


def remaining_closing(selection, closing, examples):
    if not closing:
        return []
    paragraphs = [
        " ".join(p.splitlines())
        for example in examples
        for p in re.split(r"\n(?:[ \t]*\n)+", example)
    ]
    remaining = []
    for identifier, passage in zip(selection["closing"], closing):
        group = {"装置实现": "device", "存储介质": "medium"}.get(identifier, identifier.rsplit("-", 1)[-1])
        pattern = CLOSING_COVERAGE.get(group)
        if any(passage == p.strip() or (pattern and pattern.search(markdown_label(p))) for p in paragraphs):
            continue
        remaining.append(passage)
    return remaining


def add_inline(paragraph, tokens):
    bold = italic = False
    for token in tokens:
        if token.type in {"strong_open", "strong_close"}:
            bold = token.type == "strong_open"
        elif token.type in {"em_open", "em_close"}:
            italic = token.type == "em_open"
        elif token.type in {"softbreak", "hardbreak"}:
            paragraph.add_run().add_break()
        elif token.type in {"text", "code_inline", "html_inline"}:
            run = paragraph.add_run(token.content)
            if bold:
                run.bold = True
            if italic:
                run.italic = True
        elif token.type not in {"link_open", "link_close"}:
            raise ValueError(f"Unsupported inline Markdown: {token.type}")


def append_markdown(doc, markdown, parser):
    tokens = parser.parse(markdown)
    lists = []
    for index, token in enumerate(tokens):
        if token.type in {"bullet_list_open", "ordered_list_open"}:
            lists.append([token.type, int(token.attrGet("start") or 1), None])
        elif token.type in {"bullet_list_close", "ordered_list_close"}:
            lists.pop()
        elif token.type == "list_item_open":
            listing = lists[-1]
            listing[2] = f"{listing[1]}. " if listing[0] == "ordered_list_open" else "• "
            listing[1] += 1
        elif token.type in {"heading_open", "paragraph_open"}:
            paragraph = doc.add_paragraph(style="Heading 3" if token.type == "heading_open" else None)
            if lists:
                from docx.shared import Cm
                paragraph.paragraph_format.left_indent = Cm(0.55 * len(lists))
                if lists[-1][2]:
                    paragraph.add_run(lists[-1][2])
                    lists[-1][2] = None
            add_inline(paragraph, tokens[index + 1].children)
            if token.type == "heading_open":
                for run in paragraph.runs:
                    run.bold = True
        elif token.type in {"fence", "code_block"}:
            doc.add_paragraph(token.content.rstrip("\n"))
        elif token.type not in {
            "inline", "paragraph_close", "heading_close", "list_item_close", "hr",
        }:
            raise ValueError(f"Unsupported block Markdown: {token.type}")


class SectionWriter:
    """Fill the template's existing blank paragraphs; extend only this section."""

    def __init__(self, paragraphs):
        from copy import deepcopy
        from docx.oxml.ns import qn
        self.slots = [
            p for p in paragraphs
            if all(e.tag == qn("w:pPr") for e in p._p)
            and not p._p.xpath("./w:pPr/w:sectPr")
        ]
        if not self.slots:
            raise ValueError("Section has no empty template paragraph")
        self.blueprint = deepcopy(self.slots[0]._p)
        self.position = 0
        self.last = None

    def add_paragraph(self, text="", style=None):
        from copy import deepcopy
        from docx.text.paragraph import Paragraph
        if self.position < len(self.slots):
            p = self.slots[self.position]
        else:
            element = deepcopy(self.blueprint)
            self.last._p.addnext(element)
            p = Paragraph(element, self.last._parent)
        self.position += 1
        self.last = p
        if text:
            p.add_run(text)
        if style:
            for run in p.runs:
                run.bold = True
            p.paragraph_format.keep_with_next = True
        return p


class PlaceholderWriter(SectionWriter):
    """Replace a marker and extend its formatting without moving a section break."""

    def __init__(self, anchor):
        from copy import deepcopy
        from docx.text.paragraph import Paragraph

        run = next(run for run in anchor.runs if run.text)
        self.run_blueprint = deepcopy(run._r.rPr)
        anchor.clear()
        self.blueprint = deepcopy(anchor._p)
        for section in self.blueprint.xpath("./w:pPr/w:sectPr"):
            section.getparent().remove(section)
        if anchor._p.xpath("./w:pPr/w:sectPr"):
            element = deepcopy(self.blueprint)
            anchor._p.addprevious(element)
            anchor = Paragraph(element, anchor._parent)
        self.slots = [anchor]
        self.last = None
        self.position = 0
        self.written = []

    def add_paragraph(self, text="", style=None):
        paragraph = super().add_paragraph(text, style)
        self.written.append(paragraph)
        return paragraph

    def apply_run_defaults(self):
        from copy import deepcopy

        if self.run_blueprint is None:
            return
        for paragraph in self.written:
            for run in paragraph.runs:
                properties = run._r.get_or_add_rPr()
                defaults = deepcopy(self.run_blueprint)
                for child in properties:
                    prior = defaults.find(child.tag)
                    if prior is not None:
                        defaults.remove(prior)
                    defaults.append(deepcopy(child))
                run._r.replace(properties, defaults)


PLACEHOLDER_SECTIONS = (
    ("abstract",), (), ("claims",),
    ("title", "technical_field", "background", "summary", "drawing_description", "embodiments"),
    ("figures",),
)


def section_writers(doc):
    from docx.oxml.ns import qn
    headings = ("说明书摘要", "摘要附图", "权利要求书", "说明书", "说明书附图")
    groups = [[]]
    for paragraph in doc.paragraphs:
        groups[-1].append(paragraph)
        if paragraph._p.xpath("./w:pPr/w:sectPr"):
            groups.append([])
    if len(groups) != len(headings) or len(doc.sections) != len(groups):
        raise ValueError("Template must have the five original filing sections")
    marker = re.compile(r"\{\{([^{}]+)\}\}")
    has_markers = any(marker.search(p.text) for p in doc.paragraphs)
    result = {}
    for section, group, heading, fields in zip(doc.sections, groups, headings, PLACEHOLDER_SECTIONS):
        refs = section._sectPr.findall(qn("w:headerReference"))
        labels = set()
        for ref in refs:
            header = doc.part.related_parts[ref.get(qn("r:id"))].element
            labels.add("".join("".join(t.text or "" for t in header.iter(qn("w:t"))).split()))
        if heading not in labels:
            raise ValueError(f"Missing original section header: {heading}")
        if has_markers and fields:
            anchors = [(marker.fullmatch(p.text.strip()), p) for p in group if marker.search(p.text)]
            if any(match is None for match, _ in anchors) or tuple(
                match[1] for match, _ in anchors
            ) != fields:
                raise ValueError(f"Incorrect or missing placeholders in {heading}: {', '.join(fields)}")
            if heading == "说明书摘要":
                for paragraph in group:
                    if (not paragraph.text and not paragraph._p.xpath("./w:pPr/w:sectPr")
                            and not paragraph._p.xpath(".//w:drawing | .//w:br | .//w:fldChar")):
                        paragraph._p.getparent().remove(paragraph._p)
            result.update((match[1], PlaceholderWriter(p)) for match, p in anchors)
        else:
            if has_markers and any(marker.search(p.text) for p in group):
                raise ValueError(f"Unexpected placeholder in {heading}")
            result[heading] = SectionWriter(group)
    return result


def put_image(writer, image, number, *, title="", new_page=False):
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Cm
    p = writer.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fmt = p.paragraph_format
    fmt.first_line_indent = Cm(0)
    fmt.line_spacing = 1.0
    fmt.keep_with_next = True
    fmt.page_break_before = new_page
    shape = p.add_run().add_picture(str(image), width=Cm(14.5))
    if shape.height > Cm(17):
        shape.width = round(shape.width * Cm(17) / shape.height)
        shape.height = Cm(17)
    shape._inline.docPr.set("descr", f"图{number}")
    caption = writer.add_paragraph(f"图{number}  {title}".rstrip())
    caption.alignment = WD_ALIGN_PARAGRAPH.CENTER
    caption.paragraph_format.first_line_indent = Cm(0)


def build(template, case, output, material_use=None):
    from io import BytesIO
    from lxml import etree
    from docx import Document
    from docx.oxml.ns import qn
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from markdown_it import MarkdownIt

    chapters, claims, drawing_description, examples, pictures = load_case(case)
    selection = chapters.get("embodiment_boilerplate")
    boilerplate = load_boilerplate(selection)
    closing = remaining_closing(selection, boilerplate["closing"], examples)
    parser = MarkdownIt("commonmark", {"html": False})
    doc = Document(template)
    doc.core_properties.title = chapters["title"]
    sections_before = [etree.tostring(s._sectPr, method="c14n") for s in doc.sections]
    header_footer_before = {str(p.partname): p.blob for p in doc.part.package.parts
                            if re.fullmatch(r"/word/(?:header|footer)\d+\.xml", str(p.partname))}
    slots = section_writers(doc)
    append_markdown(slots.get("abstract") or slots["说明书摘要"], without_section_heading(chapters["abstract"], "说明书摘要", "摘要"), parser)
    figure_no = int(chapters.get("abstract_figure_no", 1))
    if not 1 <= figure_no <= len(pictures):
        raise ValueError("abstract_figure_no is outside the case figures")
    put_image(slots["摘要附图"], pictures[figure_no - 1][1], figure_no)
    append_markdown(slots.get("claims") or slots["权利要求书"], claims, parser)
    body = slots.get("说明书")
    title_slot = slots.get("title") or body
    title = title_slot.add_paragraph(chapters["title"], style="title" if body else None)
    if body:
        title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for field, heading, value in (
        ("technical_field", "技术领域", chapters["technical_field"]),
        ("background", "背景技术", chapters["background"]),
        ("summary", "发明内容", chapters["summary"]),
        ("drawing_description", "附图说明", drawing_description),
    ):
        writer = slots.get(field) or body
        if body:
            body.add_paragraph(heading, style="heading")
        append_markdown(writer, without_section_heading(value, heading), parser)
    if body:
        body.add_paragraph("具体实施方式", style="heading")
    body = slots.get("embodiments") or body
    selected_paragraphs = set(boilerplate["opening"])
    for passage in boilerplate["opening"]:
        body.add_paragraph(passage)
    labels = [example_label(i) for i in range(1, len(examples)+1)]
    for number, value in zip(labels, examples):
        body.add_paragraph(f"实施例{number}", style="heading")
        paragraphs = re.split(r"(\n(?:[ \t]*\n)+)", value)
        text = "".join(p for p in paragraphs if p.strip() not in selected_paragraphs)
        if not text.strip():
            raise ValueError(f"实施例{number}缺少独立技术正文")
        append_markdown(body, text, parser)
    if closing:
        body.add_paragraph("其他实施方式", style="heading")
        for passage in closing:
            body.add_paragraph(passage)
    for number, (title, image) in enumerate(pictures, 1):
        put_image(slots.get("figures") or slots["说明书附图"], image, number, title=title, new_page=number > 1)
    for writer in slots.values():
        if isinstance(writer, PlaceholderWriter):
            writer.apply_run_defaults()
    update = doc.settings.element.find(qn("w:updateFields"))
    if update is not None:
        update.set(qn("w:val"), "false")
    stream = BytesIO()
    doc.save(stream)
    stream.seek(0)
    saved = Document(stream)
    if [etree.tostring(s._sectPr, method="c14n") for s in saved.sections] != sections_before:
        raise ValueError("Word export changed a template section or its header/footer references")
    if {str(p.partname): p.blob for p in saved.part.package.parts
            if re.fullmatch(r"/word/(?:header|footer)\d+\.xml", str(p.partname))} != header_footer_before:
        raise ValueError("Word export changed an original header or footer")
    private = re.compile(
        r"(?<![a-z0-9_])(?:project_id|call_id|file_id|figure_category|prompt_variables|error_code|"
        r"visual_review|request_sha256|sep_patent_drafting_\w+)(?![a-z0-9_])"
        r"|(?:/Users/|/home/|file://|[A-Za-z]:\\Users\\)"
        r"|(?:ran|core|media|wifi|wpt)-(?:opening|closing)-"
        r"|\{\{[^{}]+\}\}", re.I | re.M)
    if any(private.search(p.text) for p in saved.paragraphs):
        raise ValueError("请清理正文中的模板占位、工作备注或工具字段后重新生成")
    figure_counts = [0]
    headings = []
    for paragraph in saved.paragraphs:
        section = len(figure_counts) - 1
        figure_counts[-1] += len(paragraph._p.xpath(".//w:drawing"))
        if section == 3 and EXAMPLE_HEADING.fullmatch(paragraph.text.strip()):
            headings.append(paragraph.text.strip())
        if paragraph._p.xpath("./w:pPr/w:sectPr"):
            figure_counts.append(0)
    if figure_counts != [0, 1, 0, 0, len(pictures)] or len(saved.inline_shapes) != len(pictures) + 1:
        raise ValueError("Expected one abstract figure and all planned figures in the final appendix")
    if headings != [f"实施例{number}" for number in labels]:
        raise ValueError(f"Unexpected embodiment headings or order: {headings}")
    if material_use is not None:
        from chapter_materials import verify_adoption
        evidence = read_json(material_use)
        number = str(evidence["example_no"])
        if number not in {str(i) for i in range(1, len(labels)+1)}:
            raise ValueError("Material verification: invalid example number")
        index = int(number) - 1
        # Use the exact paragraphs written for this example, in the reopened Word.
        saved_paragraphs = saved.paragraphs
        texts = [p.text for p in saved_paragraphs]
        start = texts.index(f"实施例{labels[index]}") + 1
        if index + 1 < len(labels):
            end = texts.index(f"实施例{labels[index + 1]}", start)
        else:
            end = next((i for i in range(start, len(texts))
                        if saved_paragraphs[i]._p.xpath("./w:pPr/w:sectPr")), len(texts))
        audit = verify_adoption(case, material_use, texts[start:end])
        print("已核对所选素材。")
    with output.open("xb") as dest:
        dest.write(stream.getvalue())
    return {"output": str(output.resolve()), "output_sha256": hashlib.sha256(stream.getvalue()).hexdigest(),
            "structure": "passed", "section_count": len(saved.sections),
            "section_headers": ["说明书摘要", "摘要附图", "权利要求书", "说明书", "说明书附图"],
            "template_sections_preserved": True, "header_footer_parts_preserved": True,
            "embodiment_headings": headings, "figures_per_section": figure_counts,
            "inline_shapes": len(saved.inline_shapes), "template_placeholders_remaining": 0,
            "claims_source_sha256": hashlib.sha256((case/'claims.md').read_bytes()).hexdigest()}


def word_parser(*, require_output=True):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--case-dir", type=Path, default=Path.cwd(),
                        help="案件材料及依赖环境所在目录，默认为当前目录")
    parser.add_argument("--template", type=Path, default=SCRIPT_DIR.parent / "assets/cn-application-template.docx")
    parser.add_argument("--output", type=Path, required=require_output)
    parser.add_argument("--material-use", type=Path, help="Evidence JSON for verifying a selected passage in the final Word")
    return parser


def main():
    parser = word_parser()
    args = parser.parse_args()
    try:
        checks_path = Path(str(args.output)+".checks.json")
        if checks_path.exists():
            raise ValueError(f"Structural receipt already exists: {checks_path}")
        checks = build(args.template, args.case_dir, args.output, args.material_use)
        with checks_path.open('x', encoding='utf-8') as stream:
            json.dump(checks, stream, ensure_ascii=False, indent=2)
    except (ImportError, KeyError, ValueError, OSError) as exc:
        parser.exit(1, f"Word assembly failed: {exc}\n")
    print("申请文件已生成，结构检查通过。")


if __name__ == "__main__":
    main()
