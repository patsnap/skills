"""离线填充随包 Word 模板。只接收 report-author 生成的本次展示数据。"""

import base64
import json
import re
import struct
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape, quoteattr
from zipfile import ZIP_DEFLATED, ZipFile

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
# 颜色随 report.css 的品牌、正文、提示和判断状态。
BLUE = "0764E9"
MUTED = "697B96"
INK = "020A1A"
TEXT = "495973"
TEAL = "127D80"
# A4 正文宽度和横幅内边距，单位为 1/20 磅。封面各区共用标题的起始位置。
BODY_WIDTH = 9752
COVER_INSET = 360
COLORS = {"low": "1C6606", "high": "AE142A", "attention": "A85604"}
TONES = {
    "satisfied": ("1C6606", "E3F1DE"),
    "different": ("A85604", "FAECDA"),
    "neutral": ("495973", "EFF3F9"),
}
FONTS = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft YaHei" w:cs="Arial"/>'
FILLS = {
    "disclosed": "E3F1DE",
    "not_disclosed": "FBEEDC",
    "not_mentioned": "EEF1F5",
    "material_gap": "FFF4D6",
}


def items(value):
    return value if isinstance(value, list) else [value]


def text(value):
    return "\n".join(str(v) for v in items(value) if v is not None)


def run(value, color=TEXT, size=22, bold=False, fill=None):
    body = escape(text(value)).replace("\n", '</w:t><w:br/><w:t xml:space="preserve">')
    strong = "<w:b/>" if bold else ""
    highlight = f'<w:shd w:val="clear" w:fill="{fill}"/>' if fill else ""
    return (
        f'<w:r><w:rPr>{FONTS}{strong}<w:color w:val="{color}"/><w:sz w:val="{size}"/>'
        f'<w:szCs w:val="{size}"/>{highlight}</w:rPr><w:t xml:space="preserve">{body}</w:t></w:r>'
    )


def p(content, heading=0, keep=False, center=False, *, before=None, after=75, rule=False, inset=0, line=None):
    style = f'<w:pStyle w:val="Heading{heading}"/>' if heading else ""
    stay = "<w:keepNext/>" if heading or keep else ""
    align = '<w:jc w:val="center"/>' if center else ""
    border = '<w:pBdr><w:top w:val="single" w:sz="5" w:space="10" w:color="DFE1E6"/></w:pBdr>' if rule else ""
    indent = f'<w:ind w:left="{inset}" w:right="{inset}"/>' if inset else ""
    if before is None:
        before = 190 if heading else 0
    # 统一中英文的行框，避免纯英文编号在表格中向上偏移。图片和大标题按实际高度排版。
    if line is None and not heading and not center:
        line = 400
    spacing = f'w:line="{line}" w:lineRule="exact"' if line else 'w:line="260" w:lineRule="auto"'
    return (
        f'<w:p><w:pPr>{style}{stay}{border}<w:spacing w:before="{before}" '
        f'w:after="{after}" {spacing}/>{indent}{align}</w:pPr>{content}</w:p>'
    )


def h(value, level=2):
    return p(
        run(value, INK if level == 2 else TEAL, 27 if level == 2 else 22, True), heading=level, after=125
    )


def margins(top, left, bottom, right):
    return "".join(
        f'<w:{side} w:w="{value}" w:type="dxa"/>'
        for side, value in zip(("top", "left", "bottom", "right"), (top, left, bottom, right))
    )


def image_size(raw, kind):
    """按原图宽高等比排版，仅读取图头，不重采样或裁剪证据。"""
    if kind == "png" and raw.startswith(b"\x89PNG\r\n\x1a\n") and len(raw) >= 24:
        return struct.unpack_from(">II", raw, 16)
    if kind == "gif" and raw.startswith((b"GIF87a", b"GIF89a")) and len(raw) >= 10:
        return struct.unpack_from("<HH", raw, 6)
    if kind == "jpeg" and raw.startswith(b"\xff\xd8"):
        # 跳过 APP、量化表等变长段，基线和渐进式 JPEG 均从帧头取尺寸。
        offset = 2
        while offset + 4 <= len(raw) and raw[offset] == 0xFF:
            if raw[offset + 1] == 0xFF:
                offset += 1
                continue
            marker, length = struct.unpack_from(">BH", raw, offset + 1)
            if length < 2 or offset + 2 + length > len(raw) or marker in (0xDA, 0xD9):
                break
            if marker in (0xC0, 0xC1, 0xC2, 0xC3) and length >= 7:
                height, width = struct.unpack_from(">HH", raw, offset + 5)
                return width, height
            offset += 2 + length
    return 0, 0


def table(weights, rows, headers=None, *, layout="list", inset=0):
    """封面与正文各自共用一条左边线。重复表头，短行整行换页。"""
    width = BODY_WIDTH - inset * 2
    widths = [width * weight // sum(weights) for weight in weights]
    widths[-1] += width - sum(widths)
    # 快速查看会收窄只有短文本的表格。用首尾单元格边距实现缩进，不靠表格居中。
    widths[0] += inset
    widths[-1] += inset
    lines = {
        "matrix": ("top", "bottom", "insideH", "insideV"),
        "summary": ("insideV",),
        "list": ("top", "bottom", "insideH"),
        "schemes": ("top", "insideH"),
        "open": (),
    }
    borders = "".join(f'<w:{side} w:val="single" w:sz="5" w:color="DFE1E6"/>' for side in lines[layout])
    y, x = {
        "matrix": (95, 72),
        "list": (105, 140),
        "schemes": (105, 140),
        "summary": (40, 180),
        "open": (35, 100),
    }[layout]
    matrix = layout == "matrix"
    edge = x if matrix else inset
    if inset and layout == "open":
        x = 200
    cells = [
        margins(y, x if i else edge, y, x if i < len(weights) - 1 else edge) for i in range(len(weights))
    ]
    valign = '<w:vAlign w:val="center"/>' if matrix else ""
    grid = "".join(f'<w:gridCol w:w="{w}"/>' for w in widths)
    xml = [
        f'<w:tbl><w:tblPr><w:tblW w:w="{BODY_WIDTH}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>{borders}</w:tblBorders>'
        f'<w:tblLayout w:type="fixed"/><w:tblCellMar>{margins(y, x, y, x)}</w:tblCellMar></w:tblPr><w:tblGrid>{grid}</w:tblGrid>'
    ]
    if headers:
        rows = [
            [
                p(
                    v if matrix else run(v, MUTED, 20, layout == "summary"),
                    after=10,
                    keep=True,
                    line=285 if matrix else 350,
                    center=matrix,
                )
                for v in headers
            ],
            *rows,
        ]
    for i, row in enumerate(rows):
        if len(row) != len(widths):
            raise ValueError("Table column count differs from the header")
        head = headers and i == 0
        contents = [c[0] if isinstance(c, tuple) else c for c in row]
        compact = all(len(re.sub(r"<[^>]*>", "", c)) < 150 for c in contents)
        # 多图行可能超过一页，允许在图片之间分页，重复表头继续标注文献。
        tall = matrix and any(c.count("<w:drawing>") > 3 for c in contents)
        props = "<w:cantSplit/>" if head or (not tall and (matrix or compact)) else ""
        if head:
            props += "<w:tblHeader/>"
        xml.append(f"<w:tr><w:trPr>{props}</w:trPr>")
        for cell_width, padding, cell in zip(widths, cells, row):
            content, fill = (
                cell if isinstance(cell, tuple) else (cell, "F4F5F7" if head and matrix else "FFFFFF")
            )
            xml.append(
                f'<w:tc><w:tcPr><w:tcW w:w="{cell_width}" w:type="dxa"/><w:shd w:fill="{fill}"/><w:tcMar>{padding}</w:tcMar>{valign}</w:tcPr>{content or "<w:p/>"}</w:tc>'
            )
        xml.append("</w:tr>")
    return (
        "".join(xml)
        + '</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="70" w:lineRule="exact"/></w:pPr></w:p>'
    )


def banner_layout(title):
    """按横幅的可用宽度计算字号，超出一行时从词界或汉字间均衡分行。"""
    widths = [2 if unicodedata.east_asian_width(c) in "WF" or c in "MW" else 1 for c in title]
    total = sum(widths)
    if total > 72 or "\n" in title:
        return None
    # 左栏留出内边距和字形差异的余量。字号单位为半磅。
    if total <= 46:
        return [title], min(32, 1280 // max(1, total))
    breaks = []
    left = 0
    for i, weight in enumerate(widths[:-1], 1):
        left += weight
        if title[i] in "，。、；：）】》,.:;!?" or title[i - 1] in "（【《(":
            continue
        if weight == 2 or widths[i] == 2 or title[i - 1] in " -/":
            breaks.append((abs(total - 2 * left), i))
    if not breaks:
        return None
    diff, split = min(breaks)
    if total + diff > 92:
        return None
    return [title[:split].rstrip(), title[split:].lstrip()], 28


def jump(name, content):
    return f'<w:hyperlink w:anchor="{name}" w:history="1">{content}</w:hyperlink>'


def contents(chapters):
    entries = []
    for i, (number, title) in enumerate(chapters, 1):
        content = run(f"{number}   {title}", size=20)
        entries.append(
            '<w:p><w:pPr><w:pStyle w:val="TOC1"/>'
            + ("<w:keepNext/>" if i < len(chapters) else "")
            + '<w:spacing w:before="0" w:after="0" w:line="280" w:lineRule="atLeast"/>'
            + f'<w:ind w:left="{COVER_INSET}" w:right="{COVER_INSET}"/></w:pPr>{content}</w:p>'
        )
    return "".join(entries)


class Report:
    def __init__(self, data):
        self.data = data
        self.t = data["words"]
        self.labels = data["labels"]
        self.docs = data["documents"]
        self.solutions = data["solutions"]
        self.primary = self.solutions[data["primaryIndex"]]
        self.features = data["features"]
        self.links = {}
        self.media = {}
        self.figures = {}
        self.bookmarks = 0
        self.drawing_id = 1  # 模板封面的品牌图已使用 1。
        # 只匹配本次正式文献的完整公开号。保留种类码，避免给较长编号的前缀加错链接。
        self.patent_urls = {
            d["publication"]: d["url"]
            for d in self.docs
            if not d.get("scope") and (d.get("url") or "").startswith("https://") and d.get("publication")
        }
        numbers = "|".join(re.escape(n) for n in sorted(self.patent_urls, key=len, reverse=True))
        self.number_pattern = (
            re.compile(rf"(?<![A-Za-z0-9_-])({numbers})(?![A-Za-z0-9_-])") if numbers else None
        )

    def inline(self, value, color=TEXT, size=22):
        if not self.number_pattern:
            return run(value, color, size)
        parts = self.number_pattern.split(text(value))
        return "".join(
            self.link(part, self.patent_urls[part], size=size) if i % 2 else run(part, color, size)
            for i, part in enumerate(parts)
            if part
        )

    def prose(self, value, *, inset=0, size=22, keep=False):
        lines = [s for s in items(value) if s]
        return "".join(
            p(self.inline(s, size=size), inset=inset, keep=keep and i == len(lines) - 1)
            for i, s in enumerate(lines)
        )

    def compact_prose(self, value, *, size=19, color=TEXT):
        return "".join(p(self.inline(v, color, size), line=310, after=45) for v in items(value) if v)

    def link(self, label, href, *, original_url=False, size=21):
        # HTML 站内锚点不写进 Word，名称中的公开号仍可跳到同版详情。
        if not href or href.startswith("#"):
            return self.inline(label, size=size)
        if not re.fullmatch(r"https?://[^\s]+", href) or (
            not original_url and not href.startswith("https://")
        ):
            raise ValueError("Invalid source link")
        key = self.links.setdefault(href, f"refLink{len(self.links)}")
        return f'<w:hyperlink r:id="{key}">{run(label, BLUE, size)}</w:hyperlink>'

    def publication(self, doc, size):
        if doc.get("scope") or not doc.get("url"):
            return run(doc["publication"], MUTED if size == 16 else TEXT, size)
        return self.link(doc["publication"], doc["url"], size=size)

    def matrix_header(self, n, doc):
        parts = [] if doc.get("scope") else [run(f"D{n}", MUTED, 16, True)]
        parts.append(self.publication(doc, 16))
        for field in ("date", "applicantText", "scope"):
            if doc.get(field):
                parts.append(run(doc[field], MUTED, 16))
        return run("\n", MUTED, 16).join(parts)

    def bookmark(self, name, content):
        self.bookmarks += 1
        return (
            f'<w:bookmarkStart w:id="{self.bookmarks}" w:name="{name}"/>'
            + content
            + f'<w:bookmarkEnd w:id="{self.bookmarks}"/>'
        )

    def figure(self, figure, *, source=None):
        digest, label = figure["sha256"], figure["label"]
        if digest not in self.media:
            header, encoded = self.data["images"][digest].split(",", 1)
            kind = header.removeprefix("data:image/").removesuffix(";base64")
            raw = base64.b64decode(encoded)
            width, height = image_size(raw, kind)
            if not width or not height:
                return p(run(self.t["原图未嵌入："] + label + " · HTML", MUTED, 16), center=True)
            key = f"ccImage{len(self.media) + 1}"
            self.media[digest] = (key, kind, raw, width, height)
        key, kind, _, width, height = self.media[digest]
        # 缩略图和附录共用原图，分别按表格和正文的可用尺寸等比排版。
        max_width, max_height = (1512000, 936000) if source else (6000000, 6840000)
        scale = min(max_width / width, max_height / height)
        cx, cy = max(1, round(width * scale)), max(1, round(height * scale))
        self.drawing_id += 1
        num = self.drawing_id
        size = f'cx="{cx}" cy="{cy}"'
        drawing = (
            '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" '
            'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
            'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            f'<wp:extent {size}/><wp:docPr id="{num}" name="CC {num}" descr={quoteattr(label)}/>'
            '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>'
            '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            f'<pic:pic><pic:nvPicPr><pic:cNvPr id="{num}" name="{key}.{kind}"/><pic:cNvPicPr/></pic:nvPicPr>'
            f'<pic:blipFill><a:blip r:embed="{key}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
            f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext {size}/></a:xfrm>'
            '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>'
            "</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>"
        )
        if not source:
            return p(drawing, center=True, before=60, after=80)
        origin = f"Ref{num}"
        # 预览器会把图片书签当成网页路由。缩略图和附录按首次引用共用一个图号。
        number, refs = self.figures.setdefault(digest, (len(self.figures) + 1, []))
        refs.append((origin, source, label))
        caption = run(f"{label} · {self.t['附录']} C{number}", TEXT, 16)
        return p(self.bookmark(origin, drawing), center=True, keep=True, before=55, after=10) + p(
            caption, center=True, line=240, after=15
        )

    def appendix_figures(self):
        _, back = self.data["figureLabels"]
        parts = []
        for digest, (number, refs) in self.figures.items():
            title = run(f"C{number}    " + refs[0][2], INK, 24, True)
            parts.append(p(title, heading=2, before=80))
            parts.append(self.figure({"sha256": digest, "label": refs[0][2]}))
            for origin, source, label in refs:
                parts.append(p(jump(origin, run(f"{back}   {source}   {label}", BLUE, 19)), after=35))
        return "".join(parts)

    def sources(self, sources, *, current=None):
        # 同一文献的不同特征共用编号。独立来源行不显示操作文案或段号入口。
        parts = []
        cited = set()
        for source in sources or []:
            href = source["href"]
            if href.startswith("#"):
                number = self.data["sourceNumbers"].get(href)
                if number and number != current and number not in cited:
                    cited.add(number)
                    parts.append(run(f"D{number}", TEAL, 19, True))
            else:
                parts.append(self.link(source["label"], href))
        return p(run("   ·   ", MUTED, 18).join(parts), line=335, after=65) if parts else ""

    def cover(self):
        s, labels, t = self.primary, self.labels, self.t
        risks = []
        for name, value, state in self.data["risks"]:
            color = COLORS.get(state, MUTED)
            risks.append(
                p(run(name, MUTED, 20), before=160, after=20, line=310)
                + p(run("●  ", color, 19) + run(value, color, 27, True), after=35, line=405)
            )

        def section(label, size=28):
            return p(
                run(label, INK, size, True), heading=2, before=240, after=80, rule=True, inset=COVER_INSET
            )

        points = "".join(
            p(run(self.features[n - 1]["name"], TEXT, 20), after=45, line=340) for n in s["numbers"]
        )
        summary = [p(run(s["name"], INK, 22, True)) + p(run(s["role"], MUTED, 19)), points]
        for kind in ("novelty", "inventiveness"):
            finding = s[kind]
            color, fill = TONES[finding["tone"]]
            summary.append(
                p(run(" " + finding["label"] + " ", color, 20, True, fill=fill))
                + self.compact_prose(finding.get("summary"))
            )
        # 统计与风险说明一起排版，避免统计行在目录之后单独占页。
        counts = [
            run(t["正式对照文献"] + "   ", MUTED, 19) + run(len(self.docs), INK, 21, True),
            run(t["技术特征"] + "   ", MUTED, 19) + run(len(self.features), INK, 21, True),
        ]
        if self.data.get("cutoff"):
            date = self.data["cutoff"]
            boundary = (
                "< " + date if self.data.get("inclusive") is False else f"{date} ({labels['inclusive']})"
            )
            counts.append(run(labels["date"] + "   ", MUTED, 19) + run(boundary, TEXT, 19))
        output = [
            table([1, 1, 1], [risks], layout="open", inset=COVER_INSET),
            p(run(self.data["riskNote"], MUTED, 19), before=60, line=290, inset=COVER_INSET, keep=True),
            p(run("     ").join(counts), after=40, inset=COVER_INSET, line=300),
            section(labels["solution_overview"]),
            table(
                [18, 30, 25, 27],
                [summary],
                [labels["scheme"], labels["included_points"], labels["novelty"], labels["inventiveness"]],
                layout="summary",
                inset=COVER_INSET,
            ),
            section(labels["recommendation_overview"], 24),
            self.prose(s["advice"]["lead"], inset=COVER_INSET, size=20),
            section(t["报告目录"]),
        ]
        output.append(contents(self.chapters))
        return "".join(output)

    def overview(self):
        overview, t = self.data["overview"], self.t
        intro = p(run(self.primary["name"], TEAL, 20, True), after=80) + p(
            run(overview["title"], INK, 36, True), heading=2, before=0
        )
        output = [table([48, 52], [[intro, self.prose(overview["lead"])]], layout="open")]
        if overview.get("problem"):
            output.extend(
                [
                    p(run(t["要解决的技术问题"], MUTED, 20), keep=True, before=160, after=35),
                    self.prose(overview["problem"]),
                ]
            )
        output.append(h(t["评价方案与范围"]))
        schemes = []
        for s in self.solutions:
            name = p(run(s["name"], INK, 22, True))
            role = p(run(s["role"], TEAL, 20))
            features = run("    ").join(run(f"F{n}", MUTED, 19) for n in s["numbers"])
            schemes.append([name + role, self.prose(s.get("description")) + p(features)])
        output.append(table([34, 66], schemes, layout="schemes"))
        rows = []
        excerpts = {}
        for i, f in enumerate(self.features, 1):
            source = f["excerpt"]
            if source:
                key = (source["sourceId"], source["locator"], source["quote"])
                excerpts.setdefault(key, []).append(i)
            relation = p(run(f["name"], TEAL, 20, True), line=320, after=25)
            if f["name"] != f["feature"]:
                relation += self.compact_prose(f["feature"])
            if not source:
                relation += self.compact_prose(t["方案出处待补"], color=MUTED)
            rows.append([p(run(f"F{i}", INK, 19, True), line=310), relation])
        output.append(table([9, 91], rows, ["", t["技术关系"]], layout="list"))
        if excerpts:
            output.append(h(t["原始方案依据"], 3))
        for (_, locator, quote), indices in excerpts.items():
            label = "   ".join(f"F{i}" for i in indices)
            if locator and locator not in (t["方案引句"], t["方案原段"]):
                label += "    " + locator
            output.append(p(run(label, TEAL, 18, True), keep=True, before=65, line=280, after=20))
            output.append(self.compact_prose(quote))
        return "".join(output)

    def assessment(self, kind):
        t = self.t
        output = []
        for s in self.solutions:
            a = s[kind]
            output.append(
                p(
                    run(s["name"], MUTED, 20),
                    keep=True,
                    before=90,
                    after=35,
                )
            )
            color, shade = TONES[a["tone"]]
            headline = run(a["headline"], INK, 34, True)
            if a["headline"] != a["label"]:
                headline += run("   ") + run(" " + a["label"] + " ", color, 20, True, fill=shade)
            output.append(p(headline, heading=2, before=0, after=160))
            output.extend([self.prose(a.get("summary")), self.prose(a.get("reason"))])
            output.extend(self.prose(limit) for limit in a["limits"])
            if a.get("documents"):
                rows = []
                for row in a["documents"]:
                    i = next(n for n, d in enumerate(self.docs, 1) if d["publication"] == row["publication"])
                    rows.append(
                        [
                            self.doc_title(i),
                            self.compact_prose(row["known"]),
                            self.compact_prose(row["difference"])
                            + self.sources(row["references"], current=i),
                        ]
                    )
                output.append(
                    table(
                        [27, 35, 38],
                        rows,
                        [t["在先文献"], t["文献已经公开"], t["与本方案的关键区别"]],
                        layout="list",
                    )
                )
            for route in a.get("routes") or []:
                origin = route["origin"]
                output.extend(
                    [
                        h(route["title"]),
                        p(
                            run(t["最接近的现有技术"] + "   ", MUTED)
                            + self.link(origin["label"], origin["href"])
                        ),
                        self.prose(route["starting"]),
                    ]
                )
                for item in route.get("steps", []):
                    body = "".join(
                        self.inline(v) if isinstance(v, str) else self.link(v["label"], v["href"])
                        for v in items(item["body"])
                    )
                    sources = self.sources(item.get("sources"))
                    output.extend([h(item["title"], 3), p(body, keep=bool(sources)), sources])
                for reason in route["reasoning"]:
                    sources = self.sources(reason.get("sources"))
                    output.extend(
                        [h(reason["title"], 3), self.prose(reason["text"], keep=bool(sources)), sources]
                    )
        return "".join(output)

    def recommendations(self):
        output = []
        for s in self.solutions:
            output.extend(
                [
                    p(
                        run(s["name"], INK, 26, True),
                        heading=2,
                    ),
                    self.prose(s["advice"]["lead"]),
                ]
            )
            for advice in s["advice"]["items"]:
                sources = self.sources(advice.get("sources"))
                output.extend(
                    [h(advice["title"], 3), self.prose(advice["text"], keep=bool(sources)), sources]
                )
        return "".join(output)

    def doc_title(self, n):
        doc = self.docs[n - 1]
        return (
            p(run(f"D{n}  ", MUTED, 19, True) + run(doc.get("title"), INK, 19, True), after=30, line=305)
            + p(self.publication(doc, 18), line=285, after=25)
            + (p(run(doc["date"], MUTED, 18), line=280, after=15) if doc.get("date") else "")
            + (
                p(run(doc["applicantText"], MUTED, 18), line=280, after=15)
                if doc.get("applicantText")
                else ""
            )
        )

    def comparison(self):
        t = self.t
        output = []
        for solution in self.solutions:
            output.append(
                p(
                    run(solution["name"] + " · " + solution["role"] + "   ", TEAL, 20, True)
                    + run("  ".join(f"F{n}" for n in solution["numbers"]))
                    + run("    " + solution["finding"], MUTED, 18),
                    keep=True,
                )
            )
        if not self.docs:
            for i, f in enumerate(self.features, 1):
                output.append(p(run(f"F{i}  " + f["name"], TEAL, 19, True)))
            output.append(self.prose(self.data.get("scope")))
            for k in ("novelty", "inventiveness"):
                output.append(self.prose(self.primary[k]["limits"]))
            return "".join(output)
        # 矩阵每组最多三篇，沿用 HTML 的逐格短句与附图。逐字证据留在 HTML。
        for start in range(0, len(self.docs), 3):
            group = self.docs[start : start + 3]
            rows = []
            for i, f in enumerate(self.features, 1):
                row = [
                    p(run(f"F{i}\n", MUTED, 17, True) + run(f["name"], TEAL, 18, True), line=280, after=15)
                ]
                for j, d in enumerate(group, start + 1):
                    c = d["cells"][i - 1]
                    cell = p(
                        run(c["matrixLabel"].replace(" · ", "\n"), INK, 18, True),
                        center=True,
                        line=295,
                        after=15,
                    )
                    cell += p(
                        self.inline(c["summary"], TEXT, 18), line=280, after=15, keep=bool(c["locations"])
                    )
                    if c["locations"]:
                        cell += p(run(c["locations"], MUTED, 16), line=245, after=15)
                    source = f"D{j}   {d['publication']}   F{i}"
                    cell += "".join(self.figure(figure, source=source) for figure in c["figures"])
                    for missing in c["missingFigures"]:
                        cell += p(run(self.t["原图未嵌入："] + missing, MUTED, 16), line=250, after=15)
                    if c.get("review"):
                        cell += p(run(c["review"]["label"], TEAL, 17), center=True, line=270, after=10)
                    row.append((cell, FILLS[c["state"]]))
                rows.append(row)
            headers = [run(t["技术关系"], MUTED, 16)] + [
                self.matrix_header(n, d) for n, d in enumerate(group, start + 1)
            ]
            # 各组特征列均占 1/7，剩余宽度由文献列平分。
            weights = [len(group)] + [6] * len(group)
            output.append(table(weights, rows, headers, layout="matrix"))
        for n, doc in enumerate(self.docs, 1):
            output.append(self.details(n, doc))
        return "".join(output)

    def details(self, n, doc):
        t = self.t
        pn = doc["publication"]
        output = [
            p(
                run(f"D{n}   " + (doc.get("title") or pn), INK, 25, True),
                heading=2,
            )
        ]
        output.append(
            p(
                self.link(pn, doc.get("url"), original_url=bool(doc.get("scope")))
                + run("    " + (doc.get("date") or ""), MUTED, 18),
                keep=True,
            )
        )
        rows = []
        if doc.get("applicantText"):
            output.append(p(run(doc["applicantText"], MUTED, 18), keep=True, line=300, after=35))
        if doc.get("scope"):
            output.append(p(run(doc["coverage"], MUTED, 18), keep=True))
        # 五项以内的简表尽量与文献标题同页，长复核和材料缺口允许自然分页。
        cells = doc["cells"]
        short_table = len(cells) <= 5 and all(
            not c.get("review") and not c["missingFigures"] and c["state"] != "material_gap" for c in cells
        )
        for i, c in enumerate(cells, 1):
            keep = short_table and i < len(cells)
            identity = run(f"F{i}", INK, 19, True)
            # 短句已与生效判断绑定。保留简短理由和材料不足的限制，不重复长篇比对过程。
            reason = c.get("reason")
            if not reason or (len(text(reason)) > 150 and c["state"] != "material_gap"):
                reason = c["summary"]
            body = p(
                run(c["label"] + "   ", TEAL, 19, True) + self.inline(reason, size=19),
                keep=keep,
                line=310,
                after=35,
            )
            for reason_missing in c["missingFigures"]:
                body += self.compact_prose(t["原图未嵌入："] + reason_missing, color=MUTED, size=18)
            review = c.get("review")
            if review:
                status = run(review["label"], TEAL, 18, True)
                if review.get("initial"):
                    status += run(
                        "   " + t["初判"] + " " + review["initial"] + " → " + t["生效"] + " " + c["label"],
                        MUTED,
                        18,
                    )
                body += p(status, line=300, after=35) + self.compact_prose(review.get("reason"))
            rows.append(
                [
                    p(
                        identity + run("   " + self.features[i - 1]["name"], INK, 19, True),
                        keep=keep,
                        line=310,
                    ),
                    body,
                ]
            )
        output.append(table([29, 71], rows, [t["技术关系"], t["判断与依据"]], layout="list"))
        return "".join(output)

    def search(self):
        t = self.t
        search = self.data["search"]
        stats = [
            len(search["records"]),
            search.get("returned"),
            search.get("unique_publications"),
            len(self.docs),
        ]
        headers = [t[k] for k in ("检索记录", "累计返回条目", "去重候选", "正式对照文献")]
        output = [
            table(
                [1] * 4,
                [[p(run(v if v is not None else t["待核对"], TEAL, 24, True)) for v in stats]],
                headers,
                layout="summary",
            ),
        ]
        for i, r in enumerate(search["records"], 1):
            output.append(
                p(
                    run(f"S{i:02}   {r['method']}   {r['purpose']}".rstrip(), TEAL, 20, True),
                    heading=3,
                )
            )
            query = r.get("query")
            lines = []
            if query and not r["summaryOnly"]:
                lines.append((query, TEXT, 18))
            lines.extend((item, INK, 19) for item in items(r.get("result")) if item)
            for detail in items(r.get("detail")):
                if not detail or (query and detail in (query, "提交查询为 " + query)):
                    continue
                if query and r["summaryOnly"] and query in detail:
                    # 有的旧记录把提交文本与筛选条件放在同一段，只替换原输入。
                    detail = detail.replace(query, r["purpose"])
                lines.append((detail, TEXT, 18))
            # 短检索记录整组分页，长布尔式仍允许跨页。
            short = sum(len(text(value)) for value, _, _ in lines) < 800
            for j, (value, color, size) in enumerate(lines):
                output.append(
                    p(run(value, color, size), line=300, after=45, keep=short and j + 1 < len(lines))
                )
        return "".join(output)

    def documents(self):
        t = self.t
        search = self.data["search"]
        output = []
        for i, d in enumerate(self.docs, 1):
            # 长核读说明占整行，避免一列跨页、其余两列留白。
            output.append(p(run(f"D{i}   " + (d.get("title") or d["publication"]), INK, 21, True), heading=3))
            output.append(
                p(
                    self.publication(d, 19) + run("    " + (d.get("date") or ""), MUTED, 18),
                    keep=True,
                    line=300,
                    after=35,
                )
            )
            if d.get("applicantText"):
                output.append(p(run(d["applicantText"], MUTED, 18), keep=True, line=300, after=35))
            output.append(self.compact_prose(d.get("relevance")))
            output.append(
                p(
                    run(t["核读范围"] + "    ", TEAL, 18, True)
                    + run(d.get("coverage") or t["待核对"], size=18),
                    line=295,
                    after=60,
                )
            )
        if search.get("supplement"):
            output.append(h(t["补读文献"]))
            for entry in search["supplement"]:
                sources = self.sources(entry.get("sources"))
                output.extend([self.prose(entry["reason"], keep=bool(sources)), sources])
        # 范围和声明只在文献清单之后集中展示，短段落与末行一起分页。
        scope = self.data.get("scope")
        notice = self.data.get("notice")
        notes = [
            part for value in (scope, notice if notice != scope else None) for part in items(value) if part
        ]
        if notes:
            output.append(h(t["评价范围"]))
            for i, note in enumerate(notes):
                output.append(p(self.inline(note), keep=i + 1 < len(notes)))
        return "".join(output) + self.sources(search.get("boundaryLinks"))

    def write(self, path):
        # 仅替换模板中的命名段落和文本，客户原文中的模板标记永远不再求值。
        with ZipFile(Path(__file__).with_name("report-template.docx")) as template:
            files = {name: template.read(name) for name in template.namelist()}
        slots = [
            "overview",
            "novelty",
            "inventiveness",
            "recommendations",
            "comparison",
            "search",
            "documents",
        ]
        values = {
            "title": self.data["title"],
            "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "caption": self.labels["caption"],
            "topic": self.data["overview"]["title"],
            "appendix": self.t["附录"],
        }
        self.chapters = list(self.data["chapters"])
        if len(self.chapters) != len(slots):
            raise ValueError("Report sections differ from the Word template")
        blocks = {}
        for slot, (_, title) in zip(slots, self.chapters):
            values[slot] = title
            blocks[slot] = (
                self.assessment(slot) if slot in ("novelty", "inventiveness") else getattr(self, slot)()
            )
        if self.figures:
            self.chapters.append(("C", self.data["figureLabels"][0]))
            title = self.t["附录"] + " C    " + self.data["figureLabels"][0]
            blocks["documents"] += p(run(title, INK, 31, True), heading=1) + self.appendix_figures()
        blocks["cover"] = self.cover()
        rels = []
        for key, kind, raw, _, _ in self.media.values():
            target = f"media/{key}.{kind}"
            files["word/" + target] = raw
            rels.append(f'<Relationship Id="{key}" Type="{REL}/image" Target="{target}"/>')
        if any(kind == "gif" for _, kind, *_ in self.media.values()):
            files["[Content_Types].xml"] = files["[Content_Types].xml"].replace(
                b"</Types>", b'<Default Extension="gif" ContentType="image/gif"/></Types>'
            )
        for href, key in self.links.items():
            rels.append(
                f'<Relationship Id="{key}" Type="{REL}/hyperlink" TargetMode="External" Target={quoteattr(href)}/>'
            )

        # 标题用原生文字。右侧品牌图在单独的表格列，避免依赖浮动图层。
        banner = banner_layout(values["title"])
        values["kicker"] = values["caption"]
        if banner:
            lines, size = banner
            values["banner"] = "\n".join(lines)
        else:
            size = 28
            values["kicker"] = "Word"
            values["banner"] = values["caption"]
            blocks["cover"] = (
                p(run(values["title"], INK, 30, True), heading=2, inset=COVER_INSET) + blocks["cover"]
            )
        used = set()

        def fill(match):
            slot, key = match.groups()
            if key:
                value = escape(values[key])
                if key == "banner":
                    return value.replace("\n", "</w:t><w:br/><w:t>")
                return value
            used.add(slot)
            return blocks[slot]

        for name in ("word/document.xml", "word/header1.xml", "word/footer1.xml", "docProps/core.xml"):
            xml = files[name].decode()
            if name == "docProps/core.xml":
                # 作者和最后修改者共用本次报告的本地化名称。
                xml = xml.replace("Eureka 专利查新", "Eureka {{caption}}")
            if name == "word/document.xml":
                # 模板横幅改为约 3:1，右侧标志的外框和图片同步等比缩放。
                xml = xml.replace('w:w="5852"', 'w:w="7314"').replace('w:w="3900"', 'w:w="2438"')
                xml = xml.replace('cx="2476500" cy="1021556"', 'cx="1548130" cy="638630"')
                xml = xml.replace(
                    '<w:sz w:val="32"/><w:szCs w:val="32"/>',
                    f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>',
                    1,
                )
            xml = re.sub(r"<w:p><w:r><w:t>\{\{block\.(\w+)\}\}</w:t></w:r></w:p>|\{\{(\w+)\}\}", fill, xml)
            if name == "word/document.xml" and used != blocks.keys():
                raise ValueError("The Word template has no body paragraph")
            files[name] = xml.encode()
        name = "word/_rels/document.xml.rels"
        files[name] = files[name].replace(b"</Relationships>", ("".join(rels) + "</Relationships>").encode())
        with ZipFile(path, "w", ZIP_DEFLATED) as out:
            for name, blob in files.items():
                if name.endswith((".xml", ".rels")):
                    ET.fromstring(blob)
                out.writestr(name, blob)
        with ZipFile(path) as check:
            body = ET.fromstring(check.read("word/document.xml"))
            anchors = [node.get(W + "name") for node in body.iter(W + "bookmarkStart")]
            targets = {
                node.get(W + "anchor") for node in body.iter(W + "hyperlink") if W + "anchor" in node.attrib
            }
            if check.testzip() or len(set(anchors)) != len(anchors) or targets != set(anchors):
                raise ValueError("Word file or internal link validation failed")


if __name__ == "__main__":
    with Path(sys.argv[2]).open(encoding="utf-8") as model:
        Report(json.load(model)).write(sys.argv[1])
