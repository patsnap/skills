// Emit only arguments for the Worker's task tool. The report process reads files separately.
import { readFile } from 'node:fs/promises';
import { collectReportImages } from './report-images.mjs';

const [server] = process.argv.slice(2);
if (!server?.trim()) throw Error('Specify the MCP server that returned the patent materials for this task');
const data = JSON.parse(await readFile('report-data.json', 'utf8'));
if (!data.ccReceipts?.length) throw Error('Specify the final CC receipt in report-data.json in the task root');
const { required } = await collectReportImages(data, process.cwd());
const requests = required.map((asset) => {
  if (!Number.isSafeInteger(asset.size_bytes) || asset.size_bytes <= 0)
    throw Error('Supply the byte count from the original figure receipt for  ' + asset.uri);
  return {
    server,
    uri: asset.uri,
    expected_size_bytes: asset.size_bytes,
    expected_sha256: asset.ref.slice('image:'.length),
  };
});
console.log(JSON.stringify(requests, null, 2));
