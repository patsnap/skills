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
  const timeout = setTimeout(() => input.destroy(Error('等待原图输入超时')), 30000);
  let line = '';
  try {
    input.setEncoding('utf8');
    for await (const chunk of input) {
      line += chunk;
      if (line.length > maxBytes) throw Error('原图响应超过回执预期大小');
      if (chunk.includes('\n')) break;
    }
  } finally {
    clearTimeout(timeout);
    if (input.isTTY && !input.destroyed) input.setRawMode(false);
  }
  try {
    return JSON.parse(line);
  } catch {
    throw Error('原图响应不完整，请从 Code Mode 直接传入单行 JSON');
  }
}

async function main(mode) {
  const directory = process.cwd();
  const data = JSON.parse(await readFile('report-data.json', 'utf8'));
  if (!data.ccReceipts?.length) throw Error('请在 report-data.json 中指定定稿 CC 回执');
  const { required } = await collectReportImages(data, directory);
  if (mode === '--missing') {
    const missing = [];
    for (const asset of required) {
      if (await hasOriginal(asset, directory)) continue;
      if (!Number.isSafeInteger(asset.size_bytes) || asset.size_bytes <= 0)
        throw Error('请从同版取图回执补齐原图字节数');
      missing.push(asset.uri);
    }
    console.log(JSON.stringify(missing));
    return;
  }
  if (mode !== '--save') throw Error('请指定 --missing 或 --save');
  const maxSize = Math.max(0, ...required.map(a => a.size_bytes || 0));
  const result = await readResource(4 * Math.ceil(maxSize / 3) + 65536);
  const item = Array.isArray(result?.contents) && result.contents.length === 1 ? result.contents[0] : null;
  const asset = required.find(a => a.uri === item?.uri);
  if (!asset || !Number.isSafeInteger(asset.size_bytes) || asset.size_bytes <= 0)
    throw Error('该资源与定稿原图清单不匹配或缺少字节数');
  await downloadOriginal(asset, directory, () => result);
  console.log(JSON.stringify({
    path: originalPath(asset), size_bytes: asset.size_bytes, sha256: asset.ref.slice(6),
  }));
}

main(process.argv[2]).catch(error => {
  console.error(error instanceof SyntaxError ? '报告数据或回执 JSON 无效' : error.message);
  process.exitCode = 1;
});
