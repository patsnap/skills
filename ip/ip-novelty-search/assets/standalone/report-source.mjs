import { numberedLabel, staticText } from './report-language.mjs';

const sheetTitles = {
  '智慧芽官方附图': 'Drawing sheet',
  '智慧芽摘要附图': 'Abstract drawing sheet',
  '原文PDF': 'Original PDF page',
};

function sheetLabel(label, language) {
  if (typeof language === 'object') {
    const englishLabel = sheetLabel(label, 'en-US');
    const sheet = /^(Drawing sheet|Abstract drawing sheet|Original PDF page) (\d+)$/.exec(englishLabel);
    if (sheet) {
      const key = { 'Drawing sheet': '附图页{n}', 'Abstract drawing sheet': '摘要附图页{n}', 'Original PDF page': '原文页{n}' }[sheet[1]];
      return language.words[key].replace('{n}', sheet[2]);
    }
    const figure = /^(?:Fig(?:ure)?\.?\s*|[图圖図]\s*)(\d+[a-z]?(?:[–-]\d+[a-z]?)?)$/iu.exec(label);
    return figure ? language.words['图{n}'].replace('{n}', figure[1]) : label;
  }
  if (language !== 'en-US') return label;
  const page = /^(智慧芽官方附图|智慧芽摘要附图|原文PDF)第\s*(\d+)\s*页（非图号）$/u.exec(label);
  if (page) return `${sheetTitles[page[1]]} ${page[2]}`;
  return label.replace(/^(Official drawing sheet|Abstract drawing sheet|Original PDF page) (\d+) \(not a figure number\)$/, (_, title, n) =>
    (title === 'Official drawing sheet' ? 'Drawing sheet' : title) + ' ' + n);
}

function locationLabel(value, language) {
  if (typeof value !== 'string') return value;
  // Only format positions produced by source_index. A source paragraph number
  // in brackets and an ordinal assigned by the index have different meanings.
  const claim = /^权利要求\s*(\d+)$/u.exec(value);
  if (claim) return numberedLabel('权利要求{n}', claim[1], language);
  const location = /^(说明书|权利要求|摘要|正文)(?:\s*(\[\d+\])|\s*·\s*第\s*(\d+)\s*段)?$/u.exec(value);
  if (!location) return value;
  const [, section, printed, ordinal] = location;
  const label = staticText(section, language);
  if (printed) return label + ' ' + printed;
  return ordinal ? label + ' · ' + numberedLabel('第{n}段', ordinal, language) : label;
}

// Marks transcribe individual captions read on the original. The map key is the embedded image digest.
function printedLabel(marks) {
  if (!Array.isArray(marks)) return;
  const numbers = new Set();
  for (const mark of marks) {
    const caption = /^(?:fig(?:ure)?\.?|图|圖|図)\s*([1-9]\d{0,8}[a-z]?)$/iu.exec(mark?.text);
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
  if (!language || language === 'zh-CN') return doc;
  function localize(figure) {
    const original = figure.catalogLabel ?? figure.label;
    const verified = !figure.missingReason && figure.sha256 && printedLabel(printedFigures?.[figure.sha256]);
    if (verified) {
      const label = verified.split(', ').map(part => sheetLabel(part, language)).join(staticText('、', language));
      return { ...figure, catalogLabel: original, label };
    }
    const parts = original.split('、');
    const localized = parts.map(label => sheetLabel(label, language));
    const label = localized.some((part, i) => part !== parts[i]) ? localized.join(staticText('、', language)) : original;
    return label === figure.label ? figure : { ...figure, label };
  }
  const localizeRef = ref => ref.sha256 || ref.missingReason ? localize(ref) : { ...ref, label: locationLabel(ref.label, language) };
  return {
    ...doc,
    features: doc.features.map(f => ({
      ...f, refs: f.refs.map(localizeRef),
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
    return record;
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

export function reportDocument(doc, language, printedFigures, translations) {
  return reportReasons(localizeSavedDrawings(doc, language, printedFigures), translations, language);
}
