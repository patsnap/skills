// 只读取宿主已保存的请求和回执。业务数据与工具外层状态分开处理。
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { digest, publicationKey, readComparisonReceipt } from './report-images.mjs';
import { literatureKey, literatureMaterial } from './report-literature.mjs';

export async function readJson(dir, path) {
  const raw = await readFile(resolve(dir, path), 'utf8');
  try {
    return JSON.parse(raw);
  } catch {
    throw Error('Could not parse task file ' + path);
  }
}

export async function receipt(dir, path, allowError = false) {
  const value = await readJson(dir, path);
  const body = value.structuredContent ?? value;
  if (!('contract_version' in body)) return { data: body, status: body.status };
  if (body.contract_version !== 1 ||
      !['ok', 'partial', 'empty', ...(allowError ? ['error'] : [])].includes(body.status))
    throw Error('Unexpected tool receipt version or status in ' + path);
  return body;
}

// 只沿显式的 retry_from 链向前走，文件顺序和时间戳都不能证明覆盖关系。
async function finalReceipt(dir, group) {
  let path = typeof group === 'string' ? group : group.initial;
  let current = await readComparisonReceipt(dir, path);
  for (const retry of group.retries ?? []) {
    const request = await readJson(dir, retry.input);
    const next = await readComparisonReceipt(dir, retry.receipt);
    const indices = next.business.retried_indices;
    const rows = data => data.results.documents ?? data.results;
    const before = rows(current.business), after = rows(next.business);
    if (!isDeepStrictEqual(request.retry_from, current.business) || !indices?.length ||
        !Array.isArray(indices) || new Set(indices).size !== indices.length ||
        indices.some(i => !Number.isInteger(i) || i < 0 || i >= before.length) ||
        before.length !== after.length)
      throw Error('Retry did not continue from the specified CC receipt ' + retry.receipt);
    // 紧凑表重新编码会改变列号，按解码后的身份和事实核对未重试的文献。
    for (const [i, old] of before.entries()) {
      const identity = row => {
        if (row.source) return [literatureKey(row.source), row.source.text_sha256];
        const patent = (row.result ?? row.diagnostics)?.patent;
        return [publicationKey(patent?.publication_number ?? row.publication_number), patent?.patent_id ?? row.patent_id];
      };
      const [pn, id] = identity(old), [newPn, newId] = identity(after[i]);
      if ((!pn && !id) || (pn && pn !== newPn) || (id && id !== newId))
        throw Error('Retry receipt identifies a different document');
      const cells = cc => cc.documents.find(d => publicationKey(d.publication) === pn)?.cells;
      if (!indices.includes(i) && !isDeepStrictEqual(cells(current), cells(next)))
        throw Error('A retry changed a document outside its scope');
    }
    current = next;
    path = retry.receipt;
  }
  return { path, documents: current.documents };
}

function restore(cell, text, entries) {
  const evidence = cell.evidence.map(ev => {
    if (!('quote_preview' in ev || 'quote_sha256' in ev)) return ev;
    const { quote_preview, quote_sha256, ...rest } = ev;
    const { source_id, start, end } = ev.position;
    const p = entries[source_id];
    if (p?.kind !== 'text') throw Error('Quote needs a source location from the same edition');
    if ((start != null || end != null) && (!Number.isInteger(start) || !Number.isInteger(end) ||
        start < 0 || start >= end || end > p.end - p.start)) throw Error('Quote location exceeds the paragraph length');
    const quote = text.slice(p.start, p.end).slice(start ?? 0, end ?? undefined).join('');
    if (!quote_preview || !quote.startsWith(quote_preview) || digest(quote) !== quote_sha256)
      throw Error('Quote differs from its source fingerprint');
    return { ...rest, quote };
  });
  return { ...cell, evidence };
}

async function materialFor(dir, doc, detail, reviews) {
  const { source, evidence_index } = detail;
  const { publication_number: pn, patent_id, publication_date, title, detail_url, sections } = source;
  if (doc.patentId && doc.patentId !== patent_id) throw Error(pn + ' has conflicting patent IDs');
  const { material, coverage, language } = doc.document;
  const patent_text = Object.keys(sections).sort().map(k => '【' + k + '】\n' + sections[k]).join('\n\n');
  if ((material?.patent_text != null && material.patent_text !== patent_text) ||
      (material?.patent_text_sha256 && digest(patent_text) !== material.patent_text_sha256))
    throw Error(pn + ' has different text editions in the read and comparison receipts');
  if (doc.cells.some(c => c.evidence.some(e => 'quote_preview' in e || 'quote_sha256' in e)) &&
      (!material?.patent_text_sha256 || doc.document.evidence_mode !== 'positions-v1' ||
       publicationKey(doc.document.evidence_publication_number) !== publicationKey(pn)))
    throw Error(pn + ' needs a location or text fingerprint from the same edition');
  const source_index = evidence_index.entries;
  const text = Array.from(patent_text);
  const effective = new Map(), history = new Map();
  for (const cell of doc.cells) {
    const original = restore(cell, text, source_index);
    const feature = original.feature;
    if (effective.has(feature)) throw Error(pn + ' has duplicate features');
    const path = reviews?.[feature];
    let fact = original;
    if (path) {
      const { data: review } = await receipt(dir, path);
      if (review.publication_number && publicationKey(review.publication_number) !== publicationKey(pn))
        throw Error(pn + ' has a review for a different document');
      history.set(feature, { ...review, original });
      if (['upheld', 'overturned', 'corrected'].includes(review.status)) fact = review.reviewed_comparison;
      else if (!review.resolution) fact = { ...original, judgment: null, disclosure_type: null, reason: review.reason };
    }
    if (!fact?.reason?.trim()) throw Error(pn + ' needs the effective rationale');
    effective.set(feature, fact);
  }
  if (history.size !== Object.keys(reviews ?? {}).length) throw Error(pn + ' has a review for a different feature');
  return { publication_number: pn, patent_id, publication_date, title, detail_url, patent_text,
    applicants: source.applicants,
    source_index, coverage, language, effective: Object.fromEntries(effective),
    ...(history.size && { reviews: Object.fromEntries(history) }) };
}

export async function collectMaterials(task, dir) {
  const details = new Map(), candidates = new Map();
  for (const file of task.details) {
    const { data } = await receipt(dir, file);
    for (const item of data.materials) {
      const key = publicationKey(item.source.publication_number);
      if (details.has(key) && !isDeepStrictEqual(details.get(key), item)) throw Error('Conflicting publication editions for ' + key);
      details.set(key, item);
    }
  }
  for (const group of task.ccReceipts) {
    const { path, documents } = await finalReceipt(dir, group);
    for (const doc of documents) {
      const key = publicationKey(doc.publication);
      if (!candidates.has(key)) candidates.set(key, []);
      candidates.get(key).push({ doc, path });
    }
  }
  const materials = [], selected = new Map();
  for (const pn of task.publications) {
    const key = publicationKey(pn), item = details.get(key);
    if (selected.has(pn) || (!/^(paper|website):/u.test(pn) && item?.source.publication_number !== pn)) throw Error('Missing or duplicate read receipt for ' + pn);
    const explicit = task.ccByPublication?.[pn];
    const choices = (candidates.get(key) ?? []).filter(c => !explicit || c.path === explicit);
    if (choices.length !== 1) throw Error(pn + ' needs one effective CC receipt. Check ccByPublication or the document diagnostics.');
    const [{ doc, path }] = choices;
    selected.set(pn, path);
    if (doc.source) {
      if (task.reviews?.[pn]) throw Error('Patent review applies only to patents');
      const material = literatureMaterial(doc);
      const text = Array.from(material.patent_text);
      const effective = Object.fromEntries(doc.cells.map(cell => [cell.feature, restore(cell, text, material.source_index)]));
      materials.push({ ...material, effective });
    } else {
      materials.push(await materialFor(dir, doc, item, task.reviews?.[pn]));
    }
  }
  for (const pn of [...Object.keys(task.ccByPublication ?? {}), ...Object.keys(task.reviews ?? {})])
    if (!selected.has(pn)) throw Error('Out-of-scope document cited ' + pn);
  return { materials, ccReceipts: [...new Set(selected.values())], ccByPublication: Object.fromEntries(selected) };
}

const searchLabels = {
  'zh-CN': { paper: '论文检索', website: '网页检索', semantic: '语义检索', boolean: '布尔检索', references: '引证检索',
    matched: '命中', returned: '返回', added: '新增', partial: '部分返回', error: '检索失败', family: '起点同族' },
  'en-US': { paper: 'Paper search', website: 'Web search', semantic: 'Semantic search', boolean: 'Boolean search', references: 'Citation search',
    matched: 'Matched', returned: 'Returned', added: 'New', partial: 'Partial', error: 'Search failed', family: 'Seed family' },
};

export async function searchRecords(task, dir, language, materials = []) {
  // 用首次核验的同版检索结果固定任务内的申请人。无预览时保留取材值。
  const patents = new Map(materials.filter(m => !m.literature).map(m => [publicationKey(m.publication_number), m]));
  const matched = new Set();
  const labels = task.searchLabels ?? searchLabels[language];
  const records = [], seen = new Set();
  let returned = 0;
  for (const { input, receipt: file, purpose, search_type } of task.searches) {
    if (!labels) throw Error('Provide searchLabels in the report language');
    const request = await readJson(dir, input);
    const { data, status, error } = await receipt(dir, file, true);
    const query = request.text ?? request.query ?? request.publication_numbers?.join(', ');
    const type = data?.search_type ?? search_type ?? (request.text ? 'semantic' : request.query ? 'boolean' : 'references');
    const failed = status === 'error';
    const field = { paper: 'papers', website: 'websites' }[type] ?? 'patents';
    const items = failed ? [] : data?.[field];
    if (!query || !labels[type] || !Array.isArray(items) || (field !== 'patents' && !request.text) ||
        (type === 'semantic' && !request.text) || (type === 'references' && !request.publication_numbers?.length) ||
        (type === 'boolean' && !request.query))
      throw Error('Incomplete search request or receipt in ' + file);
    const previous = seen.size;
    for (const item of items) {
      const key = field === 'patents' ? publicationKey(item.publication_number) : literatureKey({ ...item, type });
      if (!key) throw Error('Missing publication number in search result ' + file);
      seen.add(key);
      const material = field === 'patents' && patents.get(key);
      if (!material || item.preview_verified !== true ||
          (material.patent_id && item.patent_id !== material.patent_id)) continue;
      // 旧取文回执可能缺少详情地址。只从同版、同 ID 的已核对检索结果补齐，不拼接站点。
      if (!material.detail_url && material.patent_id && item.detail_url)
        material.detail_url = item.detail_url;
      if (!Array.isArray(item.applicants) || !item.applicants.length) continue;
      if (material.applicants?.length && !isDeepStrictEqual(material.applicants, item.applicants))
        console.warn('同一公开版本的标准化当前申请人不一致，沿用首次核验的检索结果');
      if (!matched.has(key)) {
        material.applicants = item.applicants;
        matched.add(key);
      }
    }
    returned += items.length;
    const counts = [];
    if (failed) counts.push(labels.error, error?.code);
    else {
      if (status === 'partial' || data.status === 'partial') counts.push(labels.partial);
      if (data.count_kind === 'matched') counts.push(labels.matched + ' ' + data.total);
      counts.push(labels.returned + ' ' + items.length, labels.added + ' ' + (seen.size - previous));
    }
    // 只带回检索条件，禁止把整个请求、工具凭据或同族回执写入 HTML。
    const conditions = Object.fromEntries(['filter', 'rows', 'start', 'include_source_family']
      .filter(k => request[k] != null).map(k => [k, request[k]]));
    const detail = Object.keys(conditions).length ? [JSON.stringify(conditions)] : [];
    if (data?.source_family) {
      const { publication_numbers, count, truncated } = data.source_family;
      detail.push([labels.family, count, truncated ? labels.partial : '', publication_numbers.join(', ')]
        .filter(v => v != null && v !== '').join(' · '));
    }
    if (data?.query && data.query !== query) detail.push(data.query);
    records.push({ search_type: type, method: labels[type], state: status, purpose: purpose ?? request.purpose, query,
      result: counts.filter(Boolean).join(' · '), detail, returned: items.length, added: seen.size - previous });
  }
  return { records, returned, unique_publications: seen.size };
}
