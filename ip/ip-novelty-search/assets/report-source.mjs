import { literatureDisplay } from './report-literature.mjs';
import { factHash } from './report-images.mjs';
import { numberedLabel, staticText } from './report-language.mjs';
import { catalogPage, evidenceFormatter } from './report-locators.mjs';

const sectionNames = {
  textSectionAbst: '摘要', textSectionClms: '权利要求', textSectionDesc: '说明书',
  textSectionOther: '正文', textSectionDrawings: '附图', textSectionSolution: '原始技术方案', listSeparator: '、',
};
const formats = {
  drawingSheet: '附图页{n}', abstractSheet: '摘要附图页{n}', pdfPage: '原文页{n}',
  sourceCharacters: '原文字符{n}', paragraphNumber: '第{n}段', claimNumber: '权利要求{n}', evidenceImage: '图{n}',
};

function locators(language = 'en-US') {
  return evidenceFormatter((key, { n, label } = {}) => {
    if (sectionNames[key]) return staticText(sectionNames[key], language);
    if (key === 'imageOccurrence') {
      const suffix = numberedLabel('素材{n}', n, language);
      return label + (language === 'zh-CN' ? '（' + suffix + '）' : ' (' + suffix + ')');
    }
    return numberedLabel(formats[key], n ?? label, language);
  });
}

export function locationLabel(value, language) {
  return typeof value === 'string' && language ? locators(language).evidenceLocation(value) : value;
}

export function evidenceProse(value, language) {
  return typeof value === 'string' && language ? locators(language).evidenceProse(value) : value;
}

// Marks transcribe individual captions read on the original. The map key is the embedded image digest.
function printedLabel(marks) {
  if (!Array.isArray(marks)) return;
  const numbers = new Set();
  for (const mark of marks) {
    const caption = /^(?:fig(?:ure)?\.?|图|圖|図|도)\s*([1-9]\d{0,8}[a-z]?)$/iu.exec(mark?.text);
    const box = mark?.box;
    if (caption && Array.isArray(box) && box.length === 4 &&
        box.every(v => Number.isFinite(v) && v >= 0 && v <= 1) && box[0] < box[2] && box[1] < box[3]) {
      numbers.add(caption[1].toUpperCase());
    }
  }
  const sorted = [...numbers].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const labels = [];
  for (let i = 0; i < sorted.length; i++) {
    let end = i;
    while (end + 1 < sorted.length && Number(sorted[end + 1]) === Number(sorted[end]) + 1) end++;
    if (end >= i + 2) {
      labels.push('Fig. ' + sorted[i] + '–' + sorted[end]);
      i = end;
    } else {
      labels.push('Fig. ' + sorted[i]);
    }
  }
  return labels.join(', ');
}

// Both input formats use the same display labels for current citations, review history and the reader.
export function localizeSavedDrawings(doc, language, printedFigures) {
  if (!language) return doc;
  const { imageLabel } = locators(language);
  function localize(figure) {
    if (figure.missingReason) figure = { ...figure, missingReason: evidenceProse(figure.missingReason, language) };
    const original = figure.catalogLabel ?? figure.label;
    const verified = !figure.missingReason && figure.sha256 && printedLabel(printedFigures?.[figure.sha256]);
    if (verified) {
      const label = verified.split(', ').map(imageLabel).join(staticText('、', language));
      return { ...figure, catalogLabel: original, label };
    }
    const label = imageLabel(original);
    return label === figure.label ? figure : { ...figure, label };
  }
  function localizeRef(ref) {
    const copy = ref.sha256 || ref.missingReason ? localize(ref) : { ...ref, label: locationLabel(ref.label, language) };
    return ref.observation ? { ...copy, observation: evidenceProse(ref.observation, language) } : copy;
  }
  return {
    ...doc,
    coverage: evidenceProse(doc.coverage, language),
    relevance: evidenceProse(doc.relevance, language),
    features: doc.features.map(f => ({
      ...f, summary: evidenceProse(f.summary, language), refs: f.refs.map(localizeRef),
      ...(f.review?.originalRefs && { review: { ...f.review, originalRefs: f.review.originalRefs.map(localizeRef) } }),
    })),
    sections: doc.sections.map(s => ({
      ...s, label: locationLabel(s.label, language),
      ...(s.rows && { rows: s.rows.map(row => ({ ...row, label: locationLabel(row.label, language) })) }),
      ...(s.drawings && { drawings: s.drawings.map(localize) }),
    })),
  };
}

// Apply editorial translations to a report copy only. Bind each translation to
// both the feature and the exact reason so a later review cannot reuse stale prose.
function reportReasons(doc, translations, language) {
  const byFeature = new Map(Object.entries(translations ?? {}));
  function display(record, translation, cell) {
    if (translation !== undefined) {
      if (!record || typeof record.reason !== 'string' || translation?.source !== record.reason ||
          typeof translation.text !== 'string' || !translation.text.trim()) {
        throw new Error(cell + ': translation must match the current source reason and contain its full translation');
      }
      record = { ...record, reason: translation.text };
    }
    // The comparison rules have three editorial headings. Exempt quoted material.
    const prose = record?.reason?.replace(/“[^”]*”|"[^"]*"|「[^」]*」/gu, '');
    if (language === 'en-US' && /[a-z]\s*[（(](?:剩余限定|必要含义|候选最接近事实及仍未满足之处)[)）]\s*[:：]/iu.test(prose)) {
      throw new Error(cell + ': mixed-language reason headings; supply the full English reason in reasonTranslations');
    }
    return record?.reason ? { ...record, reason: evidenceProse(record.reason, language) } : record;
  }
  const features = doc.features.map((f, i) => {
    const key = f.fact.feature;
    const copy = byFeature.get(key);
    byFeature.delete(key);
    const cell = doc.publication + ' F' + (i + 1);
    return { ...f, fact: display(f.fact, copy?.reason, cell),
      ...(f.review || copy?.reviewReason ? { review: display(f.review, copy?.reviewReason, cell + ' review') } : {}) };
  });
  if (byFeature.size) throw new Error(doc.publication + ': reasonTranslations contains an unknown source feature');
  return { ...doc, features };
}

// 回执只提供选中的标题，不能从工具语言推断标题语种。由作者逐篇确认报告用题。
export function patentTitle(publication, source, language, translation, required = false) {
  const [tag] = Intl.getCanonicalLocales(language?.language ?? language);
  const key = publication + ' titleTranslation';
  if (!source?.trim()) {
    if (translation != null) throw Error(key + ' has no source title to translate');
    return source;
  }
  if (translation != null) {
    if (translation.source !== source) throw Error(key + ' has a source title that differs from the current receipt');
    if (translation.language !== tag || typeof translation.text !== 'string' || !translation.text.trim())
      throw Error(key + ' requires the ' + tag + ' title in full');
  } else if (required) {
    throw Error(key + ' requires verification of the original title and a translated ' + tag + ' report title');
  }
  // 旧底稿可能没有逐篇译题。拦截明确的文字混用，同文字语种由作者核对。
  const text = translation?.text.trim() ?? source;
  const eastAsian = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
  if (new Intl.Locale(tag).maximize().script === 'Latn' && eastAsian.test(text) &&
      (text === source.trim() || !/\p{Script=Latin}/u.test(text)))
    throw Error(key + ' still contains CJK characters. Check the ' + tag + ' title translation');
  return text;
}

export function reportDocument(doc, language, printedFigures, translations) {
  const display = reportReasons(localizeSavedDrawings(doc, language, printedFigures), translations, language);
  if (Array.isArray(doc.applicants) && doc.applicants.length && !doc.scope) {
    const tag = language?.language ?? language ?? 'en-US';
    display.applicantText = doc.applicants.join(/^(zh|ja)\b/i.test(tag) ? '、' : '; ');
  }
  // 稿件只给出简短的未决说明，完整理由保留在已经核验的工作记录中。
  display.features = display.features.map(f => {
    if (f.fact.judgment !== null) return f;
    const label = '现有原文材料不足，暂无法确认该技术特征是否公开。';
    const reason = typeof language === 'object' && !language.words[label]
      ? staticText('材料不足，无法判断', language) : staticText(label, language);
    return { ...f, summary: reason, fact: { ...f.fact, reason } };
  });
  return display;
}

// Adapt the host's saved positions-v1 material. Source offsets count Unicode code points.
export function indexedDocument(plan, source, summaries, index, language, printedFigures, translations) {
  const key = 'd' + index;
  const doc = {
    anchor: 'patent-comparison-' + key,
    publication: source.publication_number,
    title: source.title,
    date: source.publication_date,
    applicants: source.literature ? undefined : source.applicants,
    url: source.detail_url,
    coverage: source.coverage?.text_scope,
    comparisonState: source.comparisonState,
  };
  const text = Array.from(source.patent_text);
  const sectionLabels = {
    ABST: ['abstract', '摘要'],
    CLMS: ['claims', '权利要求'],
    DESC: ['description', '说明书'],
    TEXT: ['text', '正文'],
  };
  const sections = new Map(),
    positions = new Map();
  const { imageLabel } = locators(language);
  const figures = (source.images || []).map((image) => ({
    label: imageLabel(image.label),
    sourceLabel: image.label,
    sourceId: image.sourceId ?? image.uri,
    sha256: image.missingReason ? undefined : image.sha256 || image.ref?.replace(/^image:/, ''),
    missingReason: image.missingReason,
    citedLabels: new Set(),
  }));
  for (const [id, entry] of Object.entries(source.source_index)) {
    if (entry.kind !== 'text') continue;
    const [name, label] = sectionLabels[entry.section] || [entry.section, null];
    if (!sections.has(name)) sections.set(name, { id: name, label: label ? staticText(label, language) : name, rows: [] });
    const rows = sections.get(name).rows,
      passage = text.slice(entry.start, entry.end).join('');
    positions.set(id, { rows, i: rows.length, passage, ranges: [] });
    rows.push({ sourceId: id, label: entry.location, segments: [passage] });
  }
  function refsFor(fact, n, original = false) {
    return (fact.evidence || []).map((ev, i) => {
      const id = 'E-' + key + '-f' + n + '-' + (original ? 'original-' : '') + (i + 1),
        sourceId = ev.position?.source_id;
      if (ev.image_label) {
        const fig = figures.find((f) => f.sourceId === sourceId);
        if (!fig) throw new Error(doc.publication + ' ' + id + ' is missing a cited original figure');
        fig.anchor ??= id;
        const label = catalogPage(fig.sourceLabel) ? fig.label : imageLabel(ev.image_label);
        fig.citedLabels.add(label);
        return { id, sourceId, label, sha256: fig.sha256, missingReason: fig.missingReason, observation: ev.observation };
      }
      const p = positions.get(sourceId);
      if (!p || !ev.quote) throw new Error(doc.publication + ' ' + id + ' needs a quotation with a location');
      const length = Array.from(ev.quote).length,
        chars = Array.from(p.passage);
      let start = ev.position.start;
      if (start == null) {
        const offset = p.passage.indexOf(ev.quote);
        if (offset < 0 || offset !== p.passage.lastIndexOf(ev.quote)) throw new Error(id + ' has an ambiguous quotation location');
        start = Array.from(p.passage.slice(0, offset)).length;
      }
      const end = ev.position.end ?? start + length;
      if (start < 0 || end > chars.length || chars.slice(start, end).join('') !== ev.quote)
        throw new Error(id + ' has a quote that differs from the cited edition');
      if (!original) p.ranges.push({ start, end, n, match: n + '-' + i });
      const context = offset => {
        const line = p.rows[p.i + offset]?.segments[0];
        // 邻段若只含 Markdown 图片链接，显示替代文字。原始引句和阅读器文字保持不变。
        return source.literature && line ? line.replace(/^!\[([^\]]*)\]\(https?:\/\/.+\)$/u, '$1') : line;
      };
      return {
        id,
        sourceId,
        label: source.literature ? p.rows[p.i].label : ev.location,
        quote: ev.quote,
        before: chars.slice(0, start).join(''),
        after: chars.slice(end).join(''),
        previous: context(-1),
        next: context(1),
      };
    });
  }
  const keyed = !Array.isArray(summaries);
  if (!summaries || Object.keys(summaries).length !== plan.features.length ||
      new Set(plan.features).size !== plan.features.length)
    throw new Error(doc.publication + ' has a different number of summaries and final features');
  doc.features = plan.features.map((feature, i) => {
    const fact = source.effective[feature],
      review = source.reviews?.[feature];
    if (fact?.feature !== feature) throw new Error(doc.publication + ' needs an effective judgment for F' + (i + 1));
    const note = keyed ? summaries[feature] : null;
    if (keyed && (!Object.hasOwn(summaries, feature) || !note?.text?.trim() ||
        note.fact_sha256 !== factHash(doc.publication, fact)))
      throw new Error(doc.publication + ' F' + (i + 1) + ' has a missing, misplaced or outdated summary');
    const entry = {
      fact,
      title: plan.feature_labels?.[i] || feature,
      summary: keyed ? note.text.trim() : summaries[i],
      ...(keyed && { factHash: note.fact_sha256 }),
      refs: refsFor(fact, i + 1),
    };
    if (review) {
      const original = review.original || source.original_comparisons?.find((c) => c.feature === feature);
      const reason = review.resolution && fact.judgment != null && !['upheld', 'overturned', 'corrected'].includes(review.status)
        ? [review.reason, review.resolution.reason, review.resolution.impact].filter(Boolean).join(' ')
        : review.reason;
      entry.review = { status: review.status, reason, original };
      if (original && review.status !== 'upheld') entry.review.originalRefs = refsFor(original, i + 1, true);
    }
    return entry;
  });
  for (const { rows, i, passage, ranges } of positions.values()) {
    if (!ranges.length) continue;
    const chars = Array.from(passage),
      breaks = [...new Set([0, chars.length, ...ranges.flatMap((r) => [r.start, r.end])])].sort(
        (a, b) => a - b,
      );
    rows[i].segments = breaks.slice(1).map((end, j) => {
      const start = breaks[j],
        str = chars.slice(start, end).join(''),
        active = ranges.filter((r) => r.start <= start && end <= r.end);
      return active.length
        ? { text: str, features: [...new Set(active.map((r) => r.n))], matches: active.map((r) => r.match) }
        : str;
    });
  }
  doc.sections = [...sections.values()];
  if (figures.length) {
    const drawings = figures.map(({ citedLabels, sourceLabel, ...figure }) => ({
      ...figure,
      label: [...citedLabels].sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true })).join(staticText('、', language)) || figure.label,
    }));
    drawings.sort((a, b) => a.label.localeCompare(b.label, 'zh-CN', { numeric: true }));
    doc.sections.push({ id: 'drawings', label: staticText('附图', language), drawings });
  }
  const display = reportDocument(doc, language, printedFigures, translations);
  if (source.literature) {
    Object.assign(display, literatureDisplay(source, language, index));
    for (const section of display.sections) section.label = display.scope;
  }
  return display;
}
