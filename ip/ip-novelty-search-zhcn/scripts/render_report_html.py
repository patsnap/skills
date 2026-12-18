#!/usr/bin/env python3
"""Validate novelty-search report data and export it for the standalone HTML author."""

import argparse
import base64
import hashlib
import importlib.util
import json
import re
from datetime import date
from pathlib import Path

_parts_spec = importlib.util.spec_from_file_location(
    "novelty_report_parts", Path(__file__).with_name("report_parts.py")
)
_parts_module = importlib.util.module_from_spec(_parts_spec)
_parts_spec.loader.exec_module(_parts_module)

_overview_spec = importlib.util.spec_from_file_location(
    "novelty_report_overview", Path(__file__).with_name("report_overview.py")
)
_overview_module = importlib.util.module_from_spec(_overview_spec)
_overview_spec.loader.exec_module(_overview_module)


_analysis_spec = importlib.util.spec_from_file_location("novelty_report_analysis", Path(__file__).with_name("report_analysis.py"))
_analysis_module = importlib.util.module_from_spec(_analysis_spec)
_analysis_spec.loader.exec_module(_analysis_module)
_recommendations_spec = importlib.util.spec_from_file_location("novelty_report_recommendations", Path(__file__).with_name("report_recommendations.py"))
_recommendations_module = importlib.util.module_from_spec(_recommendations_spec)
_recommendations_spec.loader.exec_module(_recommendations_module)


_comparison_spec = importlib.util.spec_from_file_location("novelty_report_comparison", Path(__file__).with_name("report_comparison.py"))
_comparison_module = importlib.util.module_from_spec(_comparison_spec)
_comparison_spec.loader.exec_module(_comparison_module)

_appendices_spec = importlib.util.spec_from_file_location("novelty_report_appendices", Path(__file__).with_name("report_appendices.py"))
_appendices_module = importlib.util.module_from_spec(_appendices_spec)
_appendices_spec.loader.exec_module(_appendices_module)

_receipts_spec = importlib.util.spec_from_file_location("novelty_report_receipts", Path(__file__).with_name("report_receipts.py"))
_receipts_module = importlib.util.module_from_spec(_receipts_spec)
_receipts_spec.loader.exec_module(_receipts_module)

_report_ledger_spec = importlib.util.spec_from_file_location(
    "novelty_report_ledger", Path(__file__).with_name("validate_report_ledger.py")
)
_report_ledger_module = importlib.util.module_from_spec(_report_ledger_spec)
_report_ledger_spec.loader.exec_module(_report_ledger_module)
validate_candidate_ledger_reference = _report_ledger_module.validate_candidate_ledger_reference


LANGUAGES = ("zh-CN", "en-US", "zh-TW", "ja-JP", "ko-KR")
STALE_REVIEW = (
    "旧复核与当前材料或判断不一致，未采用",
    "Previous review does not match current material or finding; not applied",
    "舊複核與目前材料或判斷不一致，未採用",
    "旧再確認は現資料・判断と一致せず未適用",
    "이전 재검토가 현재 자료·판단과 달라 적용하지 않음",
)


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


class Report(_appendices_module.AppendicesPresentation, _comparison_module.ComparisonPresentation, _recommendations_module.RecommendationPresentation, _analysis_module.AnalysisPresentation, _overview_module.TechnicalOverview, _parts_module.Parts):
    LANGUAGES = LANGUAGES

    def __init__(self, draft, base):
        self.draft, self.base = draft, Path(base).resolve()
        self._comparison_cache = {}
        self._search_cache = {}
        self.search_records = []
        self.language = draft.get("language", "zh-CN")
        if self.language not in LANGUAGES:
            raise ValueError("Unsupported report language")
        self.comparisons = []
        self.failed_comparisons = []
        names = set()
        for item in draft.get("assets", []):
            if item["name"] in names:
                raise ValueError("Duplicate report asset name")
            names.add(item["name"])
            self.image_bytes(item["path"], item.get("ref"))

        self.prepare_parts()

    def path(self, value):
        path = (self.base / value).resolve()
        if not path.is_relative_to(self.base):
            raise ValueError("Report file must be inside the task workspace")
        return path

    def load(self, value):
        path = self.path(value)
        raw = path.read_bytes()
        checksum = path.with_suffix(".sha256")
        if (
            checksum.exists()
            and checksum.read_text().strip()
            != hashlib.sha256(canonical(json.loads(raw)).encode()).hexdigest()
        ):
            raise ValueError("Report input SHA256 mismatch")
        return _receipts_module.payload(json.loads(raw))

    def image_bytes(self, value, ref=None):
        path = self.path(value)
        expected = (ref or "").rsplit(":", 1)[-1] or (
            path.stem if re.fullmatch(r"[a-f0-9]{64}", path.stem) else None
        )
        data = path.read_bytes()
        checksum = hashlib.sha256(data).hexdigest()
        if expected and checksum != expected:
            raise ValueError("Report image SHA256 mismatch")
        # Check the container signature, then keep the original, hash-verified bytes.
        # Opening the generated report verifies that the browser can decode them.
        if data.startswith(b"\x89PNG\r\n\x1a\n") and data.endswith(b"IEND\xaeB`\x82"):
            mime = "image/png"
        elif data.startswith(b"\xff\xd8\xff") and data.endswith(b"\xff\xd9"):
            mime = "image/jpeg"
        else:
            raise ValueError("Report only embeds PNG/JPEG images")
        return data, mime

    def saved_images(self, images, assets=()):
        """Materialize wire images locally while retaining their original identity."""
        blobs = {asset["ref"]: asset for asset in assets}
        saved = []
        for image in images or []:
            image = {**blobs.get(image.get("ref"), {}), **image}
            if not image.get("host_file"):
                ref = image.get("ref", "")
                if not isinstance(ref, str) or not re.fullmatch(r"image:[a-f0-9]{64}", ref):
                    raise ValueError("Report image requires a content SHA256 reference")
                checksum = ref.removeprefix("image:")
                extension = {"image/png": ".png", "image/jpeg": ".jpg"}.get(image.get("mime_type"))
                if not extension:
                    raise ValueError("Unsupported wire image type")
                relative = "evidence/" + checksum + extension
                target = self.path(relative)
                if not target.exists():
                    data = base64.b64decode(image.get("data_base64", ""), validate=True)
                    if not data or hashlib.sha256(data).hexdigest() != checksum:
                        raise ValueError(f"Report image bytes missing or invalid for {ref}. Save the original image as {relative}.")
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(data)
                image["host_file"] = relative
            self.image_bytes(image["host_file"], image.get("ref"))
            saved.append(image)
        return saved

    def validate_evidence(self, document, entry):
        label = entry.get("image_label")
        if label and label not in document["images"]:
            raise ValueError(f"Evidence image not found in actual comparison material: {label}")
        quote = entry.get("quote")
        if quote and " ".join(quote.split()) not in " ".join(document["text"].split()):
            raise ValueError("Report quote is absent from comparison material")

    @staticmethod
    def material_key(material):
        return canonical(
            [
                material.get("patent_text", ""),
                [
                    (
                        x.get("ref"),
                        x.get("label"),
                        x.get("pdf_page"),
                        x.get("text_locations") or [],
                    )
                    for x in (material.get("patent_images") or [])
                ],
            ]
        )

    @staticmethod
    def comparison_key(value):
        if value is None:
            return canonical(None)
        return canonical({"disclosure_type": None, **{k: v for k, v in value.items() if k != "routine"}})

    @staticmethod
    def disclosure_basis(value):
        if value.get("judgment") == "disclosed":
            return value.get("disclosure_type"), value.get("evidence", [])
        return None

    def apply_reviews(self, document):
        original_facts = {x["feature"]: x for x in document["result"].get("comparisons", [])}
        current = original_facts.copy()
        document["reviews"] = {}
        for files in document["spec"].get("reviews", []):
            request, result = (
                self.load(files["request_file"]),
                self.load(files["response_file"]),
            )
            original = request.get("comparison", {})
            feature = original.get("feature")
            method = result.get("method", "tool")
            if method not in {"agent", "tool"}:
                raise ValueError("Unknown fact-check method")
            if method == "agent" and (
                request.get("publication_number") != document["number"]
                or not isinstance(result.get("checked_scope"), str)
                or not result["checked_scope"].strip()
                or not isinstance(result.get("reason"), str)
                or not result["reason"].strip()
            ):
                raise ValueError("Agent checks require the exact publication, checked scope and reason")
            material = {
                "patent_text": document["text"],
                "patent_images": list(document["images"].values()),
            }
            compatible = (
                self.comparison_key(original)
                == self.comparison_key(current.get(feature))
                and self.comparison_key(result.get("original_comparison"))
                == self.comparison_key(original)
                and request.get("features") == document["request"].get("features")
                and request.get("disclosure_text")
                == document["request"].get("disclosure_text")
                and self.material_key({"patent_images": request.get("disclosure_images")})
                == self.material_key({"patent_images": document["request"].get("disclosure_images")})
                and self.material_key(request) == self.material_key(material)
            )
            if not compatible:
                if feature in current and feature not in document["reviews"]:
                    document["reviews"][feature] = {
                        "status": "stale",
                        "reason": STALE_REVIEW[LANGUAGES.index(self.language)],
                        "method": method,
                    }
                continue
            if result["status"] not in {
                "upheld",
                "overturned",
                "material_insufficient",
            }:
                raise ValueError("Unsupported review outcome")
            reviewed = result.get("reviewed_comparison")
            if result["status"] in {"upheld", "overturned"}:
                if (
                    not reviewed
                    or reviewed["feature"] != feature
                    or reviewed.get("judgment") not in {"disclosed", "not_disclosed", "not_mentioned"}
                ):
                    raise ValueError("Review must identify the original feature")
                if method == "agent" and (
                    (result["status"] == "upheld")
                    != (self.comparison_key(reviewed) == self.comparison_key(original))
                ):
                    raise ValueError("Agent check outcome must agree with its original and reviewed facts")
                if reviewed.get("judgment") in {"disclosed", "not_disclosed"} and not reviewed.get("evidence"):
                    raise ValueError("Reviewed disclosure or difference requires actual evidence")
                for entry in reviewed.get("evidence", []):
                    self.validate_evidence(document, entry)
                routine = current[feature].get("routine")
                if routine and result["status"] == "upheld" and self.comparison_key(reviewed) == self.comparison_key(current[feature]):
                    reviewed = {**reviewed, "routine": routine}
                current[feature] = reviewed
            elif feature in current:
                current[feature] = {
                    **current[feature], "judgment": None, "disclosure_type": None,
                    "reason": result["reason"], "evidence": [], "routine": None,
                }
            document["reviews"][feature] = {**result, "method": method, "original": original}
        document["effective"] = current
        document["arrangement_changes"] = {
            feature for feature, fact in current.items()
            if self.disclosure_basis(fact) != self.disclosure_basis(original_facts[feature])
        }

    def comparison_data(self, spec, identifier):
        key = canonical([identifier, spec])
        if key in self._comparison_cache:
            return self._comparison_cache[key]
        extraction = self.load(spec["features_file"])
        features = (
            extraction["features"] if isinstance(extraction, dict) else extraction
        )
        if (
            not features
            or len(set(features)) != len(features)
            or not all(isinstance(f, str) and f.strip() for f in features)
        ):
            raise ValueError("Comparison needs a unique, nonempty feature list")
        feature_evidence = (
            {x["feature"]: x for x in extraction.get("feature_evidence", [])}
            if isinstance(extraction, dict)
            else {}
        )
        docs, labels, numbers = [], set(), set()
        failures, succeeded = {}, set()
        for i, item in enumerate(spec["documents"], 1):
            request, result = (
                self.load(item["request_file"]),
                self.load(item["comparison_file"]),
            )
            if request.get("patents") is not None:
                index = item.get("document_index")
                records = _parts_module.comparison_records(request, result)
                for failed_index, source, outcome in records:
                    if outcome.get("isError"):
                        identity = source.get("publication_number") or source.get("patent_id") or f'index {failed_index}'
                        failures[(item["request_file"], failed_index)] = {
                            "identity": identity, "index": failed_index,
                            "request_file": item["request_file"],
                            "error": json.dumps(outcome.get("content", []), ensure_ascii=False),
                        }
                if type(index) is not int or not 0 <= index < len(records):
                    raise ValueError("Batch report document requires its original document_index")
                _, request, result = records[index]
                if result.get("isError"):
                    raise ValueError("Failed batch CC cannot be used as a completed comparison")
            else:
                _, request, result = _parts_module.comparison_records(request, result)[0]
                if result.get("isError"):
                    raise ValueError("Incomplete single-document CC cannot be used as a completed comparison")
            if request.get("features") != features:
                raise ValueError("Comparison and report must use the same feature list")
            if (
                result.get("comparisons")
                and [x["feature"] for x in result["comparisons"]] != features
            ):
                raise ValueError(
                    "CC response features do not match the requested feature list"
                )
            material = result.get("material") or request
            patent = result.get("patent") or {}
            if item.get("metadata_file"):
                receipt = self.load(item["metadata_file"])
                number = patent.get("publication_number") or request.get("publication_number")
                source = _receipts_module.bibliography(receipt)
                candidates = [source] if source else [
                    entry["source"] for entry in receipt.get("materials", [])
                ]
                matches = [source for source in candidates if source.get("publication_number") == number]
                if len(matches) != 1:
                    raise ValueError("Patent metadata belongs to a different document")
                patent = matches[0]
            number = patent.get("publication_number") or request.get(
                "publication_number", ""
            )
            succeeded.update(x for x in (number, request.get("patent_id"), patent.get("patent_id")) if x)
            label = item.get("label", f"D{i}")
            if not number or number in numbers or label in labels:
                raise ValueError(
                    "Document identity and labels must be unique within a matrix"
                )
            numbers.add(number)
            labels.add(label)
            images = self.saved_images(material.get("patent_images", []), material.get("assets") or [])
            if request.get("disclosure_images"):
                request = {**request, "disclosure_images": self.saved_images(request["disclosure_images"])}
            if len({x["label"] for x in images}) != len(images):
                raise ValueError("Ambiguous material image label")
            if patent.get("publication_date"):
                date.fromisoformat(patent["publication_date"])
            if patent.get("application_date"):
                date.fromisoformat(patent["application_date"])
            patent_text = material.get("patent_text", "")
            if not patent_text and material.get("patent_text_sha256") and request.get("patent_text"):
                patent_text = request["patent_text"]
                if hashlib.sha256(patent_text.encode("utf-8")).hexdigest() != material["patent_text_sha256"]:
                    raise ValueError("Compared patent text SHA256 does not match the saved request")
            document = {
                "spec": item,
                "request": request,
                "result": result,
                "number": number,
                "label": label,
                "title": patent.get("title") or number,
                "application_date": patent.get("application_date") or "",
                "date": patent.get("publication_date") or "",
                "text": patent_text,
                "images": {x["label"]: x for x in images},
                "anchor": f"{identifier}-d{i}",
            }
            self.apply_reviews(document)
            docs.append(document)
            self.comparisons.append(document)
        if not docs:
            raise ValueError("Comparison matrix needs at least one actual document")
        self.failed_comparisons = [failure for failure in failures.values() if failure["identity"] not in succeeded]
        for document in docs:
            for image in [*document["images"].values(), *document["request"].get("disclosure_images", [])]:
                self.image_bytes(image["host_file"], image.get("ref"))
            for value in document["effective"].values():
                for entry in value.get("evidence", []):
                    self.validate_evidence(document, entry)
        disclosure = docs[0]["request"].get("disclosure_text", "")
        images = {im["label"] for im in docs[0]["request"].get("disclosure_images", [])}
        for feature, provenance in feature_evidence.items():
            self.validate_disclosure_highlights(provenance)
            if feature not in features:
                raise ValueError("Feature evidence refers to an unknown feature")
            if provenance.get("source_quote") and provenance["source_quote"] not in disclosure:
                raise ValueError("Feature evidence is absent from the disclosure")
            if not set(provenance.get("image_labels", [])) <= images:
                raise ValueError("Disclosure evidence image is missing")
        data = features, feature_evidence, docs
        self._comparison_cache[key] = data
        return data

    def search_data(self, spec):
        key = canonical(spec)
        if key not in self._search_cache:
            self._search_cache[key] = [
                {"tool": item["tool"], "request_file": item["request_file"],
                 **({"purpose": item["purpose"]} if item.get("purpose") else {}),
                 **({"appendix": item["appendix"]} if item.get("appendix") else {}),
                 "response_file": item["response_file"], "request": self.load(item["request_file"]),
                 "response": self.load(item["response_file"])} for item in spec
            ]
        return self._search_cache[key]

    def validate(self):
        validate_candidate_ledger_reference(self.draft, self.base)
        self.comparison_data({"features_file": self.draft["report"]["feature_plan_file"],
                              "documents": self.draft["report"]["documents"]}, "comparison")
        self.search_records = self.search_data(self.draft["report"].get("searches", []))
        self.validate_common_knowledge()
        self.validate_findings()
        self.validate_recommendation_presentation()
        self.validate_comparison_presentation()
        self.validate_appendix_presentation()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", required=True)
    p.add_argument("--data-output", help="Export validated data for the HTML author")
    p.add_argument("--validate-only", action="store_true", help="Validate without rendering (the default)")
    args = p.parse_args()
    source = Path(args.input).resolve()
    if not source.is_file():
        p.error(f"--input must be an existing JSON file: {source}")
    try:
        draft = json.loads(source.read_text(encoding="utf-8"))
    except OSError as exc:
        p.error(f"cannot read --input {source}: {exc}")
    except json.JSONDecodeError as exc:
        p.error(f"--input is not valid JSON: {source}: {exc}")
    if "report" not in draft:
        p.error(
            "Report data requires the report object and feature plan; see references/report-data.md"
        )
    report = Report(draft, source.parent)
    report.validate()
    record = {"validated": True}
    if args.data_output:
        report.export_data(Path(args.data_output).resolve())
        record["data_file"] = str(Path(args.data_output).resolve())
    print(json.dumps(record, ensure_ascii=False))


if __name__ == "__main__":
    main()
