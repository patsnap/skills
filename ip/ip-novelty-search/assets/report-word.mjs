// Word 只消费同版已校验的展示数据，不再解析回执或调用模型。
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { labelsFor, staticText } from './report-language.mjs';
import { publicationScope } from './publication-policy.mjs';

export function editionNames({ title, language }) {
  const locale = language.language ?? language;
  const [html, word] = {
    'zh-CN': ['HTML 版（推荐）', 'Word 版'],
    'zh-TW': ['HTML 版（推薦）', 'Word 版'],
    'ja-JP': ['HTML 版（推奨）', 'Word 版'],
    'ko-KR': ['HTML 버전 (권장)', 'Word 버전'],
    'en-US': ['HTML (recommended)', 'Word'],
  }[locale] ?? ['HTML', 'Word'];
  // 宿主用 HTML 的 title 和附件文件名展示两个入口，文件名还要能放进交付标记。
  const safe = title.replace(/[\x00-\x1f\\/:*?"<>|{}%#\[\]]+/gu, ' ').trim();
  const stem = Array.from(safe).slice(0, 52).join('').replace(/^[. ]+|[. ]+$/g, '') || 'Report';
  return { html, word: stem + ' · ' + word + '.docx' };
}

const terms = [
  '报告目录', '附录', '要解决的技术问题', '评价方案与范围', '技术关系', '原始方案依据',
  '方案引句', '方案原段', '方案出处待补', '在先文献', '文献已经公开', '与本方案的关键区别', '最接近的现有技术',
  '判断与依据', '初判', '生效', '原图未嵌入：',
  '检索记录', '累计返回条目', '去重候选', '正式对照文献', '待核对',
  '核读范围', '补读文献', '评价范围', '技术特征',
];

function wordModel(data, helpers) {
  const { language, documents, plan, solutions, passages = {} } = data;
  const { cover, sections, decision, scopedDecisions, disclosureExcerpt, limited, reviewLabel, completedReviews,
    readerLabels, featureTitle } = helpers;
  const { primaryIndex, fields } = cover;
  const labels = labelsFor(language);
  const { cutoff_date: cutoff, inclusive } = publicationScope(data, data);
  const badges = readerLabels(language);
  const locale = language.language ?? language;
  const riskNote = {
    'zh-CN': '风险基于本轮证据，仅针对主评方案的完整组合，不代表授权概率。单独主张部分特征时需另行评估。',
    'zh-TW': '風險依據本輪證據，僅針對主評方案的完整組合，不代表獲准機率。單獨主張部分特徵時需另行評估。',
    'en-US': 'Risk reflects the evidence reviewed for the primary solution as a whole. It does not predict grant. Assess claims to individual features separately.',
    'ja-JP': 'リスクは今回の資料に基づく主評価案全体の評価であり、特許査定の確率を示すものではありません。一部の特徴のみを請求する場合は別途評価が必要です。',
    'ko-KR': '위험도는 이번에 검토한 자료를 바탕으로 주 평가안 전체에 대해 산정했으며 등록 가능성을 뜻하지 않습니다. 일부 특징만 청구하는 경우 별도 평가가 필요합니다.',
  }[locale] ?? labels.primary_scheme + ' · ' + solutions[primaryIndex].name + '    ' + labels.risk_note;

  // 只映射已存在的文献和证据，避免把章节跳转、特征编号等误当作文献出处。
  const sourceNumbers = {};
  documents.forEach((doc, i) => {
    const number = i + 1;
    for (const id of [doc.anchor, 'comparison-d' + number, 'appendix-material-d' + number]) {
      sourceNumbers['#' + id] = number;
    }
    doc.features.forEach((cell, j) => {
      sourceNumbers['#comparison-d' + number + '-f' + (j + 1)] = number;
      for (const ref of [...cell.refs, ...(cell.review?.originalRefs ?? [])]) sourceNumbers['#' + ref.id] = number;
    });
  });
  // 新底稿用回执类型，旧底稿兼容已知方法名。语义检索以已核对的目的概括，其他检索保留原式。
  const records = data.search.records.map(record => {
    const semantic = record.search_type != null ? ['semantic', 'paper', 'website'].includes(record.search_type)
      : /^(?:语义(?:检索)?|語義(?:檢索)?|semantic(?: search)?|意味検索|セマンティック検索|시맨틱 검색)$/iu.test(record.method.trim());
    return { ...record, summaryOnly: semantic && !!record.purpose?.trim() };
  });
  const translate = value => staticText(value, language);
  const figureLabels = {
    'zh-CN': ['专利附图', '返回对照表'],
    'zh-TW': ['專利附圖', '返回對照表'],
    'en-US': ['Patent figures', 'Back to comparison'],
    'ja-JP': ['特許図面', '対比表に戻る'],
    'ko-KR': ['특허 도면', '대조표로 돌아가기'],
  }[locale] ?? [translate('专利原文与附图'), '↩'];
  const badge = fact => badges[fact.judgment === 'disclosed'
    ? fact.disclosure_type ?? 'disclosed' : fact.judgment ?? 'material_gap'];
  const features = plan.features.map((feature, i) => {
    const source = plan.feature_evidence?.find(e => e.feature === feature);
    const excerpt = source?.source_quote
      ? { locator: disclosureExcerpt(language, source, passages).locator, quote: source.source_quote,
          sourceId: source.source_positions?.find(p => passages[p.source_id]?.text != null)?.source_id ?? null } : null;
    return { name: featureTitle(plan, i), feature, excerpt };
  });
  function assessment(kind, entry) {
    const { label, tone } = decision(language, kind, entry.status);
    return { ...entry, label, tone, headline: limited(entry.status) ? label : entry.headline || label,
      limits: limited(entry.status) ? [entry.limitation, entry.impact] : [] };
  }
  const images = {};
  function cell({ fact, summary, refs, review }) {
    const original = review?.original && completedReviews.has(review.status);
    // 只取本格生效文字引文的展示位置。图号另随附图排版，复核前的引文不混入。
    const locations = new Set();
    for (const ref of refs) {
      if (!ref.quote?.trim() || !ref.label?.trim() || ref.sha256 || ref.missingReason) continue;
      const label = ref.label.trim();
      locations.add(locale === 'zh-CN' ? label.replace(/^说明书\s+(?=\[\d+\])/, '说明书') : label);
    }
    const figures = helpers.cellFigures(language, refs).map(({ sha256, label }) => {
      images[sha256] = data.images[sha256];
      return { sha256, label };
    });
    return {
      label: badge(fact), matrixLabel: badges[fact.judgment ?? 'material_gap'],
      state: fact.judgment ?? 'material_gap', reason: fact.reason, summary,
      locations: [...locations].join(translate('、')), figures,
      missingFigures: [...new Set(refs.filter(r => r.missingReason).map(r => r.label + ' · ' + r.missingReason))],
      review: review && { label: reviewLabel(language, review), reason: review.reason,
        initial: original ? badge(review.original) : null },
    };
  }
  return {
    title: data.title, primaryIndex, labels, scope: data.scope, notice: data.notice,
    overview: data.overview, search: { ...data.search, records }, features, riskNote, sourceNumbers,
    cutoff, inclusive, figureLabels, words: Object.fromEntries(terms.map(term => [term, translate(term)])),
    chapters: sections.map(([, number, title]) => [number, translate(title)]),
    risks: [
      [labels.overall_risk, fields.综合风险, fields.综合风险状态],
      [labels.novelty, fields.新颖性风险, fields.新颖性风险状态],
      [labels.inventiveness, fields.创造性风险, fields.创造性风险状态],
    ],
    solutions: solutions.map((solution, i) => ({
      finding: scopedDecisions(language, solution),
      name: solution.name, advice: solution.advice, description: plan.solutions[i].description,
      numbers: plan.solutions[i].feature_numbers, role: i === primaryIndex ? labels.primary_scheme : labels.variant_solution,
      novelty: assessment('novelty', solution.novelty),
      inventiveness: assessment('inventiveness', solution.inventiveness),
    })),
    documents: documents.map(({ publication, title, date, applicantText, url, coverage, relevance, features, scope }) => ({
      publication, title, date, applicantText, url, coverage, relevance, scope, cells: features.map(cell),
    })),
    images,
  };
}

export function writeWord(file, data, helpers) {
  const script = fileURLToPath(new URL('./report-word.py', import.meta.url));
  // 避免大报告经同步管道传输时等待输入结束。由调用方在 finally 中清理本次私有临时目录。
  const model = file + '.json';
  writeFileSync(model, JSON.stringify(wordModel(data, helpers)), { flag: 'wx', mode: 0o600 });
  // Python 从文件读取数据。云大脑中创建无用的 stdin 管道会触发 EPERM。
  const result = spawnSync('python3', ['-I', '-S', script, file, model], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.error || result.status !== 0) {
    const reason = result.error?.code === 'ENOENT' ? 'python3 is unavailable' :
      result.error?.code ?? result.stderr?.trim().split('\n').at(-1)?.split(':')[0] ?? 'unknown error';
    throw new Error('Word generation failed (' + reason + '). Correct the issue and retry with --word-only.');
  }
}
