// Localize author-owned template literals before inserting any case data.
import { URL } from 'node:url';
import { readFileSync } from 'node:fs';

const english = JSON.parse(readFileSync(new URL('./report-static.en.json', import.meta.url), 'utf8'));
const japanese = JSON.parse(readFileSync(new URL('./report-static.ja.json', import.meta.url), 'utf8'));
const coverLabels = JSON.parse(readFileSync(new URL('./report-cover-labels.json', import.meta.url), 'utf8'));

// A task supplies labels only. The template, reader code and evidence stay in the package.
export function localeDraft(tag) {
  const [language] = Intl.getCanonicalLocales(tag);
  if (!language) throw new Error('A report language tag is required');
  const words = Object.fromEntries(Object.keys(english).map(key => [key, null]));
  for (const [key, source] of Object.entries(coverLabels['zh-CN'])) {
    if (coverLabels[language]) words[source] = coverLabels[language][key];
  }
  if (new Intl.Locale(language).language === 'ja') Object.assign(words, japanese);
  return { language, words };
}

export function reportLanguage(tag = 'en-US', locale) {
  const [language] = Intl.getCanonicalLocales(tag);
  if (language === 'zh-CN' || language === 'en-US') return language;
  if (!locale && new Intl.Locale(language).language === 'ja') locale = { language, words: japanese };
  if (!locale || locale.language !== language || !locale.words) {
    throw new Error('Provide the task locale for ' + language + ' (report-author.mjs --locale ' + language + ')');
  }
  const words = Object.create(null);
  for (const key of Object.keys(english)) {
    const value = locale.words[key] ??
      (key === '素材{n}' || key === '原文字符{n}' ? '#{n}' : undefined);
    // 已保存的纯专利词表不要求补录新增的非专利词条。
    if (value === undefined && ['论文', '网页', '提取正文', '检索片段', '已截断', '全文', '查看核读原文',
        '核读原文', '打开原始来源', '原文依据', '现有原文材料不足，暂无法确认该技术特征是否公开。'].includes(key)) continue;
    // 旧版任务词表没有新增的风险文案，沿用旧结论时仍可出稿。
    if (value === undefined && ['存在风险', '存在创造性风险', '阶段性支持新颖性', '新颖性暂无法确认',
        '阶段性支持创造性', '创造性暂无法确认'].includes(key)) continue;
    if (typeof value !== 'string' || !value.length || value.includes('<') ||
        (key.includes('{n}') && value.split('{n}').length !== 2)) {
      throw new Error('Missing or invalid ' + language + ' report label: ' + key);
    }
    words[key] = value;
  }
  return { language, words };
}

export function labelsFor(language = 'en-US') {
  if (typeof language !== 'object') return coverLabels[language];
  return Object.fromEntries(Object.entries(coverLabels['zh-CN']).map(([key, text]) => [key, language.words[text]]));
}

export function numberedLabel(key, number, language) {
  if (language === 'zh-CN') {
    const pages = { '附图页{n}': '附图第 {n} 页', '摘要附图页{n}': '摘要附图第 {n} 页', '原文页{n}': '原文 PDF 第 {n} 页' };
    return (pages[key] ?? key).replace('{n}', number);
  }
  const words = language === 'en-US' ? english : language.words;
  return words[key].replace('{n}', number);
}

export function staticText(value, language) {
  if (!language || language === 'zh-CN') return value;
  const words = language === 'en-US' ? english : language.words;
  const markup = /[<>]/.test(value);
  return value.replace(/<!--[\s\S]*?-->|[\p{Script=Han}，。；：、（）？]+(?:[ ·×/]+[\p{Script=Han}，。；：、（）？]+)*/gu, word => {
    if (word.startsWith('<!--')) return word;
    if (Object.hasOwn(words, word)) {
      const label = words[word];
      return markup && typeof language === 'object'
        ? label.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
        : label;
    }
    throw new Error('Missing report text: ' + word);
  });
}

// Preserve the byte-identical embedded scripts (including their CSP digest), CSS
// and structural comments used by the renderer. Only the blank template is input.
export function localizedTemplate(markup, language) {
  return markup.split(/(<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->)/i)
    .map((chunk, index) => {
      if (index % 2) return chunk;
      if (typeof language !== 'object') return staticText(chunk, language);
      // Keep internal slot names stable even when two labels translate to the same word.
      return chunk.split(/(〔[^〕]+〕)/).map((part, i) => i % 2 ? part : staticText(part, language)).join('');
    })
    .join('').replace('<html lang="zh-CN">', () => {
      const tag = language.language ?? language;
      const locale = new Intl.Locale(tag);
      const direction = locale.getTextInfo?.().direction ?? locale.textInfo?.direction;
      return '<html lang="' + tag + '"' + (direction === 'rtl' ? ' dir="rtl"' : '') + '>';
    });
}

export function englishTemplate(markup) { return localizedTemplate(markup, 'en-US'); }
