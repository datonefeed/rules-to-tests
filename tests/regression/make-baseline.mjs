// Sinh tests/regression/forbid-baseline.mjs từ rule-lint.mjs ở MỘT thẻ phát hành: chép nguyên văn
// thân các hàm mà luật cấm của thẻ đó dùng. Nối chuỗi, không String.replace.
// Chạy ở gốc repo, sau khi gắn thẻ: node tests/regression/make-baseline.mjs . <thẻ vừa phát hành>
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

/**
 * Toàn bộ NỘI DUNG file mốc sinh từ thẻ `tag`. Bài kiểm hồi quy gọi đúng hàm này rồi so NGUYÊN VĂN cả
 * file - không chỉ các hàm chép: một người kiểm độc lập sửa tay hàm bọc `baselineForbid` (và rút tên
 * khỏi `COPIED`) mà bài kiểm vẫn xanh khi chỉ đối chiếu từng hàm có tên trong `COPIED`.
 */
export async function renderBaseline(repo, tag) {
const src = execFileSync('git', ['-C', repo, 'show', `${tag}:scripts/rule-lint.mjs`], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
})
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
 * Các hàm dưới là bản chép NGUYÊN VĂN của \`scripts/rule-lint.mjs\` ở thẻ \`${tag}\`. Bài kiểm sinh lại
 * TOÀN BỘ file này từ thẻ thật (\`make-baseline.mjs\`) và so nguyên văn, khi kho có thẻ (CI lấy đủ lịch
 * sử) - sửa tay bất kỳ dòng nào, kể cả hàm bọc dưới cùng, là bài kiểm đỏ.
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
return head + '\n' + fns + tail
}

if (process.argv[1]?.endsWith('make-baseline.mjs')) {
  const [, , repo, tag] = process.argv
  writeFileSync(join(repo, 'tests', 'regression', 'forbid-baseline.mjs'), await renderBaseline(repo, tag))
  console.log('ok', tag)
}
