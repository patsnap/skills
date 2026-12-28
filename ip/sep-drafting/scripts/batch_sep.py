#!/usr/bin/env python3
"""Prepare and submit SEP requests with at most three requests in flight."""

import argparse
import asyncio
import json
import sys
import tempfile
import time
from pathlib import Path
from uuid import UUID, uuid4

from chapter_materials import apply_materials, load_sections, material_digest
from request_contract import (CLAIM_TOOLS, bind_claims, bound_claims,
                              digest, prepare_request)
from connection import connection
from example_content import check_example, ExampleScopeError


class ReceiptWriter:
    """Publish complete JSON snapshots as individual calls finish."""
    def __init__(self, path, project_id):
        self.path = path
        self.project_id = project_id
        self.results = {}
        with path.open('x'):
            pass
        self.write('running')

    def write(self, state, error=None):
        value = {'project_id': self.project_id, 'state': state, 'results': self.results}
        if error is not None:
            value['error'] = error
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=self.path.parent,
                                             prefix=self.path.name+'.', suffix='.tmp', delete=False) as stream:
                temporary = Path(stream.name)
                json.dump(value, stream, ensure_ascii=False, indent=2)
            temporary.replace(self.path)
        finally:
            if temporary is not None and temporary.exists():
                temporary.unlink()

    def publish(self, number, result):
        self.results[number] = result
        self.write('running')


def assemble_example(batch, item):
    if "request" in item:
        if item.keys() - {"example_no", "request", "material_refs"}:
            raise ValueError("Wrapped examples support example_no, request and material_refs only")
        if not isinstance(item["request"], dict):
            raise ValueError("request / params must be a JSON object")
        return item["request"]
    defaults = batch.get("defaults", {})
    source_bank = batch.get("sources", {})
    number = item["example_no"]
    fields = {"technical_fields", "output_language"}
    if not isinstance(defaults, dict) or defaults.keys() - fields:
        raise ValueError("defaults supports only technical_fields and output_language")
    accepted = fields | {"example_no", "text", "standards", "tdocs", "source_refs",
                         "prompt_variables", "material_refs"}
    if item.keys() - accepted:
        raise ValueError(f"example {number}: unsupported brief fields {sorted(item.keys() - accepted)}")
    request = {**defaults, **{k: item[k] for k in accepted - {"example_no", "source_refs", "material_refs"} if k in item}}
    refs = item.get("source_refs", [])
    if not isinstance(refs, list) or not all(isinstance(ref, str) for ref in refs):
        raise ValueError(f"example {number}: source_refs must be a list of source IDs")
    for ref in dict.fromkeys(refs):
        source = source_bank.get(ref)
        if (not isinstance(source, dict) or not source or source.keys() - {"standards", "tdocs"}
                or not all(isinstance(value, str) and value.strip() for value in source.values())):
            raise ValueError(f"example {number}: invalid or missing source {ref!r}")
        for field, value in source.items():
            request[field] = "\n\n".join(filter(None, (request.get(field), value)))
    return request


TOOLS = {
    "embodiments": "draft_embodiments",
    "figures": "generate_figure_from_draft",
    "summary": "draft_summary",
    "abstract": "draft_abstract",
    "technical_field": "draft_technical_field",
    "drawing_description": "plan_drawing_description",
    "title": "draft_title",
    "background": "draft_background",
}


def load_batch(path, kind, claims_file=None, materials_file=None):
    if materials_file is not None and kind != "embodiments":
        raise ValueError("--materials-file applies only to embodiments")
    sections = load_sections(materials_file) if materials_file else None
    shared_claims = None
    if TOOLS[kind] in CLAIM_TOOLS and claims_file is None:
        raise ValueError(f"{kind} requires --claims-file with the complete claims.md")
    if claims_file is not None:
        if kind not in ("embodiments", "summary", "abstract"):
            raise ValueError("--claims-file applies to embodiments, summary or abstract")
        shared_claims = claims_file.read_bytes().decode("utf-8-sig")
        if not shared_claims.strip():
            raise ValueError("--claims-file must contain nonempty claims")
    batch = json.loads(path.read_text(encoding="utf-8-sig"))
    project_id = str(UUID(batch["project_id"]))
    if kind not in ("embodiments", "figures"):
        request = batch[kind]
        if not isinstance(request, dict) or "project_id" in request:
            raise ValueError(f"{kind} must be a request object with project_id at batch level")
        return project_id, {kind: prepare_request(TOOLS[kind], request, shared_claims)}
    requests = batch[kind]
    if not isinstance(requests, list) or not requests:
        raise ValueError(f"{kind} must contain at least one request")
    jobs = {}
    for item in requests:
        if kind == "figures":
            request = item
            number = request["figure"]["figure_no"]
        else:
            number = item["example_no"]
            request = assemble_example(batch, item)
            request = prepare_request(TOOLS[kind], request, shared_claims)
            if "material_refs" in item:
                if sections is None:
                    raise ValueError("material_refs requires --materials-file for this case")
                request = apply_materials(request, "draft_embodiments", item["material_refs"], sections)
        if "project_id" in request:
            raise ValueError("project_id belongs at batch level")
        if not isinstance(number, str) or not number or number != number.strip():
            raise ValueError("each figure or example number must be a nonempty trimmed string")
        if number in jobs:
            raise ValueError("figure or example numbers must be unique within the batch")
        jobs[number] = prepare_request(TOOLS[kind], request, shared_claims)
    return project_id, jobs


def decode(response):
    if response.isError:
        raise RuntimeError("MCP tool error: " + " ".join(
            block.text for block in response.content if block.type == "text"
        ))
    if response.structuredContent is not None:
        return response.structuredContent
    return json.loads(next(block.text for block in response.content if block.type == "text"))


def validate_reply(kind, number, reply):
    data = reply.get('data') or {}
    if reply.get('error_code') != 200:
        raise RuntimeError('SEP returned a business error')
    if kind == 'figures':
        figure = data.get('figure') or {}
        if figure.get('figure_no') != number or not figure.get('file_id') or not figure.get('url'):
            raise RuntimeError('SEP response lacks a matching figure artifact')
    elif not isinstance(data.get('content'), str) or not data['content'].strip():
        raise RuntimeError(f'SEP response lacks {kind} text')
    elif kind == 'embodiments':
        if not data.get('file_path'):
            raise RuntimeError('SEP response lacks an independent embodiment result path')
        check_example(data['content'], number)


async def submit_jobs(session, project_id, jobs, kind, journal, claims_file=None, binding_dir=None, on_result=None):
    tool = TOOLS[kind]
    semaphore = asyncio.Semaphore(3)
    epoch = time.monotonic()

    def record(value):
        journal.write(json.dumps(value, ensure_ascii=False, allow_nan=False) + "\n")
        journal.flush()

    # Validate the entire batch before the first request, including direct callers.
    claims = None
    if tool in CLAIM_TOOLS:
        if binding_dir is None:
            binding_dir = Path(claims_file).resolve().parent/'.claims'
        if claims_file is not None:
            bind_claims(project_id, claims_file, binding_dir)
        claims = bound_claims(project_id, binding_dir)
    prepared = {number: prepare_request(tool, req, claims, project_id=project_id) for number, req in jobs.items()}

    async def submit(number, request):
        async with semaphore:
            if tool in CLAIM_TOOLS:
                prepare_request(tool, request, bound_claims(project_id, binding_dir))
            started = time.monotonic()
            call_id = f"batch-{uuid4()}"
            result = {"started_s": round(started - epoch, 3), "request_sha256": digest(request),
                      "local_call_id": call_id}
            record({"type": "function_call", "origin": "batch_sdk", "name": tool, "callId": call_id,
                    "arguments": request, "request_sha256": result["request_sha256"]})
            material = (request.get("prompt_variables") or {}).get("writing_materials") if kind == "embodiments" else None
            if material:
                result["writing_materials_sha256"] = material_digest(material)
            try:
                reply = decode(await session.call_tool(tool, request))
                result["response"] = reply
                # Save the decoded business reply before checking its status or artifacts.
                record({"type": "function_call_result", "origin": "batch_sdk", "name": tool, "callId": call_id, "output": reply})
                validate_reply(kind, number, reply)
                if kind == "embodiments":
                    result["single_example_scope"] = "passed"
                result["status"] = "success"
            except ExampleScopeError as exc:
                result.update(status="needs_revision", error=str(exc), single_example_scope="rejected")
                record({"type": "function_call_error", "name": tool, "callId": call_id,
                        "error_type": "embodiment_scope", "error": str(exc)})
            except Exception as exc:
                result.update(status="error", error=str(exc))
                record({"type": "function_call_error", "name": tool, "callId": call_id, "error": str(exc)})
            result["finished_s"] = round(time.monotonic() - epoch, 3)
            if on_result is not None:
                on_result(number, result)
            if result.get("single_example_scope") == "rejected":
                print(f"请检查实施例{number}的正文范围。",
                      file=sys.stderr, flush=True)
            return number, result

    results = await asyncio.gather(*(submit(number, request) for number, request in prepared.items()))
    return dict(results)


async def run(config_path, project_id, jobs, kind, journal, claims_file=None, on_result=None):
    from mcp import ClientSession
    from mcp.client.streamable_http import streamablehttp_client

    _, configured = connection(config_path)
    async with streamablehttp_client(configured["url"], headers=configured.get("headers")) as (reader, writer, _):
        async with ClientSession(reader, writer) as session:
            await session.initialize()
            return await submit_jobs(session, project_id, jobs, kind, journal, claims_file, on_result=on_result)


def parse_args(default_kind=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="JSON with project_id and the selected requests")
    parser.add_argument("--claims-file", type=Path, help="Required full source file for embodiments, summary and abstract")
    parser.add_argument("--materials-file", type=Path, help="Current case generate_custom_template receipt for material_refs")
    parser.add_argument("--config", type=Path, help="Configured MCP file path")
    parser.add_argument("--output", type=Path, required=True, help="new local JSON receipt file")
    parser.add_argument("--prepare-only", action="store_true", help="Write validated call arguments only; no SDK, config or network")
    if default_kind is None:
        parser.add_argument("--kind", choices=TOOLS, required=True)
    args = parser.parse_args()
    if default_kind is not None:
        args.kind = default_kind
    return args


INPUT_ERRORS = (OSError, ValueError, KeyError, TypeError, AttributeError)


def preflight(args):
    inputs = (
        ("input JSON", args.input), ("--claims-file", args.claims_file),
        ("--materials-file", args.materials_file),
    )
    for label, path in inputs:
        if path is not None and not path.is_file():
            raise ValueError(f"{label} not found: {path.absolute()}")
    if not args.output.parent.is_dir():
        raise ValueError(f"Output directory not found: {args.output.parent.absolute()}")
    if args.output.exists() or args.output.is_symlink():
        raise ValueError(f"Output already exists: {args.output.absolute()}")
    journal = Path(str(args.output) + ".calls.jsonl")
    if not args.prepare_only and (journal.exists() or journal.is_symlink()):
        raise ValueError(f"Request journal already exists: {journal.absolute()}")
    prepared = load_batch(args.input, args.kind, args.claims_file, args.materials_file)
    if not args.prepare_only:
        args.config, _ = connection(args.config)
    return prepared


def main(default_kind=None):
    args = parse_args(default_kind)
    try:
        project_id, jobs = preflight(args)
        if TOOLS[args.kind] in CLAIM_TOOLS:
            bind_claims(project_id, args.claims_file)
        if args.prepare_only:
            with args.output.open("x", encoding="utf-8") as report:
                calls = {number: {"tool": TOOLS[args.kind],
                                  "arguments": prepare_request(TOOLS[args.kind], req,
                                      bound_claims(project_id, args.claims_file.resolve().parent/'.claims') if TOOLS[args.kind] in CLAIM_TOOLS else None,
                                      project_id=project_id)}
                         for number, req in jobs.items()}
                json.dump({"prepared_only": True,
                    "calls": calls}, report, ensure_ascii=False, indent=2)
                return 0
        report = ReceiptWriter(args.output, project_id)
        try:
            with Path(str(args.output) + ".calls.jsonl").open("x", encoding="utf-8") as journal:
                results = asyncio.run(run(args.config, project_id, jobs, args.kind, journal, args.claims_file, report.publish))
        except Exception as exc:
            report.write('failed', str(exc))
            return 1
        report.results = results
        report.write('finished')
        return int(any(result["status"] != "success" for result in results.values()))
    except INPUT_ERRORS as exc:
        print(f"Batch rejected: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
