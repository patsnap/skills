// Resolve cited drawings from final CC receipts for downloading and offline report generation.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { literatureKey, literatureMaterial } from './report-literature.mjs';

const legacyImageUris = [
  /^patent:\/\/patent_id\/[\w-]{1,160}\/image_id\/[\w-][\w.-]{0,159}$/,
  /^patent:\/\/patent_id\/[\w-]{1,160}\/pdf\/[a-f0-9]{64}\/page\/v1\/[1-9][0-9]{0,8}\/[a-f0-9]{64}$/,
  /^novelty-asset:\/\/(?:assets|host)\/[a-f0-9]{32}\.(?:png|jpg)$/,
  /^novelty-asset:\/\/pdf-page\/(?:assets|host)\/[a-f0-9]{32}\.pdf\/[a-f0-9]{64}\/v1\/[1-9][0-9]{0,8}\/[a-f0-9]{64}$/,
];
const extensions = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

function acceptsImageUri(uri, receiptAsset) {
  if (typeof uri !== 'string') return false;
  if (legacyImageUris.some(pattern => pattern.test(uri))) return true;
  // Only the originating publication's asset descriptor can authorize a new resource path.
  return /^(?:patent|novelty-asset):\/\/[^\s/?#]+(?:[/?#]\S*)?$/u.test(uri) &&
    Boolean(receiptAsset?.ref) && Number.isSafeInteger(receiptAsset.size_bytes) && receiptAsset.size_bytes > 0;
}

function at(items, index) {
  if (!Number.isInteger(index) || index < 0 || index >= items.length) throw Error('Invalid CC receipt index');
  return items[index];
}

export const publicationKey = number => /^(paper|website):/u.test(number) ? number : number?.replace(/[\s-]/gu, '').toUpperCase();

// 与后端 source_index.build 的 positions-v1 一致。按回执中的完整图序列计数，
// 同一份字节可以出现在不同页或重复出现。证据编号用于定位，URI 用于取图。
function imagePositions(publication, images) {
  const positions = new Map(), counts = new Map();
  for (const image of images) {
    const ref = image.asset_ref || image.ref;
    const page = image.pdf_page ?? null;
    if (!ref) continue;
    const key = JSON.stringify([ref, page]);
    const occurrence = (counts.get(key) ?? 0) + 1;
    counts.set(key, occurrence);
    const identity = ['positions-v1', publication, ref, page, occurrence];
    positions.set('image-' + digest(JSON.stringify(identity)), image);
  }
  return positions;
}

// Read verdicts and cited images from both current CC table formats and expanded receipts.
function receiptDocuments(payload) {
  const rows = payload?.results;
  if (!Array.isArray(rows) && !['cc-table-v1', 'cc-table-v2'].includes(rows?.format))
    throw Error('Provide a complete CC table or an expanded CC receipt');
  function unpack(row) {
    const keys = at(rows.headers, row[0]);
    if (row.length !== keys.length + 1) throw Error('CC row does not match the header');
    return Object.fromEntries(keys.map((key, i) => [key, row[i + 1]]));
  }
  return (Array.isArray(rows) ? rows : rows.documents)
    .filter(d => d.result || (d.status === 'failed' && d.error?.type === 'MaterialInsufficient' &&
      d.diagnostics?.comparisons?.length))
    .map((d) => {
      const document = d.result || d.diagnostics;
      const { material, comparisons, evidence_table } = document;
      const assets = material?.assets || [];
      const images = (material?.patent_images || []).map((row) => {
        if (!Array.isArray(row)) return row;
        const asset = at(assets, row[0]),
          fields = unpack(row[1]);
        return { ...fields, ref: asset.ref, uri: fields.uri === 0 ? asset.uri : fields.uri };
      });
      const labels = new Map(images.map((image) => [image.uri, image.label]));
      const cells = comparisons.map((row) => {
        if (!Array.isArray(row)) return row;
        const cell = unpack(row);
        const evidence = cell.evidence.map((index) => {
          const ev = unpack(at(evidence_table, index));
          if (Number.isInteger(ev.image_label)) ev.image_label = at(images, ev.image_label).label;
          if (ev.position) {
            ev.position = unpack(ev.position);
            const id = ev.position.source_id;
            if (Number.isInteger(id)) ev.position.source_id = at(images, id).uri;
          }
          return ev;
        });
        return { ...cell, feature: at(rows.features, cell.feature), evidence };
      });
      if (!d.result && !cells.some(cell => cell.judgment === null))
        throw Error('Pending document diagnostics must identify the unresolved features');
      const patent = document.patent;
      if ((patent?.publication_number && d.publication_number &&
           publicationKey(patent.publication_number) !== publicationKey(d.publication_number)) ||
          (patent?.patent_id && d.patent_id && patent.patent_id !== d.patent_id))
        throw Error('Conflicting document identifiers in the CC receipt');
      if (d.source && (patent?.publication_number || d.publication_number || d.patent_id || patent?.patent_id))
        throw Error('Document source conflicts with the patent identifier');
      const publication = d.source ? literatureKey(d.source) : patent?.publication_number || d.publication_number;
      const positions = imagePositions(document.evidence_publication_number || publication, images);
      return { publication, source: d.source, document, unresolved: !d.result, patentId: patent?.patent_id || d.patent_id, assets, labels, cells, positions };
    });
}

// 与后端 comparison_sha256 一致，忽略对象中值为 null 的可选字段，保留数组顺序。
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().filter(k => value[k] != null).map(k => [k, canonical(value[k])]));
}

export const digest = (value) => createHash('sha256').update(value).digest('hex');
export const fingerprint = (row) => digest(JSON.stringify(canonical(row)));

function originalHash(cell, original, fail) {
  // v2 长引文仅保留节选，须用已复原且与 CC 指纹一致的原句计算整格哈希。
  const evidence = cell.evidence.map((item, i) => {
    if (!('quote_preview' in item || 'quote_sha256' in item)) return item;
    const { quote_preview, quote_sha256, ...rest } = item;
    const quote = original?.evidence?.[i]?.quote;
    if (!quote || !quote_preview || !quote.startsWith(quote_preview) || digest(quote) !== quote_sha256) fail();
    return { ...rest, quote };
  });
  return fingerprint({ ...cell, evidence });
}

function checkVerdict(cell, fact, original, review, publication) {
  const same = (a, b) => a.feature === b.feature &&
    (a.judgment ?? null) === (b.judgment ?? null) && (a.disclosure_type ?? null) === (b.disclosure_type ?? null);
  const fail = () => { throw Error(publication + ' ' + cell.feature + ' has a judgment, evidence or review link that differs from the receipt'); };
  if (original && !same(cell, original)) fail();
  if (!review) {
    if (!same(cell, fact)) fail();
    return;
  }
  const revised = review.reviewed_comparison;
  const completed = ['upheld', 'overturned', 'corrected'].includes(review.status);
  if (completed || review.status === 'material_insufficient' || review.comparison_sha256 != null) {
    const hash = originalHash(cell, original, fail);
    if (review.comparison_sha256 !== hash || (original && fingerprint(original) !== hash)) fail();
  }
  if (completed) {
    if (!['disclosed', 'not_disclosed', 'not_mentioned'].includes(revised?.judgment) ||
        !same(revised, fact) ||
        (review.status === 'upheld') !== (revised.judgment === cell.judgment) ||
        !Array.isArray(revised.evidence) || !Array.isArray(fact.evidence) ||
        fingerprint(revised.evidence) !== fingerprint(fact.evidence)) fail();
    if (review.status !== 'upheld' && !original) fail();
    if (revised.judgment !== 'not_mentioned' && !revised.evidence.length) fail();
    return;
  }
  if (fact.feature !== cell.feature) fail();
  if (fact.judgment === null && fact.disclosure_type == null) return;
  // 同版核读只允许有定位、有理由和影响说明地沿用 CC，不能把失败当作维持或自行改判。
  const resolution = review.resolution;
  if (!same(cell, fact) || !resolution?.reason?.trim() || !resolution.impact?.trim() ||
      !resolution.source_id || !fact.evidence?.some(e => e.position?.source_id === resolution.source_id) ||
      !cell.evidence.some(e => e.position?.source_id === resolution.source_id)) fail();
}

export function verifyOriginal(bytes, asset) {
  if ((asset.size_bytes != null && bytes.length !== asset.size_bytes) ||
      'image:' + createHash('sha256').update(bytes).digest('hex') !== asset.ref)
    throw Error('Figure size or SHA-256 differs from the receipt for ' + asset.uri);
  return bytes;
}

export function originalPath(asset) {
  return 'assets/' + asset.ref.slice(6) + '.' + extensions[asset.mime_type];
}

// 组装与最终渲染共用同一份回执解码和失败分类。
export async function readComparisonReceipt(directory, path) {
  const receipt = JSON.parse(await readFile(resolve(directory, path), 'utf8'));
  const payload = receipt.structuredContent ?? receipt;
  let business = payload;
  if ('contract_version' in payload) {
    const failedComparison = payload.status === 'error' && payload.error?.code === 'NOVELTY_COMPARISON_FAILED' &&
      payload.data?.status === 'failed';
    if (payload.contract_version !== 1 || typeof payload.correlation_id !== 'string' ||
        (!failedComparison && !['ok', 'partial', 'empty'].includes(payload.status)) || !payload.data)
      throw Error('Invalid CC receipt version, status or data');
    business = payload.data;
  }
  const documents = receiptDocuments(business);
  if (payload.status === 'error' && documents.some(d => !d.unresolved))
    throw Error('A failed receipt cannot establish a completed comparison');
  return { business, documents };
}

export function factHash(publication, fact) {
  return fingerprint([publicationKey(publication), fact]);
}

export async function collectReportImages(data, directory) {
  if (!data.ccReceipts?.length) {
    if (data.schema === 'novelty.report-data.v2' && data.materials?.length !== 0) throw Error('Specify final CC receipts in ccReceipts');
    return { required: [], materials: data.materials };
  }
  if (!['novelty.report-data.v1', 'novelty.report-data.v2'].includes(data.schema))
    throw Error('Unsupported report data version');
  if (!Array.isArray(data.materials)) throw Error('ccReceipts requires materials for each document');
  const required = new Map();
  const seen = new Set();
  const sources = new Map(data.materials.map((source) => [publicationKey(source.publication_number), { ...source }]));
  if (sources.size !== data.materials.length) throw Error('Duplicate document');
  for (const path of data.ccReceipts) {
    const { documents } = await readComparisonReceipt(directory, path);
    for (const doc of documents) {
      const source = sources.get(publicationKey(doc.publication));
      if (!source) continue;
      if (data.ccByPublication && data.ccByPublication[source.publication_number] !== path) continue;
      if (doc.source || source.literature) {
        if (!doc.source || !source.literature || source.reviews) throw Error('Document source mismatch');
        const verified = literatureMaterial(doc);
        for (const key of Object.keys(verified))
          if (fingerprint([verified[key]]) !== fingerprint([source[key]])) throw Error('Reviewed material differs from the comparison receipt for ' + key);
      }
      if (doc.unresolved) source.comparisonState = 'failed';
      if (doc.patentId && source.patent_id && doc.patentId !== source.patent_id)
        throw Error('CC and report patent IDs differ for ' + doc.publication);
      const compared = doc.document.patent;
      if ((compared?.publication_date && compared.publication_date !== source.publication_date) ||
          (doc.document.evidence_publication_number &&
           publicationKey(doc.document.evidence_publication_number) !== publicationKey(doc.publication)))
        throw Error(doc.publication + ' has conflicting publication dates or citation editions in the comparison and read receipts');
      if (seen.has(source)) throw Error('Select one effective CC receipt for ' + doc.publication);
      seen.add(source);
      const assets = new Map(doc.assets.map((a) => [a.uri, a]));
      const savedFigures = new Map((source.images || []).map((f) => [f.uri, f]));
      const figures = new Map();
      const features = new Set(doc.cells.map(cell => cell.feature));
      if (
        features.size !== doc.cells.length ||
        features.size !== data.plan.features.length ||
        data.plan.features.some((f) => !features.has(f))
      )
        throw Error('CC and report feature lists differ for ' + doc.publication);
      for (const cell of doc.cells) {
        const { feature } = cell;
        const fact = source.effective[feature];
        if (!fact) throw Error('CC and report features differ for ' + doc.publication + ' ' + feature);
        const review = source.reviews?.[feature];
        const original = review?.original || source.original_comparisons?.find((c) => c.feature === feature);
        checkVerdict(cell, fact, original, review, doc.publication);
        // 新底稿逐格核对完整理由、引文及定位，历史底稿保留原校验口径。
        if (data.ccByPublication || data.documentAnalysis?.[doc.publication]?.summaryByFeature) {
          const fail = () => { throw Error(doc.publication + ' has effective facts that differ from the receipt'); };
          const baselineFact = review ? original : fact;
          if (!baselineFact || originalHash(cell, baselineFact, fail) !== fingerprint(baselineFact)) fail();
          if (review?.reviewed_comparison && fingerprint(review.reviewed_comparison) !== fingerprint(fact)) fail();
        }
        const baseline = (review && original) || fact;
        const cited = (f) =>
          (f?.evidence || []).filter((e) => e.image_label).map((e) => e.position.source_id);
        const originalIds = cited(cell);
        const saved = new Set(cited(baseline));
        for (const id of originalIds) {
          if (!saved.has(id)) throw Error(doc.publication + ' ' + feature + ' omits the original CC figure ' + id);
        }
        for (const sourceId of new Set([...originalIds, ...cited(fact), ...cited(original)])) {
          const image = doc.positions.get(sourceId);
          const uri = image?.uri ?? sourceId;
          const owner = /^patent:\/\/patent_id\/([^/]+)\//.exec(uri)?.[1];
          if (owner && source.patent_id && owner !== source.patent_id)
            throw Error(doc.publication + ' cites a figure or PDF page from a different edition');
          const previous = savedFigures.get(uri);
          const receiptAsset = assets.get(uri);
          const asset = receiptAsset || previous;
          const ref = asset?.ref || (previous?.sha256 && 'image:' + previous.sha256);
          if (
            !acceptsImageUri(uri, receiptAsset) ||
            !/^image:[a-f0-9]{64}$/.test(ref) ||
            !Object.hasOwn(extensions, asset?.mime_type)
          )
            throw Error('Missing valid receipt for original figure ' + uri);
          if ((image && (image.asset_ref || image.ref) !== ref) ||
              (previous?.ref && previous.ref !== ref) || (previous?.sha256 && 'image:' + previous.sha256 !== ref))
            throw Error('Conflicting original figure hashes for ' + uri);
          const label = image?.label || doc.labels.get(uri) || previous?.label;
          if (!label) throw Error('Missing figure identifier for ' + uri);
          figures.set(sourceId, { sourceId, uri, ref, label, mime_type: asset.mime_type });
          const existing = required.get(uri);
          if (existing && (
            existing.ref !== ref || existing.mime_type !== asset.mime_type ||
            (existing.size_bytes != null && asset.size_bytes != null && existing.size_bytes !== asset.size_bytes)
          )) throw Error('Conflicting original figure receipts for ' + uri);
          required.set(uri, { ...asset, uri, ref, size_bytes: asset.size_bytes ?? existing?.size_bytes });
        }
      }
      source.images = [...figures.values()];
    }
  }
  for (const source of sources.values())
    if (!seen.has(source)) throw Error('Missing formal comparison receipt for ' + source.publication_number);
  return { required: [...required.values()], materials: [...sources.values()] };
}

export async function prepareReportImages(data, directory) {
  if (!data.ccReceipts?.length && data.schema !== 'novelty.report-data.v2') return data;
  const { required, materials } = await collectReportImages(data, directory);
  const images = {};
  const missing = new Map();
  for (const asset of required) {
    const file = originalPath(asset);
    let bytes;
    try {
      bytes = await readFile(resolve(directory, file));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const reason = data.missingImages?.[asset.uri];
      if (typeof reason !== 'string' || !reason.trim())
        throw Error('Download the cited original figure ' + file + ' (' + asset.uri + ')');
      missing.set(asset.uri, reason.trim());
      continue;
    }
    verifyOriginal(bytes, asset);
    images[asset.ref.slice(6)] = 'data:' + asset.mime_type + ';base64,' + bytes.toString('base64');
  }
  for (const material of materials) {
    for (const image of material.images) {
      if (missing.has(image.uri)) image.missingReason = missing.get(image.uri);
      else image.host_file = originalPath(image);
    }
  }
  return { ...data, materials, images, schema: 'novelty.report-data.v1' };
}
