// Save original resources through the host's existing MCP connection.
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { collectReportImages, originalPath, verifyOriginal } from './report-images.mjs';

function decode(blob, asset) {
  if (typeof blob !== 'string' || !blob || blob.length % 4 || /[^A-Za-z0-9+/=]/.test(blob))
    throw Error('Incomplete Base64 data for ' + asset.uri);
  const bytes = Buffer.from(blob, 'base64');
  if (bytes.toString('base64') !== blob) throw Error('Could not decode Base64 data for ' + asset.uri);
  return verifyOriginal(bytes, asset);
}

export async function downloadReportImages(data, directory, readResource) {
  const { required } = await collectReportImages(data, directory);
  const failures = [];
  if (typeof readResource !== 'function') throw Error('The host must provide a function to read complete original figures');
  for (const asset of required) {
    try {
      await downloadOriginal(asset, directory, readResource);
    } catch (error) {
      failures.push(asset.uri + ' ' + error.message);
    }
  }
  if (failures.length) throw Error('Failed to download the following original figures. Reuse verified files.\n' + failures.join('\n'));
  return required.length;
}

export async function hasOriginal(asset, directory) {
  const file = resolve(directory, originalPath(asset));
  const saved = await readFile(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (saved) {
    try {
      verifyOriginal(saved, asset);
      return true;
    } catch {
      // Only replace a corrupt file after the newly downloaded original passes verification.
    }
  }
  return false;
}

export async function downloadOriginal(asset, directory, readResource) {
  if (await hasOriginal(asset, directory)) return;
  const file = resolve(directory, originalPath(asset));
  const response = await readResource(asset.uri);
  const reply = typeof response === 'string' ? JSON.parse(response) : response;
  const item = reply?.contents?.find((r) => r.uri === asset.uri && r.mimeType === asset.mime_type);
  if (!item) throw Error('The resource did not return the matching original figure');
  const bytes = decode(item.blob, asset);
  await mkdir(dirname(file), { recursive: true });
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, bytes, { flag: 'wx' });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}
