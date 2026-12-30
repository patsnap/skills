// 用 Node 原生模块在任务目录离线组装。保留原始回执，独立保存逐格写作记录。
import { writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectReportImages, factHash, publicationKey } from './report-images.mjs';
import { collectMaterials, readJson, receipt, searchRecords } from './report-receipts.mjs';
import { patentTitle } from './report-source.mjs';
import { publicationScope, verifyPublication, versionSelections, verifyReport } from './publication-policy.mjs';

function cellDrafts(data) {
  const cells = [];
  for (const m of data.materials) {
    for (const feature of data.plan.features) {
      const fact = m.effective[feature];
      const { judgment, reason } = fact;
      const auto = m.language === data.language && judgment != null && !m.reviews?.[feature] &&
        Array.from(reason.trim()).length <= 100;
      cells.push({ language: data.language, publication: m.publication_number, feature, fact_sha256: factHash(m.publication_number, fact),
        ...(!m.literature && feature === data.plan.features[0] && m.title ? { sourceTitle: m.title } : {}),
        judgment, reason, text: auto ? reason.trim() : '' });
    }
  }
  return cells;
}

function applyNotes(data, cells, edits, message) {
  const index = new Map(cells.map(cell => [cell.fact_sha256, cell]));
  const seen = new Set();
  for (const note of edits) {
    const cell = index.get(note.fact_sha256);
    if (!cell || cell.language !== note.language || cell.publication !== note.publication || cell.feature !== note.feature ||
        cell.reason !== note.reason || cell.judgment !== note.judgment || seen.has(note.fact_sha256))
      throw Error(message('矩阵摘要重复、错位或已过期，请从当前回执更新逐格草稿', 'Duplicate, mismatched or stale cell summary. Regenerate the draft from current receipts.'));
    seen.add(note.fact_sha256);
    cell.text = note.text?.trim();
  }
  const byPublication = new Map(data.materials.map(m => [m.publication_number, new Map()]));
  for (const { publication, feature, text, fact_sha256 } of cells) {
    if (!text || Array.from(text).length > 100)
      throw Error(publication + ' F' + (data.plan.features.indexOf(feature) + 1) + message(' 请填写对应特征的短摘要', ' needs a summary of 1 to 100 Unicode characters.'));
    byPublication.get(publication).set(feature, { text, fact_sha256 });
  }
  for (const [pn, notes] of byPublication) {
    const copy = data.documentAnalysis[pn];
    if (!copy?.relevance?.trim() || copy.summaries || copy.summaryByFeature)
      throw Error(pn + message(' 请填写纳入理由，摘要只在逐格草稿中写入', ' needs a selection rationale. Write summaries only in the cell draft.'));
    copy.summaryByFeature = Object.fromEntries(notes);
  }
}

function linkDecisions(data, message) {
  const indices = new Map(data.materials.map((m, i) => [m.publication_number, i + 1]));
  for (const [i, solution] of data.solutions.entries()) {
    const scheme = data.plan.solutions[i];
    for (const row of solution.novelty.documents) {
      const d = indices.get(row.publication);
      const numbers = row.feature_numbers ?? scheme.feature_numbers;
      if (!d || !numbers.length || numbers.some(n => !scheme.feature_numbers.includes(n) || !data.plan.features[n - 1]))
        throw Error(message('逐篇判定的文献或决定性特征不符', 'Check the document and decisive features in the novelty assessment.'));
      row.references = numbers.map(n => ({
        label: data.plan.feature_labels?.[n - 1] ?? 'F' + n, href: '#comparison-d' + d + '-f' + n,
      }));
    }
  }
}

export async function prepareReportData(file, draft = false) {
  const dir = dirname(resolve(file));
  const task = await readJson(dir, file);
  const message = (cn, en) => /^en(?:[-_]|$)/i.test(task.working_language ?? task.language ?? 'en-US') ? en : cn;
  for (const key of ['publications', 'details', 'ccReceipts', 'searches'])
    if (!Array.isArray(task[key])) throw Error(message('任务清单缺少数组 ', 'Missing array in the task manifest: ') + key);
  const { data: extract } = await receipt(dir, task.extract);
  const { features, feature_evidence } = extract;
  if (!features?.length || new Set(features).size !== features.length ||
      feature_evidence?.length !== features.length || !features.every(f => feature_evidence.some(e => e.feature === f)))
    throw Error(message('请核对定稿特征与提取依据', 'Check the final features against the extracted evidence.'));
  const data = { schema: 'novelty.report-data.v2', language: task.language ?? 'en-US',
    plan: { features, feature_evidence }, ...await collectMaterials(task, dir) };
  const analysis = draft ? {} : await readJson(dir, task.analysis);
  const scopeCheck = publicationScope(task, analysis);
  const { selected } = await versionSelections(task, dir, scopeCheck);
  for (const m of data.materials) {
    if (!m.literature) verifyPublication(m, scopeCheck, selected.get(publicationKey(m.publication_number)));
  }
  if (task.publicationScope) data.publicationScope = scopeCheck;
  await collectReportImages(data, dir);
  const cells = cellDrafts(data);
  if (draft) return cells;
  const { title, cutoff_date, scope, notice, overview, passages, plan, documentAnalysis, solutions,
    printedFigures, missingImages, locale } = analysis;
  Object.assign(data, { title, cutoff_date: cutoff_date ?? scopeCheck.cutoff_date, scope, notice, overview, passages, documentAnalysis, solutions,
    printedFigures, missingImages, locale, plan: { ...plan, features, feature_evidence,
      disclosure_source_id: extract.disclosure_source_id ?? plan.disclosure_source_id } });
  verifyReport(data);
  data.search = { ...await searchRecords(task, dir, data.language, data.materials), supplement: analysis.supplement ?? [] };
  applyNotes(data, cells, task.notes ? await readJson(dir, task.notes) : [], message);
  for (const m of data.materials) {
    const pn = m.publication_number;
    if (!m.literature) patentTitle(pn, m.title, data.language, documentAnalysis[pn].titleTranslation, true);
  }
  linkDecisions(data, message);
  return data;
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const draft = args[0] === '--draft';
  if (draft) args.shift();
  if (args.length !== 2) throw Error('Usage: node prepare-report-data.mjs [--draft] task.json output.json');
  const [input, output] = args.map(path => resolve(path));
  if (dirname(input) !== dirname(output)) throw Error('Keep the data and manifest in the same directory.');
  const record = await prepareReportData(input, draft);
  // 草稿可能已有人工填写的摘要，避免覆盖它或原始回执。
  await writeFile(output, JSON.stringify(record, null, draft ? 2 : 0) + '\n', { flag: 'wx', mode: 0o600 });
}
