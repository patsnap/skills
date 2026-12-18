"""Validate analysis fields in a saved report draft."""


class AnalysisPresentation:
    def display_refs(self, refs, *, document=None, features=None):
        """展示出处只能指向现有回执，且必须属于这一文献或改造要点。"""
        if not isinstance(refs, list) or not refs:
            raise ValueError('Display evidence_refs must be a nonempty list')
        for ref in refs:
            if (not isinstance(ref, dict) or set(ref) != {'publication_number', 'feature_number', 'evidence_number'}
                    or not isinstance(ref['publication_number'], str)
                    or type(ref['feature_number']) is not int or type(ref['evidence_number']) is not int):
                raise ValueError('Invalid display evidence reference')
            if document and ref['publication_number'] != document:
                raise ValueError('Display evidence must belong to its document')
            if features is not None and ref['feature_number'] not in features:
                raise ValueError('Display evidence must belong to its technical point')
        self.evidence_refs(refs)

    @staticmethod
    def display_text_fields(value, allowed, required=()):
        """纯文本展示字段不允许混入结果状态或 HTML 模板。"""
        if not isinstance(value, dict) or set(value) - set(allowed):
            raise ValueError('Unknown analysis presentation field')
        for key in required:
            if key not in value:
                raise ValueError('Missing required analysis presentation field')
        for key in set(value) & set(allowed):
            if not isinstance(value[key], str) or not value[key].strip():
                raise ValueError('Analysis presentation text must be nonempty')

    def validate_analysis_presentation(self):
        """摘要只承担阅读表达；路线、阶段状态与全部出处仍由原分析决定。"""
        for name, finding in self.findings.items():
            solution = next(s for s in self.solutions if s['name'] == name)
            for kind in ('novelty', 'inventiveness'):
                view = finding[kind].get('presentation', {})
                text_keys = {'headline', 'introduction', 'verdict_summary', 'scope'}
                nested = {'documents', 'delta'} if kind == 'novelty' else {'routes', 'starting_point', 'delta'}
                if not isinstance(view, dict) or set(view) - text_keys - nested:
                    raise ValueError('Unknown analysis presentation field')
                self.display_text_fields({k: v for k, v in view.items() if k in text_keys}, text_keys)
                docs = view.get('documents', [])
                if not isinstance(docs, list):
                    raise ValueError('Presentation documents must be a list')
                seen = set()
                for row in docs:
                    if not isinstance(row, dict):
                        raise ValueError('Invalid presentation document')
                    self.display_text_fields({k: v for k, v in row.items() if k != 'evidence_refs'},
                                             {'publication_number', 'title', 'known', 'difference'}, {'publication_number', 'known', 'difference'})
                    number = row['publication_number']
                    if number not in {d['number'] for d in self.comparisons} or number in seen:
                        raise ValueError('Presentation document must identify one current comparison')
                    seen.add(number)
                    if 'evidence_refs' in row:
                        self.display_refs(row['evidence_refs'], document=number, features=solution['feature_numbers'])
                analysis = finding[kind].get('analysis') or {}
                actual = analysis.get('routes', [])
                if 'starting_point' in view:
                    start = view['starting_point']
                    if not analysis or not isinstance(start, dict):
                        raise ValueError('Starting point requires an actual analysis')
                    self.display_text_fields({k: v for k, v in start.items() if k != 'evidence_refs'}, {'title', 'description'}, {'title', 'description'})
                    if 'evidence_refs' in start:
                        self.display_refs(start['evidence_refs'], document=analysis['closest_publication_number'], features=solution['feature_numbers'])
                routes = view.get('routes', [])
                if not isinstance(routes, list) or (routes and len(routes) != len(actual)):
                    raise ValueError('Presentation routes must match every analysis route in order')
                for i, row in enumerate(routes):
                    if not isinstance(row, dict):
                        raise ValueError('Invalid presentation route')
                    self.display_text_fields({k: v for k, v in row.items() if k != 'changes'}, {'title', 'teaching', 'motivation', 'obstacles', 'reason', 'engineering'})
                    changes = row.get('changes')
                    if changes is not None:
                        covered = set()
                        if not isinstance(changes, list) or not changes:
                            raise ValueError('Route changes must be a nonempty list')
                        for change in changes:
                            if not isinstance(change, dict):
                                raise ValueError('Invalid route change')
                            self.display_text_fields({k: v for k, v in change.items() if k not in {'feature_numbers', 'evidence_refs'}}, {'title', 'description'}, {'title', 'description'})
                            numbers = change.get('feature_numbers')
                            if (not isinstance(numbers, list) or not numbers or any(type(n) is not int for n in numbers)
                                    or len(numbers) != len(set(numbers)) or not set(numbers) <= set(actual[i]['feature_numbers'])):
                                raise ValueError('Changes must reference features of this route')
                            covered.update(numbers)
                            # 改造启示也可能来自同方案的另一项既有关系，不等于该区别已公开。
                            self.display_refs(change.get('evidence_refs'), features=solution['feature_numbers'])
                        if covered != set(actual[i]['feature_numbers']):
                            raise ValueError('Display changes must cover every feature of the route')
                if 'delta' in view:
                    delta = view['delta']
                    if name == self.primary or not isinstance(delta, dict):
                        raise ValueError('Only other solutions may use a delta summary')
                    self.display_text_fields({k: v for k, v in delta.items() if k != 'stages'}, {'title', 'scope', 'reason'}, {'scope', 'reason'})
                    stages = delta.get('stages')
                    if stages is not None:
                        if kind != 'inventiveness' or not isinstance(stages, list) or not stages:
                            raise ValueError('Stages require inventive routes')
                        covered = set()
                        for stage in stages:
                            if not isinstance(stage, dict):
                                raise ValueError('Invalid analysis stage')
                            self.display_text_fields({k: v for k, v in stage.items() if k != 'route_numbers'}, {'title', 'description'}, {'title', 'description'})
                            numbers = stage.get('route_numbers')
                            if (not isinstance(numbers, list) or not numbers or any(type(n) is not int or not 1 <= n <= len(actual) for n in numbers)):
                                raise ValueError('Stages must reference actual route numbers')
                            covered.update(numbers)
                        if covered != set(range(1, len(actual) + 1)):
                            raise ValueError('Stage summary must represent every route')
