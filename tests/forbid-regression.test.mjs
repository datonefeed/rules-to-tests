/**
 * BÀI KIỂM HỒI QUY - luật cấm của bản mới KHÔNG được xanh hơn bản đã phát hành gần nhất.
 *
 * Vì sao có: trong đợt sửa trước v0.3.0, ba lần liền một bản sửa "chặt hơn" lại làm luật cấm XANH ở ca
 * mà bản trước đỏ đúng - và cả ba lần chỉ lộ ra khi một người kiểm chạy hai bản trên cùng một tập ca
 * lớn. Tranh luận, bài kiểm từng ca và kiểm ngược đều không thấy. Phép so đó nay là bài kiểm cố định:
 *   - `regression/forbid-cases.json`  2052 ca luật cấm (nội dung file + mẫu), lưu trong repo;
 *   - `regression/forbid-baseline.mjs` luật cấm của bản đã phát hành gần nhất, chép nguyên văn;
 *   - `regression/forbid-exceptions.json` ca CỐ Ý xanh hơn, mỗi ca lý do + ngày.
 * Từ v0.3.1, bài này xanh là điều kiện phát hành. Bản mới ĐỎ hơn thì không sao - đỏ oan thấy được.
 *
 * Bài dùng ĐÚNG code của `rule-lint` (`forbidViews`, `decodeSource`), không chép lại.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { forbidViews, decodeSource } from '../scripts/rule-lint.mjs'
import * as baseline from './regression/forbid-baseline.mjs'
import { renderBaseline } from './regression/make-baseline.mjs'

const { BASELINE_TAG, baselineForbid } = baseline

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DATA = join(ROOT, 'tests', 'regression')
const cases = JSON.parse(readFileSync(join(DATA, 'forbid-cases.json'), 'utf8')).cases
const exceptions = Object.fromEntries(
  Object.entries(JSON.parse(readFileSync(join(DATA, 'forbid-exceptions.json'), 'utf8'))).filter(([k]) => !k.startsWith('$'))
)

function currentForbid(buf, file, pattern, flags = '') {
  const raw = decodeSource(buf).replaceAll('\r\n', '\n')
  const plain = buf.toString('utf8').replaceAll('\r\n', '\n')
  return forbidViews(raw, plain, file).some((v) => new RegExp(pattern, flags.replace(/g/g, '')).test(v))
}

/** Mã các ca mà bản đã phát hành ĐỎ còn bản hiện tại XANH. */
function greenerThanBaseline() {
  const out = new Set()
  for (const c of cases) {
    const buf = c.base64 !== undefined ? Buffer.from(c.base64, 'base64') : Buffer.from(c.text, 'utf8')
    for (const f of c.forbid) {
      if (baselineForbid(buf, c.file, f.pattern, f.flags) && !currentForbid(buf, c.file, f.pattern, f.flags)) out.add(c.id)
    }
  }
  return out
}

test(`luật cấm KHÔNG xanh hơn bản đã phát hành gần nhất (${BASELINE_TAG}) ở ca nào, trừ ngoại lệ đã khai`, () => {
  assert.ok(cases.length >= 2000, `bộ ca chỉ còn ${cases.length} ca - file dữ liệu bị cắt?`)
  const greener = greenerThanBaseline()
  const unexplained = [...greener].filter((id) => !(id in exceptions))
  assert.deepEqual(
    unexplained,
    [],
    `luật cấm bản này XANH hơn ${BASELINE_TAG} ở các ca trên - hồi quy về phía xanh giả. Sửa, hoặc nếu cố ý ` +
      'thì khai vào tests/regression/forbid-exceptions.json kèm lý do và ngày.'
  )
  const stale = Object.keys(exceptions).filter((id) => !greener.has(id))
  assert.deepEqual(stale, [], 'ngoại lệ không còn đúng (bản này không còn xanh hơn ở đó) - xoá khỏi forbid-exceptions.json')
})

test('mọi ngoại lệ của bài kiểm hồi quy có lý do kèm ngày', () => {
  const bad = Object.entries(exceptions).filter(([, why]) => !/\d{4}-\d{2}-\d{2}/.test(String(why)))
  assert.deepEqual(bad, [], 'ngoại lệ không có ngày thì không ai rà lại bao giờ')
})

test('mốc so sánh là bản chép NGUYÊN VĂN của bản đã phát hành (khi kho có thẻ)', async (t) => {
  let tagged
  try {
    tagged = execFileSync('git', ['-C', ROOT, 'show', `${BASELINE_TAG}:scripts/rule-lint.mjs`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    t.skip(`kho không có thẻ ${BASELINE_TAG} (bản sao nông) - không đối chiếu được`)
    return
  }
  assert.ok(tagged.length > 0)
  /* So NGUYÊN VĂN CẢ FILE với bản sinh lại từ thẻ - không chỉ các hàm có tên trong COPIED. Bản trước đối
     chiếu từng hàm trong COPIED; một người kiểm độc lập sửa tay hàm bọc `baselineForbid` (cùng lúc làm
     luật cấm hiện tại kém đi) mà bài kiểm vẫn xanh. */
  const expected = await renderBaseline(ROOT, BASELINE_TAG)
  const actual = readFileSync(join(DATA, 'forbid-baseline.mjs'), 'utf8').replaceAll('\r\n', '\n')
  assert.equal(
    actual,
    expected.replaceAll('\r\n', '\n'),
    `tests/regression/forbid-baseline.mjs khác bản sinh từ ${BASELINE_TAG} (node tests/regression/make-baseline.mjs . ` +
      `${BASELINE_TAG}) - mốc bị sửa tay`
  )
})
