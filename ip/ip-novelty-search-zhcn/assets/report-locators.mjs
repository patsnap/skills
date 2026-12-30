// 报告和卡片共用定位规则。仅接收展示字段，不能用于修改签名回执、原文引句或取图键。
const sections = {
  摘要: 'textSectionAbst', 权利要求: 'textSectionClms', 说明书: 'textSectionDesc',
  正文: 'textSectionOther', 附图: 'textSectionDrawings', 方案: 'textSectionSolution',
};
const sheets = {
  官方附图: 'drawingSheet', 附图: 'drawingSheet', 摘要附图: 'abstractSheet', 原文PDF: 'pdfPage',
  'Official drawing sheet': 'drawingSheet', 'Drawing sheet': 'drawingSheet',
  'Abstract drawing sheet': 'abstractSheet', 'Original PDF page': 'pdfPage',
};
const sheet = /(?:智慧芽)?(官方附图|摘要附图|附图|原文\s*PDF)\s*第\s*(\d+)\s*页(?:（非图号）|\(非图号\))?/u;
const englishSheet = /(Official drawing sheet|Drawing sheet|Abstract drawing sheet|Original PDF page) (\d+)(?: \(not a figure number\))?/u;
const occurrence = /（素材\s*(\d+)\s*）/u;
const physicalPage = /PDF\s*第\s*(\d+)\s*页/u;
const offset = /原文字符\s*(\d+[–-]\d+)/u;
const claim = /权利要求\s*(\d+)/u;
const paragraph = /(说明书|权利要求|摘要|正文|附图|方案)(?:\s*(\[\d+\])|\s*(?:·\s*)?第\s*(\d+)\s*段)/u;
const figureNumber = /(\d+[a-z]?(?:[–-]\d+[a-z]?)?(?:\s*[（(][a-z0-9]+[）)])?)/iu;
const figure = new RegExp('(?:附[图圖]|[图圖図도])\\s*' + figureNumber.source, 'iu');
const printedFigure = new RegExp('^(?:Fig(?:ure)?\\.?\\s*)?' + figureNumber.source + '$', 'iu');
const whole = pattern => new RegExp('^(?:' + pattern.source + ')$', pattern.flags);
const sheetName = whole(sheet), englishName = whole(englishSheet), figureName = whole(figure);
const claimNumber = whole(claim), sourceOffset = whole(offset), textPosition = whole(paragraph);
const suffix = new RegExp(occurrence.source + '$', 'u');
const pagePosition = new RegExp('^(?:(.*?)\\s*·\\s*)?' + physicalPage.source + '$', 'u');
const figurePrefix = /^(?:Fig(?:ure)?\.?\s+)(?=(?:智慧芽|原文|附图|摘要附图|[图圖図]|PDF\s*第))/iu;

// 说明中只匹配完整的系统定位。成对引号、网址、文件名和独立的普通数字不参与替换。
const image = '(?:' + sheet.source + '|' + figure.source + '(?:、\\s*' + figureNumber.source + ')*)(?:' + occurrence.source + ')?';
const token = [
  '(?:Fig(?:ure)?\\.?\\s+)?' + image + '(?:\\s*·\\s*' + physicalPage.source + ')?',
  physicalPage.source, paragraph.source, claim.source, offset.source, Object.keys(sections).join('|'),
].join('|');
const protectedText = /"[^"]*"|‘[^’]*’|(?<![a-z])'[^'\n]+'|“[^”]*”|「[^」]*」|『[^』]*』|https?:\/\/[^\s]+/u;
const extension = /\.[a-z][a-z0-9]+/iu;
const filename = new RegExp(extension.source + '$', 'iu');
const bounded = '(?:' + token + ')(?![\\p{L}\\p{N}_]|（素材|[（(]非图号)';
const inline = new RegExp(protectedText.source + '|(?<![\\p{L}\\p{N}_/])(?<locator>' +
  bounded + '(?:、\\s*' + bounded + ')*)(?<extension>' + extension.source + ')?', 'giu');

export function catalogPage(label) {
  if (!label) return false;
  const value = label.replace(figurePrefix, '').replace(suffix, '');
  return sheetName.test(value) || englishName.test(value);
}

export function evidenceFormatter(text) {
  function imagePart(value) {
    const raw = value.replace(figurePrefix, '');
    const duplicate = suffix.exec(raw);
    const name = duplicate ? raw.slice(0, duplicate.index) : raw;
    const page = sheetName.exec(name) ?? englishName.exec(name);
    const number = figureName.exec(name) ?? printedFigure.exec(name);
    let label = name;
    if (page) label = text(sheets[page[1].replace(/\s+PDF$/u, 'PDF')], { n: page[2] });
    else if (number) label = text('evidenceImage', { label: number[1].replace('（', '(').replace('）', ')') });
    else if (name === '附图') label = text('textSectionDrawings');
    else if (!duplicate) return value;
    return duplicate ? text('imageOccurrence', { label, n: duplicate[1] }) : label;
  }

  function imageLabel(value) {
    if (!value || filename.test(value)) return value;
    if (pagePosition.test(value)) return evidenceLocation(value);
    const parts = value.split('、');
    const labels = parts.map(part => imagePart(part.trim()));
    return labels.some((part, i) => part !== parts[i].trim()) ? labels.join(text('listSeparator')) : value;
  }

  function evidenceLocation(value, heading) {
    if (!value || filename.test(value)) return value;
    if (!heading && /^\d+$/.test(value)) return value;
    const offsets = sourceOffset.exec(value);
    if (offsets) return text('sourceCharacters', { n: offsets[1] });
    const numbered = claimNumber.exec(value);
    if (numbered) return text('claimNumber', { n: numbered[1] });
    if (Object.hasOwn(sections, value)) return text(sections[value]);
    const section = textPosition.exec(value);
    if (section) {
      const name = text(sections[section[1]]);
      return section[2] ? name + ' ' + section[2] : name + ' · ' + text('paragraphNumber', { n: section[3] });
    }
    if (value.includes('、') && !heading) {
      const parts = value.split('、').map(part => part.trim());
      if (figureName.test(parts[0]) && parts.every(part => figureName.test(part) || printedFigure.test(part))) {
        return imageLabel(value);
      }
      const formatted = parts.map(part => evidenceLocation(part));
      if (formatted.some((part, i) => part !== parts[i])) return formatted.join(text('listSeparator'));
    }
    const page = pagePosition.exec(value);
    const label = imageLabel(page ? page[1] ?? '' : value);
    const extra = page && text('pdfPage', { n: page[2] });
    const title = heading && imageLabel(heading);
    return [...new Set([label, extra])].filter(part => part && part !== title).join(' · ');
  }

  function evidenceProse(value) {
    if (!value || !/[\p{Script=Han}도]/u.test(value)) return value ?? '';
    return value.replace(inline, (part, ...args) => {
      const { locator, extension } = args.at(-1);
      return locator && !extension ? evidenceLocation(locator) : part;
    });
  }
  return { imageLabel, evidenceLocation, evidenceProse };
}
