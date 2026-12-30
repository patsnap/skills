// 在任务根目录运行。标准输入为一行 [完整入参, 原始回执]，标准输出只含握手和校验摘要。
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { TextDecoder } from 'node:util';

async function receive(input) {
  if (input.isTTY) {
    input.setRawMode(true);
    console.log('RECEIPT_READY');
  }
  const timer = setTimeout(() => input.destroy(new Error('timeout')), 60000);
  const chunks = [];
  try {
    for await (const chunk of input) {
      chunks.push(chunk);
      if (chunk.includes(10)) break;
    }
  } finally {
    clearTimeout(timer);
    if (input.isTTY && !input.destroyed) input.setRawMode(false);
  }
  const pair = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  if (!Array.isArray(pair) || pair.length !== 2 ||
      !pair.every(x => x && typeof x === 'object' && !Array.isArray(x))) {
    throw new Error('invalid pair');
  }
  return pair.map(x => Buffer.from(JSON.stringify(x)));
}

const names = ['request.json', 'response.json'];

async function verify(dir, buffers) {
  const files = {};
  for (const [i, name] of names.entries()) {
    const path = dir + '/' + name;
    if (!(await lstat(path)).isFile()) throw new Error('not a file');
    const bytes = await readFile(path);
    if (!bytes.equals(buffers[i])) throw new Error('mismatch');
    JSON.parse(bytes.toString('utf8'));
    files[name] = {
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
  }
  return files;
}

async function save(dir, buffers) {
  await mkdir('calls', { recursive: true, mode: 0o700 });
  if (!(await lstat('calls')).isDirectory()) throw new Error('invalid workspace');
  // 回执已提交但确认消息丢失时，复验同一份文件，保留不同调用的原件。
  const existing = await lstat(dir).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (existing) {
    if (!existing.isDirectory()) throw new Error('invalid directory');
    return verify(dir, buffers);
  }
  const temp = await mkdtemp('calls/.saving-');
  try {
    for (const [i, name] of names.entries()) {
      await writeFile(temp + '/' + name, buffers[i], { flag: 'wx', mode: 0o600 });
    }
    await verify(temp, buffers);
    await rename(temp, dir);
  } catch (error) {
    await rm(temp, { recursive: true, force: true });
    throw error;
  }
  return verify(dir, buffers);
}

async function main(id) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(id ?? '')) throw new Error('invalid id');
  const dir = 'calls/' + id;
  const buffers = await receive(process.stdin);
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const files = await save(dir, buffers);
      console.log('RECEIPT_OK ' + JSON.stringify({ dir, attempt, files }));
      return;
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

main(process.argv[2]).catch(error => {
  // JSON 解析错误可能附带原文。
  console.error('RECEIPT_FAILED ' + (error.code || error.name));
  process.exitCode = 1;
});
