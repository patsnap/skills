// 非专利文献以来源和原始 ID 绑定，不能按公开号去连字符、折叠大小写。
import { createHash } from 'node:crypto';
import { staticText } from './report-language.mjs';

export function literatureKey(source) {
  const id = source.type === 'paper' ? source.paper_id : source.type === 'website' ? source.website_id : null;
  if (typeof id !== 'string' || !id.trim()) throw Error('Non-patent document needs a source identifier');
  return source.type + ':' + id;
}

const hash = text => createHash('sha256').update(text).digest('hex');

// 与 CC literature.ranges 的 positions-v1 断句一致。保留空行和非 BMP 字符在原文中的偏移。
function* ranges(chars) {
  for (let i = 0; i < chars.length;) {
    if (/[\r\n]/u.test(chars[i])) { i++; continue; }
    let end = i;
    while (end < chars.length && !/[\r\n]/u.test(chars[end])) end++;
    while (i < end) {
      let stop = Math.min(end, i + 480);
      if (stop < end) {
        let space, sentence;
        for (let j = i + 100; j < stop; j++) {
          if (chars[j] === ' ' && j >= i + 240) space = j + 1;
          if (/[。！？；]/u.test(chars[j]) ||
              (/[.!?;]/u.test(chars[j]) && (j + 1 === stop || /\s/u.test(chars[j + 1])))) sentence = j + 1;
        }
        stop = sentence ?? space ?? stop;
      }
      let left = i, right = stop;
      while (left < right && /\s/u.test(chars[left])) left++;
      while (left < right && /\s/u.test(chars[right - 1])) right--;
      if (left < right) yield [left, right];
      i = stop;
    }
  }
}

export function literatureMaterial(doc) {
  const { source, publication, document: { material, language } } = doc;
  const text = material?.patent_text;
  if (!text?.trim() || hash(text) !== source.text_sha256 ||
      (material.patent_text_sha256 && material.patent_text_sha256 !== source.text_sha256))
    throw Error('Non-patent source differs from the comparison fingerprint for ' + publication);
  const { type, paper_id, website_id, text_sha256, material_type, title, publication_date, doi } = source;
  const url = type === 'website' ? source.url : source.detail_url ||
    (doi ? 'https://doi.org/' + doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '') : null);
  if (url && (!/^https?:\/\/[^\s\\]+$/iu.test(url) || new URL(url).username || new URL(url).password))
    throw Error('Invalid document source link');
  const version = hash(JSON.stringify([type, type === 'paper' ? paper_id : website_id, text_sha256, material_type]));
  const source_index = {};
  let n = 0;
  for (const [start, end] of ranges(Array.from(text))) {
    const id = 'text-' + hash(JSON.stringify(['positions-v1', version, start, end]));
    source_index[id] = { kind: 'text', section: 'TEXT', location: '正文 · 第' + (++n) + '段', start, end };
  }
  for (const cell of doc.cells) {
    for (const ev of cell.evidence) {
      const p = source_index[ev.position?.source_id];
      if (!p || ev.text_offset !== p.start + (ev.position.start ?? 0))
        throw Error('Non-patent quote differs from its source location for ' + publication);
    }
  }
  return { publication_number: publication, literature: source, title, publication_date,
    detail_url: url, patent_text: text, source_index, language };
}

// 只在出稿副本使用客户可读的名称。位置编号、原始 ID 与事实指纹仍留在工作记录里。
export function literatureDisplay(source, language, index) {
  const m = source.literature;
  const t = key => staticText(key, language);
  const kind = t(m.type === 'paper' ? '论文' : '网页');
  const publisher = m.type === 'paper' ? m.journal : new URL(m.url).hostname;
  const scope = { abstract: '摘要', excerpt: '检索片段', extracted_text: '提取正文', full_text: '全文' }[m.material_type];
  if (!scope) throw Error('Invalid document reading scope');
  const coverage = [t(scope), m.truncated && t('已截断')].filter(Boolean).join(' · ');
  return {
    publication: 'D' + index + ' · ' + kind,
    origin: publisher,
    limitedText: m.truncated || ['abstract', 'excerpt'].includes(m.material_type),
    coverage: [publisher, m.doi && 'DOI ' + m.doi, coverage].filter(Boolean).join(' · '),
    scope: coverage,
  };
}
