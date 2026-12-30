"""离线回读默认模板的交付文件。只检查结构与引用，不评价结论或替代视觉核验。"""

import argparse
import json
import posixpath
import re
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


class Page(HTMLParser):
    """只读取真实标签，避免把样式选择器、脚本字符串算成成品组件。"""

    def __init__(self):
        super().__init__()
        self.ids = Counter()
        self.targets = Counter()
        self.text = []
        self.styles = []
        self.scripts = []
        self.language = self.logo = None
        self.sections = []
        self.main = self.matrix = False
        self.cards = self.notes = 0
        self.script = self.style = self.in_main = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get("class") or "").split()
        if tag == "html":
            self.language = attrs.get("lang")
        if tag == "style":
            self.style = True
        if tag == "main":
            self.main = "novelty-report" in classes
            self.in_main = True
        if tag == "script":
            self.script = not attrs.get("type") and not attrs.get("src")
        if attrs.get("id"):
            self.ids[attrs["id"]] += 1
        if not self.in_main:
            return
        if tag == "img" and self.logo is None:
            self.logo = attrs.get("src")
        if "data-report-part" in attrs:
            self.sections.append(attrs["data-report-part"])
        if "data-unified-matrix" in attrs:
            self.matrix = True
        if "data-report-risk" in attrs:
            self.cards += 1
        if "report-map-facts" in classes:
            self.notes += 1
        if "report-map-open" in classes:
            self.targets[attrs.get("href")] += 1

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False
        if tag == "script":
            self.script = False
        if tag == "style":
            self.style = False

    def handle_data(self, data):
        if self.style:
            self.styles.append(data)
        if self.script:
            self.scripts.append(data)
        if self.in_main:
            self.text.append(data)

    @classmethod
    def read(cls, path):
        page = cls()
        page.feed(path.read_text(encoding="utf-8"))
        page.close()
        return page


def check_html(path, docs, count, keys, language):
    page = Page.read(path)
    # 所有语言的样式和交互脚本均以同一个结构模板为准。
    template = Page.read(Path(__file__).with_name("report-template.html"))
    if language and language.lower() != (page.language or "").lower():
        yield "Report language differs from the final data"
    if not page.styles or page.styles != template.styles:
        yield "Embedded styles differ from the bundled template"
    if not page.logo or page.logo != template.logo:
        yield "Cover logo differs from the bundled template"
    parts = "overview novelty inventiveness recommendations comparison search search-strategy search-results"
    if page.sections != parts.split():
        yield "Missing or misplaced chapters or appendices"
    if not page.main or page.ids["report-cover"] != 1 or page.cards != 3:
        yield "Missing report container, cover or risk cards"
    if not page.scripts or page.scripts != template.scripts or page.ids["report-image-assets"] != 1:
        yield "Offline reader scripts differ from the template or the image library is missing"
    targets = {f"#comparison-d{d}-f{f}" for d in range(1, len(docs) + 1) for f in range(1, count + 1)}
    if not page.matrix or page.notes != len(targets) or page.targets != Counter(targets):
        yield "Comparison table, cell summaries or evidence links differ from the final data"
    elif any(page.ids[target[1:]] != 1 for target in targets):
        yield "Missing or duplicate cell evidence targets"
    if any(key in text for text in page.text for key in keys):
        yield "Internal non-patent identifiers found in the report"


def content(node):
    return "".join(t.text or "" for t in node.iter(W + "t"))


def has_page_number(part):
    # 一个域的指令可能跨多个文本节点，只在完整的域边界内判断。
    fields = []
    for node in part.iter():
        if node.tag == W + "fldSimple" and node.get(W + "instr", "").split()[:1] == ["PAGE"]:
            return True
        if node.tag == W + "fldChar":
            kind = node.get(W + "fldCharType")
            if kind == "begin":
                fields.append([])
            elif kind == "end" and fields:
                if "".join(fields.pop()).split()[:1] == ["PAGE"]:
                    return True
        elif node.tag == W + "instrText" and fields:
            fields[-1].append(node.text or "")
    return False


def numbered_footers(doc, document, rels):
    targets = {
        rel.get("Id"): posixpath.normpath(posixpath.join("word", rel.get("Target", ""))).lstrip("/")
        for rel in rels
        if rel.get("Type") == R[1:-1] + "/footer" and rel.get("TargetMode", "Internal") == "Internal"
    }
    # 正文使用 default 页脚，后续节没有单独指定时沿用前一节。封面有独立的 first 页脚。
    body = document.find(W + "body")
    if body is None:
        return False
    final = body.find(W + "sectPr")
    if final is None:
        return False
    sections = body.findall(f".//{W}p/{W}pPr/{W}sectPr")
    sections.append(final)
    try:
        settings = ET.fromstring(doc.read("word/settings.xml"))
    except (KeyError, ET.ParseError):
        return False
    even = settings.find(W + "evenAndOddHeaders")
    separate_even = even is not None and even.get(W + "val", "1") not in {"0", "false", "off"}
    # 查新要求正文每页有页码。启用奇偶页后，偶数页仅继承上一节同类页脚，首节空白不符合出稿要求。
    active = {}
    for section in sections:
        for ref in section.findall(W + "footerReference"):
            kind = ref.get(W + "type")
            if kind not in {"default", "even"}:
                continue
            target = targets.get(ref.get(R + "id"))
            if not target or target not in doc.namelist():
                return False
            active[kind] = target
        for kind in ("default", "even") if separate_even else ("default",):
            if kind not in active or not has_page_number(ET.fromstring(doc.read(active[kind]))):
                return False
    return True


def check_word(path, docs, count, keys):
    with ZipFile(path) as doc:
        body = ET.fromstring(doc.read("word/document.xml"))
        rels = ET.fromstring(doc.read("word/_rels/document.xml.rels"))
        if not numbered_footers(doc, body, rels):
            yield "Missing page number field in the body footer"
        if "word/header1.xml" not in doc.namelist():
            yield "Missing template header or footer"
        for name in doc.namelist():
            if re.fullmatch(r"word/(?:header|footer)\d+\.xml", name):
                part = ET.fromstring(doc.read(name))
                if re.search(r"\{\{\w+\}\}", content(part)):
                    yield f"{name} still contains template placeholders"
    text = content(body)
    if any(key in text for key in keys):
        yield "Internal non-patent identifiers found in the report"
    names = [node.get(W + "name") for node in body.iter(W + "bookmarkStart")]
    embeds = {node.get(R + "embed", "") for node in body.findall(".//{*}blip")}
    # 附录 C 随正文实际嵌入的附图生成。目录项数与文档中的一级标题逐一核对。
    headings = [p for p in body.iter(W + "p") if p.find(f"{W}pPr/{W}pStyle[@{W}val='Heading1']") is not None]
    if len(headings) != (8 if any(key.startswith("ccImage") for key in embeds) else 7):
        yield "Incomplete report body or appendices"
    targets = {a.get(W + "anchor") for a in body.iter(W + "hyperlink") if W + "anchor" in a.attrib}
    if len(names) != len(set(names)) or targets != set(names):
        yield "Missing internal link target or duplicate bookmark"
    entries = [p for p in body.iter(W + "p") if p.find(f"{W}pPr/{W}pStyle[@{W}val='TOC1']") is not None]
    if len(entries) != len(headings) or any(
        node.tag in {W + "hyperlink", W + "fldChar", W + "instrText", W + "fldSimple", W + "tab"}
        for entry in entries
        for node in entry.iter()
    ):
        yield "The contents must list only plain chapter and appendix titles"
    for i, (entry, heading) in enumerate(zip(entries, headings)):
        # 前五章显示编号和标题，附录省略本地化的“附录”前缀。
        title = content(heading).split()
        if i >= 5:
            title = title[1:]
        if len(title) < 2 or content(entry).split() != title:
            yield "Contents do not match the chapter titles"
            break
    images = {rel.get("Id") for rel in rels if rel.get("Target") == "media/eureka.png"}
    if not images.intersection(embeds) or "{{block." in text:
        yield "Missing cover image or incomplete report body"
    urls = {rel.get("Id"): rel.get("Target") for rel in rels if rel.get("TargetMode") == "External"}
    links = {(content(a), urls.get(a.get(R + "id"))) for a in body.iter(W + "hyperlink")}
    for i, source in enumerate(docs, 1):
        if not source.get("literature") and source.get("detail_url"):
            if (source["publication_number"], source["detail_url"]) not in links:
                yield f"D{i} needs a link to the same publication edition"
    groups = []
    for table in body.iter(W + "tbl"):
        rows = table.findall(W + "tr")
        if not rows:
            continue
        headers = rows[0].findall(W + "tc")[1:]
        # 每个文献列的首个文字片段是 D 编号，论文和网页还带类型。
        numbers = [re.fullmatch(r"D(\d+)(?: · .+)?", c.findtext(".//" + W + "t", "")) for c in headers]
        if not numbers or not all(numbers) or len(rows) < 2 or not content(rows[1]).startswith("F1"):
            continue
        groups.append([int(m[1]) for m in numbers])
        if len(rows) != count + 1 or any(
            len(row.findall(W + "tc")) != len(headers) + 1
            or any(len(cell.findall(W + "p")) < 2 for cell in row.findall(W + "tc")[1:])
            for row in rows[1:]
        ):
            yield "Missing feature rows, judgments or summaries in the comparison table"
    expected = list(range(1, len(docs) + 1))
    if groups != [expected[i : i + 3] for i in range(0, len(expected), 3)]:
        yield "Comparison documents are grouped or ordered incorrectly"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path)
    parser.add_argument("files", type=Path, nargs="+")
    args = parser.parse_args()
    data = json.loads(args.data.read_text(encoding="utf-8"))
    docs = data.get("materials")
    if docs is None:
        # 旧版工作记录保存的是已展开的展示文献。
        docs = [
            {
                "publication_number": d["publication"],
                "detail_url": d.get("url") if not d.get("scope") else None,
            }
            for d in data["documents"]
        ]
    keys = [d["publication_number"] for d in docs if d.get("literature")]
    count = len(data["plan"]["features"])
    errors = []
    for path in args.files:
        if path.suffix.lower() in (".html", ".htm"):
            issues = check_html(path, docs, count, keys, data.get("language"))
        elif path.suffix.lower() == ".docx":
            issues = check_word(path, docs, count, keys)
        else:
            parser.error("Only HTML and DOCX files are supported")
        errors.extend(f"{path.suffix} {error}" for error in issues)
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Structure verified for {len(args.files)} file(s), {len(docs)} document(s) and {count} feature(s).")


if __name__ == "__main__":
    main()
