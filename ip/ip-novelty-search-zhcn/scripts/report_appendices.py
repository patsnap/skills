"""Validate appendices fields in a saved report draft."""


class AppendicesPresentation:
    def validate_appendix_presentation(self):
        """只允许摘要字段；状态、日期和数量必须来自原始回执。"""
        report = self.draft['report']
        view = report.get('appendix_presentation', {})
        if not isinstance(view, dict):
            raise ValueError('Appendix presentation must be an object')
        self.display_text_fields({k: v for k, v in view.items() if k != 'supplementary'},
                                 {'introduction', 'search_note', 'scope_summary', 'supplementary_summary'})
        supplements = view.get('supplementary', [])
        if not isinstance(supplements, list):
            raise ValueError('Appendix supplementary must be a list')
        for item in supplements:
            self.display_text_fields(item, {'title', 'description'}, {'title', 'description'})
        for item in report.get('searches', []):
            self.display_text_fields(item.get('appendix', {}), {'title', 'summary'})
        for item in report['documents']:
            value = item.get('appendix', {})
            if not isinstance(value, dict):
                raise ValueError('Appendix document presentation must be an object')
            self.display_text_fields({k: v for k, v in value.items() if k != 'materials'}, {'title', 'summary'})
            materials = value.get('materials', [])
            if not isinstance(materials, list) or any(not isinstance(x, str) or not x.strip() for x in materials):
                raise ValueError('Appendix materials must be nonempty text entries')
