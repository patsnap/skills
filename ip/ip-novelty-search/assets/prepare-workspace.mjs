// 从定稿任务清单派生保存卡片，既不读取报告正文，也不按检索命中总数重新取数。
import { realpathSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { publicationKey } from './report-images.mjs';
import { readJson, receipt } from './report-receipts.mjs';
import { exclusion, leadOnly, publicationScope, verifyPublication, versionSelections } from './publication-policy.mjs';

export async function prepareWorkspace(input) {
  const dir = dirname(resolve(input));
  const task = await readJson(dir, resolve(input));
  const language = task.working_language ?? task.language ?? 'en-US';
  const message = (cn, en) => /^en(?:[-_]|$)/i.test(language) ? en : cn;
  const cited = new Set(task.publications.map(publicationKey));
  const scope = publicationScope(task, task.analysis ? await readJson(dir, task.analysis) : {});
  const { replacements, selected } = await versionSelections(task, dir, scope);
  const details = new Map(), applicants = new Map();
  for (const pn of cited) {
    if (leadOnly(pn)) throw Error(pn + message(' 仅供追查，请更正定稿清单', ' is a lead only. Correct the final selection.'));
  }
  for (const path of task.details ?? []) {
    let detail;
    try {
      detail = await receipt(dir, path, true);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      continue;
    }
    if (detail.status === 'error' || detail.status === 'empty') continue;
    for (const { source } of detail.data?.materials ?? []) {
      const pn = publicationKey(source?.publication_number);
      if (pn && source.patent_id && !applicants.has(source.patent_id) && source.applicants?.length)
        applicants.set(source.patent_id, { pn, names: source.applicants });
      if (!selected.has(pn) && !cited.has(pn)) continue;
      verifyPublication(source, scope, selected.get(pn));
      if (details.has(pn) && details.get(pn).patent_id !== source.patent_id) throw Error(pn + message(' 取文 ID 冲突', ' has conflicting IDs in the material receipts.'));
      details.set(pn, source);
    }
  }
  for (const pn of selected.keys()) {
    if (!details.has(pn)) throw Error(pn + message(' 缺少所选正式版的取文回执', ' is missing the selected publication receipt.'));
  }
  const rows = new Map();
  const papers = new Map();
  for (const search of task.searches) {
    const { data, status } = await receipt(dir, search.receipt, true);
    const type = data?.search_type ?? search.search_type;
    if (status === 'error' || status === 'empty' || type === 'website') continue;
    if (type === 'paper') {
      if (!Array.isArray(data?.papers)) throw Error(message('论文检索回执不完整，请核对任务清单', 'Incomplete paper search receipt. Check the task manifest.'));
      for (const row of data.papers) {
        const { paper_id, title, journal, publication_date } = row;
        if (!paper_id?.trim()) throw Error(message('检索回执缺少论文标识', 'Missing paper ID in the search receipt.'));
        if (!papers.has(paper_id)) {
          papers.set(paper_id, {
            paper_id,
            position: rows.size + papers.size,
            cited: cited.has('paper:' + paper_id),
          });
        }
        const paper = papers.get(paper_id);
        if (title) paper.title ??= Array.from(title).slice(0, 350).join('');
        if (journal) paper.journal ??= Array.from(journal).slice(0, 350).join('');
        if (publication_date) paper.publication_date ??= publication_date;
      }
      continue;
    }
    if (!Array.isArray(data?.patents)) throw Error(message('检索回执不完整，请核对任务清单', 'Incomplete search receipt. Check the task manifest.'));
    for (const hit of data.patents) {
      const original = publicationKey(hit.publication_number);
      const replacement = replacements.get(original);
      if (!replacement && leadOnly(original)) continue;
      const row = replacement ? details.get(replacement) : hit;
      const { patent_id, publication_number } = row;
      const key = publicationKey(publication_number);
      if (!key || !patent_id) throw Error(message('检索回执缺少专利标识', 'Missing patent ID in the search receipt.'));
      const detail = details.get(key);
      if (detail && (detail.patent_id !== patent_id ||
          (row.publication_date && row.publication_date !== detail.publication_date)))
        throw Error(key + message(' 工作空间与取文版本冲突', ' differs between the workspace selection and the material receipt.'));
      if (exclusion(detail ?? row, scope, cited.has(key))) {
        if (cited.has(key)) throw Error(key + message(' 不符合定稿范围', ' falls outside the final scope.'));
        continue;
      }
      // 旧任务可能有同号异 ID 的预览，保持首条身份。已选版本的冲突由上方取文核验拦截。
      if (rows.has(key) && rows.get(key).patent_id !== patent_id) continue;
      if (!rows.has(key)) rows.set(key, { patent_id, publication_number, cited: cited.has(key) });
      // 后一轮可补齐同一版本的预览，保持首次检索的顺序和标识。
      const item = rows.get(key);
      if (row.preview_verified === false) continue;
      if (row.title) item.title ??= Array.from(row.title).slice(0, 350).join('');
      if (row.preview_verified === true && Array.isArray(row.applicants) && row.applicants.length)
        item.applicants ??= row.applicants;
      if (row.publication_date) item.publication_date ??= row.publication_date;
      if (row.abstract_image) item.abstract_image ??= row.abstract_image;
    }
  }
  // 直接按号取文或引证起点换版时，正式版未必出现在原检索页。
  for (const [key, source] of details) {
    if (!cited.has(key) && !selected.has(key)) continue;
    const { patent_id, publication_number, publication_date, title } = source;
    if (!patent_id) throw Error(key + message(' 缺少正式版 ID', ' has no ID for the selected edition.'));
    if (!rows.has(key)) rows.set(key, { patent_id, publication_number, cited: cited.has(key) });
    const item = rows.get(key);
    if (publication_date) item.publication_date = publication_date;
    if (title) item.title ??= Array.from(title).slice(0, 350).join('');
  }
  for (const [key, row] of rows) {
    const match = applicants.get(row.patent_id);
    if (match?.pn === key) row.applicants ??= match.names;
  }
  return {
    language,
    patents: [...rows.values()],
    ...(papers.size ? { papers: [...papers.values()] } : {}),
  };
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw Error('Usage: node prepare-workspace.mjs task.json workspace-input.json');
  const args = await prepareWorkspace(input);
  await writeFile(output, JSON.stringify(args) + '\n', { flag: 'wx', mode: 0o600 });
  console.log(args.patents.length + (args.papers?.length ?? 0));
}
