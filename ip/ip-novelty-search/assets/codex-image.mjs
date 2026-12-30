// 在任务目录运行。只接收当前宿主读出的资源，路径和校验值来自定稿回执。
import { readFile } from 'node:fs/promises';
import { collectReportImages, originalPath } from './report-images.mjs';
import { downloadOriginal, hasOriginal } from './report-image-download.mjs';

async function readResource(maxBytes) {
  const input = process.stdin;
  // 关闭终端回显和行长度限制，收到 READY 后宿主才可发送原图。
  if (input.isTTY) {
    input.setRawMode(true);
    console.log('READY');
  }
  const timeout = setTimeout(() => input.destroy(Error('Timed out waiting for the original figure')), 30000);
  let line = '';
  try {
    input.setEncoding('utf8');
    for await (const chunk of input) {
      line += chunk;
      if (line.length > maxBytes) throw Error('Figure response exceeds the expected receipt size');
      if (chunk.includes('\n')) break;
    }
  } finally {
    clearTimeout(timeout);
    if (input.isTTY && !input.destroyed) input.setRawMode(false);
  }
  try {
    return JSON.parse(line);
  } catch {
    throw Error('Incomplete figure response. Pass one line of JSON directly from Code Mode.');
  }
}

async function main(mode) {
  const directory = process.cwd();
  const data = JSON.parse(await readFile('report-data.json', 'utf8'));
  if (!data.ccReceipts?.length) throw Error('Specify the final CC receipt in report-data.json');
  const { required } = await collectReportImages(data, directory);
  if (mode === '--missing') {
    const missing = [];
    for (const asset of required) {
      if (await hasOriginal(asset, directory)) continue;
      if (!Number.isSafeInteger(asset.size_bytes) || asset.size_bytes <= 0)
        throw Error('Supply the byte count from the figure receipt for the same edition');
      missing.push(asset.uri);
    }
    console.log(JSON.stringify(missing));
    return;
  }
  if (mode !== '--save') throw Error('Specify --missing or --save');
  const maxSize = Math.max(0, ...required.map(a => a.size_bytes || 0));
  const result = await readResource(4 * Math.ceil(maxSize / 3) + 65536);
  const item = Array.isArray(result?.contents) && result.contents.length === 1 ? result.contents[0] : null;
  const asset = required.find(a => a.uri === item?.uri);
  if (!asset || !Number.isSafeInteger(asset.size_bytes) || asset.size_bytes <= 0)
    throw Error('Resource does not match the final figure list or lacks a byte count');
  await downloadOriginal(asset, directory, () => result);
  console.log(JSON.stringify({
    path: originalPath(asset), size_bytes: asset.size_bytes, sha256: asset.ref.slice(6),
  }));
}

main(process.argv[2]).catch(error => {
  console.error(error instanceof SyntaxError ? 'Invalid report data or receipt JSON' : error.message);
  process.exitCode = 1;
});
