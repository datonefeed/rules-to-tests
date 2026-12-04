// Sinh tests/regression/forbid-baseline.mjs từ rule-lint.mjs ở MỘT thẻ phát hành: chép nguyên văn
// thân các hàm luật cấm của thẻ đó (`COPIED`), cộng một hàm bọc `baselineForbid` VIẾT TAY ở khuôn dưới.
// Hàm bọc không chép được từ thẻ (ở thẻ, phần đó nằm lẫn trong `checkRule`), nên bài kiểm hồi quy đối
// chiếu nó với chính `runRules` của thẻ trên toàn bộ bộ ca - không tin vào khuôn này.
// Nối chuỗi, không String.replace.
// Chạy ở gốc repo, sau khi gắn thẻ: node tests/regression/make-baseline.mjs . <thẻ vừa phát hành>
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'

/** Nạp `scripts/rule-lint.mjs` của thẻ `tag` thành module. Ném lỗi nếu kho không có thẻ đó. */
export async function loadTagModule(repo, tag) {
  const src = execFileSync('git', ['-C', repo, 'show', `${tag}:scripts/rule-lint.mjs`], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const tmp = join(mkdtempSync(join(tmpdir(), 'baseline-')), 'rule-lint.mjs')
  writeFileSync(tmp, src)
  return import(pathToFileURL(tmp).href)
}

/**
 * Toàn bộ NỘI DUNG file mốc sinh từ thẻ `tag`. Bài kiểm hồi quy so NGUYÊN VĂN cả file với kết quả hàm
 * này, nên sửa tay file mốc (kể cả hàm bọc) là đỏ. Sửa CẢ khuôn ở đây lẫn file mốc cho khớp nhau thì
 * phép so nguyên văn không thấy - phần đó do bài đối chiếu hàm bọc với `runRules` của thẻ bắt.
 */
export async function renderBaseline(repo, tag) {
const mod = await loadTagModule(repo, tag)
const NAMES = ['forbidViews', 'stripComments', 'stripCommentsLexed', 'decodeSource']
for (const n of NAMES) if (typeof mod[n] !== 'function') throw new Error(`thẻ ${tag} không có hàm ${n}`)

const head = `/**
 * Luật cấm (\`forbid\`) của BẢN ĐÃ PHÁT HÀNH GẦN NHẤT - mốc của bài kiểm hồi quy
 * \`tests/forbid-regression.test.mjs\`.
 *
 * Bản mới không được XANH hơn mốc này ở ca nào trong \`forbid-cases.json\`, trừ ca ghi ở
 * \`forbid-exceptions.json\` (lý do + ngày). Đây là điều kiện phát hành từ v0.3.1.
 *
 * KHI PHÁT HÀNH một bản mới: sau khi gắn thẻ, sinh lại file này từ thẻ vừa phát hành
 * (\`node tests/regression/make-baseline.mjs . <thẻ>\`), chạy bài kiểm, và dọn
 * \`forbid-exceptions.json\` (ngoại lệ nào không còn đúng thì bài kiểm tự đỏ).
 *
 * Các hàm trong \`COPIED\` là bản chép NGUYÊN VĂN của \`scripts/rule-lint.mjs\` ở thẻ \`${tag}\`; hàm bọc
 * \`baselineForbid\` dưới cùng là khuôn viết tay trong \`make-baseline.mjs\`. Khi kho có thẻ (CI lấy đủ lịch
 * sử, và trên CI thiếu thẻ là ĐỎ), bài kiểm (1) sinh lại TOÀN BỘ file này và so nguyên văn, (2) đối chiếu
 * \`baselineForbid\` với \`runRules\` của chính thẻ trên mọi ca.
 */
export const BASELINE_TAG = '${tag}'

/** Tên các hàm được chép nguyên văn từ thẻ. */
export const COPIED = ${JSON.stringify(NAMES)}
`
const fns = NAMES.map((n) => 'export ' + mod[n].toString()).join('\n\n')
const tail = `

/** ${tag}: đỏ khi mẫu khớp ở BẤT KỲ cách đọc nào của forbidViews - cách checkRule của thẻ làm. */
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
