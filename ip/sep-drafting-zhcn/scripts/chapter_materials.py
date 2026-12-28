"""Select exact passages from generate_custom_template and bind them to draft inputs."""
import argparse
import hashlib
import json
from pathlib import Path

SECTIONS = {
    "draft_technical_field": "技术领域", "draft_background": "背景技术",
    "draft_summary": "发明内容", "plan_drawing_description": "附图说明",
    "draft_embodiments": "具体实施方式", "draft_abstract": "摘要",
}


def load_sections(path):
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if "result" in data:
        data = data["result"]
    if data.get("isError"):
        raise ValueError("Template tool reported an error")
    if data.get("structuredContent") is not None:
        data = data["structuredContent"]
    elif "content" in data:
        texts = [v["text"] for v in data["content"] if v.get("type") == "text"]
        if len(texts) != 1:
            raise ValueError("Expected one template tool response")
        data = json.loads(texts[0])
    if data.get("error_code") != 200 or not isinstance(data.get("data"), dict):
        raise ValueError("Expected a successful generate_custom_template receipt")
    sections = {}
    for section in SECTIONS.values():
        value = data["data"].get(section) or ""
        if not isinstance(value, str):
            raise ValueError(f"Invalid template text in {section}")
        sections[section] = [line.strip() for line in value.splitlines() if line.strip()]
    return sections


def apply_materials(request, tool, refs, sections):
    section = SECTIONS[tool]
    if not isinstance(refs, list) or not all(type(i) is int and 1 <= i <= len(sections[section]) for i in refs):
        raise ValueError(f"Use one-based paragraph numbers from the current receipt for {section}")
    if len(refs) != len(set(refs)):
        raise ValueError("Duplicate material paragraph")
    if not refs:
        return request
    selected = "\n".join(sections[section][i-1] for i in refs)
    field = "writing_materials" if tool == "draft_embodiments" else "requirements"
    variables = dict(request.get("prompt_variables") or {})
    previous = variables.get(field) or ""
    if not isinstance(previous, str):
        raise ValueError(f"prompt_variables.{field} must be text when appending materials")
    if selected not in previous:
        variables[field] = "\n".join(filter(None, (previous, selected)))
    return {**request, "prompt_variables": variables}


def material_digest(text):
    if not isinstance(text, str):
        text = json.dumps(text, ensure_ascii=False, allow_nan=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("receipt", type=Path)
    parser.add_argument("--tool", choices=SECTIONS)
    parser.add_argument("--request", type=Path)
    parser.add_argument("--refs", type=int, nargs="*", default=[])
    args = parser.parse_args()
    sections = load_sections(args.receipt)
    if args.request:
        if not args.tool:
            parser.error("--request requires --tool")
        result = apply_materials(json.loads(args.request.read_text(encoding="utf-8-sig")), args.tool, args.refs, sections)
    else:
        if args.refs:
            parser.error("--refs requires --request")
        selected = [SECTIONS[args.tool]] if args.tool else sections
        result = {key: {i: text for i, text in enumerate(sections[key], 1)} for key in selected}
    print(json.dumps(result, ensure_ascii=False, indent=2))



def verify_adoption(case, evidence_path, paragraphs):
    """Trace one case-specific passage through a submitted embodiment into the saved Word."""
    def read(name):
        return json.loads((case / name).read_text(encoding="utf-8-sig"))

    evidence = json.loads(evidence_path.read_text(encoding="utf-8-sig"))
    number = str(evidence["example_no"])
    batch = read("embodiments-input.json")
    receipts = read("embodiments-receipt.json")
    if batch["project_id"] != receipts["project_id"]:
        raise ValueError("Material verification: project mismatch")
    example = next((item for item in batch["embodiments"] if item["example_no"] == number), None)
    if not example or not example.get("material_refs"):
        raise ValueError("Material verification: missing selected references")
    sections = load_sections(case / "template-receipt.json")
    from batch_sep import assemble_example
    request = apply_materials(assemble_example(batch, example), "draft_embodiments", example["material_refs"], sections)
    sent_digest = material_digest(request["prompt_variables"]["writing_materials"])
    result = receipts["results"][number]
    if result.get("status") != "success" or result.get("writing_materials_sha256") != sent_digest:
        raise ValueError("Material verification: submitted material does not match the tool receipt")
    response_text = result["response"]["data"]["content"]
    final_excerpt = evidence["word_excerpt"].strip()
    response_excerpt = evidence.get("response_excerpt", final_excerpt).strip()
    if not final_excerpt or not response_excerpt or response_excerpt not in response_text:
        raise ValueError("Material verification: excerpt absent from returned embodiment")
    if not any(final_excerpt in paragraph for paragraph in paragraphs):
        raise ValueError("Material verification: excerpt absent from the corresponding Word embodiment")
    return {"example_no": number, "material_refs": example["material_refs"],
            "writing_materials_sha256": sent_digest, "word_excerpt": final_excerpt}


if __name__ == "__main__":
    main()
