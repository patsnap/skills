// Emit only arguments for the Worker's task tool. The report process reads files separately.
import { readFile } from 'node:fs/promises';
import { collectReportImages } from './report-images.mjs';

const [server] = process.argv.slice(2);
if (!server?.trim()) throw Error('请指定本任务中返回专利材料的 MCP 服务名');
const data = JSON.parse(await readFile('report-data.json', 'utf8'));
if (!data.ccReceipts?.length) throw Error('请在任务根目录的 report-data.json 中指定定稿 CC 回执');
const { required } = await collectReportImages(data, process.cwd());
const requests = required.map((asset) => {
  if (!Number.isSafeInteger(asset.size_bytes) || asset.size_bytes <= 0)
    throw Error('请从取图回执补齐原图字节数：' + asset.uri);
  return {
    server,
    uri: asset.uri,
    expected_size_bytes: asset.size_bytes,
    expected_sha256: asset.ref.slice('image:'.length),
  };
});
console.log(JSON.stringify(requests, null, 2));
