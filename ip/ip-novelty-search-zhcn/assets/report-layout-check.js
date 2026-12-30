/** Read-only acceptance of the actual default report DOM against the saved task input. */
export function checkReportLayout(page, data, template) {
  const issues = [];
  const all = (node, selector) => [...node.querySelectorAll(selector)];
  const ids = new Map();
  for (const node of all(page, '[id]')) {
    if (node.closest('dialog')) continue;
    if (ids.has(node.id)) issues.push('重复锚点 ' + node.id);
    ids.set(node.id, node);
  }
  const report = page.querySelector('main.novelty-report');
  if (!report) return ['默认报告正文缺失'];
  const cover = report.querySelector('#report-cover');
  if (!cover?.querySelector('.report-brand h1')?.textContent.trim()) issues.push('默认封面缺少报告标题');
  if (cover?.querySelector('.report-delivery-notice, .report-conclusion-scope, .report-cover-subject, .report-conclusion-label, [data-report-headline], .report-statistics-grid, .report-stat-card, .report-reasons, .report-conclusion-reason, .report-cover-next-step')) {
    issues.push('默认封面仍含已移除的提示、评价对象、结论标题、统计卡或编号分析');
  }
  const brandSelector = '#report-cover .report-brand img';
  const brand = report.querySelector(brandSelector)?.getAttribute('src');
  if (!brand?.startsWith('data:image/')) issues.push('封面缺少内嵌品牌标识');
  if (template) {
    if (brand !== template.querySelector(brandSelector)?.getAttribute('src')) issues.push('品牌标识与模板不符');
    const styles = (doc) => all(doc, 'style').map((style) => style.textContent);
    if (JSON.stringify(styles(page)) !== JSON.stringify(styles(template))) issues.push('内联样式与模板不符');
  }
  const cards = all(report, '#report-cover .report-risk-grid > .report-risk-card');
  if (cards.length !== 3 || cards.some((card) => !card.dataset.reportRisk ||
      !card.querySelector('.report-risk-label')?.textContent.trim() ||
      !card.querySelector('strong')?.textContent.trim())) issues.push('封面风险卡不完整');
  const sections = all(report, ':scope > [data-report-part]').map((section) => section.dataset.reportPart);
  if (sections.join(' ') !== 'overview novelty inventiveness recommendations comparison search')
    issues.push('默认模板章节缺失或顺序不符');
  const root = report.querySelector('#overview');
  const rows = all(report, '#overview .report-tech-relations > .report-tech-relation');
  if (!root || root.querySelector('table') || rows.length !== data.plan.features.length) {
    issues.push('01 技术关系行与定稿不符，或含旧表格');
  }
  const overviewProse = root?.querySelector(':scope > .report-prose');
  if (overviewProse?.children.length !== 1 ||
      !overviewProse.firstElementChild?.matches('.report-technical-overview') ||
      all(overviewProse, ':scope > .report-technical-overview > *').some((node) =>
        !node.matches('.report-tech-meta, .report-tech-intro, .report-tech-logic, .report-tech-scopes, h3, .report-tech-features, .report-tech-relations, .report-disclosure-library[hidden]')) ||
      all(root, 'details, blockquote, .report-disclosure-evidence').some(
        (node) => !node.closest('.report-disclosure-library[hidden]'),
      )) issues.push('01 方案依据应从关系行打开，检查正文中的额外内容');
  const quotes = new Map((data.plan.feature_evidence || []).map((e) => [e.feature, e.source_quote]));
  const shared = new Map();
  const evidence = new Map((data.plan.feature_evidence || []).map((e) => [e.feature, e]));
  data.plan.features.forEach((feature, i) => {
    const n = i + 1,
      row = rows[i];
    if (
      !row ||
      row.id !== 'overview-feature-' + n ||
      row.querySelector(':scope > p')?.textContent !== (data.plan.feature_texts?.[i] ?? feature)
    ) {
      issues.push('01 F' + n + ' 行内容或顺序不符');
      return;
    }
    if (quotes.get(feature)) {
      const link = row.querySelector('a[data-disclosure-feature="' + n + '"]');
      const target = ids.get(link?.hash.slice(1));
      const positions = evidence.get(feature)?.source_positions;
      const key =
        data.plan.disclosure_source_id && positions?.length
          ? JSON.stringify([positions, quotes.get(feature)])
          : n;
      if (!shared.has(key)) shared.set(key, n);
      if (
        !target?.closest('#overview .report-disclosure-library[hidden]') ||
        ![n, shared.get(key)].some((k) => target.id === 'evidence-disclosure-f' + k) ||
        target.querySelector('mark')?.textContent !== quotes.get(feature)
      ) {
        issues.push('01 F' + n + ' 技术方案引用不符');
      }
    }
  });
  const primaryName = data.primarySolution || data.plan.solutions.find(s => s.kind === 'primary')?.name;
  const primaryIndex = data.solutions.findIndex(s => s.name === primaryName);
  const primary = data.solutions[primaryIndex];
  const coverRows = all(report, '#report-cover .report-solution-overview tbody tr');
  const primaryRow = coverRows[0];
  if (!primary || coverRows.length !== 1 || !primaryRow?.hasAttribute('data-primary') ||
      primaryRow.dataset.solution !== primaryName) issues.push('封面总览应仅显示主评方案');
  if (primary && [primary.novelty, primary.inventiveness].some(item => ['pending', 'not_assessed'].includes(item.status)))
    issues.push('主评方案尚未定稿');
  if (primary?.inventiveness.status === 'risk_identified') {
    const words = JSON.parse(page.getElementById('report-locale')?.textContent ?? 'null');
    const english = page.documentElement.lang === 'en-US';
    const verdict = words?.['存在创造性风险'] ?? (english ? 'Inventive step at risk' : '存在创造性风险');
    const overall = words?.['存在风险'] ?? (english ? 'Risk identified' : '存在风险');
    const anchor = 'inventiveness-solution-' + (primaryIndex + 1);
    const summary = primaryRow?.querySelector('a[href="#' + anchor + '"] .report-state');
    const finding = ids.get(anchor)?.querySelector('[data-assessment-field="verdict_summary"] .report-state');
    if (cards[0]?.dataset.reportRisk !== 'attention' || cards[2]?.dataset.reportRisk !== 'attention' ||
        cards[0]?.querySelector('strong')?.textContent.trim() !== overall ||
        [cards[2]?.querySelector('strong'), summary, finding].some(node => node?.textContent.trim() !== verdict))
      issues.push('封面、方案总览与正文的创造性风险结论不一致');
  }
  function scopeSummary(scheme, index) {
    const english = page.documentElement.lang === 'en-US';
    const words = JSON.parse(page.getElementById('report-locale')?.textContent ?? 'null');
    const codes = scheme.feature_numbers.map(n => 'F' + n).join(words?.['、'] ?? (english ? ', ' : '、'));
    const judgments = ['novelty', 'inventiveness'].map(kind => {
      const badge = ids.get(kind + '-solution-' + (index + 1))?.querySelector('[data-assessment-field="verdict_summary"] .report-state');
      const name = english ? (kind === 'novelty' ? 'Novelty ' : 'Inventiveness ') : (kind === 'novelty' ? '新颖性' : '创造性');
      const prefix = words?.[kind === 'novelty' ? '新颖性' : '创造性'] ?? name;
      return (['pending', 'not_assessed'].includes(data.solutions[index][kind].status) ? prefix : '') + badge?.textContent.trim();
    });
    return english ? scheme.name + ' (' + codes + ') · ' + judgments.join(', ') :
      scheme.name + (words?.['（'] ?? '（') + codes + (words?.['）'] ?? '）') + ' · ' + judgments.join(words?.['，'] ?? '，');
  }
  const adviceSummary = cover?.querySelector('.report-scheme-overview > .report-table-wrap + .report-scheme-advice');
  const adviceLink = adviceSummary?.querySelector('a[data-report-chapter-link]');
  if (!adviceSummary?.querySelector('[data-report-recommendation]')?.textContent.trim() ||
      adviceLink?.hash !== '#recommendations-solution-' + (primaryIndex + 1)) {
    issues.push('封面缺少表后的改进建议概述或建议入口');
  }
  for (const [i, s] of data.solutions.entries()) {
    for (const kind of ['novelty', 'inventiveness']) {
      if (i === primaryIndex && (primaryRow?.dataset[kind] !== s[kind].status ||
          primaryRow?.querySelector('a[href="#' + kind + '-solution-' + (i + 1) + '"]') == null))
        issues.push('封面结论 ' + s.name + ' ' + kind);
      const node = ids.get(kind + '-solution-' + (i + 1));
      if (node?.dataset.assessmentSolution !== s.name || !node.closest('#' + kind))
        issues.push(kind + ' ' + s.name);
    }
    const novelty = ids.get('novelty-solution-' + (i + 1));
    if (novelty?.dataset.solution !== s.name || novelty.dataset.novelty !== s.novelty.status ||
        novelty.dataset.inventiveness !== s.inventiveness.status)
      issues.push('02 ' + s.name + ' 定稿状态绑定不符');
    const ledger = novelty ? all(novelty, '.report-analysis-ledger > .report-analysis-document') : [];
    const decisions = s.novelty.documents || [];
    const expectedDecisions = new Map(decisions.map((row) => [row.publication, row.status]));
    const actualPublications = ledger.map((row) =>
      row.querySelector('.report-analysis-document-meta a')?.textContent.trim());
    if (ledger.length !== data.documents.length || new Set(actualPublications).size !== ledger.length ||
        data.documents.some((doc) => !actualPublications.includes(doc.publication)) ||
        ledger.some((row, j) => expectedDecisions.has(actualPublications[j]) &&
          row.dataset.documentDecision !== expectedDecisions.get(actualPublications[j])))
      issues.push('02 ' + s.name + ' 逐篇判定与正式文献不符');
    const inventiveness = ids.get('inventiveness-solution-' + (i + 1));
    const routes = inventiveness ? all(inventiveness, '.report-analysis-route') : [];
    const expectedRoutes = s.inventiveness.routes || [];
    if (routes.length !== expectedRoutes.length || routes.some((route, j) =>
        all(route, '.report-analysis-change').length !== (expectedRoutes[j].steps?.length ?? 0) ||
        all(route, '.report-analysis-reason-row').length !== expectedRoutes[j].reasoning.length))
      issues.push('03 ' + s.name + ' 创造性路线与定稿不符');
    const advice = ids.get('recommendations-solution-' + (i + 1));
    if (!advice?.matches('#recommendations .report-advice-section') ||
        all(advice, '.report-advice-material').length !== s.advice.items.length)
      issues.push('04 ' + s.name + ' 建议与定稿不符');
  }
  const records = all(report, '#search-strategy .appendix-search-row');
  if (!ids.has('search-strategy') || (data.search && (records.length !== data.search.records.length ||
      records.some((row, i) => row.querySelector('.appendix-query-input')?.textContent !==
        data.search.records[i].query || row.dataset.searchState !== data.search.records[i].state))))
    issues.push('附录 A 检索记录与定稿不符');
  const listing = all(report, '#search-results .appendix-document-identity a');
  if (listing.length !== data.documents.length || listing.some((link, j) =>
      link.textContent.trim() !== data.documents[j].publication || link.hash !== '#' + data.documents[j].anchor))
    issues.push('附录 B 对比文献与定稿不符');
  const matrix = all(report, '#comparison [data-unified-matrix] tbody tr');
  const scopes = report.querySelector('.report-matrix-scopes');
  const buttons = [...(scopes?.querySelectorAll('[data-report-scheme]') || [])];
  if (buttons.length !== (data.plan.solutions.length > 1 ? data.plan.solutions.length : 0))
    issues.push('05 评价方案入口不完整');
  data.plan.solutions.forEach((scheme, i) => {
    const id = 'solution-' + (i + 1);
    const panel = scopes?.querySelector('[data-matrix-result="' + id + '"]');
    if (!panel?.textContent.trim().endsWith(scopeSummary(scheme, i)) ||
        (buttons.length && !buttons.some(b => b.dataset.reportScheme === id && b.textContent.includes(scheme.name))))
      issues.push('05 评价范围 ' + scheme.name);
  });
  if (matrix.length !== data.plan.features.length) issues.push('05 矩阵行数不符');
  const printed = all(report, '#comparison .report-print-group');
  matrix.forEach((row, i) => {
    const members = data.plan.solutions.flatMap((s, j) => s.feature_numbers.includes(i + 1) ? ['solution-' + (j + 1)] : []);
    if (row.dataset.schemeIds !== members.join(' ')) issues.push('05 F' + (i + 1) + ' 方案归属不符');
    if (row.cells.length !== data.documents.length + 1) issues.push('05 F' + (i + 1) + ' 文献列数不符');
    for (const [j, doc] of data.documents.entries()) {
      const cell = row.cells[j + 1],
        feature = doc.features[i],
        pair = doc.publication + ' F' + (i + 1);
      if (!feature || !cell) {
        issues.push('05 ' + pair);
        continue;
      }
      const badge = cell.querySelector('[data-status]'),
        detail = ids.get(cell.querySelector('.report-map-open')?.hash.slice(1));
      const summary = cell.querySelector('.report-map-facts')?.textContent.trim();
      const status = feature.fact.judgment ?? 'material_gap';
      const reason = feature.fact.reason ?? (status === 'material_gap' ? feature.summary : undefined);
      if (Array.from(summary || '').length > 100)
        issues.push('05 矩阵短句超过 100 字 ' + pair);
      if (
        badge?.dataset.publicationNumber !== doc.publication ||
        badge.dataset.featureNumber !== String(i + 1) ||
        badge.dataset.status !== status ||
        summary !== feature.summary ||
        (feature.factHash && cell.dataset.factSha256 !== feature.factHash) ||
        feature.fact.feature !== data.plan.features[i] ||
        detail?.id !== doc.anchor.slice(7) + '-f' + (i + 1) ||
        !reason?.trim() || detail.querySelector('.report-fact')?.textContent !== reason
      )
        issues.push('05 判断或依据 ' + pair);
      if (feature.factHash) {
        const group = printed[Math.floor(j / 2)];
        const copy = group?.querySelector('tbody')?.rows[i]?.cells[j % 2 + 1];
        if (copy?.dataset.factSha256 !== feature.factHash || copy.dataset.printCellState !== status ||
            copy.querySelector(':scope > p')?.textContent.trim() !== feature.summary)
          issues.push('05 打印摘要或判断 ' + pair);
      }
      const pics = all(cell, '.report-atomic-thumbnail').map((a) => [
        a.hash.slice(1),
        a.querySelector('img')?.dataset.reportImage,
      ]);
      const shown = new Set();
      const expected = [];
      for (const ref of feature.refs.filter((r) => r.sha256)) {
        const key = ref.sourceId || ref.id;
        if (shown.has(key)) continue;
        shown.add(key);
        expected.push([ref.id, ref.sha256]);
      }
      if (JSON.stringify(pics) !== JSON.stringify(expected)) issues.push('05 附图 ' + pair);
    }
  });
  for (const a of all(report, 'a[href^="#"]'))
    if (!ids.has(a.hash.slice(1))) issues.push('缺失跳转目标 ' + a.hash);
  return issues;
}
