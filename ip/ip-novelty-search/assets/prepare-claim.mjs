// 从已保存的取材回执构造指定权项的提取参数。只写任务文件，不打印正文。
import { readFileSync, writeFileSync } from 'node:fs'

const [input, publication, number, output] = process.argv.slice(2)
if (!input || !publication || !/^[1-9]\d*$/.test(number) || !Number.isSafeInteger(Number(number)) || !output)
  throw new Error('Usage: node prepare-claim.mjs receipt.json publication_number claim_number args.json')

const receipt = JSON.parse(readFileSync(input, 'utf8'))
const result = receipt.result ?? receipt
const envelope = result.structuredContent ?? result
if (receipt.error || result.isError || envelope.error || (envelope.status && !['ok', 'partial'].includes(envelope.status)))
  throw new Error('Use a successful get_patent_details receipt.')
const { materials } = envelope.data ?? envelope
const matches = materials?.filter(m => m.source?.publication_number === publication)
if (matches?.length !== 1) throw new Error('Expected one matching publication. Check the exact publication number.')
const { sections } = matches[0].source
if (typeof sections?.CLMS !== 'string' || !sections.CLMS.trim())
  throw new Error('Missing CLMS. Retrieve the full text of the same publication.')
// 与后端 source_index.join_sections 保持一致。保留原始空白、换行及段落。
const text = Object.keys(sections).sort().map(key => {
  if (typeof sections[key] !== 'string') throw new Error('Expected original text for each section.')
  return `【${key}】\n${sections[key]}`
}).join('\n\n')
writeFileSync(output, JSON.stringify({ disclosure_text: text, claim_number: Number(number) }),
  { flag: 'wx', mode: 0o600 })
