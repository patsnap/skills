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

export function reportLanguage(tag = 'zh-CN', locale) {
  const [language] = Intl.getCanonicalLocales(tag);
  if (language === 'zh-CN' || language === 'en-US') return language;
  if (!locale && new Intl.Locale(language).language === 'ja') locale = { language, words: japanese };
  if (!locale || locale.language !== language || !locale.words) {
    throw new Error('Provide the task locale for ' + language + ' (report-author.mjs --locale ' + language + ')');
  }
  const words = Object.create(null);
  for (const key of Object.keys(english)) {
    const value = locale.words[key];
    if (typeof value !== 'string' || !value.length || value.includes('<') ||
        (key.includes('{n}') && value.split('{n}').length !== 2)) {
      throw new Error('Missing or invalid ' + language + ' report label: ' + key);
    }
    words[key] = value;
  }
  return { language, words };
}

export function labelsFor(language = 'zh-CN') {
  if (typeof language !== 'object') return coverLabels[language];
  return Object.fromEntries(Object.entries(coverLabels['zh-CN']).map(([key, text]) => [key, language.words[text]]));
}

export function numberedLabel(key, number, language) {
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
