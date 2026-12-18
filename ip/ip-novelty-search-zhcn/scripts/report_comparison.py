"""Validate comparison fields in a saved report draft."""


class ComparisonPresentation:
    def validate_comparison_presentation(self):
        """展示摘要只能指向已存在的复核或可选段落，不能新增判断。"""
        value = self.draft['report'].get('comparison_presentation', {})
        if not isinstance(value, dict) or set(value) - {'reviews', 'optional'}:
            raise ValueError('comparison_presentation: invalid fields')
        for kind, rows in value.items():
            if not isinstance(rows, list):
                raise ValueError('comparison_presentation: list required')
            seen = set()
            for row in rows:
                fields = {'publication_number', 'feature_number', 'summary'} if kind == 'reviews' else {'coverage_index', 'title', 'summary'}
                if not isinstance(row, dict) or set(row) != fields or any(not isinstance(row.get(k), str) or not row[k].strip() for k in fields - {'coverage_index', 'feature_number'}):
                    raise ValueError('comparison_presentation: invalid entry')
                if kind == 'reviews':
                    n = row['feature_number']
                    doc = next((d for d in self.comparisons if d['number'] == row['publication_number']), None)
                    if type(n) is not int or not 1 <= n <= len(self.plan['features']) or not doc or self.plan['features'][n - 1] not in doc['reviews']:
                        raise ValueError('comparison_presentation: review does not exist')
                    key = row['publication_number'], n
                else:
                    key = row['coverage_index']
                    coverage = self.plan.get('coverage', [])
                    if type(key) is not int or not 0 <= key < len(coverage) or coverage[key]['treatment'] != 'optional':
                        raise ValueError('comparison_presentation: optional passage does not exist')
                if key in seen:
                    raise ValueError('comparison_presentation: duplicate entry')
                seen.add(key)
