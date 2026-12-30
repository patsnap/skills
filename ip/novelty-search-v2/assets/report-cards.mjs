// Build static HTML during authoring. The finished report needs no module loader.
const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function link({ label, href, originalUrl }) {
  if (typeof href !== 'string' || !/^(?:#[^\s#]+|https:\/\/[^\s]+)$/u.test(href) && !(originalUrl && /^http:\/\/[^\s]+$/iu.test(href))) {
    throw new Error('Expected a report anchor or HTTPS source link');
  }
  const external = !href.startsWith('#') ? ' data-report-website target="_blank" rel="noopener noreferrer"' : '';
  return `<a href="${escape(href)}"${external}>${escape(label)}</a>`;
}

export const cardLabels = {
  disclosed: '已公开', explicit: '明确公开', implicit: '必要隐含公开', mixed: '明确及必要隐含公开',
  not_disclosed: '未公开 · 明确不同', not_mentioned: '未提及', material_gap: '材料不足，无法判断',
  points: '技术方案与技术要点', choose: '选择要点，定位对应原文', original: '专利原文与附图',
  decision: '当前要点的判断与出处', website: '打开智慧芽同版文献', missingFigure: '原图未嵌入：',
};

// Callers supply the effective comparison and the real document/feature identifiers.
export function disclosureBadge(fact, publication, number, labels = cardLabels) {
  const state = fact.judgment ?? 'material_gap';
  const kind = state === 'disclosed' ? fact.disclosure_type ?? state : state;
  const tone = new Map([['disclosed', 'satisfied'], ['not_disclosed', 'different'],
    ['not_mentioned', 'not_mentioned'], ['material_gap', 'material-gap']]).get(state);
  if (!tone || !Object.hasOwn(labels, kind)) throw new Error('Unknown disclosure status: ' + kind);
  const css = kind === 'implicit' ? 'implicit' : tone;
  return `<span class="report-state ${css}" data-status="${escape(state)}" data-publication-number="${escape(publication)}" data-feature-number="${escape(number)}">${escape(labels[kind])}</span>`;
}

// Each step has a title, a text or inline-link sequence, and optional sources.
export function routeSteps(steps) {
  if (!steps.length) return '';
  return '<div class="report-analysis-path report-analysis-steps"><div class="report-analysis-changes">' +
    steps.map(({ title, body, sources = [] }, i) => {
      const prose = (Array.isArray(body) ? body : [body]).map(v => typeof v === 'string' ? escape(v) : link(v)).join('');
      const refs = sources.length ? `<p class="report-analysis-sources">${sources.map(link).join(' · ')}</p>` : '';
      return `<div class="report-analysis-change"><span>${String(i + 1).padStart(2, '0')}</span><h4>${escape(title)}</h4><p>${prose}</p>${refs}</div>`;
    }).join('') + '</div></div>';
}

function paragraph(row) {
  const body = row.segments.map(part => {
    if (typeof part === 'string') return escape(part);
    return `<mark data-reader-features="${escape(part.features.join(' '))}" data-reader-matches="${escape((part.matches ?? []).join(' '))}">${escape(part.text)}</mark>`;
  }).join('');
  return `<div class="reader-source-row" data-reader-source="${escape(row.sourceId)}"><span class="reader-paragraph-number">${escape(row.label)}</span><p>${body}</p></div>`;
}

function drawing(fig, labels) {
  if (!fig.missingReason && !/^[a-f0-9]{64}$/.test(fig.sha256)) throw new Error('Invalid drawing digest');
  const content = fig.missingReason
    ? `<span>${escape(fig.label)} · ${labels.missingFigure ?? cardLabels.missingFigure}${escape(fig.missingReason)}</span>`
    : `<img data-report-image="${fig.sha256}" alt="${escape(fig.label)}" loading="lazy"><span>${escape(fig.label)}</span>`;
  const attrs = `class="reader-drawing" data-reader-source="${escape(fig.sourceId)}"`;
  return fig.anchor ? `<a ${attrs} href="#${escape(fig.anchor)}">${content}</a>` : `<div ${attrs}>${content}</div>`;
}

// features are in the shared CC feature order; sections contain the complete source index.
export function patentReader(doc, labels = cardLabels) {
  const buttons = [], panels = [];
  for (const [i, feature] of doc.features.entries()) {
    const n = i + 1, title = escape(feature.title);
    const badge = disclosureBadge(feature.fact, doc.publication, n, labels);
    buttons.push(`<button type="button" data-reader-feature="${n}" aria-pressed="false"><span class="reader-feature-number">${String(n).padStart(2, '0')}</span><span><strong>${title}</strong><small>${escape(feature.fact.feature)}</small>${badge}</span></button>`);
    panels.push(`<section class="reader-evidence-panel" data-reader-panel="${n}"><header><strong>${title}</strong>${badge}</header><p>${escape(feature.fact.reason)}</p><div class="reader-locations">${feature.sources.map(link).join(' · ')}</div></section>`);
  }
  const identity = [doc.publication, doc.date, doc.applicantText].filter(Boolean).map(escape).join(' · ');
  const nav = doc.sections.map(s => `<button type="button" data-reader-section-jump="${escape(s.id)}">${escape(s.label)}</button>`).join('');
  const sections = doc.sections.map(s => `<h4 data-reader-section="${escape(s.id)}">${escape(s.label)}</h4>` +
    (s.rows ?? []).map(paragraph).join('') +
    (s.drawings?.length ? '<div class="reader-drawings">' + s.drawings.map(fig => drawing(fig, labels)).join('') + '</div>' : '')).join('');
  return `<article class="patent-reader" data-reader-document="${escape(doc.publication)}" id="${escape(doc.anchor)}">
    <h3>${escape(doc.publication)} · ${escape(labels.original)}</h3>
    <div class="patent-reader-layout"><aside class="reader-feature-nav"><h4>${escape(labels.points)}</h4><p>${escape(labels.choose)}</p>${buttons.join('')}</aside>
    <section class="reader-workspace"><header class="reader-source-header"><h4>${escape(doc.title)}</h4><div><span>${identity}</span><nav>${nav}</nav>${doc.url ? link({ href: doc.url, label: labels.website, originalUrl: !!doc.scope }) : ''}</div></header>
    <div class="reader-source-pane" tabindex="0" aria-label="${escape(labels.original)}">${sections}</div>
    <div class="reader-evidence-dock"><div class="reader-dock-label">${escape(labels.decision)}</div>${panels.join('')}</div></section></div></article>`;
}
