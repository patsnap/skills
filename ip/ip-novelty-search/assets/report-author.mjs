// 离线出稿。HTML 和 Word 共用本次 Skill 的模板、定稿判断和证据。
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { URL, fileURLToPath, pathToFileURL } from 'node:url';
import { writeWord, editionNames } from './report-word.mjs';
import { cardLabels, disclosureBadge, patentReader, routeSteps } from './report-cards.mjs';
import { staticText, labelsFor, localizedTemplate, localeDraft, reportLanguage } from './report-language.mjs';
import { evidenceProse, indexedDocument, locationLabel, patentTitle, reportDocument } from './report-source.mjs';
import { prepareReportImages } from './report-images.mjs';
import { verifyReport } from './publication-policy.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
const paragraphs = (value) =>
  (Array.isArray(value) ? value : [value])
    .filter(Boolean)
    .map((v) => '<p>' + esc(v) + '</p>')
    .join('');
const englishCardLabels = Object.fromEntries(
  Object.entries(cardLabels).map(([key, value]) => [key, staticText(value, 'en-US')]),
);
function readerLabels(language) {
  if (typeof language !== 'object') return language === 'en-US' ? englishCardLabels : cardLabels;
  return Object.fromEntries(Object.entries(cardLabels).map(([key, value]) => [key, staticText(value, language)]));
}
const parts = new Map();
function part(language, name, fields) {
  if (!parts.has(name)) parts.set(name, read('./report-parts/' + name + '.html').trim());
  const chunks = parts.get(name).split(/(\$\{\w+\}|\$\w+)/g);
  return chunks.map((chunk, index) => {
    if (index % 2 === 0) return staticText(chunk, language);
    const key = chunk.replace(/[$\{\}]/g, '');
    if (!Object.hasOwn(fields, key)) throw new Error(name + ': missing ' + key);
    return fields[key];
  }).join('');
}
function sourceLink({ label, href, originalUrl }) {
  if (!/^(?:#[^\s#]+|https:\/\/[^\s]+)$/.test(href) && !(originalUrl && /^http:\/\/[^\s]+$/iu.test(href))) throw new Error('Invalid source link ' + href);
  return (
    '<a href="' +
    esc(href) +
    '"' +
    (!href.startsWith('#') ? ' data-report-website target="_blank" rel="noopener noreferrer"' : '') +
    '>' +
    esc(label) +
    '</a>'
  );
}
const links = (sources) => sources.map(sourceLink).join(' · ');
function noveltyLinks(language, references, doc) {
  // 同一篇文献的不同特征打开不同的对照行，只合并相同目标。
  const features = new Map();
  const others = [];
  for (const ref of references) {
    if (ref.href === doc.url) continue;
    const match = /^#comparison-d[1-9]\d*-f([1-9]\d*)$/.exec(ref.href);
    if (match) features.set(ref.href, 'F' + match[1]);
    else others.push(ref);
  }
  if (!features.size) return links(others);
  const label = staticText('查看逐项证据', language);
  const entries = [...features].map(([href, number]) => ({ href, label: features.size === 1 ? label : number }));
  return (features.size > 1 ? esc(label) + ' ' : '') + links([...entries, ...others]);
}
const applicantLine = doc => doc.applicantText ? '<small class="report-applicants">' + esc(doc.applicantText) + '</small>' : '';
const sections = [
  ['overview', '01', '技术方案概述'],
  ['novelty', '02', '新颖性评估'],
  ['inventiveness', '03', '创造性评估'],
  ['recommendations', '04', '改进建议'],
  ['comparison', '05', '技术关系对照表'],
  ['search-strategy', 'A', '检索策略与记录'],
  ['search-results', 'B', '对比文献清单'],
];
function chapter(language, id, body) {
  const [, number, heading] = sections.find(([key]) => key === id);
  const html = part(language, 'section', { anchor: id, number, heading: staticText(heading, language), body });
  return id.startsWith('search-')
    ? html
        .replace('agentic-report-section', 'agentic-report-section appendix-redesign')
        .replace('<span>' + number + '</span>', '<span class="appendix-letter">' + number + '</span>')
    : html;
}
const isPrimary = (data, scheme) =>
  data.primarySolution ? scheme.name === data.primarySolution : scheme.kind === 'primary';
const featureTitle = (plan, i) => plan.feature_labels?.[i] || plan.features[i];
function disclosureExcerpt(language, evidence, passages) {
  const quote = evidence.source_quote;
  const position = evidence.source_positions?.find((p) => passages[p.source_id]?.text != null);
  if (!position) return { locator: staticText('方案引句', language), before: '', after: '' };
  const { text, label } = passages[position.source_id];
  const chars = Array.from(text);
  const start = position.start ?? 0;
  const end = position.end ?? chars.length;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > chars.length ||
      start >= end || chars.slice(start, end).join('') !== quote)
    throw new Error('Proposal quote differs from the source at ' + position.source_id);
  return {
    locator: locationLabel(label, language) || staticText('方案原段', language),
    before: chars.slice(0, start).join(''),
    after: chars.slice(end).join(''),
  };
}
export function overview(data) {
  const language = data.language;
  const labels = labelsFor(language);
  const { plan, overview: copy, passages = {} } = data;
  const citations = new Map((plan.feature_evidence || []).map((e) => [e.feature, e]));
  const targets = [];
  const sharedQuotes = new Map();
  const rows = plan.features.map((feature, i) => {
    const n = i + 1,
      title = esc(featureTitle(plan, i)),
      evidence = citations.get(feature);
    let ref = staticText('方案出处待补', language);
    if (evidence?.source_quote) {
      const quote = evidence.source_quote;
      const excerpt = disclosureExcerpt(language, evidence, passages);
      const key =
        plan.disclosure_source_id && evidence.source_positions?.length
          ? JSON.stringify([plan.disclosure_source_id, evidence.source_positions, quote])
          : null;
      const owner = key ? (sharedQuotes.get(key) ?? n) : n;
      if (key) sharedQuotes.set(key, owner);
      if (owner === n)
        targets.push(
          part(language, 'disclosure', {
            index: n,
            title,
            relation: esc(feature),
            source: staticText('原始技术方案', language),
            locator: esc(excerpt.locator),
            before: esc(excerpt.before),
            quote: esc(quote),
            after: esc(excerpt.after),
          }),
        );
      ref =
        '<a class="report-disclosure-link" data-disclosure-feature="' +
        n +
        '" href="#evidence-disclosure-f' +
        owner +
        staticText('">原始方案依据</a>', language);
    }
    return part(language, 'relation', { index: n, number: 'F' + n, title, summary: esc(feature), source_links: ref });
  });
  const schemes = plan.solutions.map(
    (s, i) =>
      '<article class="report-tech-scheme" id="overview-solution-' +
      (i + 1) +
      '"><div><h4>' +
      esc(s.name) +
      '</h4><small>' +
      (isPrimary(data, s) ? labels.primary_scheme : labels.variant_solution) +
      '</small></div><div>' +
      paragraphs(s.description) +
      '</div></article>',
  );
  return chapter(
    language,
    'overview',
    part(language, 'overview', {
      counts: language === 'en-US'
        ? plan.solutions.length + (plan.solutions.length === 1 ? ' scheme' : ' schemes') +
          ' · ' + rows.length + (rows.length === 1 ? ' technical relationship' : ' technical relationships')
        : plan.solutions.length + staticText(' 个评价方案 · ', language) + rows.length + staticText(' 项技术关系', language),
      solution_name: esc(plan.solutions.find((s) => isPrimary(data, s))?.name),
      title: esc(copy.title),
      technical_solution: paragraphs(copy.lead),
      logic: copy.problem ? staticText('<div><h4>要解决的技术问题</h4>', language) + paragraphs(copy.problem) + '</div>' : '',
      feature_definitions:
        staticText('<section class="report-tech-scopes"><h3>评价方案与范围</h3>', language) +
        schemes.join('') +
        staticText('</section><h3>技术关系与原始方案依据</h3>', language),
      layout: 'list',
      relations: rows.join(''),
      disclosure_targets: targets.join(''),
    }),
  );
}

function figureThumb(ref) {
  if (!/^[a-f0-9]{64}$/.test(ref.sha256)) throw new Error('Invalid image hash for ' + ref.id);
  return (
    '<a class="report-atomic-thumbnail" href="#' +
    esc(ref.id) +
    '"><img loading="lazy" data-report-image="' +
    ref.sha256 +
    '" alt="' +
    esc(ref.label) +
    '"><span>' +
    esc(ref.label) +
    '</span></a>'
  );
}
function evidenceCard(language, ref, doc, featureNumber) {
  const position = esc(ref.sourceId);
  let quote;
  if (ref.missingReason) {
    quote = '<p data-source-position="' + position + '">' +
      esc(staticText('原图未嵌入（', language) + ref.label + staticText('）：', language) + ref.missingReason) + '</p>' + paragraphs(ref.observation);
  } else if (ref.sha256) {
    quote = '<img data-report-image="' +
      esc(ref.sha256) +
      '" data-source-position="' +
      position +
      '" alt="' +
      esc(ref.label) +
      '">' +
      paragraphs(ref.observation);
  } else {
    quote = '<div class="report-source-context">' +
      paragraphs(ref.previous) +
      '<p data-source-position="' +
      position +
      '">' +
      esc(ref.before) +
      '<mark>' +
      esc(ref.quote) +
      '</mark>' +
      esc(ref.after) +
      '</p>' +
      paragraphs(ref.next) +
      '</div>';
  }
  const full =
    '<p class="report-source-full-link"><a href="#' +
    esc(doc.anchor) +
    '" data-report-feature="' + featureNumber +
    '" data-report-source-position="' +
    position +
    '">' + esc(staticText(doc.scope ? '查看核读原文' : '查看同版专利原文与附图', language)) + '</a></p>';
  return part(language, 'citation', {
    evidence_id: esc(ref.id),
    publication_number: esc(doc.publication),
    locator: esc(ref.label),
    source_html: quote + full,
  });
}
// Some saved author records use "corrected" for the tool's "overturned".
const completedReviews = new Map([
  ['upheld', '独立复核 · 维持'],
  ['overturned', '独立复核 · 改判'],
  ['corrected', '独立复核 · 改判'],
]);
function reviewLabel(language, review) {
  if (!review) return staticText('逐项对照', language);
  if (completedReviews.has(review.status)) return staticText(completedReviews.get(review.status), language);
  if (review.status === 'material_insufficient') return staticText('复核材料不足', language);
  if (review.status === 'stale') return staticText('复核记录已失效', language);
  return staticText('复核结果待核实', language);
}
// 两版只展示该格生效判断引用的图，同页的多个图号合并标注。
function cellFigures(language, refs) {
  const figures = new Map();
  for (const ref of refs.filter((r) => r.sha256 && !r.missingReason)) {
    const key = ref.sourceId || ref.id;
    if (!figures.has(key)) figures.set(key, { ref, labels: new Set() });
    figures.get(key).labels.add(ref.label);
  }
  return [...figures.values()].map(({ ref, labels }) =>
    ({ ...ref, label: [...labels].join(staticText('、', language)) }));
}
function comparisonCell(language, doc, i, print) {
  const f = doc.features[i],
    badge = disclosureBadge(f.fact, doc.publication, i + 1, readerLabels(language));
  const id = doc.anchor.slice('patent-'.length) + '-f' + (i + 1);
  const pics = cellFigures(language, f.refs).map(figureThumb).join('');
  if (!f.summary?.trim()) throw new Error(doc.publication + ' F' + (i + 1) + ' needs a cell summary');
  if (Array.from(f.summary.trim()).length > 100)
    throw new Error(id + ' exceeds the 100-character cell limit. Move the full explanation to the details.');
  const status = esc(f.fact.judgment || 'material_gap');
  const binding = f.factHash ? ' data-fact-sha256="' + esc(f.factHash) + '"' : '';
  const missing = f.refs.filter((r) => r.missingReason);
  if (print)
    return '<td data-print-cell-state="' + status + '"' + binding + '>' + badge + paragraphs(f.summary) + pics +
      missing.map((r) => paragraphs(r.label + staticText(' · 原图未嵌入：', language) + r.missingReason)).join('') + '</td>';
  const loc = f.refs.find((r) => !r.sha256 && !r.missingReason);
  const nearby = loc ? [loc, ...missing] : missing;
  return part(language, 'matrix-cell', {
    status,
    status_badge: badge,
    binding,
    reason: paragraphs(f.summary),
    review_state: esc(reviewLabel(language, f.review)),
    figure_thumbnail: pics,
    evidence_links: nearby.map((r) => '<a class="report-map-location" href="#' + esc(r.id) + '">' +
      esc(r.label + (r.missingReason ? staticText('（原图未嵌入）', language) : '')) + '</a>').join(' '),
    detail_id: esc(id),
    detail_label: staticText('查看完整对照与依据', language),
  });
}
function detailDocument(language, doc) {
  const detail = doc.anchor.slice('patent-'.length);
  const rows = doc.features
    .map(({ fact, refs, review }, i) => {
      const n = i + 1,
        badge = disclosureBadge(fact, doc.publication, n, readerLabels(language));
      let note = '';
      if (review) {
        note =
          '<div class="report-review-notes">' +
          (review.original && completedReviews.has(review.status)
            ? staticText('初判 ', language) + disclosureBadge(review.original, doc.publication, n, readerLabels(language)) + staticText(' → 生效 ', language) + badge
            : '') +
          paragraphs(review.reason) +
          links(
            (review.originalRefs || []).map((r) => ({ label: staticText('初判依据 · ', language) + r.label, href: '#' + r.id })),
          ) +
          '</div>';
      }
      return (
        '<tr id="' +
        esc(detail) +
        '-f' +
        n +
        '"><th scope="row"><span class="report-feature-letter">F' +
        n +
        '</span><strong>' +
        esc(fact.feature) +
        '</strong></th><td><div class="report-check">' +
        badge +
        '<p class="report-fact">' +
        esc(fact.reason) +
        '</p><small class="report-atomic-review">' +
        esc(reviewLabel(language, review)) +
        '</small>' +
        note +
        '<details open class="evidence-details"><summary>' + esc(staticText(doc.scope ? '原文依据' : '原文与附图依据', language)) + '</summary>' +
        links(refs.map((r) => ({ label: r.label, href: '#' + r.id }))) +
        '</details></div></td></tr>'
      );
    })
    .join('');
  return part(language, 'comparison-document', {
    anchor: esc(detail),
    publication_number: esc(doc.publication),
    source_meta: doc.scope ? ' data-source-date="' + esc(doc.date) + '" data-source-scope="' + esc(doc.scope) +
      '" data-source-label="' + esc(staticText('原文依据', language)) +
      '" data-source-link="' + esc(staticText('打开原始来源', language)) +
      '" data-source-reader="' + esc(staticText('查看核读原文', language)) + '"' : '',
    title: doc.url ? sourceLink({ label: doc.title, href: doc.url, originalUrl: !!doc.scope }) : esc(doc.title),
    date: esc(doc.date),
    reader_link: sourceLink({ label: staticText(doc.scope ? '查看核读原文' : '查看专利原文与附图', language), href: '#' + doc.anchor }),
    coverage: doc.scope ? paragraphs(doc.coverage) : '',
    feature_heading: staticText('技术关系', language),
    finding_heading: staticText('判断与依据', language),
    rows,
  });
}
const featureCodes = (scheme, language) => scheme.feature_numbers.map(n => 'F' + n).join(staticText('、', language));
function matrixScopes(language, schemes) {
  const tabs = schemes.map(({ id, title, primary }) =>
    `<button type="button" role="tab" data-report-scheme="${id}" aria-controls="matrix-${id}" aria-selected="${primary}" tabindex="${primary ? 0 : -1}">${title}</button>`
  );
  const panels = schemes.map(({ id, title, primary, plan, finding }) =>
    `<p id="matrix-${id}" data-matrix-result="${id}"${primary ? '' : ' hidden'}><strong>${title}</strong>${language === 'en-US' ? ' (' : staticText('（', language)}${featureCodes(plan, language)}${staticText('）', language)} · ${scopedDecisions(language, finding)}</p>`
  );
  const controls = tabs.length > 1
    ? staticText('<div class="report-scheme-tabs" role="tablist" aria-label="评价方案">', language) + tabs.join('') + '</div>'
    : '';
  return '<div class="report-matrix-scopes">' + controls + panels.join('') + '</div>';
}
export function comparison(data, template = reportTemplate(data.language)) {
  const language = data.language;
  const labels = labelsFor(language);
  const { plan, documents } = data;
  const schemes = plan.solutions.map((scheme, i) => {
    const primary = isPrimary(data, scheme);
    return {
      id: 'solution-' + (i + 1), primary, plan: scheme, finding: data.solutions[i],
      title: (primary ? labels.primary_scheme : labels.variant_solution) + ' · ' + esc(scheme.name),
    };
  });
  const mixed = documents.some(doc => doc.scope);
  const headings = (docs) =>
    docs
      .map(
        (doc) =>
          '<th scope="col" data-publication-number="' +
          esc(doc.publication) +
          '">' +
          sourceLink({ label: !doc.scope && mixed
            ? 'D' + (documents.indexOf(doc) + 1) + ' · ' + doc.publication : doc.publication, href: '#' + doc.anchor }) +
          (mixed ? '<p class="report-doc-title" title="' + esc(doc.title) + '">' : '<p>') + esc(doc.title) + '</p>' +
          (doc.origin ? '<small title="' + esc(doc.origin) + '">' + esc(doc.origin) + '</small>' : '') +
          '<small>' + esc(doc.date) + '</small>' +
          applicantLine(doc) +
          (doc.scope ? '<small>' + esc(doc.scope) + '</small>' : '') + '</th>',
      )
      .join('');
  const rows = (docs, print) =>
    plan.features
      .map((feature, i) => {
        const n = i + 1;
        const members = schemes.filter(s => s.plan.feature_numbers.includes(n));
        const ids = members.map(s => s.id).join(' ');
        const outside = members.some(s => s.primary) ? '' : ' class="report-out-of-scheme"';
        const attributes = print ? '' : ` id="comparison-f${n}" data-feature-number="${n}" data-scheme-ids="${ids}"${outside}`;
        const scope = schemes.length > 1
          ? '<small class="report-feature-scopes">' + (members.map(s => s.title).join('<br>') || staticText('未纳入评价方案', language)) + '</small>'
          : '';
        const cells = docs.map(doc => {
          if (doc.features[i]?.fact.feature !== feature)
            throw new Error(doc.publication + ' has a different feature order from the final plan');
          return comparisonCell(language, doc, i, print);
        });
        const code = sourceLink({ label: 'F' + n, href: '#overview-feature-' + n });
        return `<tr${attributes}><th scope="row">${code}<p>${esc(feature)}</p>${scope}</th>${cells.join('')}</tr>`;
      })
      .join('');
  const printed = [];
  for (let i = 0; i < documents.length; i += 2) {
    const group = documents.slice(i, i + 2);
    printed.push(
      staticText('<div class="report-print-group"><h3>特征 × 文献对比表 · ', language) +
        group.map((d) => esc(d.publication)).join(' / ') +
        staticText('</h3><table><thead><tr><th>技术特征</th>', language) +
        headings(group) +
        '</tr></thead><tbody>' +
        rows(group, true) +
        '</tbody></table></div>',
    );
  }
  const libraries = documents
    .map((doc) => {
      const refs = new Map();
      const features = doc.features.map((f, i) => {
        for (const ref of [...f.refs, ...(f.review?.originalRefs || [])]) refs.set(ref.id, { ref, featureNumber: i + 1 });
        return { ...f, sources: f.refs.map((r) => ({ href: '#' + r.id, label: r.label })) };
      });
      return (
        detailDocument(language, doc) +
        patentReader({ ...doc, features }, doc.scope ? {
          ...readerLabels(language), original: staticText('核读原文', language), website: staticText('打开原始来源', language),
        } : readerLabels(language)) +
        [...refs.values()].map(({ ref, featureNumber }) => evidenceCard(language, ref, doc, featureNumber)).join('')
      );
    })
    .join('');
  const reviews = documents.flatMap((doc) =>
    doc.features.flatMap((f, i) =>
      f.review
        ? [
            part(language, 'review-item', {
              title: esc(doc.publication) + applicantLine(doc),
              review_state: esc(reviewLabel(language, f.review)),
              feature: esc(f.title),
              reason: esc(f.review.reason || f.summary),
              source_links: sourceLink({
                label: staticText('复核理由与依据', language),
                href: '#' + doc.anchor.slice(7) + '-f' + (i + 1),
              }),
            }),
          ]
        : [],
    ),
  );
  const reviewSection = reviews.length
    ? staticText('<section class="report-comparison-block"><header class="report-comparison-label"><h3>关键复核记录</h3></header><div>', language) +
      reviews.join('') +
      '</div></section>'
    : '';
  const guide = template.slice(
    template.indexOf('<div class="report-comparison-legend"'),
    template.indexOf('<!-- 填写：05 按文献'),
  );
  return chapter(
    language,
    'comparison',
    guide +
      '<div class="report-unified-matrix report-atomic-matrix" data-unified-matrix style="--report-matrix-min-width:' +
      (260 + documents.length * 230) +
      'px">' + matrixScopes(language, schemes) + staticText('<div class="report-relation-map-heading"><h4>特征 × 文献对比表</h4><span>', language) +
      plan.features.length +
      ' × ' +
      documents.length +
      staticText('</span></div><div class="report-table-wrap report-relation-map"><table><thead><tr><th>技术特征</th>', language) +
      headings(documents) +
      '</tr></thead><tbody>' +
      rows(documents, false) +
      '</tbody></table></div></div><div class="report-print-matrix">' +
      printed.join('') +
      '</div>' +
      reviewSection +
      '<div class="report-comparison-depot" hidden>' +
      libraries +
      '</div>',
  );
}

const limited = status => ['provisional_support', 'inconclusive'].includes(status);
const risk = {
  provisional_support: 'unknown',
  inconclusive: 'unknown',
  supported: 'low',
  not_supported: 'high',
  risk_identified: 'attention',
  pending: 'pending',
  not_assessed: 'not_assessed',
};
function decision(language, kind, status) {
  const labels = labelsFor(language);
  const label = ['pending', 'not_assessed'].includes(status) ? labels[status] : labels[kind + '_' + status];
  if (!Object.hasOwn(risk, status) || !label) throw new Error('Unknown ' + kind + ' decision: ' + status);
  return {
    label,
    tone: { supported: 'satisfied', not_supported: 'different' }[status] || 'neutral',
    risk: risk[status],
  };
}
function scopedDecisions(language, solution) {
  const labels = labelsFor(language);
  return ['novelty', 'inventiveness'].map(kind => {
    const status = solution[kind].status;
    const { label } = decision(language, kind, status);
    return ['pending', 'not_assessed'].includes(status) ? labels[kind] + (language === 'en-US' ? ' ' : '') + label : label;
  }).join(staticText('，', language));
}
function coverFacts(data) {
  const language = data.language;
  const labels = labelsFor(language);
  const { solutions, plan } = data;
  const primaryIndex = plan.solutions.findIndex((s) => isPrimary(data, s));
  const scheme = plan.solutions[primaryIndex], primary = solutions[primaryIndex];
  const nv = decision(language, 'novelty', primary.novelty.status);
  const iv = decision(language, 'inventiveness', primary.inventiveness.status);
  const overall = [nv.risk, iv.risk].includes('high') ? 'high' :
    [nv.risk, iv.risk].includes('unknown') ? 'unknown' : iv.risk;
  const overallLabel = overall === 'unknown' ? labels.pending : labels[overall];
  if (!overallLabel) throw new Error('Missing overall risk label for ' + overall);
  const fields = {
    报告标题: data.title,
    主结论样式: { low: 'positive', high: 'negative', attention: 'neutral', unknown: 'neutral' }[overall],
    建议: primary.advice.lead,
    主方案序号: primaryIndex + 1,
    综合风险: overallLabel,
    综合风险状态: overall,
  };
  for (const [key, verdict] of [['新颖性', nv], ['创造性', iv]]) {
    fields[key + '风险'] = ['attention', 'unknown'].includes(verdict.risk) ? verdict.label : labels[verdict.risk];
    fields[key + '风险状态'] = verdict.risk;
  }
  return { fields, primaryIndex, scheme, primary, nv, iv };
}
function cover(template, data) {
  const { language, plan } = data;
  const labels = labelsFor(language);
  const { fields, primaryIndex, scheme, primary, nv, iv } = coverFacts(data);
  const row = {
    name: esc(primary.name),
    role: labels.primary_scheme,
    primary: 'data-primary',
    points: '<ul class="report-scheme-points">' +
      scheme.feature_numbers.map((n) =>
        '<li><a class="report-point" href="#comparison-f' + n + '">' +
        esc(featureTitle(plan, n - 1)) + '</a></li>',
      ).join('') + '</ul>',
  };
  for (const [kind, verdict] of [
    ['novelty', nv], ['inventiveness', iv],
  ]) {
    Object.assign(row, {
      [kind + '_status']: primary[kind].status,
      [kind + '_anchor']: kind + '-solution-' + (primaryIndex + 1),
      [kind + '_tone']: verdict.tone,
      [kind + '_label']: verdict.label,
      [kind + '_gist']: esc(primary[kind].summary || ''),
    });
  }
  const begin = template.indexOf('<section class="report-cover report-editorial-cover"');
  const section = template.slice(begin, template.indexOf('<section class="report-section', begin));
  const localFields = typeof language === 'object' ? fields : Object.fromEntries(Object.entries(fields).map(([key, value]) => [staticText(key, language), value]));
  const populated = section
    .replace(/<tr data-primary[^]*?<\/tr>/, () => '<PRIMARY_ROW>')
    .replace(/〔([^〕]+)〕/g, (_, k) => {
      if (!Object.hasOwn(localFields, k)) throw new Error('Missing cover slot ' + k);
      const value = localFields[k];
      return Array.isArray(value) ? value.map(esc).join('<br>') : esc(value);
    });
  return populated.replace('<PRIMARY_ROW>', () => part(language, 'cover-solution-row', row));
}
function assessment(language, kind, s, j, body) {
  const a = s[kind],
    verdict = decision(language, kind, a.status);
  return part(language, 'assessment', {
    anchor: kind + '-solution-' + (j + 1),
    solution_key: 'solution-' + (j + 1),
    kind,
    solution: esc(s.name),
    verdict_attributes: kind === 'novelty'
      ? ' data-solution="' + esc(s.name) + '" data-novelty="' + esc(s.novelty.status) +
        '" data-inventiveness="' + esc(s.inventiveness.status) + '"'
      : '',
    hidden: '',
    name: esc(limited(a.status) ? verdict.label : a.headline || verdict.label),
    finding:
      '<span class="report-state ' +
      verdict.tone +
      '">' +
      esc(verdict.label) +
      '</span>' +
      paragraphs(a.summary),
    reason: paragraphs(a.reason) + (limited(a.status)
      ? '<div data-evidence-limit>' + paragraphs(a.limitation) + paragraphs(a.impact) + '</div>' : ''),
    details: body,
  });
}
export function novelty({ language, solutions, documents }) {
  return chapter(
    language,
    'novelty',
    solutions
      .map((s, j) => {
        const rows = s.novelty.documents
          .map((row) => {
            const doc = documents.find((d) => d.publication === row.publication);
            if (!doc) throw new Error('Unknown document in assessment ' + row.publication);
            return part(language, 'novelty-document', {
              status: esc(row.status),
              index: 'D' + (documents.indexOf(doc) + 1),
              title: esc(doc.title),
              publication: sourceLink({ label: doc.publication, href: '#' + doc.anchor }),
              date: esc(doc.date),
              applicants: applicantLine(doc),
              known: paragraphs(row.known),
              difference: paragraphs(row.difference),
              sources: noveltyLinks(language, row.references, doc),
            });
          })
          .join('');
        return assessment(
          language,
          'novelty',
          s,
          j,
          staticText('<div class="report-analysis-ledger"><div class="report-analysis-columns"><span>在先文献</span><span>文献已经公开</span><span>与本方案的关键区别</span></div>', language) +
            rows +
            '</div>',
        );
      })
      .join(''),
  );
}

export function inventiveness({ language, solutions }) {
  return chapter(
    language,
    'inventiveness',
    solutions
      .map((s, j) => {
        const routes = (s.inventiveness.routes || [])
          .map((route) => {
            const start =
              staticText('<div class="report-analysis-path-start"><small>最接近的现有技术</small><h4>', language) +
              sourceLink(route.origin) +
              '</h4>' +
              paragraphs(route.starting) +
              '</div>';
            const reasons = route.reasoning
              .map(
                (item) =>
                  '<div class="report-analysis-reason-row"><div><h4>' +
                  esc(item.title) +
                  '</h4></div><div>' +
                  paragraphs(item.text) +
                  links(item.sources || []) +
                  '</div></div>',
              )
              .join('');
            return (
              '<section class="report-analysis-route"><div class="report-analysis-section-label"><h4>' +
              esc(route.title) +
              '</h4></div>' +
              start +
              routeSteps(route.steps || []) +
              '<div class="report-analysis-reasoning">' +
              reasons +
              '</div></section>'
            );
          })
          .join('');
        return assessment(language, 'inventiveness', s, j, routes);
      })
      .join(''),
  );
}

export function recommendations({ language, solutions }) {
  const sections = solutions.map((s, i) => {
    const items = s.advice.items
      .map(
        (item) =>
          '<div class="report-advice-material"><strong>' +
          esc(item.title) +
          '</strong><div class="report-advice-copy">' +
          paragraphs(item.text) +
          links(item.sources || []) +
          '</div></div>',
      )
      .join('');
    return part(language, 'advice-scheme', {
      anchor: 'recommendations-solution-' + (i + 1),
      index: String(i + 1).padStart(2, '0'),
      name: esc(s.name),
      lead: paragraphs(s.advice.lead),
      items,
    });
  });
  return chapter(language, 'recommendations', '<div class="report-advice">' + sections.join('') + '</div>');
}

export function appendices({ language, search, documents, scope, notice }) {
  const rows = [],
    details = [];
  for (const [i, r] of search.records.entries()) {
    const id = 'appendix-query-' + (i + 1),
      n = 'S' + String(i + 1).padStart(2, '0');
    rows.push(
      part(language, 'search-row', {
        state: esc(r.state),
        number: n,
        method: esc(r.method),
        purpose: esc(r.purpose),
        query: esc(r.query),
        detail_link: sourceLink({ label: staticText('查看完整检索记录', language), href: '#' + id }),
        result: paragraphs(r.result),
      }),
    );
    details.push(
      '<article id="' +
        id +
        '" data-appendix-record><h3>' +
        n +
        ' · ' +
        esc(r.purpose || r.method) +
        '</h3>' +
        paragraphs(r.result) +
        '<pre>' +
        esc(r.query) +
        '</pre>' +
        paragraphs(r.detail) +
        '</article>',
    );
  }
  const stats = [
    [rows.length, staticText('检索记录', language)],
    [search.returned, staticText('累计返回条目', language)],
    [search.unique_publications, staticText('去重候选', language)],
    [documents.length, staticText('正式对照文献', language)],
  ];
  const strategy =
    '<div class="appendix-statistics">' +
    stats
      .map(([n, label]) => '<div><strong>' + esc(n ?? staticText('待核对', language)) + '</strong><span>' + label + '</span></div>')
      .join('') +
    '</div>' +
    paragraphs(scope) +
    rows.join('');
  const listing = documents
    .map((doc, i) => {
      const id = 'appendix-material-d' + (i + 1);
      details.push(
        '<article data-appendix-record id="' +
          id +
          '"><h3>' +
          esc(doc.publication) +
          staticText(' · 核读记录</h3>', language) +
          applicantLine(doc) +
          paragraphs([doc.relevance, doc.coverage]) +
          sourceLink({ label: staticText(doc.scope ? '查看核读原文' : '查看同版全文', language), href: '#' + doc.anchor }) +
          '</article>',
      );
      return part(language, 'document-row', {
        state: esc(doc.comparisonState || 'complete'),
        number: 'D' + (i + 1),
        title: esc(doc.title),
        publication: sourceLink({ label: doc.publication, href: '#' + doc.anchor }),
        date: esc(doc.date),
        applicants: doc.applicantText ? '<p class="appendix-date report-applicants">' + esc(doc.applicantText) + '</p>' : '',
        relevance: paragraphs(doc.relevance),
        coverage: paragraphs(doc.coverage),
        detail_link: sourceLink({ label: staticText('查看核对记录', language), href: '#' + id }),
      });
    })
    .join('');
  const supplement = (search.supplement || [])
    .map((s) => '<li>' + esc(s.reason) + ' ' + links(s.sources || []) + '</li>')
    .join('');
  return (
    '<div id="search" data-report-part="search">' +
    chapter(language, 'search-strategy', strategy) +
    chapter(
      language,
      'search-results',
      listing +
        (supplement ? staticText('<h3>补读文献</h3><ul>', language) + supplement + '</ul>' : '') +
        staticText('<h3>评价范围</h3>', language) +
        paragraphs(scope) +
        (notice === scope ? '' : paragraphs(notice)) +
        links(search.boundaryLinks || []),
    ) +
    '<div class="report-comparison-depot" hidden>' +
    details.join('') +
    '</div></div>'
  );
}

function reportTemplate(language) {
  // 各语言从同一份结构原件出稿。只翻译空模板，避免改写引文、样式和脚本。
  const template = read('./report-template.html');
  if (!language || language === 'zh-CN') return template;
  const localized = localizedTemplate(template, language);
  if (typeof language !== 'object') return localized;
  const payload = JSON.stringify(language.words).replaceAll('<', '\\u003c');
  return localized.replace('</head>', () => '<script type="application/json" id="report-locale">' + payload + '</script></head>');
}

// 同一文献的全文、对照格和引文入口只算一个来源。
function documentKey(href, documents) {
  if (typeof href !== 'string') return;
  if (/^https?:\/\//i.test(href)) {
    const exact = documents.find(doc => doc.url === href);
    if (exact) return exact.publication;
    const url = href.split('#')[0];
    return documents.find(doc => doc.url?.split('#')[0] === url)?.publication ?? url;
  }
  return documents.find((doc, i) => href === '#' + doc.anchor ||
    doc.features.some((feature, j) => href === '#comparison-d' + (i + 1) + '-f' + (j + 1) ||
      feature.refs.some(ref => href === '#' + ref.id)))?.publication;
}

function hasCombinationBasis(route, documents) {
  const origin = documentKey(route.origin?.href, documents);
  if (!origin || !route.reasoning?.some(item => item.text?.trim())) return false;
  const evidence = [...(route.steps || []), ...route.reasoning];
  return evidence.some(item => item.sources?.some(source => {
    const other = documentKey(source.href, documents);
    return other && other !== origin;
  }));
}

function checkFinding(solution, primary, documents, scheme) {
  const { novelty, inventiveness, name } = solution;
  const unfinished = [novelty.status, inventiveness.status].some(status => ['pending', 'not_assessed'].includes(status));
  const pendingDocument = novelty.status === 'supported' && novelty.documents.some(row => row.status === 'doc_pending');
  const unresolved = inventiveness.routes?.some(route => route.status === 'unresolved');
  for (const finding of [novelty, inventiveness]) {
    if (!limited(finding.status)) continue;
    if (![finding.summary, finding.reason, finding.limitation, finding.impact].every(
      value => typeof value === 'string' && value.trim()))
      throw new Error(name + ' — explain the finding, evidence, gaps and impact of a provisional or inconclusive assessment.');
  }
  // 只核对本方案的必要特征。某篇已有明确区别时，其余未决格不阻止排除该篇。
  for (const row of novelty.documents) {
    const doc = documents.find(d => d.publication === row.publication);
    if (!doc || !['doc_not_defeating', 'doc_defeating', 'direct_substitution'].includes(row.status)) continue;
    const facts = scheme.feature_numbers.map(n => doc.features[n - 1]?.fact.judgment);
    if (doc.limitedText && row.status === 'doc_not_defeating' && facts.includes('not_mentioned') &&
        !facts.includes('not_disclosed'))
      throw Error(name + ' — an omission in an abstract or excerpt alone cannot establish a difference from the full document.');
    if (facts.some(value => value == null) && !(row.status === 'doc_not_defeating' &&
        facts.some(value => ['not_disclosed', 'not_mentioned'].includes(value))))
      throw new Error(name + ' — mark the document doc_pending while decisive issues remain unresolved.');
  }
  if (limited(novelty.status)) {
    if (!limited(inventiveness.status))
      throw new Error(name + ' — leave inventive step open while a decisive novelty gap remains.');
    if (novelty.documents.some(row => ['doc_defeating', 'direct_substitution'].includes(row.status)))
      throw new Error(name + ' — retain the negative finding established by the complete counterexample despite other unresolved issues.');
    if (novelty.status === 'provisional_support' &&
        !novelty.documents.some(row => row.status === 'doc_not_defeating' && (Array.isArray(row.difference) ? row.difference : [row.difference])
          .some(text => typeof text === 'string' && text.trim())))
      throw new Error(name + ' — provisional support requires a verified material difference.');
  }
  if (primary && (unfinished || pendingDocument || (unresolved && !limited(inventiveness.status)))) {
    throw new Error(name + ' — finalize the primary scheme. Check the evidence and unresolved issues under CON-6 and state a qualified finding after follow-up.');
  }
  if (primary && novelty.status === 'not_supported' && inventiveness.status !== 'not_supported')
    throw new Error(name + ' — set inventive step to not_supported when novelty is not supported.');
  if (inventiveness.status !== 'risk_identified') return;
  if (novelty.status !== 'supported' || !inventiveness.summary?.trim() ||
      !inventiveness.routes?.some(route => hasCombinationBasis(route, documents)))
    throw new Error(name + ' — inventive-step risk needs a verified novelty finding, a summary, sources for the combination and a rationale.');
}

const analysisFields = new Set([
  'summary', 'reason', 'limitation', 'impact', 'known', 'difference', 'headline', 'starting', 'body', 'text', 'title', 'label',
  'lead', 'problem', 'purpose', 'result', 'detail',
]);

function localizedAnalysis(value, language, field) {
  if (Array.isArray(value)) return value.map(item => localizedAnalysis(item, language, field));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localizedAnalysis(item, language, key)]));
  }
  return analysisFields.has(field) ? evidenceProse(value, language) : value;
}

// 兼容旧底稿的纯文本补读记录。缺少检索目的时保留原查询，不能据此隐藏语义输入。
function displaySearch(search, language) {
  const records = search.records.map(record => ({
    ...record,
    method: record.method ?? '',
    purpose: record.purpose?.trim() ?? '',
  }));
  const entries = search.supplement ?? [];
  const supplement = (Array.isArray(entries) ? entries : [entries])
    .map(entry => typeof entry === 'string' ? { reason: entry } : { ...entry, reason: entry?.reason ?? '' })
    .filter(entry => String(entry.reason).trim() || entry.sources?.length);
  return localizedAnalysis({ ...search, records, supplement }, language);
}

// 只检查展示副本的特征和理由。原始证据、引句、标识和申请人仍按回执保留。
function checkEnglishComparison(data) {
  const gaps = [];
  function check(value, field) {
    if (typeof value !== 'string') return;
    const prose = value.replace(/“[^”]*”|"[^"]*"|「[^」]*」|『[^』]*』/gu, '');
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]{2,}/u.test(prose))
      gaps.push(field);
  }
  data.plan.features.forEach((feature, i) => {
    check(feature, 'plan.feature_texts F' + (i + 1));
    check(data.plan.feature_labels?.[i], 'plan.feature_labels F' + (i + 1));
  });
  for (const doc of data.documents) {
    doc.features.forEach(({ fact, review, summary }, i) => {
      const cell = doc.publication + ' F' + (i + 1);
      check(summary, cell + ' notes.text');
      check(fact.reason, cell + ' reasonTranslations.reason');
      check(review?.reason, cell + ' reasonTranslations.reviewReason');
    });
  }
  if (gaps.length) throw Error('Provide English display text for: ' + gaps.join(', '));
}

/** 从同一份已保存的记录生成两种格式共用的展示数据。 */
export function prepareDisplay(input) {
  verifyReport(input);
  const data = { ...input, language: reportLanguage(input.language, input.locale) };
  if (input.materials) {
    data.documents = input.materials.map((source, i) => {
      const copy = input.documentAnalysis[source.publication_number];
      if (!copy) throw new Error('Missing report input for document ' + source.publication_number);
      if ((input.ccByPublication && !copy.summaryByFeature) || (copy.summaries && copy.summaryByFeature))
        throw new Error(source.publication_number + ' requires feature-specific summaries in new drafts');
      return { ...indexedDocument(data.plan, source, copy.summaryByFeature ?? copy.summaries, i + 1, data.language, data.printedFigures, copy.reasonTranslations), relevance: evidenceProse(copy.relevance, data.language) };
    });
  } else if (input.documents) {
    data.documents = input.documents.map(doc => reportDocument(doc, data.language, data.printedFigures, input.documentAnalysis?.[doc.publication]?.reasonTranslations));
  }
  // HTML、阅读器和 Word 共用展示副本，保留材料及原始回执的标题。
  if (data.documents) {
    data.documents = data.documents.map(doc => {
      if (doc.scope) return doc;
      const translation = input.documentAnalysis?.[doc.publication]?.titleTranslation;
      return { ...doc, title: patentTitle(doc.publication, doc.title, data.language, translation, !!input.ccByPublication) };
    });
  }
  // Resolve source keys before substituting translated text in the display copy.
  if (data.plan?.feature_texts) {
    const original = data.plan.features;
    const texts = data.plan.feature_texts;
    if (!Array.isArray(texts) || texts.length !== original.length || texts.some(t => typeof t !== 'string' || !t.trim()))
      throw new Error('Expected one translated feature text per original feature');
    const display = new Map(original.map((feature, i) => [feature, texts[i]]));
    if (new Set(texts).size !== texts.length) throw new Error('Translated feature texts must distinguish the features');
    const displayTitle = (title, i) => !title || title === original[i] ? texts[i] : title;
    data.plan = { ...data.plan, features: texts,
      feature_labels: data.plan.feature_labels?.map(displayTitle),
      feature_evidence: data.plan.feature_evidence?.map(e => ({ ...e, feature: display.get(e.feature) ?? e.feature })) };
    data.documents = data.documents.map(doc => ({ ...doc, features: doc.features.map((f, i) => {
      if (f.fact.feature !== original[i]) throw new Error(doc.publication + ': feature order differs from the source');
      return { ...f, title: displayTitle(f.title, i), fact: { ...f.fact, feature: texts[i] } };
    }) }));
  }
  if (data.schema !== 'novelty.report-data.v1') throw new Error('Expected novelty.report-data.v1');
  if (
    !data.solutions.length ||
    data.solutions.length !== data.plan.solutions.length ||
    !Array.isArray(data.documents)
  ) {
    throw new Error('Missing scheme or comparison documents');
  }
  if (data.language === 'en-US') checkEnglishComparison(data);
  if (!data.documents.length && (!data.search?.records?.length ||
      data.solutions.some(s => s.novelty.status !== 'inconclusive' || s.inventiveness.status !== 'inconclusive' ||
        s.inventiveness.routes?.length)))
    throw new Error('With no comparison documents, retain the search history and mark both findings as inconclusive.');
  if (data.plan.solutions.filter((s) => isPrimary(data, s)).length !== 1) throw new Error('Specify one primary scheme');
  if (data.solutions.some((solution, i) => solution.name !== data.plan.solutions[i].name))
    throw new Error('Scheme order or name differs from the final plan');
  if (new Set(data.documents.map((d) => d.publication)).size !== data.documents.length)
    throw new Error('Duplicate document');
  for (const scheme of data.plan.solutions) {
    if (
      !scheme.feature_numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= data.plan.features.length)
    ) {
      throw new Error('Unknown feature in scheme ' + scheme.name);
    }
  }
  // 仅在写作字段中解释定位词，保留原始正文、引文和标识。
  data.solutions = localizedAnalysis(data.solutions, data.language);
  // 先按原始文献键绑定摘要和事实，再让两种格式共用 D 编号，不向客户暴露内部 ID。
  if (input.materials) {
    const names = new Map(input.materials.map((m, i) => [m.publication_number, data.documents[i].publication]));
    for (const solution of data.solutions)
      for (const row of solution.novelty.documents)
        row.publication = names.get(row.publication) ?? row.publication;
  }
  const allPublications = new Set(data.documents.map((doc) => doc.publication));
  for (const [i, solution] of data.solutions.entries()) {
    checkFinding(solution, isPrimary(data, data.plan.solutions[i]), data.documents, data.plan.solutions[i]);
    // 防止两特征案例把 02 的两列整体当成 05 的两行。单格内容仍须按原文核读。
    for (const row of solution.novelty.documents) {
      const features = data.documents.find(d => d.publication === row.publication)?.features;
      if (features?.length === 2 && [row.known, row.difference].every((text, n) =>
          typeof text === 'string' && text.trim() === features[n].summary.trim()))
        throw new Error(row.publication + ' needs a separate summary for each feature. Use the document-level findings only for the overall assessment.');
    }
    const decisions = solution.novelty.documents.map((row) => row.publication);
    if (
      decisions.length !== allPublications.size ||
      new Set(decisions).size !== decisions.length ||
      decisions.some((pn) => !allPublications.has(pn))
    )
      throw new Error('Document assessment does not match the selected publication for ' + solution.name);
  }
  for (const [i, doc] of data.documents.entries()) {
    if (doc.anchor !== 'patent-comparison-d' + (i + 1) || doc.features.length !== data.plan.features.length)
      throw new Error('Document identifier or feature count mismatch for ' + doc.publication);
  }
  data.search = displaySearch(data.search, data.language);
  data.overview = localizedAnalysis(data.overview, data.language);
  data.scope = evidenceProse(data.scope, data.language);
  data.notice = evidenceProse(data.notice, data.language);
  return data;
}

export function renderReport(input) {
  return renderHtml(prepareDisplay(input));
}

function renderHtml(data, title = data.title) {
  const template = reportTemplate(data.language);
  const body = [
    cover(template, data),
    overview(data),
    novelty(data),
    inventiveness(data),
    recommendations(data),
    comparison(data, template),
    appendices(data),
  ].join('\n');
  const images = data.images || {};
  for (const [digest, url] of Object.entries(images)) {
    const match = /^data:image\/(?:png|jpeg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/.exec(url);
    if (!match || createHash('sha256').update(Buffer.from(match[1], 'base64')).digest('hex') !== digest)
      throw new Error('Original figure differs from its hash ' + digest);
  }
  for (const img of body.matchAll(/data-report-image="([^"]+)"/g)) {
    if (!Object.hasOwn(images, img[1])) throw new Error('Missing cited original figure ' + img[1]);
  }
  const html = template
    .replace(typeof data.language === 'object' ? '<title>〔报告标题〕</title>' : staticText('<title>〔报告标题〕</title>', data.language), () => '<title>' + esc(title) + '</title>')
    .replace(
      /(<main class="novelty-report"[^>]*>)[^]*?(<\/main>)/,
      (_, start, end) => start + '\n' + body + '\n' + end,
    )
    .replace(
      'id="report-image-assets">{}',
      () => 'id="report-image-assets">' + JSON.stringify(images).replaceAll('<', '\\u003c'),
    );
  // 保留纯 Node 的 HTML 导出能力。校验正文确实写入，阅读器脚本能通过内嵌 CSP。
  const script = html.match(/<script>([^]*?)<\/script>/)?.[1];
  const style = html.match(/<style>([^]*?)<\/style>/)?.[1];
  if (!script || !style || !html.includes(body) || !html.includes('id="report-image-assets">') ||
      !html.includes("script-src 'sha256-" + createHash('sha256').update(script).digest('base64') + "'") ||
      !html.includes('name="novelty-style-sha256" content="' + createHash('sha256').update(style).digest('hex') + '"'))
    throw new Error('Incomplete report template, inline styles or reader script. Restore this Skill version and retry.');
  return html;
}

// 在同一文件系统的私有目录回读成品，检查通过才移动到交付路径并打印文件名。
function publishEdition(input, file, output, html) {
  const checker = fileURLToPath(new URL('./check-report.py', import.meta.url));
  const result = spawnSync('python3', ['-I', '-S', checker, resolve(input), file], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.error?.code === 'ENOENT' && html !== undefined) {
    if (readFileSync(file, 'utf8') !== html) throw new Error('Saved HTML differs from the final version');
    console.error('python3 is unavailable. HTML content and template were checked. The independent structure check was skipped.');
  } else if (result.error || result.status !== 0) {
    // 仅透传检查器的结构问题，不回显底稿、路径或 Python 异常。
    const issues = result.stderr?.split('\n').filter(line => /^\.(?:html|docx) /.test(line));
    throw new Error(issues?.join('\n') || 'Report structure check failed. Verify the Skill version and runtime.');
  }
  renameSync(file, output);
  console.log(output);
}

if (process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const [, , input, output, ...args] = process.argv;
  if (input === '--locale' && output) {
    process.stdout.write(JSON.stringify(localeDraft(output), null, 2) + '\n');
    process.exit(0);
  }
  const mode = args.at(-1)?.startsWith('--') ? args.pop() : '--both';
  if (!input || !output || args.length > 1 || !['--both', '--html-only', '--word-only'].includes(mode))
    throw new Error('Usage: node report-author.mjs report-data.json report.html [report-locale.json] [--html-only|--word-only]');
  if (!/\.html?$/i.test(output) || [input, ...args].some(f => resolve(f) === resolve(output)))
    throw new Error('Provide a separate HTML output path');
  const inputData = JSON.parse(readFileSync(input, 'utf8'));
  if (args.length) inputData.locale = JSON.parse(readFileSync(args[0], 'utf8'));
  const data = prepareDisplay(await prepareReportImages(inputData, dirname(resolve(input))));
  // 两版共用原图校验和逐格引用，单独导出 Word 也不能跳过校验。
  const names = editionNames(data);
  const html = renderHtml(data, mode === '--both' ? data.title + ' · ' + names.html : data.title);
  const directory = dirname(output);
  const temporary = mkdtempSync(join(directory, '.novelty-report-'));
  try {
    if (mode !== '--word-only') {
      const file = join(temporary, 'report.html');
      writeFileSync(file, html);
      publishEdition(input, file, output, html);
    }
    if (mode !== '--html-only') {
      const file = join(temporary, 'report.docx');
      // 用户可能已在 Word 中修改旧稿，重复导出时保留已有文件。
      let path = join(directory, names.word);
      for (let n = 2; existsSync(path); n++)
        path = join(directory, names.word.slice(0, -5) + ' (' + n + ').docx');
      if ([input, ...args].some(f => resolve(f) === resolve(path))) throw Error('Input and output paths must differ');
      writeWord(file, data, {
        cover: coverFacts(data), sections, decision, scopedDecisions, disclosureExcerpt, limited,
        reviewLabel, completedReviews, readerLabels, featureTitle, cellFigures,
      });
      publishEdition(input, file, path);
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
