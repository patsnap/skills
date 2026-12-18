"""Validate report findings and feature plans, then export the saved data."""

import hashlib
import json
from datetime import date
from pathlib import Path


def comparison_records(request, response=None):
    """Normalize one saved CC call into its independent document records."""
    patents = request.get("patents")
    if patents is None:
        if response is None or "results" not in response:
            return [(None, request, response)]
        patents = [{}]
    if not isinstance(patents, list) or not 1 <= len(patents) <= 10:
        raise ValueError("Batch CC requires 1–10 patent inputs")
    results = response.get("results") if response is not None else None
    if response is not None and (not isinstance(results, list) or len(results) != len(patents)):
        raise ValueError("CC receipt does not match its patent inputs")
    common = {k: v for k, v in request.items() if k != "patents"}
    records = []
    for index, patent in enumerate(patents):
        value = None
        if results is not None:
            item = results[index]
            if item.get("index") != index:
                raise ValueError("CC results must retain their input indices")
            if item.get("status") in {"failed", "pending"}:
                value = {"isError": True, "content": [{
                    "type": "text", "text": (item.get("error") or {}).get("message", "CC incomplete"),
                }]}
            else:
                value = item.get("result")
                if not isinstance(value, dict) or value.get("status") not in {"complete", "partial"}:
                    raise ValueError("CC document is missing its comparison result")
        records.append((index, {**common, **patent}, value))
    return records

PARTS = (
    "overview",
    "novelty",
    "inventiveness",
    "recommendations",
    "comparison",
    "search",
)
HEADINGS = {
    "overview": (
        "技术方案概述",
        "Technical solution overview",
        "技術方案概述",
        "技術案の概要",
        "기술안 개요",
    ),
    "comparison": (
        "技术关系对照表",
        "Feature comparisons and evidence",
        "技術特徵對比與原文依據",
        "特徴対比と原文の根拠",
        "기술 특징 비교 및 원문 근거",
    ),
    "novelty": (
        "新颖性评估",
        "Novelty by solution",
        "逐方案新穎性分析",
        "技術案ごとの新規性",
        "기술안별 신규성",
    ),
    "inventiveness": (
        "创造性评估",
        "Inventiveness by solution",
        "逐方案創造性分析",
        "技術案ごとの進歩性",
        "기술안별 진보성",
    ),
    "recommendations": (
        "改进建议",
        "Filing and development recommendations",
        "申請與改進建議",
        "出願と改善の提案",
        "출원 및 개선 제안",
    ),
    "search": (
        "检索策略、文献与评价边界",
        "Search, documents and limits",
        "檢索策略、文獻與評價邊界",
        "検索・文献・評価範囲",
        "검색·문헌·평가 범위",
    ),
}
def validate_feature_source(plan, load):
    """Keep source relationships immutable and comparison units traceable."""
    version = plan.get("feature_plan_version", 1)
    if version == 1:
        return
    if version not in {2, 3}:
        raise ValueError("Unsupported feature plan version")
    source = plan.get("feature_source")
    if not isinstance(source, dict):
        raise ValueError("Versioned feature plans require feature_source")
    source_type = source.get("type")
    receipt = None
    if source_type == "extract_technical_features":
        response_file = source.get("response_file")
        if not isinstance(response_file, str) or not response_file.strip():
            raise ValueError("Tool-derived features require the extraction response file")
        receipt = load(response_file)
        if receipt.get("status") != "complete" or receipt.get("isError"):
            raise ValueError("Feature source must be a complete extraction receipt")
    elif source_type == "provided":
        reason = source.get("reason")
        if not isinstance(reason, str) or not reason.strip():
            raise ValueError("Provided features require their source and scope")
    else:
        raise ValueError("Unknown feature source type")

    if version == 2:
        if receipt is None:
            return
        if plan.get("features") != receipt.get("features"):
            raise ValueError(
                "Feature plan must preserve extracted features without merging, rewriting, deleting, splitting or reordering"
            )
        if plan.get("feature_evidence") != receipt.get("feature_evidence"):
            raise ValueError(
                "Feature plan must preserve extracted feature evidence without rewriting or reordering"
            )
        return

    source_features = plan.get("source_features")
    source_evidence = plan.get("source_feature_evidence")
    if (
        not isinstance(source_features, list)
        or not source_features
        or len(set(source_features)) != len(source_features)
        or not all(isinstance(value, str) and value.strip() for value in source_features)
    ):
        raise ValueError("Feature plan version 3 requires unique nonempty source_features")
    if receipt is not None and (
        source_features != receipt.get("features")
        or source_evidence != receipt.get("feature_evidence")
    ):
        raise ValueError(
            "Source features and evidence must exactly preserve the extraction receipt"
        )
    if not isinstance(source_evidence, list) or len(source_evidence) != len(source_features):
        raise ValueError("Every source feature requires its source evidence")
    evidence_by_number = {}
    for number, (feature, evidence) in enumerate(zip(source_features, source_evidence), 1):
        if (
            not isinstance(evidence, dict)
            or evidence.get("feature") != feature
            or not isinstance(evidence.get("source_quote"), str)
            or not evidence["source_quote"].strip()
            or not isinstance(evidence.get("image_labels", []), list)
        ):
            raise ValueError("Source feature evidence must retain its feature, quote and image labels")
        evidence_by_number[number] = evidence

    units = plan.get("comparison_units")
    if not isinstance(units, list) or not units:
        raise ValueError("Feature plan version 3 requires comparison_units")
    unit_features, unit_evidence, units_by_source = [], [], {
        number: [] for number in evidence_by_number
    }
    for number, unit in enumerate(units, 1):
        if not isinstance(unit, dict):
            raise ValueError("Each comparison unit must be an object")
        feature = unit.get("feature")
        source_number = unit.get("source_feature_number")
        quote = unit.get("source_quote")
        image_labels = unit.get("image_labels", [])
        if not isinstance(feature, str) or not feature.strip():
            raise ValueError("Each comparison unit requires a complete nonempty feature")
        if type(source_number) is not int or source_number not in evidence_by_number:
            raise ValueError("Each comparison unit must map to exactly one source feature")
        if (
            not isinstance(quote, str)
            or not quote.strip()
            or quote not in evidence_by_number[source_number]["source_quote"]
        ):
            raise ValueError("Comparison unit quote must be continuous text from its source feature evidence")
        if not isinstance(image_labels, list):
            raise ValueError("Comparison unit image_labels must be a list")
        unit_features.append(feature)
        unit_evidence.append({
            "feature": feature,
            "source_quote": quote,
            "image_labels": image_labels,
        })
        units_by_source[source_number].append(number)
    if len(set(unit_features)) != len(unit_features):
        raise ValueError("Comparison unit features must be unique")
    if plan.get("features") != unit_features:
        raise ValueError("Formal comparison features must exactly match comparison_units")
    if plan.get("feature_evidence") != unit_evidence:
        raise ValueError("Comparison feature evidence must exactly match comparison_units")
    if any(not numbers for numbers in units_by_source.values()):
        raise ValueError("Every source feature requires at least one comparison unit")

    groups = plan.get("groups")
    if not isinstance(groups, list) or len(groups) != len(source_features):
        raise ValueError("Version 3 requires one complete group per source feature")
    seen_sources = set()
    for group in groups:
        source_number = group.get("source_feature_number") if isinstance(group, dict) else None
        if (
            type(source_number) is not int
            or source_number not in units_by_source
            or source_number in seen_sources
            or group.get("feature_numbers") != units_by_source[source_number]
        ):
            raise ValueError("Each source group must exactly cover its comparison units")
        seen_sources.add(source_number)


class Parts:
    def prepare_parts(self):
        report = self.draft["report"]
        self.plan = self.load(report["feature_plan_file"])
        validate_feature_source(self.plan, self.load)
        self.solutions = self.plan["solutions"]
        self.primary = report.get("primary_solution", self.solutions[0]["name"])
        names = [s["name"] for s in self.solutions]
        if not names or len(set(names)) != len(names) or self.primary not in names:
            raise ValueError(
                "Report solution names must be unique and primary must exist"
            )
        self.solution_keys = {
            s["name"]: f"solution-{i}" for i, s in enumerate(self.solutions, 1)
        }
        size = len(self.plan["features"])
        # 短标题只用于总览，不能替代 CC 使用的完整关系。
        labels = self.plan.get("feature_labels")
        if labels is not None and (not isinstance(labels, list) or len(labels) != size
                                   or any(not isinstance(x, str) or not x.strip() for x in labels)):
            raise ValueError("feature_labels must contain one nonempty title per feature")
        for solution in self.solutions:
            nums = solution["feature_numbers"]
            if (
                not nums
                or len(nums) != len(set(nums))
                or any(type(n) is not int or not 1 <= n <= size for n in nums)
            ):
                raise ValueError(
                    "Solution must reference existing feature numbers exactly once"
                )
        self.validate_plan_extensions(names, size)
        self.validate_overview()
        self.findings = {f["solution"]: f for f in report["findings"]}
        if set(self.findings) != set(names) or len(self.findings) != len(
            report["findings"]
        ):
            raise ValueError("Every planned solution requires exactly one finding")
        self.part_specs = self.draft.get("parts") or [{"type": kind} for kind in PARTS]
        kinds = [p["type"] for p in self.part_specs]
        if len(kinds) != len(set(kinds)):
            raise ValueError("Report narrative parts must be distinct")
        self.narratives = []
        for part in self.part_specs:
            if "content_file" in part and "content" in part:
                raise ValueError("Use content or content_file, not both")
            content = part.get("content", "")
            if "content_file" in part:
                path = self.path(part["content_file"])
                if path.suffix.lower() != ".md":
                    raise ValueError("Report narrative files must use .md")
                content = path.read_text(encoding="utf-8")
            if not isinstance(content, str):
                raise TypeError("Report narrative must be Markdown text")
            self.narratives.append({
                "part": part["type"],
                "heading": part.get("heading", HEADINGS.get(part["type"], (part["type"],) * 5)[self.LANGUAGES.index(self.language)]),
                "markdown": content, "source_file": part.get("content_file"),
                "sha256": hashlib.sha256(content.encode()).hexdigest(),
            })
        self.coverage_complete = self.validate_coverage_plan()

    def validate_plan_extensions(self, names, size):
        """Optional feature-plan fields that shape the overview. Absent fields keep the plain layout."""

        def numbers(values, what):
            if (
                not isinstance(values, list)
                or len(values) != len(set(values))
                or any(type(n) is not int or not 1 <= n <= size for n in values)
            ):
                raise ValueError(f"{what} must list distinct existing feature numbers")

        for solution in self.solutions:
            parent = solution.get("parent")
            if parent is not None and (parent not in names or parent == solution["name"]):
                raise ValueError("Solution parent must be another planned solution")
            if "optional_feature_numbers" in solution:
                numbers(solution["optional_feature_numbers"], "optional_feature_numbers")
                if not set(solution["optional_feature_numbers"]) <= set(solution["feature_numbers"]):
                    raise ValueError("Optional features must belong to the solution that uses them")
            change = solution.get("change_description")
            if change is not None and (not isinstance(change, str) or not change.strip()):
                raise ValueError("change_description must be nonempty text when present")
        seen = set()
        for group in self.plan.get("groups", []):
            numbers(group.get("feature_numbers"), "Feature group")
            if not isinstance(group.get("title"), str) or not group["title"].strip():
                raise ValueError("Feature group needs a title")
            if seen & set(group["feature_numbers"]):
                raise ValueError("A feature belongs to at most one group")
            seen |= set(group["feature_numbers"])

    def validate_coverage_plan(self):
        raw = self.load_text("disclosure.txt")
        if (
            self.plan.get("disclosure_sha256")
            != hashlib.sha256(raw.encode()).hexdigest()
        ):
            raise ValueError("Feature plan does not match the original disclosure")
        covered = bytearray(len(raw))
        for item in self.plan.get("coverage", []):
            quote = item["quote"]
            start = raw.find(quote)
            if (
                not quote
                or start < 0
                or item["treatment"] not in {"evaluated", "optional", "background"}
            ):
                raise ValueError("Disclosure coverage must cite the original material")
            nums = item.get("feature_numbers", [])
            if any(
                type(n) is not int or not 1 <= n <= len(self.plan["features"])
                for n in nums
            ):
                raise ValueError("Coverage references an unknown feature")
            if item["treatment"] == "evaluated" and not nums:
                raise ValueError("Evaluated disclosure needs a feature reference")
            covered[start : start + len(quote)] = b"\1" * len(quote)
        return all(covered[i] for i, c in enumerate(raw) if not c.isspace())

    def load_text(self, path):
        return self.path(path).read_text()

    def eligible_documents(self):
        bound = self.draft["report"].get("publication_date")
        return [
            d
            for d in self.comparisons
            if d["date"]
            and (not bound or date.fromisoformat(d["date"]) <= date.fromisoformat(bound))
        ]

    def difference_numbers(self, document, solution):
        return [
            n
            for n in solution["feature_numbers"]
            if document["effective"]
            .get(self.plan["features"][n - 1], {})
            .get("judgment")
            != "disclosed"
        ]

    def decisive_difference(self, document, number):
        feature = self.plan["features"][number - 1]
        value = document["effective"].get(feature, {})
        if value.get("judgment") == "not_disclosed":
            return True
        review = document["reviews"].get(feature, {})
        return value.get("judgment") == "not_mentioned" and review.get("status") in {
            "upheld",
            "overturned",
        }

    def evidence_refs(self, refs):
        for ref in refs:
            document = next(
                (
                    d
                    for d in self.comparisons
                    if d["number"] == ref["publication_number"]
                ),
                None,
            )
            if not document or not 1 <= ref["feature_number"] <= len(
                self.plan["features"]
            ):
                raise ValueError("Analysis references an unknown document or feature")
            value = document["effective"].get(
                self.plan["features"][ref["feature_number"] - 1], {}
            )
            entries = value.get("evidence", [])
            index = ref["evidence_number"] - 1
            if not 0 <= index < len(entries):
                raise ValueError("Analysis evidence reference does not exist")
            self.validate_evidence(document, entries[index])

    def require_compatible_arrangement(self, arrangement, text):
        basis = (arrangement or {}).get("basis")
        if basis == "incompatible_pieces":
            raise ValueError("incompatible_pieces cannot establish whole disclosure for this solution")
        if basis not in {"single_embodiment", "linked_combination"}:
            raise ValueError("Whole disclosure requires a verified compatible arrangement")
        locators = arrangement.get("locators", [])
        quotes = arrangement.get("link_quotes", [])
        if not locators or any(not locator.strip() for locator in locators):
            raise ValueError("Whole disclosure requires nonempty arrangement locators")
        if basis == "linked_combination" and (
            not quotes or any(not quote.strip() or quote not in text for quote in quotes)
        ):
            raise ValueError("Linked arrangement requires nonempty verbatim patent quotes")

    def check_novelty_arrangement(self, document, solution, finding):
        features = [self.plan["features"][n - 1] for n in solution["feature_numbers"]]
        original = document["result"]
        arrangement = original.get("arrangement")
        check = finding.get("arrangement_check")
        changed = document["arrangement_changes"].intersection(features)
        if check is None:
            if changed:
                raise ValueError("Review changed disclosure evidence; provide an arrangement_check for this solution")
            if "arrangement" not in original:
                return  # Historical receipts predate the structured arrangement field.
            if (arrangement or {}).get("basis") == "incompatible_pieces":
                disclosed = {row["feature"] for row in original["comparisons"] if row["judgment"] == "disclosed"}
                if set(features) < disclosed:
                    raise ValueError("The broader incompatible_pieces result requires an arrangement_check for this solution")
            self.require_compatible_arrangement(arrangement, document["text"])
            return

        request = self.load(check["request_file"])
        response = self.load(check["response_file"])
        material = {"patent_text": document["text"], "patent_images": list(document["images"].values())}
        if (
            request.get("patents") is not None
            or request.get("publication_number") != document["number"]
            or request.get("features") != features
            or request.get("disclosure_text") != document["request"].get("disclosure_text")
            or self.material_key(request) != self.material_key(material)
            or self.material_key({"patent_images": request.get("disclosure_images") or []})
            != self.material_key({"patent_images": document["request"].get("disclosure_images") or []})
        ):
            raise ValueError("Arrangement check must use the same disclosure and patent material with exactly this solution's features")
        rows = response.get("comparisons", [])
        if (
            response.get("status") != "complete"
            or [row["feature"] for row in rows] != features
            or any(row.get("judgment") != "disclosed" or not row.get("evidence") for row in rows)
        ):
            raise ValueError("Arrangement check must establish disclosure for every feature of this solution")
        for row in rows:
            for evidence in row["evidence"]:
                self.validate_evidence(document, evidence)
        arrangement = response.get("arrangement")
        self.require_compatible_arrangement(arrangement, document["text"])

    def validate_findings(self):
        self.validate_analysis_presentation()
        eligible = self.eligible_documents()
        if self.draft["report"].get("status") == "complete" and self.failed_comparisons:
            raise ValueError("A complete report cannot contain unresolved batch failures")
        if self.draft["report"].get("status") == "complete" and any(
            d["result"].get("status") != "complete" for d in self.comparisons
        ):
            raise ValueError(
                "A complete report requires completed material comparisons"
            )
        if (
            not self.coverage_complete
            and self.draft["report"].get("status") == "complete"
        ):
            raise ValueError("Complete report requires disclosure coverage checks")
        for solution in self.solutions:
            finding = self.findings[solution["name"]]
            for kind in ("novelty", "inventiveness"):
                summary = finding[kind].get("summary")
                if summary is not None and (not isinstance(summary, str) or not summary.strip()):
                    raise ValueError("Finding summary must be nonempty text")
            novelty = finding["novelty"]
            if novelty["status"] == "supported":
                if not eligible or any(
                    not any(
                        self.decisive_difference(d, n)
                        for n in solution["feature_numbers"]
                    )
                    for d in eligible
                ):
                    raise ValueError(
                        "Positive novelty requires a verified difference in every eligible document"
                    )
                if any(not d["date"] for d in self.comparisons):
                    raise ValueError("Novelty requires verified publication dates")
            elif novelty["status"] == "not_supported":
                d = next(
                    (
                        d
                        for d in eligible
                        if d["number"] == novelty.get("whole_disclosure")
                    ),
                    None,
                )
                if (
                    not d
                    or self.difference_numbers(d, solution)
                    or not novelty.get("arrangement_reason", "").strip()
                ):
                    raise ValueError(
                        "Negative novelty needs one eligible whole-solution disclosure and arrangement reasoning"
                    )
                self.check_novelty_arrangement(d, solution, novelty)
                for n in solution["feature_numbers"]:
                    f = self.plan["features"][n - 1]
                    value = d["effective"][f]
                    if value.get("disclosure_type") != "explicit" and d["reviews"].get(
                        f, {}
                    ).get("status") not in {"upheld", "overturned"}:
                        raise ValueError(
                            "Decisive implicit disclosure needs a recorded fact-check"
                        )
            elif novelty["status"] not in {"pending", "not_assessed"}:
                raise ValueError("Unknown novelty finding")
            inv = finding["inventiveness"]
            analysis = inv.get("analysis")
            if inv["status"] in {"supported", "not_supported"}:
                if novelty["status"] != "supported":
                    raise ValueError(
                        "Separate inventive verdict requires established novelty"
                    )
                if not analysis:
                    raise ValueError("Inventive verdict requires a complete analysis")
            if analysis:
                closest = next(
                    (
                        d
                        for d in eligible
                        if d["number"] == analysis["closest_publication_number"]
                    ),
                    None,
                )
                if not closest:
                    raise ValueError(
                        "Closest document must be eligible and actually compared"
                    )
                differences = set(self.difference_numbers(closest, solution))
                if set(analysis["difference_feature_numbers"]) != differences:
                    raise ValueError(
                        "Inventive differences must match current CC facts"
                    )
                for key in ["technical_effect", "objective_problem", "overall_reason"]:
                    if not analysis.get(key, "").strip():
                        raise ValueError("Inventive reasoning is missing: " + key)
                whole = []
                for route in analysis.get("routes", []):
                    if (
                        route["result"]
                        not in {"established", "not_established", "unresolved"}
                        or not set(route["feature_numbers"]) <= differences
                    ):
                        raise ValueError(
                            "Invalid combination route or difference coverage"
                        )
                    for key in ["teaching", "motivation", "obstacles", "reason"]:
                        if not route.get(key, "").strip():
                            raise ValueError("Route reasoning is missing: " + key)
                    if not route.get("evidence_refs"):
                        raise ValueError("Every route requires actual evidence")
                    self.evidence_refs(route["evidence_refs"])
                    if route["scope"] == "whole_solution":
                        if set(route["feature_numbers"]) != differences:
                            raise ValueError(
                                "Whole-solution path must cover every difference"
                            )
                        whole.append(route["result"])
                if inv["status"] == "not_supported" and "established" not in whole:
                    raise ValueError(
                        "Adverse inventive verdict needs an established whole-solution path"
                    )
                if inv["status"] == "supported" and (
                    "not_established" not in whole
                    or any(r in {"established", "unresolved"} for r in whole)
                ):
                    raise ValueError(
                        "Positive inventive verdict requires resolved whole-solution analysis"
                    )
            if not finding.get("recommendation", "").strip():
                raise ValueError("Every solution needs a recommendation")
            self.validate_recommendation_detail(finding)
            if self.draft["report"].get("status") == "complete" and (
                novelty["status"] not in {"supported", "not_supported"}
                or (
                    novelty["status"] == "supported"
                    and inv["status"] not in {"supported", "not_supported"}
                )
            ):
                raise ValueError(
                    "A complete report cannot contain unresolved solution verdicts"
                )

    def validate_common_knowledge(self):
        report = self.draft["report"]
        documents = {doc["number"]: doc for doc in self.comparisons}
        records = {}
        for record in report.get("common_knowledge", []):
            key = record["publication_number"], record["feature_number"]
            doc = documents.get(key[0])
            number = key[1]
            if doc is None or type(number) is not int or not 1 <= number <= len(self.plan["features"]):
                raise ValueError("Common knowledge requires an existing document and feature")
            feature = self.plan["features"][number - 1]
            fact = doc["effective"].get(feature, {})
            if (
                fact.get("judgment") not in {"not_disclosed", "not_mentioned"}
                or self.comparison_key(fact) != self.comparison_key(record["comparison"])
                or doc["reviews"].get(feature, {}).get("status") == "material_insufficient"
            ):
                raise ValueError("Common knowledge must refer to a current factual difference")
            if key in records:
                raise ValueError("Duplicate common knowledge analysis for the same cell")
            source = record["source"]
            if not all(isinstance(source.get(field), str) and source[field].strip()
                       for field in ("file", "title", "date", "locator", "quote")) or not record["reason"].strip():
                raise ValueError("Common knowledge requires a dated source, quotation and reason for applying it")
            source_date = date.fromisoformat(source["date"])
            bound = report.get("publication_date")
            if bound and source_date > date.fromisoformat(bound):
                raise ValueError("Common knowledge source falls outside the publication boundary")
            if source["quote"] not in self.load_text(source["file"]):
                raise ValueError("Common knowledge quotation is absent from the saved source")
            records[key] = record

    def validate_recommendation_detail(self, finding):
        detail = finding.get("recommendation_detail")
        if detail is None:
            return
        keys = {"risk", "direction", "value"}
        if (
            not isinstance(detail, dict)
            or not set(detail) <= keys
            or not any(isinstance(v, str) and v.strip() for v in detail.values())
            or any(not isinstance(v, str) for v in detail.values())
        ):
            raise ValueError("recommendation_detail takes risk, direction and value text; at least one is required")

    def export_data(self, path):
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        data = {
            "schema": "novelty.report.data.v1",
            "title": self.draft["title"], "language": self.language,
            "workspace_root": str(self.base),
            "report": self.draft.get("report"),
            "feature_plan": self.plan,
            "narratives": getattr(self, "narratives", []),
            "assets": self.draft.get("assets", []),
            "searches": self.search_records,
            "failed_comparisons": self.failed_comparisons,
            "documents": [
                {
                    "publication_number": d["number"],
                    "label": d["label"],
                    "title": d["title"],
                    "application_date": d["application_date"],
                    "publication_date": d["date"],
                    "comparisons": list(d["effective"].values()),
                    "original_comparisons": d["result"].get("comparisons", []),
                    "reviews": d["reviews"],
                    "coverage": d["result"].get("coverage", {}),
                    "patent_text": d["text"],
                    "disclosure_text": d["request"].get("disclosure_text", ""),
                    "disclosure_images": d["request"].get("disclosure_images", []),
                    "images": [
                        {**image, "sha256": hashlib.sha256(self.path(image["host_file"]).read_bytes()).hexdigest()}
                        for image in d["images"].values()
                    ],
                    "request_file": d["spec"]["request_file"],
                    "response_file": d["spec"]["comparison_file"],
                    **({"document_index": d["spec"]["document_index"]} if "document_index" in d["spec"] else {}),
                }
                for d in self.comparisons
            ],
        }
        target.write_text(json.dumps(data, ensure_ascii=False, indent=2))
        return str(target)
