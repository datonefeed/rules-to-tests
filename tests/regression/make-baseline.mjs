// Sinh tests/regression/forbid-baseline.mjs từ rule-lint.mjs ở MỘT thẻ phát hành: chép nguyên văn
// thân các hàm mà luật cấm của thẻ đó dùng. Nối chuỗi, không String.replace.
// Chạy ở gốc repo, sau khi gắn thẻ: node tests/regression/make-baseline.mjs . <thẻ vừa phát hành>
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

const [, , repo, tag] = process.argv
const src = execFileSync('git', ['-C', repo, 'show', `${tag}:scripts/rule-lint.mjs`], { encoding: 'utf8' })
const tmp = join(mkdtempSync(join(tmpdir(), 'baseline-')), 'rule-lint.mjs')
writeFileSync(tmp, src)
const mod = await import(pathToFileURL(tmp).href)
const NAMES = ['forbidViews', 'stripComments', 'stripCommentsLexed', 'decodeSource']
for (const n of NAMES) if (typeof mod[n] !== 'function') throw new Error(`thẻ ${tag} không có hàm ${n}`)

const head = `/**
 * Luật cấm (\`forbid\`) của BẢN ĐÃ PHÁT HÀNH GẦN NHẤT - mốc của bài kiểm hồi quy
 * \`tests/forbid-regression.test.mjs\`.
 *
 * Bản mới không được XANH hơn mốc này ở ca nào trong \`forbid-cases.json\`, trừ ca ghi ở
 * \`forbid-exceptions.json\` (lý do + ngày). Đây là điều kiện phát hành từ v0.3.1.
 *
 * KHI PHÁT HÀNH một bản mới: sau khi gắn thẻ, sinh lại file này từ thẻ vừa phát hành (chép NGUYÊN VĂN
 * các hàm luật cấm của thẻ đó dùng, không viết lại), đổi \`BASELINE_TAG\`, chạy bài kiểm, và dọn
 * \`forbid-exceptions.json\` (ngoại lệ nào không còn đúng thì bài kiểm tự đỏ).
 *
 * Các hàm dưới là bản chép NGUYÊN VĂN của \`scripts/rule-lint.mjs\` ở thẻ \`${tag}\`; bài kiểm đối chiếu
 * từng hàm với thẻ thật khi kho có thẻ (CI lấy đủ lịch sử).
 */
export const BASELINE_TAG = '${tag}'

/** Tên các hàm được chép - bài kiểm đối chiếu đúng danh sách này với thẻ. */
export const COPIED = ${JSON.stringify(NAMES)}
`
const fns = NAMES.map((n) => 'export ' + mod[n].toString()).join('\n\n')
const tail = `

/** ${tag}: đỏ khi mẫu khớp ở BẤT KỲ cách đọc nào của forbidViews - đúng cách checkRule của thẻ làm. */
export function baselineForbid(buf, file, pattern, flags = '') {
  const raw = decodeSource(buf).replaceAll('\\r\\n', '\\n')
  const plain = buf.toString('utf8').replaceAll('\\r\\n', '\\n')
  return forbidViews(raw, plain, file).some((v) => new RegExp(pattern, flags.replace(/g/g, '')).test(v))
}
`
writeFileSync(join(repo, 'tests', 'regression', 'forbid-baseline.mjs'), head + '\n' + fns + tail)
console.log('ok', tag, NAMES.join(', '))
