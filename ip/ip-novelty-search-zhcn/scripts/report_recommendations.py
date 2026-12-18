"""Validate recommendations fields in a saved report draft."""


def _object(value, required, optional=()):
    """严格限制展示字段，避免拼错字段后静默丢失内容。"""
    if not isinstance(value, dict) or not set(required) <= value.keys() or not value.keys() <= set(required) | set(optional):
        raise ValueError("recommendation_presentation: invalid fields")

def _text(value):
    """展示文字必须是非空字符串。"""
    if not isinstance(value, str) or not value.strip():
        raise ValueError("recommendation_presentation: nonempty text required")

def _rows(value, stage=False):
    """条目数量由材料决定；高亮仅标注关注阶段，不表达评估结论。"""
    if not isinstance(value, list) or not value:
        raise ValueError("recommendation_presentation: nonempty list required")
    for row in value:
        _object(row, ("title", "body"), ("label", "highlight") if stage else ())
        for key, item in row.items():
            if key == "highlight":
                if type(item) is not bool:
                    raise ValueError("recommendation_presentation: highlight must be boolean")
            else:
                _text(item)
    if stage and sum(row.get("highlight", False) for row in value) > 1:
        raise ValueError("recommendation_presentation: highlight at most one stage")


class RecommendationPresentation:
    def validate_recommendation_presentation(self):
        """合并建议必须覆盖全部实际方案，不能遗漏或重复分配方案。"""
        value = self.draft["report"].get("recommendation_presentation")
        if value is None:
            return
        _object(value, ("headline", "summary_title", "summary", "sections"),
                ("eyebrow", "emphasis", "chapter_note", "closing"))
        for key in value.keys() - {"sections", "closing"}:
            _text(value[key])
        if value.get("emphasis") and value["emphasis"] not in value["headline"]:
            raise ValueError("recommendation_presentation: emphasis must occur in headline")
        if "closing" in value:
            _rows([value["closing"]])
        sections = value["sections"]
        if not isinstance(sections, list) or not sections:
            raise ValueError("recommendation_presentation: sections required")
        covered = []
        for section in sections:
            if not isinstance(section, dict):
                raise ValueError("recommendation_presentation: invalid section")
            kind = section.get("kind")
            if kind == "materials":
                _object(section, ("kind", "title", "items"), ("subtitle",))
                _rows(section["items"])
            elif kind in {"structure", "process"}:
                body_key = "points" if kind == "structure" else "stages"
                _object(section, ("kind", "title", "solutions", "lead", "introduction", body_key),
                        ("notes", "focus"))
                names = section["solutions"]
                if not isinstance(names, list) or not names or any(not isinstance(n, str) or n not in self.solution_keys for n in names):
                    raise ValueError("recommendation_presentation: unknown solution")
                covered.extend(names)
                _text(section["lead"])
                _text(section["introduction"])
                _rows(section[body_key], stage=kind == "process")
                if "notes" in section:
                    _rows(section["notes"])
                if "focus" in section:
                    _rows([section["focus"]])
            else:
                raise ValueError("recommendation_presentation: unknown section kind")
            _text(section["title"])
            if "subtitle" in section:
                _text(section["subtitle"])
        if len(covered) != len(set(covered)) or set(covered) != set(self.solution_keys):
            raise ValueError("recommendation_presentation: cover every solution exactly once")
