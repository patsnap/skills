"""Validate overview fields in a saved report draft."""


class TechnicalOverview:
    def validate_overview(self):
        """校验展示字段及关联，禁止用摘要替换正式特征或伪造出处。"""
        summaries = self.plan.get('feature_summaries')
        if summaries is not None and (not isinstance(summaries, list) or len(summaries) != len(self.plan['features'])
                                      or any(not isinstance(x, str) or not x.strip() for x in summaries)):
            raise ValueError('feature_summaries must contain one nonempty summary per feature')
        overview = self.draft['report'].get('technical_overview') or {}
        if not isinstance(overview, dict):
            raise ValueError('technical_overview must be an object')
        for key in ('title', 'technical_problem', 'technical_solution', 'technical_effect', 'solution_summary'):
            if key in overview and (not isinstance(overview[key], str) or not overview[key].strip()):
                raise ValueError(f'technical_overview.{key} must be nonempty text')
        for solution in self.solutions:
            steps = solution.get('steps', [])
            if not isinstance(steps, list):
                raise ValueError('Solution steps must be a list')
            for step in steps:
                if not isinstance(step, dict) or any(not isinstance(step.get(k), str) or not step[k].strip() for k in ('title', 'description')):
                    raise ValueError('Each step needs a title and description')
                numbers = step.get('feature_numbers')
                if (not isinstance(numbers, list) or not numbers or any(type(n) is not int for n in numbers)
                        or len(set(numbers)) != len(numbers) or not set(numbers) <= set(solution['feature_numbers'])):
                    raise ValueError('Step must reference features of its solution')

    def validate_disclosure_highlights(self, provenance):
        """精确高亮只能引用当前特征所保存的交底原句。"""
        values = provenance.get('highlight_quotes')
        if values is not None and (not isinstance(values, list) or not values
                                   or any(not isinstance(x, str) or not x.strip()
                                          or x not in provenance.get('source_quote', '') for x in values)):
            raise ValueError('Disclosure highlights must be exact excerpts of source_quote')
