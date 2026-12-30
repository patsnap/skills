# 回执保存 / Save receipts

首次取文或比对前读取本页。在同一个 Code Mode `exec` 中原样使用下方函数。将当前 Skill 的 `assets/save-receipt.mjs` 绝对路径、当前任务根目录、唯一调用 ID、工具函数和完整入参传给 `callSaved`。首调、超限拆出的每个子批和业务重试各用新 ID。保存失败只用原 ID 和缓存原文重传，禁止为补文件重新取文或比对。

Read before the first read or comparison. Use this function verbatim in the same Code Mode `exec`. Pass the absolute path of this Skill's `assets/save-receipt.mjs`, task root, unique call ID, tool function and complete arguments. Give each new call, split batch and business retry its own ID. On storage failure retry only the cached payload under the same ID. Never repeat a tool call to recover files.

```js
async function callSaved(script, workdir, id, invoke, args) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(id)) throw Error('Invalid call ID');
  const key = 'receipt/' + workdir + '/' + id;
  const cached = load(key);
  if (cached && cached.args !== JSON.stringify(args)) throw Error('Call ID conflict');
  const raw = cached ? cached.raw : await invoke(args);
  const line = JSON.stringify([args, raw]) + '\n';
  const cmd = "node '" + script.replaceAll("'", "'\\''") + "' " + id;
  for (let n = 0; n < 2; n++) {
    try {
      let p = await tools.exec_command({cmd, workdir, tty: true, yield_time_ms: 500});
      if (p.session_id && !p.output.includes('RECEIPT_READY'))
        p = await tools.write_stdin({session_id:p.session_id, chars:'', yield_time_ms:3000});
      if (!p.session_id || !p.output.includes('RECEIPT_READY')) continue;
      p = await tools.write_stdin({session_id:p.session_id, chars:line, yield_time_ms:3000});
      let output = p.output;
      while (p.session_id) {
        p = await tools.write_stdin({session_id:p.session_id, chars:'', yield_time_ms:3000});
        output += p.output;
      }
      const ok = output.match(/^RECEIPT_OK (.+)$/m);
      if (p.exit_code === 0 && ok) {
        const saved = JSON.parse(ok[1]);
        if (saved.dir !== 'calls/' + id || !saved.files['request.json'] || !saved.files['response.json']) continue;
        text(saved);
        return raw;
      }
    } catch {}
  }
  store(key, {args:JSON.stringify(args), raw});
  throw Error('Receipt not verified: ' + id + '. Retry storage only.');
}
```

调用形式 / Usage

```js
const result = await callSaved(script, workdir, id, input => tools.ACTUAL_TOOL(input), args);
const code = result.structuredContent?.error?.code;
```

以宿主的真实工具名替换 `ACTUAL_TOOL`。只有 `PAYLOAD_TOO_LARGE` 触发 HST-4 拆批。保存仍失败时报告缺口，继续独立步骤。

Replace `ACTUAL_TOOL` with the actual host tool. Only `PAYLOAD_TOO_LARGE` triggers HST-4 splitting. Report persistent storage gaps and continue independent steps.
