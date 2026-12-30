# Codex Code Mode 原图交接 / Save original figures

在同时提供 `read_mcp_resource`、`exec_command` 和 `write_stdin` 的 Codex Code Mode 中使用。任务根目录的 `report-data.json` 按相对路径指向定稿 CC 回执。将示例前三项替换为当前服务名、任务根目录和本包脚本路径。原件由代码直接送入接收脚本的标准输入，对话只输出保存摘要。

In Codex Code Mode, set the active server, task directory and bundled script below. Resolve the final CC receipts relative to `report-data.json`. Stream originals directly to the receiver via stdin. Emit only save summaries.

```js
// 替换为当前任务的实际值 / Use actual task values.
const server = 'SERVER';
const workdir = '/TASK';
const script = '/SKILL/assets/codex-image.mjs';
const run = (mode, tty = false) => tools.exec_command({
  cmd: "node '" + script.replaceAll("'", "'\\''") + "' " + mode,
  workdir, tty, yield_time_ms: tty ? 500 : 10000
});
const list = await run('--missing');
if (list.exit_code !== 0) throw Error('Check report-data.json and CC receipts');
async function save(uri) {
  const raw = await tools.read_mcp_resource({ server, uri });
  const result = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const item = result.contents?.find(r => r.uri === uri);
  if (!item?.blob || /[^A-Za-z0-9+/=]/.test(item.blob)) throw Error('Incomplete original');
  const line = JSON.stringify({contents: [{uri, mimeType: item.mimeType, blob: item.blob}]}) + '\n';
  let p = await run('--save', true);
  if (p.session_id && !p.output.includes('READY'))
    p = await tools.write_stdin({session_id: p.session_id, chars: '', yield_time_ms: 2000});
  if (!p.session_id || !p.output.includes('READY')) throw Error('Image receiver unavailable');
  p = await tools.write_stdin({session_id: p.session_id, chars: line, yield_time_ms: 1000});
  while (p.session_id)
    p = await tools.write_stdin({session_id: p.session_id, chars: '', yield_time_ms: 1000});
  if (p.exit_code !== 0) throw Error('Original failed validation');
  text(JSON.parse(p.output));
}
for (const uri of JSON.parse(list.output)) {
  try { await save(uri); }
  catch { text({uri, saved: false}); }
}
```

重跑 `--missing` 只补未通过校验的图。清单为空后用同目录生成报告，核对最终 HTML 的嵌图字节与原回执。若运行时不提供完整结果或仍有缺图，按 HST-8 记录受影响的格和结论范围。

Rerun `--missing` to retry only unresolved figures. When empty, generate the report in the same workspace and verify embedded bytes against receipts. Apply HST-8 to any remaining gap.
