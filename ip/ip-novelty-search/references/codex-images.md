# Save original figures

In Codex Code Mode, set the active server, task directory and bundled script below. Resolve the final CC receipts relative to `report-data.json`. Stream originals directly to the receiver via stdin. Emit only save summaries.

```js
// Use actual task values.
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

Rerun `--missing` to retry only unresolved figures. When empty, generate the report in the same workspace and verify embedded bytes against receipts. Apply HST-8 to any remaining gap.
