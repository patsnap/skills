"""Validate request fields and bind claims to the case."""
import argparse
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import re
from uuid import UUID


CLAIM_TOOLS = {'draft_embodiments', 'draft_summary', 'draft_abstract'}


def claim_text(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError('Claims must be nonempty original text')
    placeholders = (r'\b(?:PLACEHOLDER(?:_CLAIMS)?|TODO|TBD)\b|\{\{[^{}]*\}\}|'
                    r'<\s*(?:claims?|placeholder)\s*>|'
                    r'[\[【（(](?:完整权要|完整权利要求)(?:正文)?[\]】）)]|'
                    r'[\[【（(](?:待填(?:写)?|待补充|占位(?:符)?|略)[\]】）)]|'
                    r'(?:权利要求|权要)(?:全文|正文)?待补充|其余权利要求.{0,12}(?:略|参见)')
    if re.search(placeholders, value, re.I):
        raise ValueError('Placeholder or abbreviated claims are not permitted')
    return value


def normalized_claims(value):
    return re.sub(r'\s+', '', claim_text(value))


def independent_claims(value):
    pattern = r'(?m)^\s*(?:\*\*)?\d+[.、．](?:\*\*)?\s*'
    matches = list(re.finditer(pattern, value))
    bodies = [value[m.end():matches[i+1].start() if i+1<len(matches) else len(value)].strip()
              for i,m in enumerate(matches)]
    return [body for body in bodies if not re.match(r'(?:根据|如|按照)权利要求', body)]


def bind_claims(project_id, path, directory=None):
    """Freeze the full case file once per project; edits require a new project."""
    project_id = str(UUID(project_id))
    path = Path(path).resolve()
    raw = path.read_bytes()
    content = claim_text(raw.decode('utf-8-sig'))
    numbers = re.findall(r'(?m)^\s*(?:\*\*)?(\d+)[.、．](?:\*\*)?\s*', content)
    if not numbers or [int(n) for n in numbers] != list(range(1, len(numbers)+1)):
        raise ValueError('Claims file must contain consecutively numbered complete claims from 1')
    root = Path(directory) if directory else path.parent/'.claims'
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    target = root/(project_id+'.json')
    value = {'project_id': project_id, 'path': str(path), 'sha256': hashlib.sha256(raw).hexdigest()}
    try:
        with target.open('x', encoding='utf-8') as stream:
            json.dump(value, stream, ensure_ascii=False)
        target.chmod(0o600)
    except FileExistsError:
        existing = json.loads(target.read_text())
        if existing != value:
            raise ValueError('Frozen claims binding changed; do not rebind edited/subset claims to the same project')
    return value


def bound_claims(project_id, directory):
    target = Path(directory)/(str(UUID(project_id))+'.json')
    if not target.is_file():
        raise ValueError('No frozen full claims file: prepare this project with --claims-file and --prepare-only first')
    value = json.loads(target.read_text())
    source = Path(value['path']).resolve()
    raw = source.read_bytes()
    if (value['project_id'] != str(UUID(project_id))
            or hashlib.sha256(raw).hexdigest() != value['sha256']):
        raise ValueError('Frozen claims file was changed; request blocked')
    return claim_text(raw.decode('utf-8-sig'))

CONTRACT = json.loads(Path(__file__).with_name('fields.json').read_text())
TEXT_FIELDS = {'text', 'output_language', 'standards', 'tdocs', 'prompt_variables'}
FIGURE_FIELDS = {'figure', 'file_id', 'figure_category', 'patent_office', 'size',
                 'output_format', 'output_language', 'standards', 'tdocs', 'prompt_variables'}


def digest(value):
    encoded = json.dumps(value, ensure_ascii=False, sort_keys=True, allow_nan=False,
                         separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(encoded).hexdigest()


def prompt_contract(tool, request):
    key = tool
    if tool == 'draft_claim_tree':
        scope = request.get('tree_scope', 'single')
        if scope not in ('single', 'all'):
            raise ValueError('tree_scope must be single or all')
        key += ':' + scope
    if key not in CONTRACT['prompts']:
        raise ValueError(f'No field definition for {tool}')
    return CONTRACT['prompts'][key]


def nonempty(value):
    return bool(value.strip()) if isinstance(value, str) else bool(value)


def prepare_request(tool, request, claims=None, project_id=None):
    if not isinstance(request, dict):
        raise ValueError('request / params must be a JSON object, not a JSON string')
    request = deepcopy(request)
    figure_tool = tool in ('generate_figure_from_draft', 'label_figure_from_draft')
    allowed = set(FIGURE_FIELDS if figure_tool else TEXT_FIELDS) | {'project_id'}
    if tool == 'label_figure_from_draft':
        allowed.discard('figure_category')
    if tool in ('draft_claim_set', 'draft_embodiments'):
        allowed.add('technical_fields')
    if tool == 'draft_claim_tree':
        allowed.add('tree_scope')
    extra = request.keys() - allowed
    if extra:
        raise ValueError(f'{tool}: unsupported top-level fields {sorted(extra)}; '
                         'put template context such as claims/title in prompt_variables')
    if project_id is not None:
        if 'project_id' in request and request['project_id'] != project_id:
            raise ValueError('request project_id differs from batch project_id')
        request['project_id'] = project_id
    if 'project_id' in request:
        if not isinstance(request['project_id'], str):
            raise ValueError('project_id must be a UUID string')
        request['project_id'] = str(UUID(request['project_id']))
    variables = request.get('prompt_variables')
    if variables is None:
        variables = {}
    if not isinstance(variables, dict):
        raise ValueError('prompt_variables must be a JSON object')
    reserved = set(CONTRACT['reserved_variables']) | (FIGURE_FIELDS | {'labeling'} if figure_tool else set())
    for key in variables:
        if not isinstance(key, str) or not re.fullmatch(r'[^.\s{}]+', key):
            raise ValueError('prompt_variables names must omit .required/.optional modifiers')
        if key in reserved:
            raise ValueError(f'{key} is a fixed or reserved parameter, not a prompt_variables key')
    if tool in CLAIM_TOOLS and claims is None:
        raise ValueError(f'{tool}: a frozen complete --claims-file reference is required')
    # Supplemental business variables are supported by MCP; do not silently strip them.
    if claims is not None:
        claim_text(claims)
        if tool in ('draft_embodiments', 'draft_summary'):
            if 'claims' in variables and normalized_claims(variables['claims']) != normalized_claims(claims):
                raise ValueError('inline claims differ from complete --claims-file; subsets and rewrites are blocked')
            variables['claims'] = claims
        elif tool == 'draft_abstract':
            representative = variables.get('representative_claim')
            if not isinstance(representative, str) or not representative.strip():
                raise ValueError('prompt_variables.representative_claim must be a complete independent claim from --claims-file')
            body = re.sub(r'^\s*(?:\*\*)?\d+[.、．](?:\*\*)?\s*', '', representative, count=1)
            if normalized_claims(body) not in [normalized_claims(v) for v in independent_claims(claims)]:
                raise ValueError('representative_claim must be verbatim complete independent claim from --claims-file')
        else:
            raise ValueError('--claims-file applies to embodiments, summary or abstract')
    if variables or 'prompt_variables' in request:
        request['prompt_variables'] = variables
    for key in ('output_language', 'standards', 'tdocs'):
        if key in request and not isinstance(request[key], str):
            raise ValueError(f'{key} must be text')
    if request.get('text') is not None and not isinstance(request['text'], str):
        raise ValueError('text must be text or null')
    fields = request.get('technical_fields')
    if fields is not None and (not isinstance(fields, list) or not all(isinstance(x, str) for x in fields)):
        raise ValueError('technical_fields must be a list of strings')
    if fields and not all(x.strip().lower() in ('mechanical', 'electrical', 'chemical', 'common') for x in fields):
        raise ValueError('Invalid technical_fields; use Mechanical/Electrical/Chemical/Common')
    contract = prompt_contract(tool, request)
    values = {**request, **variables}
    if figure_tool:
        figure = request.get('figure')
        keys = {'figure_no', 'description', 'reference_numerals'}
        if tool == 'generate_figure_from_draft':
            keys.add('title')
        if not isinstance(figure, dict) or figure.keys() - keys:
            raise ValueError('figure must use the MCP single-figure fields')
        for key in ('figure_no', 'title', 'description'):
            if key in figure and not isinstance(figure[key], str):
                raise ValueError(f'figure.{key} must be text')
        if not nonempty(figure.get('figure_no')):
            raise ValueError('figure.figure_no is required')
        labels = figure.get('reference_numerals', [])
        if not isinstance(labels, list) or not all(isinstance(x, str) for x in labels):
            raise ValueError('figure.reference_numerals must be a list of strings')
        if tool == 'generate_figure_from_draft':
            category = request.get('figure_category', 'structure')
            if category not in ('structure', 'flowchart', 'block_diagram'):
                raise ValueError('figure_category must be structure/flowchart/block_diagram')
            values['figure_category'] = category
        if tool == 'label_figure_from_draft' or values.get('figure_category') == 'structure':
            if not nonempty(request.get('file_id')):
                raise ValueError('structure / labeling requires a reference image file_id')
        if nonempty(request.get('file_id')):
            UUID(request['file_id'])
        if request.get('patent_office', 'CNIPA').strip().upper() != 'CNIPA':
            raise ValueError('patent_office must be CNIPA')
    missing = [key for key in contract['required'] if not nonempty(values.get(key))]
    if missing:
        locations = [key if key in allowed else 'prompt_variables.' + key for key in missing]
        raise ValueError(f'{tool}: missing required fields: {", ".join(locations)}')
    for key in ('claims', 'representative_claim'):
        if key in contract['required'] and not isinstance(values[key], str):
            raise ValueError(f'prompt_variables.{key} must be the original claim text')
    minimum = {'draft_technical_field': ('text', 'title'),
               'plan_drawing_description': ('text', 'claims', 'existing_figures', 'embodiments')}
    if tool in minimum and not any(nonempty(values.get(key)) for key in minimum[tool]):
        raise ValueError(f'{tool}: provide actual source material in one of {minimum[tool]}')
    json.dumps(request, allow_nan=False)
    return request


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tool')
    parser.add_argument('request', type=Path)
    parser.add_argument('--claims-file', type=Path)
    args = parser.parse_args()
    request = json.loads(args.request.read_text(encoding='utf-8-sig'))
    if not isinstance(request, dict) or 'project_id' not in request:
        parser.error('Native request must include project_id')
    claims = args.claims_file.read_bytes().decode('utf-8-sig') if args.claims_file else None
    if claims is not None and not claims.strip():
        parser.error('--claims-file must contain nonempty claims')
    try:
        request = prepare_request(args.tool, request, claims)
        if args.tool in CLAIM_TOOLS:
            bind_claims(request['project_id'], args.claims_file)
    except (ValueError, TypeError) as exc:
        parser.exit(1, f'{exc}\n')
    print(json.dumps(request, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
