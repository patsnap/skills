// Author-time only. Static HTML, using the fragments shipped with the Skill.
import { existsSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { URL, pathToFileURL } from 'node:url';
import { cardLabels, disclosureBadge, patentReader, routeSteps } from './report-cards.mjs';
import { staticText, labelsFor, localizedTemplate, localeDraft, reportLanguage } from './report-language.mjs';
import { reportDocument } from './report-source.mjs';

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
const parts = new Map(
  Array.from(read('./report-parts.html').matchAll(/<template id="([\w-]+)">([\s\S]*?)<\/template>/g),
    ([, name, markup]) => [name, markup.trim()]),
);
function part(language, name, fields) {
  const chunks = parts.get(name).split(/(\$\{\w+\}|\$\w+)/g);
  return chunks.map((chunk, index) => {
    if (index % 2 === 0) return staticText(chunk, language);
    const key = chunk.replace(/[$\{\}]/g, '');
    if (!Object.hasOwn(fields, key)) throw new Error(name + ': missing ' + key);
    return fields[key];
  }).join('');
}
function sourceLink({ label, href }) {
  if (!/^(?:#[^\s#]+|https:\/\/[^\s]+)$/.test(href)) throw new Error('Invalid source link ' + href);
  return (
    '<a href="' +
    esc(href) +
    '"' +
    (href.startsWith('https:') ? ' data-report-website target="_blank" rel="noopener noreferrer"' : '') +
    '>' +
    esc(label) +
    '</a>'
  );
}
const links = (sources) => sources.map(sourceLink).join(' · ');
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
    throw new Error('方案引句与原文位置不符 ' + position.source_id);
  return {
    locator: label || staticText('方案原段', language),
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
      counts: plan.solutions.length + staticText(' 个评价方案 · ', language) + rows.length + staticText(' 项技术关系', language),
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
    staticText('">查看同版专利原文与附图</a></p>', language);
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
  if (review.method === 'agent') return staticText('Agent 核查', language) + ' · ' +
    staticText(({ upheld: '维持', overturned: '改判', material_insufficient: '材料不足', stale: '已失效' })[review.status], language);
  if (completedReviews.has(review.status)) return staticText(completedReviews.get(review.status), language);
  if (review.status === 'material_insufficient') return staticText('复核材料不足', language);
  if (review.status === 'stale') return staticText('复核记录已失效', language);
  return staticText('复核结果待核实', language);
}
function comparisonCell(language, doc, i, print) {
  const f = doc.features[i],
    badge = disclosureBadge(f.fact, doc.publication, i + 1, readerLabels(language));
  const id = doc.anchor.slice('patent-'.length) + '-f' + (i + 1);
  const figures = new Map();
  for (const ref of f.refs.filter((r) => r.sha256)) {
    const key = ref.sourceId || ref.id;
    if (!figures.has(key)) figures.set(key, { ref, labels: new Set() });
    figures.get(key).labels.add(ref.label);
  }
  const pics = [...figures.values()]
    .map(({ ref, labels }) => figureThumb({ ...ref, label: [...labels].join(staticText('、', language)) }))
    .join('');
  if (!f.summary?.trim()) throw new Error(doc.publication + ' F' + (i + 1) + ' 缺少格内短句');
  const status = esc(f.fact.judgment || 'material_gap');
  const missing = f.refs.filter((r) => r.missingReason);
  if (print)
    return '<td data-print-cell-state="' + status + '">' + badge + paragraphs(f.summary) + pics +
      missing.map((r) => paragraphs(r.label + staticText(' · 原图未嵌入：', language) + r.missingReason)).join('') + '</td>';
  const loc = f.refs.find((r) => !r.sha256 && !r.missingReason);
  const nearby = loc ? [loc, ...missing] : missing;
  return part(language, 'matrix-cell', {
    status,
    status_badge: badge,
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
        staticText('<details open class="evidence-details"><summary>原文与附图依据</summary>', language) +
        links(refs.map((r) => ({ label: r.label, href: '#' + r.id }))) +
        '</details></div></td></tr>'
      );
    })
    .join('');
  return part(language, 'comparison-document', {
    anchor: esc(detail),
    publication_number: esc(doc.publication),
    title: doc.url ? sourceLink({ label: doc.title, href: doc.url }) : esc(doc.title),
    date: esc(doc.date),
    reader_link: sourceLink({ label: staticText('查看专利原文与附图', language), href: '#' + doc.anchor }),
    coverage: '',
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
  const headings = (docs) =>
    docs
      .map(
        (doc) =>
          '<th scope="col" data-publication-number="' +
          esc(doc.publication) +
          '">' +
          sourceLink({ label: doc.publication, href: '#' + doc.anchor }) +
          '<p>' +
          esc(doc.title) +
          '</p><small>' +
          esc(doc.date) +
          '</small></th>',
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
            throw new Error(doc.publication + ' 特征顺序与定稿不一致');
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
        patentReader({ ...doc, features }, readerLabels(language)) +
        [...refs.values()].map(({ ref, featureNumber }) => evidenceCard(language, ref, doc, featureNumber)).join('')
      );
    })
    .join('');
  const reviews = documents.flatMap((doc) =>
    doc.features.flatMap((f, i) =>
      f.review
        ? [
            part(language, 'review-item', {
              title: esc(doc.publication),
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

const risk = { supported: 'low', not_supported: 'high', pending: 'pending', not_assessed: 'not_assessed' };
const riskTone = (level) => (level === 'low' || level === 'high' ? level : 'unknown');
function decision(language, kind, status) {
  const labels = labelsFor(language);
  if (!Object.hasOwn(risk, status)) throw new Error('Unknown ' + kind + ' decision: ' + status);
  return {
    label: labels[status === 'supported' || status === 'not_supported' ? kind + '_' + status : status],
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
function cover(template, data) {
  const language = data.language;
  const labels = labelsFor(language);
  const { solutions, plan } = data;
  const primaryIndex = plan.solutions.findIndex((s) => isPrimary(data, s));
  const scheme = plan.solutions[primaryIndex], primary = solutions[primaryIndex];
  const nv = decision(language, 'novelty', primary.novelty.status);
  const iv = decision(language, 'inventiveness', primary.inventiveness.status);
  const overall = [nv.risk, iv.risk].includes('high')
    ? 'high'
    : [nv.risk, iv.risk].every((r) => r === 'low')
      ? 'low'
      : 'pending';
  const fields = {
    报告标题: data.title,
    主结论样式: { low: 'positive', high: 'negative', pending: 'neutral' }[overall],
    建议: primary.advice.lead,
    主方案序号: primaryIndex + 1,
    综合风险: labels[overall],
    综合风险状态: riskTone(overall),
  };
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
  for (const [kind, key, verdict] of [
    ['novelty', '新颖性', nv], ['inventiveness', '创造性', iv],
  ]) {
    fields[key + '风险'] = labels[verdict.risk];
    fields[key + '风险状态'] = riskTone(verdict.risk);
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
  const end = populated.lastIndexOf('</section>');
  const context = paragraphs([data.partial && staticText('阶段性报告', language), data.headline, ...data.boundary, ...data.notice]);
  return (populated.slice(0, end) + context + populated.slice(end))
    .replace('<PRIMARY_ROW>', () => part(language, 'cover-solution-row', row));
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
    name: esc(a.headline || verdict.label),
    finding:
      '<span class="report-state ' +
      verdict.tone +
      '">' +
      esc(verdict.label) +
      '</span>' +
      paragraphs(a.summary),
    reason: paragraphs(a.reason),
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
            if (!doc) throw new Error('未知逐篇判定文献 ' + row.publication);
            const references = row.references
              .filter((reference) => reference.href !== doc.url)
              .map((reference) =>
                /^#comparison-d[1-9]\d*-f[1-9]\d*$/.test(reference.href)
                  ? { ...reference, label: staticText('查看逐项证据', language) }
                  : reference,
              );
            return part(language, 'novelty-document', {
              status: esc(row.status),
              index: 'D' + (documents.indexOf(doc) + 1),
              title: esc(doc.title),
              publication: sourceLink({ label: doc.publication, href: '#' + doc.anchor }),
              date: esc(doc.date),
              known: paragraphs(row.known),
              difference: paragraphs(row.difference),
              sources: links(references),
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
              routeSteps(route.steps) +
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
        esc(r.purpose) +
        '</h3>' +
        paragraphs(r.result) +
        '<pre>' +
        esc(r.query) +
        '</pre>' +
        paragraphs(r.detail) + '<pre>' + esc(JSON.stringify(r.inputs, null, 2)) +
        '</pre><pre>' + esc(JSON.stringify(r.receipt, null, 2)) + '</pre>' +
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
          paragraphs([doc.relevance, ...(doc.coverage || [])]) +
          sourceLink({ label: staticText('查看同版全文', language), href: '#' + doc.anchor }) +
          '</article>',
      );
      return part(language, 'document-row', {
        state: esc(doc.comparisonState || 'complete'),
        number: 'D' + (i + 1),
        title: esc(doc.title),
        publication: sourceLink({ label: doc.publication, href: '#' + doc.anchor }),
        date: esc([
          staticText('申请日', language) + ' ' + (doc.applicationDate || staticText('待核实', language)),
          staticText('公开日', language) + ' ' + (doc.date || staticText('待核实', language)),
        ].join(' · ')),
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
        (search.failedComparisons || []).map(item => '<article class="appendix-document-row" data-comparison-state="failed">' +
          '<h3>' + esc(item.identity) + '</h3>' + paragraphs(item.error) + '</article>').join('') +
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
  const template = localizedTemplate(read('./report-template.html'), language);
  if (typeof language !== 'object') return template;
  const payload = JSON.stringify(language.words).replaceAll('<', '\\u003c');
  return template.replace('</head>', () => '<script type="application/json" id="report-locale">' + payload + '</script></head>');
}

// Bind presentation to this Skill's validated receipts. The view owns only prose and layout.
function bindValidatedReport(view, validated) {
  if (validated.schema !== 'novelty.report.data.v1') throw new Error('Expected validated report data');
  const { report, feature_plan: plan, documents } = validated;
  const sameWords = value => (value || '').replace(/\s+/gu, '');
  const requireFact = (fact, receipt, label) => {
    if (!receipt || ['feature', 'judgment', 'disclosure_type', 'reason'].some(key =>
      (fact[key] ?? null) !== (receipt[key] ?? null))) throw new Error('Comparison differs from validated data: ' + label);
  };
  const verifyRefs = (refs, receipt, source) => {
    const entries = receipt.evidence || [];
    const imageHash = entry => source.images.find(image => image.label === entry.image_label)?.sha256;
    for (const ref of refs) {
      if (!entries.some(entry => (ref.quote && sameWords(ref.quote) === sameWords(entry.quote)) ||
        (ref.sha256 && ref.sha256 === imageHash(entry) && ref.label === entry.image_label)))
        throw new Error('Evidence has no matching saved source: ' + source.publication_number + ' ' + ref.label);
    }
    for (const entry of entries) {
      const hash = imageHash(entry);
      if (entry.quote && !refs.some(ref => sameWords(ref.quote) === sameWords(entry.quote)))
        throw new Error('Missing source quotation: ' + source.publication_number + ' ' + entry.location);
      if (entry.image_label && (!hash || !refs.some(ref => ref.sha256 === hash && ref.label === entry.image_label)))
        throw new Error('Missing source drawing: ' + source.publication_number + ' ' + entry.image_label);
    }
  };
  if (view.documents.length !== documents.length) throw new Error('Formal document count differs from validated data');
  view.documents.forEach((doc, i) => {
    const source = documents[i];
    if (doc.publication !== source.publication_number || doc.date !== source.publication_date)
      throw new Error('Document identity or date differs from validated data: ' + doc.publication);
    if (doc.features.length !== plan.features.length) throw new Error('Expected the full feature matrix');
    doc.applicationDate = source.application_date;
    doc.features.forEach((field, j) => {
      const feature = plan.features[j];
      const label = doc.publication + ' F' + (j + 1);
      const expected = source.comparisons.find(row => row.feature === feature);
      if (expected) {
        requireFact(field.fact, expected, label);
        verifyRefs(field.refs, expected, source);
      } else if (field.fact.feature !== feature || field.fact.judgment || field.refs.length) {
        throw new Error('Unavailable comparison must remain pending: ' + label);
      }
      const review = source.reviews[feature];
      if (review) {
        if (review.original) verifyRefs(field.review?.originalRefs || field.refs, review.original, source);
        field.review = {
          ...field.review, method: review.method, status: review.status,
          reason: [review.checked_scope, review.reason].filter(Boolean).join('\n'),
          original: review.original,
        };
      } else if (field.review) {
        throw new Error('Review has no saved record: ' + label);
      }
    });
    const text = doc.sections.flatMap(section => (section.rows || []).flatMap(row =>
      row.segments.map(piece => typeof piece === 'string' ? piece : piece.text))).join('');
    if (sameWords(text) !== sameWords(source.patent_text.replace(/【(?:ABST|CLMS|DESC)】/gu, '')))
      throw new Error('Reader text differs from compared material: ' + doc.publication);
  });
  const findings = new Map(report.findings.map(item => [item.solution, item]));
  const solutions = view.solutions.map(solution => {
    const original = findings.get(solution.name);
    if (!original) throw new Error('Unknown solution: ' + solution.name);
    for (const key of ['novelty', 'inventiveness']) {
      if (solution[key].status !== original[key].status)
        throw new Error('Finding differs from validated data: ' + solution.name + ' ' + key);
    }
    return {
      ...solution,
      novelty: { ...solution.novelty, reason: [original.novelty.reason, original.novelty.arrangement_reason].filter(Boolean) },
      inventiveness: { ...solution.inventiveness, reason: [original.inventiveness.reason, original.inventiveness.analysis?.overall_reason].filter(Boolean) },
    };
  });
  if (view.search.records.length !== validated.searches.length) throw new Error('Search record count differs from validated data');
  const records = view.search.records.map((row, i) => ({
    ...row,
    inputs: validated.searches[i].request,
    receipt: validated.searches[i].response,
  }));
  return {
    ...view, solutions, plan, title: validated.title, language: validated.language,
    headline: report.headline,
    primarySolution: report.primary_solution || plan.solutions[0].name,
    notice: [report.notice, ...(report.limitations || [])].filter(Boolean),
    partial: report.status === 'partial',
    boundary: view.boundary || [],
    search: { ...view.search, records, failedComparisons: validated.failed_comparisons },
  };
}

/** Render the current package's single-file report from saved data. */
export function renderReport(input) {
  const data = { ...input, language: reportLanguage(input.language, input.locale) };
  data.documents = input.documents.map(doc =>
    reportDocument(doc, data.language, data.printedFigures, input.documentAnalysis?.[doc.publication]?.reasonTranslations));
  // Resolve source keys before substituting translated text in the display copy.
  if (data.plan?.feature_texts) {
    const original = data.plan.features;
    const texts = data.plan.feature_texts;
    if (!Array.isArray(texts) || texts.length !== original.length || texts.some(t => typeof t !== 'string' || !t.trim()))
      throw new Error('Expected one translated feature text per original feature');
    const display = new Map(original.map((feature, i) => [feature, texts[i]]));
    if (new Set(texts).size !== texts.length) throw new Error('Translated feature texts must distinguish the features');
    data.plan = { ...data.plan, features: texts,
      feature_evidence: data.plan.feature_evidence?.map(e => ({ ...e, feature: display.get(e.feature) ?? e.feature })) };
    data.documents = data.documents.map(doc => ({ ...doc, features: doc.features.map((f, i) => {
      if (f.fact.feature !== original[i]) throw new Error(doc.publication + ': feature order differs from the source');
      return { ...f, fact: { ...f.fact, feature: texts[i] } };
    }) }));
  }
  if (data.schema !== 'novelty.report-data.v1') throw new Error('Expected novelty.report-data.v1');
  if (
    !data.solutions.length ||
    data.solutions.length !== data.plan.solutions.length ||
    !data.documents.length
  ) {
    throw new Error('缺少方案或对照文献');
  }
  if (data.plan.solutions.filter((s) => isPrimary(data, s)).length !== 1) throw new Error('需要一个主评方案');
  if (data.solutions.some((solution, i) => solution.name !== data.plan.solutions[i].name))
    throw new Error('评价方案顺序或名称与定稿不一致');
  if (new Set(data.documents.map((d) => d.publication)).size !== data.documents.length)
    throw new Error('重复文献');
  for (const scheme of data.plan.solutions) {
    if (
      !scheme.feature_numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= data.plan.features.length)
    ) {
      throw new Error('方案引用了不存在的特征 ' + scheme.name);
    }
  }
  const allPublications = new Set(data.documents.map((doc) => doc.publication));
  for (const solution of data.solutions) {
    const decisions = solution.novelty.documents.map((row) => row.publication);
    if (
      decisions.length !== allPublications.size ||
      new Set(decisions).size !== decisions.length ||
      decisions.some((pn) => !allPublications.has(pn))
    )
      throw new Error('逐篇判断与正式文献不匹配 ' + solution.name);
  }
  for (const [i, doc] of data.documents.entries()) {
    if (doc.anchor !== 'patent-comparison-d' + (i + 1) || doc.features.length !== data.plan.features.length)
      throw new Error('文献编号或统一特征数量不匹配 ' + doc.publication);
  }
  const template = reportTemplate(data.language);
  const body = [
    cover(template, data),
    overview(data),
    novelty(data),
    inventiveness(data),
    recommendations(data),
    comparison(data, template),
    appendices(data),
  ].map((chapterHtml, i) => {
    const section = ['summary', 'overview', 'novelty', 'inventiveness', 'recommendations', 'comparison', 'search'][i];
    const text = data.chapterNotes?.[section];
    if (!text) return chapterHtml;
    const position = chapterHtml.indexOf('</h2>');
    return position < 0 ? chapterHtml : chapterHtml.slice(0, position + 5) +
      paragraphs(text) + chapterHtml.slice(position + 5);
  }).join('\n');
  const images = data.images || {};
  for (const [digest, url] of Object.entries(images)) {
    const match = /^data:image\/(?:png|jpeg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/.exec(url);
    if (!match || createHash('sha256').update(Buffer.from(match[1], 'base64')).digest('hex') !== digest)
      throw new Error('原图内容与哈希不符 ' + digest);
  }
  for (const img of body.matchAll(/data-report-image="([^"]+)"/g)) {
    if (!Object.hasOwn(images, img[1])) throw new Error('缺少引用原图 ' + img[1]);
  }
  return template
    .replace(typeof data.language === 'object' ? '<title>〔报告标题〕</title>' : staticText('<title>〔报告标题〕</title>', data.language), () => '<title>' + esc(data.title) + '</title>')
    .replace(
      /(<main class="novelty-report"[^>]*>)[^]*?(<\/main>)/,
      (_, start, end) => start.replace(' data-report-reading="complete"', data.partial
        ? ' data-report-reading="complete" data-report-status="partial"'
        : ' data-report-reading="complete" data-report-status="complete"') + '\n' + body + '\n' + end,
    )
    .replace(
      'id="report-image-assets">{}',
      () => 'id="report-image-assets">' + JSON.stringify(images).replaceAll('<', '\\u003c'),
    );
}

if (process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const [, , input, output, validatedPath, localePath] = process.argv;
  if (input === '--locale' && output) {
    process.stdout.write(JSON.stringify(localeDraft(output), null, 2) + '\n');
    process.exit(0);
  }
  if (!input || !output || !validatedPath)
    throw new Error('Usage: node report-author.mjs report-view.json report.html validated-report.json [report-locale.json]');
  if ([input, validatedPath, localePath].some(file => file && resolve(file) === resolve(output)))
    throw new Error('The output path must differ from the input files');
  const data = JSON.parse(readFileSync(input, 'utf8'));
  const validated = JSON.parse(readFileSync(validatedPath, 'utf8'));
  if (localePath) data.locale = JSON.parse(readFileSync(localePath, 'utf8'));
  const html = renderReport(bindValidatedReport(data, validated));
  const temporary = mkdtempSync(join(dirname(resolve(output)), '.novelty-report-'));
  try {
    const file = join(temporary, 'report.html');
    writeFileSync(file, html);
    renameSync(file, output);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
