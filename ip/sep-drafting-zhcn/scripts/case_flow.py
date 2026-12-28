"""One case manifest, shared connection/concurrency, cached receipts."""
import argparse
import asyncio
from contextlib import contextmanager
import hashlib
import os
import json
from pathlib import Path
import re
import sys
import tempfile
from urllib.request import urlopen
from uuid import UUID

from batch_sep import TOOLS, load_batch, submit_jobs, validate_reply
from connection import connection
from example_content import check_example
from request_contract import (CONTRACT, CLAIM_TOOLS, bind_claims, digest,
                              independent_claims, normalized_claims, prepare_request)

CHAPTERS = ('title', 'technical_field', 'background', 'summary', 'abstract')


def atomic_json(path, value):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile('w', encoding='utf-8', dir=path.parent,
                                         prefix=path.name+'.', suffix='.tmp', delete=False) as stream:
            temporary = Path(stream.name)
            json.dump(value, stream, ensure_ascii=False, indent=2, allow_nan=False)
        temporary.replace(path)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def local(case, name):
    if not isinstance(name, str) or not name.strip():
        raise ValueError('Case paths must be nonempty strings')
    path = (case/name).resolve()
    try:
        path.relative_to(case)
    except ValueError:
        raise ValueError('Case input/output paths must remain inside --case-dir') from None
    return path


def manifest(case):
    plan = read(case/'case.json')
    allowed = {'project_id', 'claims_file', 'embodiments_file', 'materials_file', 'chapters',
               'figures_file', 'drawing_description', 'output', 'abstract_figure_no',
               'embodiment_boilerplate', 'chapter_files'}
    if not isinstance(plan, dict) or plan.keys()-allowed:
        raise ValueError('Unknown case.json fields; use run_case.py --help and the case manifest example')
    plan['project_id'] = str(UUID(plan['project_id']))
    for key, default in [('claims_file','claims.md'), ('figures_file','figures-input.json')]:
        if local(case, plan.get(key, default)) != case/default:
            raise ValueError(f'Unified case requires the canonical path {default}')
    return plan


def chapter_request(kind, spec, claims, project):
    """Business variables may be flat here; only actual MCP arguments leave this builder."""
    if not isinstance(spec, dict):
        raise ValueError(f'{kind} must be an object')
    spec = dict(spec)
    if kind == 'abstract' and 'representative_claim_no' in spec:
        number = spec.pop('representative_claim_no')
        if isinstance(number, bool) or not isinstance(number, int):
            raise ValueError('representative_claim_no must be an integer')
        matches = list(re.finditer(r'(?m)^\s*(?:\*\*)?(\d+)[.、．](?:\*\*)?\s*', claims))
        bodies = {int(m[1]): claims[m.end():matches[i+1].start() if i+1<len(matches) else len(claims)].strip()
                  for i,m in enumerate(matches)}
        selected = bodies.get(number)
        if selected is None or normalized_claims(selected) not in [normalized_claims(v) for v in independent_claims(claims)]:
            raise ValueError('representative_claim_no must select a complete independent claim')
        if 'representative_claim' in spec or 'representative_claim' in spec.get('prompt_variables', {}):
            raise ValueError('Specify representative_claim_no or representative_claim, not both')
        spec['representative_claim'] = selected
    tool = TOOLS[kind]
    fixed = {'text', 'standards', 'tdocs', 'output_language'}
    variables = dict(spec.get('prompt_variables', {}))
    request = {}
    contract = CONTRACT['prompts'][tool]
    for key, value in spec.items():
        if key == 'prompt_variables':
            continue
        if key in fixed:
            request[key] = value
        elif key in contract['required']+contract['optional']:
            if key in variables:
                raise ValueError(f'{kind}: duplicate variable {key}')
            variables[key] = value
        else:
            raise ValueError(f'{kind}: unsupported business field {key}')
    if variables:
        request['prompt_variables'] = variables
    return prepare_request(tool, request, claims if tool in CLAIM_TOOLS else None, project_id=project)


def prepare(case, phase, plan):
    project = plan['project_id']
    claims_path = local(case, plan.get('claims_file', 'claims.md'))
    claims = claims_path.read_text(encoding='utf-8-sig')
    tasks = {}
    if phase == 'text':
        specs = plan.get('chapters', {})
        if not isinstance(specs, dict) or set(specs) != set(CHAPTERS):
            raise ValueError('chapters must contain title, technical_field, background, summary and abstract')
        material = local(case, plan['materials_file']) if plan.get('materials_file') else None
        pid, jobs = load_batch(local(case, plan.get('embodiments_file', 'embodiments-input.json')),
                               'embodiments', claims_path, material)
        if pid != project or set(jobs) != {str(i) for i in range(1, len(jobs)+1)}:
            raise ValueError('实施例须属于当前项目并从 1 连续编号')
        # Start the independent long chapter alongside the first embodiments.
        tasks['summary'] = {'summary': chapter_request('summary', specs['summary'], claims, project)}
        tasks['embodiments'] = jobs
        for kind in ('abstract', 'title', 'technical_field', 'background'):
            tasks[kind] = {kind: chapter_request(kind, specs[kind], claims, project)}
    elif phase == 'figures':
        require_text(case, plan)
        pid, jobs = load_batch(local(case, plan.get('figures_file', 'figures-input.json')), 'figures')
        if pid != project or set(jobs) != {str(i) for i in range(1, len(jobs)+1)}:
            raise ValueError('附图须属于当前项目并从 1 连续编号')
        selected = plan.get('abstract_figure_no', 1)
        if isinstance(selected, bool) or str(selected) not in jobs:
            raise ValueError('请从本案图号中选择摘要附图')
        if any(r.get('output_format', 'png') != 'png' for r in jobs.values()):
            raise ValueError('Unified figure downloads require output_format=png')
        if any(not r['figure'].get('title','').strip() for r in jobs.values()):
            raise ValueError('请补齐每张附图的图名')
        tasks['figures'] = jobs
    elif phase == 'word':
        require_text(case, plan)
        figure_receipt = read(case/'figures-receipt.json')
        downloads = read(case/'figure-downloads.json')
        pid, figure_jobs = load_batch(local(case, plan.get('figures_file', 'figures-input.json')), 'figures')
        if (pid != project or figure_receipt.get('project_id') != project
                or set(figure_jobs) != {str(i) for i in range(1, len(figure_jobs)+1)}
                or set(figure_receipt['results']) != set(figure_jobs)):
            raise ValueError('请核对当前项目的图号和实际出图清单')
        for number, request in figure_jobs.items():
            item = figure_receipt['results'][number]
            if item.get('status') != 'success' or item.get('request_sha256') != digest(prepare_request(TOOLS['figures'], request, project_id=project)):
                raise ValueError('Figures changed or incomplete; run the figures phase first')
            image = case/'figures'/f'fig{number}.png'
            if (not image.is_file() or downloads[number]['file_id'] != item['response']['data']['figure']['file_id']
                    or downloads[number]['sha256'] != hashlib.sha256(image.read_bytes()).hexdigest()):
                raise ValueError('Final figure download is missing or changed')
        spec = dict(plan.get('drawing_description', {}))
        spec.setdefault('existing_figures', '\n'.join(f"图{n}：{figure_jobs[n]['figure'].get('title','')}；{figure_jobs[n]['figure'].get('description','')}" for n in sorted(figure_jobs,key=int)))
        tasks['drawing_description'] = {'drawing_description': chapter_request('drawing_description', spec, claims, project)}
    else:
        raise ValueError('Unknown generation phase')
    # Validate every request before binding, connecting, or sending the first request.
    for kind, jobs in tasks.items():
        tasks[kind] = {n: prepare_request(TOOLS[kind], r, claims if TOOLS[kind] in CLAIM_TOOLS else None,
                                         project_id=project) for n,r in jobs.items()}
    return claims_path, tasks


def require_text(case, plan):
    """Require current receipts; a changed input cannot reuse unrelated successful text."""
    _, expected = prepare(case, 'text', plan)
    for kind, jobs in expected.items():
        stored = read(case/(kind+'-receipt.json'))
        if stored.get('project_id') != plan['project_id']:
            raise ValueError('Receipt belongs to a different project')
        if set(stored['results']) != set(jobs):
            raise ValueError('实施例或章节清单已变动，请先重新核对正文')
        for number, request in jobs.items():
            value = stored['results'].get(number, {})
            revised = case/f'embodiment-{number}-revised.md'
            locally_fixed = kind == 'embodiments' and value.get('status') == 'needs_revision' and revised.is_file()
            if (value.get('status') != 'success' and not locally_fixed) or value.get('request_sha256') != digest(request):
                raise ValueError('Text is incomplete or inputs changed; run text phase first')
            if value.get('response', {}).get('error_code') != 200:
                raise ValueError('Cached chapter has no successful business reply')
            if kind == 'embodiments':
                check_example(revised.read_text() if revised.exists() else value['response']['data']['content'], number)


class LimitedSession:
    def __init__(self, session):
        self.session = session
        self.slots = asyncio.Semaphore(3)

    async def call_tool(self, tool, request):
        async with self.slots:
            return await self.session.call_tool(tool, request)


async def generate(case, plan, phase, session, retry_failed=False, binding_dir=None):
    claims_path, tasks = prepare(case, phase, plan)
    binding_dir = binding_dir or case/'.claims'
    bind_claims(plan['project_id'], claims_path, binding_dir)
    for kind in tasks:
        path = case/(kind+'-receipt.json')
        if path.exists():
            stored = read(path)
            if stored.get('project_id') != plan['project_id'] or not isinstance(stored.get('results'), dict):
                raise ValueError('Invalid cached receipt or different project; no new calls submitted')
            for number, request in tasks[kind].items():
                cached = stored['results'].get(number, {})
                if cached.get('status') == 'success' and cached.get('request_sha256') == digest(request):
                    try: validate_reply(kind, number, cached.get('response', {}))
                    except (RuntimeError, ValueError, TypeError, AttributeError) as exc:
                        raise ValueError(f'Cached {kind}/{number} is invalid: {exc}') from None
    wrapper = LimitedSession(session)

    async def group(kind, jobs):
        path = case/(kind+'-receipt.json')
        stored = read(path) if path.exists() else {'project_id': plan['project_id'], 'results': {}}
        if stored.get('project_id') != plan['project_id']:
            raise ValueError('Cached receipt project does not match')
        stored['results'] = {n: v for n,v in stored['results'].items() if n in jobs}
        pending = {}
        for number, request in jobs.items():
            cached = stored['results'].get(number, {})
            same = cached.get('request_sha256') == digest(request)
            if same and (cached.get('status') == 'success' or not retry_failed):
                continue
            pending[number] = request
        def publish(number, result):
            stored['results'][number] = result
            stored['state'] = 'running'; atomic_json(path, stored)

        if pending:
            with (case/(kind+'-receipt.json.calls.jsonl')).open('a', encoding='utf-8') as journal:
                await submit_jobs(wrapper, plan['project_id'], pending, kind, journal,
                                  claims_path if TOOLS[kind] in CLAIM_TOOLS else None, binding_dir, publish)
        stored['state'] = 'finished'; atomic_json(path, stored)
        return all(stored['results'].get(n,{}).get('status') == 'success' for n in jobs)

    outcomes = await asyncio.gather(*(group(kind, jobs) for kind,jobs in tasks.items()))
    return all(outcomes)


def fetch_image(url):
    if not isinstance(url, str) or not url.startswith(('http://', 'https://')):
        raise ValueError('Figure has no HTTP(S) download URL')
    with urlopen(url, timeout=30) as response:
        value = response.read()
    if not value.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('Figure download is not the requested PNG')
    return value


async def download_figures(case, fetch=fetch_image):
    receipt = read(case/'figures-receipt.json')
    path = case/'figure-downloads.json'
    records = read(path) if path.exists() else {}
    (case/'figures').mkdir(exist_ok=True)
    slots = asyncio.Semaphore(3)
    async def download(number, result):
        if result.get('status') != 'success': return False
        figure = result['response']['data']['figure']; image = case/'figures'/f'fig{number}.png'
        prior = records.get(number, {})
        if prior.get('file_id') == figure['file_id'] and image.is_file() and prior.get('sha256') == hashlib.sha256(image.read_bytes()).hexdigest():
            return True

        async with slots:
            value = await asyncio.to_thread(fetch, figure['url'])
        with tempfile.NamedTemporaryFile(dir=image.parent, delete=False) as stream:
            temporary = Path(stream.name); stream.write(value)
        temporary.replace(image)
        records[number] = {'file_id': figure['file_id'], 'sha256': hashlib.sha256(value).hexdigest()}
        atomic_json(path, records)
        return True
    outcomes = await asyncio.gather(*(download(n,r) for n,r in receipt['results'].items()), return_exceptions=True)
    if any(isinstance(value, Exception) for value in outcomes):

        raise ValueError('Figure download incomplete; rerun figures to download missing files without regenerating successful images')
    return all(outcomes)


def assemble(case, plan):
    from assemble_word import build
    chapters = {}
    for kind in (*CHAPTERS, 'drawing_description'):
        value = read(case/(kind+'-receipt.json'))['results'][kind]
        if value.get('status') != 'success': raise ValueError('Missing successful chapter '+kind)
        chapters[kind] = value['response']['data']['content']
    overrides = plan.get('chapter_files', {})
    if not isinstance(overrides, dict) or overrides.keys()-set(chapters):
        raise ValueError('Unknown chapter_files override')
    chapters.update({kind: local(case, name).read_text(encoding='utf-8-sig') for kind,name in overrides.items()})
    chapters['abstract_figure_no'] = plan.get('abstract_figure_no', 1)
    if 'embodiment_boilerplate' in plan: chapters['embodiment_boilerplate'] = plan['embodiment_boilerplate']
    atomic_json(case/'chapters.json', chapters)
    # The assembler expects these two stable names, regardless of manifest aliases.
    for key, default in [('claims_file','claims.md'), ('figures_file','figures-input.json')]:
        if local(case, plan.get(key, default)) != case/default:
            raise ValueError(f'Unified Word assembly requires the canonical case path {default}')
    output = local(case, plan.get('output', '申请文件.docx'))
    checks_path = Path(str(output)+'.checks.json')
    source_hash = word_inputs_hash(case)
    if output.exists() or checks_path.exists():
        checked = read(checks_path)
        if checked.get('case_inputs_sha256') != source_hash or checked.get('output_sha256') != hashlib.sha256(output.read_bytes()).hexdigest():
            raise ValueError('Existing Word differs; choose a new output filename in case.json')

        return checked

    checks = build(Path(__file__).resolve().parents[1]/'assets/cn-application-template.docx', case, output)
    checks['case_inputs_sha256'] = source_hash
    atomic_json(checks_path, checks)


    return checks


def word_inputs_hash(case):
    inputs = [case/'case.json', case/'claims.md', case/'chapters.json', case/'figures-input.json',
              *(case/(kind+'-receipt.json') for kind in (*CHAPTERS, 'drawing_description', 'embodiments', 'figures')),
              *(local(case, name) for name in manifest(case).get('chapter_files', {}).values()),
              *sorted((case/'figures').glob('fig*.png')), *sorted(case.glob('embodiment-*-revised.md'))]
    values = {str(p.relative_to(case)): hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs}
    values['template'] = hashlib.sha256((Path(__file__).resolve().parents[1]/'assets/cn-application-template.docx').read_bytes()).hexdigest()
    return digest(values)


@contextmanager
def case_lock(case):
    with (case/'.case-flow.lock').open('a') as stream:
        if os.name == 'nt':
            import msvcrt
            stream.seek(0)
            try:
                msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                raise ValueError('已有任务在处理本案') from None
        else:
            import fcntl
            try:
                fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                raise ValueError('已有任务在处理本案') from None
        yield  # Closing the handle releases the lock.


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('phase', choices=('init','text','figures','word','finish','status'))
    parser.add_argument('--case-dir', type=Path, required=True)
    parser.add_argument('--prepare-only', action='store_true', help='Build/validate requests; no SDK, config, downloads or network')
    parser.add_argument('--retry-failed', action='store_true', help='Explicitly retry unchanged failed requests once in this invocation')
    return parser.parse_args()


async def connected(case, plan, phase, retry_failed):
    from mcp import ClientSession
    from mcp.client.streamable_http import streamablehttp_client
    _, config = connection()

    async with streamablehttp_client(config['url'], headers=config.get('headers')) as (reader, writer, _):
        async with ClientSession(reader, writer) as session:
            await session.initialize()
            success = await generate(case, plan, phase, session, retry_failed)
    if phase == 'figures': success = await download_figures(case) and success
    return success


def execute(args):
    case = args.case_dir.expanduser().resolve()
    if args.phase == 'init':
        case.mkdir(mode=0o700, parents=True, exist_ok=True)
        print('已准备工作目录。')
        return 0
    if args.phase == 'status':
        labels = {"title":"题名", "technical_field":"技术领域", "background":"背景技术",
                  "summary":"发明内容", "abstract":"摘要", "embodiments":"实施例",
                  "figures":"附图", "drawing_description":"附图说明"}
        for name in sorted(case.glob('*-receipt.json')):
            values = read(name)['results'].values()
            print(labels.get(name.stem.split('-')[0], '其他章节'), sum(v.get('status') == 'success' for v in values), '/', len(values))
        return 0
    with case_lock(case):
        if args.phase == 'finish':
            plan = manifest(case)
            output = local(case, plan.get('output', '申请文件.docx'))
            checks = read(Path(str(output)+'.checks.json'))
            if str(output) != checks['output']:
                raise ValueError('Final output does not match this case manifest')
            prepare(case, 'word', plan)
            if checks['structure'] != 'passed' or checks['output_sha256'] != hashlib.sha256(output.read_bytes()).hexdigest():
                raise ValueError('Final Word or structure receipt changed')
            if checks.get('case_inputs_sha256') != word_inputs_hash(case):
                raise ValueError('Case inputs changed since assembly; run word with a new output filename')
            print('申请文件已核对。请只展示 Word 附件，简短确认即可，不列出保存位置或检查记录。')
            return 0
        plan = manifest(case)
        claims_path, tasks = prepare(case, args.phase, plan)
        if args.prepare_only:
            bind_claims(plan['project_id'], claims_path)
            atomic_json(case/(args.phase+'-prepared.json'), {'phase':args.phase, 'project_id':plan['project_id'], 'calls':tasks})
            print('本地参数检查通过，未提交。')
            return 0
        bind_claims(plan['project_id'], claims_path)
        success = asyncio.run(connected(case, plan, args.phase, args.retry_failed))
        if success and args.phase == 'word':
            assemble(case, plan)
        print('本阶段已完成。' if success else '部分内容未完成，请核对后继续。')
        return 0 if success else 1


def main():
    try:
        return execute(arguments())
    except (OSError, ValueError, TypeError, KeyError, ImportError) as exc:
        print(f'Case rejected: {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
