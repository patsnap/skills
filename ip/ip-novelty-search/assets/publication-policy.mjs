// 独立交付的 Skill 也要识别旧任务中的公告。与服务端的规则由一致性测试约束。
import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { publicationKey } from './report-images.mjs';
import { readJson, receipt } from './report-receipts.mjs';

export const leadKinds = {
  GB: ['D0'], DK: ['D0'], NO: ['D0'], SE: ['D0'], FI: ['A0', 'U0'],
  HU: ['D0', 'V0'], IT: ['A0', 'V0'], EP: ['A3', 'A4', 'C0'], DE: ['D1', 'D2', 'A5'],
};

export function leadOnly(number) {
  const key = publicationKey(number);
  return !!key && !!leadKinds[key.slice(0, 2)]?.some(kind => key.endsWith(kind));
}

// 这些局别的历史记录需逐件查阅公报、案卷或开放记录。
const manualKinds = { AP: ['A0', 'D0'], IL: ['A0', 'D0'], BR: ['D0'], ES: ['A0'], AU: ['A0', 'P0'] };

// 旧报告也允许自定义文献标签。识别局号后的数字编号，或带有文献种类码的字母数字编号。
const patentNumber = /^[A-Z]{2}(?:\d[A-Z0-9]+|[A-Z0-9]*\d[A-Z]\d?)$/;

function day(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !isNaN(date) && date.toISOString().slice(0, 10) === value;
}

export function publicationScope(task, analysis = {}) {
  const scope = task.publicationScope ?? {};
  const cutoff = scope.cutoff_date ?? analysis.cutoff_date;
  if (scope.cutoff_date && analysis.cutoff_date && scope.cutoff_date !== analysis.cutoff_date)
    throw Error('Task and report publication cutoffs differ');
  if (cutoff && !day(cutoff)) throw Error('Invalid publication cutoff');
  if (scope.offices && (!Array.isArray(scope.offices) || scope.offices.some(o => !/^[A-Z]{2}$/.test(o))))
    throw Error('Use a two-letter uppercase publication authority code');
  if (scope.inclusive != null && typeof scope.inclusive !== 'boolean') throw Error('Specify whether the cutoff date is inclusive');
  return { ...scope, cutoff_date: cutoff };
}

// 比较的是所引版本本身的日期。公告、未知日期和超期分别保留原因。
export function exclusion(row, scope = {}, requireDate = true) {
  const pn = publicationKey(row.publication_number);
  if (leadOnly(pn)) return 'is a lead only';
  if (!patentNumber.test(pn)) return null;
  if (scope.offices?.length && !scope.offices.includes(pn.slice(0, 2))) return 'is outside the selected authorities';
  const proof = scope.evidence?.[pn];
  if (proof?.published === false) return 'has not been published';
  const date = row.publication_date;
  const manual = manualKinds[pn.slice(0, 2)]?.some(kind => pn.endsWith(kind));
  if ((requireDate || scope.cutoff_date || manual) && !day(date)) return 'has a missing or invalid publication date';
  if (manual && !(proof?.published === true && proof.locator?.trim() && proof.date === date))
    return 'has a missing publication record or conflicting dates';
  const end = scope.cutoff_date;
  if (end && (date > end || (date === end && scope.inclusive === false))) return 'falls outside the cutoff';
  return null;
}

export function verifyPublication(row, scope, expected) {
  const pn = row.publication_number;
  const reason = exclusion(row, scope);
  if (reason) throw Error(pn + ' ' + reason + '. Select the edition again and repeat the comparison.');
  if (expected && (expected.patent_id !== row.patent_id || expected.publication_date !== row.publication_date))
    throw Error(pn + ' has conflicting edition IDs or publication dates');
  if (row.detail_url && row.patent_id && (expected || patentNumber.test(publicationKey(pn)))) {
    const target = new URL(row.detail_url).searchParams.get('patentId');
    if ((target || expected) && target !== row.patent_id) throw Error(pn + ' links to a different edition from the read receipt');
  } else if (expected) throw Error(pn + ' needs a link to the selected edition or a patent ID');
}

// 引证检索先扩展起点，再筛选结果。仅检查命中列表会漏掉已经影响排序的公告。
async function verifyCitationSeeds(searches, dir, scope, checks) {
  const versions = new Map(checks.flatMap(c => c.versions.map(v => [publicationKey(v.publication_number), v])));
  const citations = [];
  for (const { search, data } of searches) {
    for (const row of data.patents ?? []) {
      const key = publicationKey(row.publication_number);
      if (row.publication_date && !versions.has(key)) versions.set(key, row);
    }
    if (data.search_type === 'references' || data.source_family) citations.push({ search, data });
  }
  for (const { search, data } of citations) {
    const fail = () => {
      throw Error(search.receipt + ' has an invalid citation seed. Retry with verified editions and include_source_family=false, then replace the invalid receipt.');
    };
    const actual = data.source_family?.publication_numbers;
    if (!Array.isArray(actual) || !actual.length) fail();
    const keys = actual.map(publicationKey);
    for (const pn of keys) {
      if (!pn || leadOnly(pn) || (scope.offices?.length && !scope.offices.includes(pn.slice(0, 2)))) fail();
      const row = versions.get(pn);
      if (row && (row.reason || exclusion(row, scope))) fail();
    }
    // 旧的非受限保存清单可能只有回执。含检索输入时逐项核对实际查询，包含零命中页。
    if (!search.input && !scope.offices?.length && !scope.cutoff_date && !data.query) continue;
    if (!search.input) fail();
    const request = await readJson(dir, search.input);
    const expected = new Set(request.publication_numbers?.map(publicationKey));
    if (!expected.size || expected.size !== keys.length || keys.some(pn => !expected.delete(pn))) fail();
    const query = 'CITEORCITEDBY:(' + keys.join(' OR ') + ')';
    const cutoff = data.cutoff_date?.replaceAll('-', '');
    const executed = cutoff ? '(' + query + ') AND PBD:[* TO ' + cutoff + ']' : query;
    if (data.query !== executed) fail();
  }
}

// 从原始命中或公告取文回执确认同局同申请关系，定稿清单只决定采用哪个版本。
function collectChecks(data, applications, identities) {
  const groups = data.version_checks ?? [];
  const rows = data.patents ?? data.materials?.map(m => m.source) ?? [];
  const anchors = new Map(rows.map(row => [publicationKey(row.publication_number), row]));
  const membership = new Map();
  for (const group of groups) {
    const members = group.versions;
    const first = publicationKey(members?.[0]?.publication_number);
    if (!group.application_number || !first) throw Error('Missing evidence of same-application verification');
    const key = first.slice(0, 2) + '/' + group.application_number;
    if (!applications.has(key)) applications.set(key, { application_number: group.application_number, members: new Map() });
    const { members: versions } = applications.get(key);
    let anchored = false;
    for (const v of members) {
      const pn = publicationKey(v.publication_number);
      const row = anchors.get(pn);
      if (!pn || !v.patent_id || pn.slice(0, 2) !== first.slice(0, 2) || membership.has(pn))
        throw Error('Conflicting identifiers or authorities for editions of the same application');
      if (!row && leadOnly(pn)) throw Error(pn + ' needs evidence of the original grant');
      if (row) {
        if (row.patent_id !== v.patent_id || (row.publication_date && row.publication_date !== v.publication_date))
          throw Error(pn + ' has a receipt that conflicts with the verification record');
        anchored = true;
      }
      const old = versions.get(pn);
      if ((identities.has(pn) && identities.get(pn) !== key) ||
          (old && (old.patent_id !== v.patent_id || old.kind_code !== v.kind_code ||
          (old.publication_date && v.publication_date && old.publication_date !== v.publication_date))))
        throw Error(pn + ' has conflicting edition lookup results');
      identities.set(pn, key);
      if (!old || v.publication_date) versions.set(pn, v);
      membership.set(pn, group);
    }
    if (!anchored) throw Error(first + ' needs the original search or read receipt');
  }
  for (const row of data.version_selection?.supplements ?? []) {
    const source = publicationKey(row.via_publication_number), pn = publicationKey(row.publication_number);
    const group = membership.get(source);
    if (!anchors.has(source) || !leadOnly(source) || !group || group !== membership.get(pn) ||
        !group.versions.some(v => publicationKey(v.publication_number) === pn &&
          v.patent_id === row.patent_id && v.publication_date === row.publication_date))
      throw Error(pn + ' needs evidence of a follow-up search for the same application');
  }
}

export async function versionSelections(task, dir, scope) {
  const replacements = new Map(), selected = new Map(), cache = new Map(), checks = [];
  // 申请人、IPC 等限制沿用检索服务的匹配语义，逐版核对带原条件的定向补查回执。
  const allowed = new Map();
  for (const path of task.scopeReceipts ?? []) {
    const { data } = await receipt(dir, path);
    if (data?.search_type !== 'boolean' || !Array.isArray(data.patents)) throw Error('Missing search receipt for scope verification');
    for (const row of data.patents) {
      const key = publicationKey(row.publication_number);
      if (allowed.has(key) && allowed.get(key) !== row.patent_id) throw Error(key + ' has conflicting scope verification IDs');
      allowed.set(key, row.patent_id);
    }
  }
  function evaluate(check, item, errors) {
    const key = publicationKey(check.source);
    const versions = (item?.versions ?? []).map(v => {
      const number = publicationKey(v.publication_number);
      let reason = number.slice(0, 2) !== key.slice(0, 2) ? 'has a different publication authority' : exclusion(v, scope);
      if (!reason && task.scopeReceipts && allowed.get(number) !== v.patent_id) reason = 'has unverified applicant or classification constraints';
      return { ...v, reason };
    });
    checks.push({ source: key, versions, errors });
    if (!check.selected) return;
    const choice = publicationKey(check.selected);
    const version = versions.find(v => publicationKey(v.publication_number) === choice);
    const kind = version?.kind_code ?? version?.kind;
    if (!item?.application_number || !version?.patent_id || key.slice(0, 2) !== choice.slice(0, 2) ||
        !item.versions.some(v => publicationKey(v.publication_number) === key) ||
        (key.startsWith('GB') && leadOnly(key) && (!['A', 'B'].includes(kind) || !choice.endsWith(kind))))
      throw Error(check.source + ' needs evidence for the selected edition of the same application');
    if (version.reason) throw Error(check.selected + ' ' + version.reason);
    if (replacements.has(key) && replacements.get(key) !== choice) throw Error(check.source + ' has duplicate edition selections');
    const old = selected.get(choice);
    if (old && (old.patent_id !== version.patent_id || old.publication_date !== version.publication_date))
      throw Error(check.selected + ' has conflicting edition lookup results');
    replacements.set(key, choice);
    selected.set(choice, version);
  }

  const searches = [], identities = new Map(), applications = new Map();
  for (const search of task.searches ?? []) {
    const { data, status } = await receipt(dir, search.receipt, true);
    if (!data || status === 'error') continue;
    searches.push({ search, data });
    if (data.version_checks) collectChecks(data, applications, identities);
  }
  for (const file of task.details ?? []) {
    const { data } = await receipt(dir, file);
    if (data.version_checks) collectChecks(data, applications, identities);
  }
  const final = new Set((task.publications ?? []).map(publicationKey));
  for (const { application_number, members } of applications.values()) {
    const versions = [...members.values()].sort((a, b) =>
      (a.publication_date ?? '9999-99-99').localeCompare(b.publication_date ?? '9999-99-99'));
    const notices = [...members.keys()].filter(leadOnly);
    const choices = [...members.keys()].filter(pn => final.has(pn));
    if (choices.length > 1) throw Error(choices.join(' / ') + ' select multiple editions of the same application');
    const [choice] = choices;
    const source = notices[0] ?? choice ?? versions[0].publication_number;
    evaluate({ source, selected: choice }, { application_number, versions }, []);
    if (choice) for (const pn of notices) replacements.set(pn, choice);
  }

  // 旧任务显式记录的选版仍按原回执复核。
  for (const check of task.versionChecks ?? []) {
    const key = publicationKey(check.source);
    if (!cache.has(check.receipt)) cache.set(check.receipt, (await receipt(dir, check.receipt)).data);
    const response = cache.get(check.receipt);
    const item = response?.items?.find(v => publicationKey(v.publication_number) === key);
    const errors = response?.errors?.filter(e => !e.publication_number || publicationKey(e.publication_number) === key);
    if (!item && !errors?.length) throw Error(check.source + ' needs an edition lookup record');
    evaluate(check, item, errors);
  }
  for (const { data } of searches) {
    for (const row of data.version_selection?.supplements ?? []) {
      const pn = publicationKey(row.publication_number);
      if (final.has(pn) && !selected.has(pn)) throw Error(pn + ' needs evidence of a follow-up search for the same application');
    }
  }
  for (const pn of task.publications ?? []) {
    const key = publicationKey(pn);
    if (replacements.has(key) && replacements.get(key) !== key) throw Error(pn + ' still refers to a superseded edition');
  }
  await verifyCitationSeeds(searches, dir, scope, checks);
  return { replacements, selected, checks };
}

export function verifyReport(data) {
  const scope = publicationScope(data, data);
  for (const row of data.materials ?? []) {
    if (!row.literature) verifyPublication(row, scope);
  }
  for (const doc of data.documents ?? []) {
    if (!doc.scope) verifyPublication({ publication_number: doc.publication, publication_date: doc.date }, scope);
  }
  // 只检查作者撰写的结论和建议，保留原检索式、取文原句和过程记录。
  const prose = JSON.stringify([data.solutions, data.overview, data.passages, data.documentAnalysis]);
  for (const [office, kinds] of Object.entries(leadKinds)) {
    const pattern = new RegExp('\\b' + office + '[ -]*[A-Z]*\\d[\\d -]*(?:' + kinds.join('|') + ')\\b', 'i');
    const match = prose.match(pattern);
    if (match) throw Error('Findings or recommendations still cite the grant ' + match[0]);
  }
}

// 在取文和选起点前列出逐版排除原因。无排除原因的版本仍需核查技术披露。
if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const file = resolve(process.argv[2]);
  const task = await readJson(dirname(file), file);
  const { checks } = await versionSelections(task, dirname(file), publicationScope(task));
  console.log(JSON.stringify(checks, null, 2));
}
