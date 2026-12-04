/**
 * BÀI KIỂM HỒI QUY - luật cấm của bản mới KHÔNG được xanh hơn bản đã phát hành gần nhất.
 *
 * Vì sao có: trong đợt sửa trước v0.3.0, ba lần liền một bản sửa "chặt hơn" lại làm luật cấm XANH ở ca
 * mà bản trước đỏ đúng - và cả ba lần chỉ lộ ra khi một người kiểm chạy hai bản trên cùng một tập ca
 * lớn. Tranh luận, bài kiểm từng ca và kiểm ngược đều không thấy. Phép so đó nay là bài kiểm cố định:
 *   - `regression/forbid-cases.json`  hơn 2000 ca luật cấm (nội dung file + mẫu), lưu trong repo;
 *   - `regression/forbid-baseline.mjs` luật cấm của bản đã phát hành gần nhất, sinh từ thẻ;
 *   - `regression/forbid-exceptions.json` ca CỐ Ý xanh hơn, mỗi ca lý do + ngày.
 * Từ v0.3.1, bài này xanh là điều kiện phát hành. Bản mới ĐỎ hơn thì không sao - đỏ oan thấy được.
 *
 * Bài dùng ĐÚNG code của `rule-lint` (`forbidViews`, `decodeSource`), không chép lại.
 *
 * Mốc phải đúng là bản đã phát hành. Hai bài cuối đối chiếu nó với thẻ thật; chúng cần kho có thẻ. Trên
 * máy, bản sao nông thì bỏ qua (có nói ra). Trên CI (`CI` được đặt) thiếu thẻ là ĐỎ: bỏ qua ở đó là
 * xanh giả - mốc có thể đã bị sửa mà không phép kiểm nào chạy.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

import { forbidViews, decodeSource } from '../scripts/rule-lint.mjs'
import * as baseline from './regression/forbid-baseline.mjs'
import { renderBaseline, loadTagModule } from './regression/make-baseline.mjs'

const { BASELINE_TAG, baselineForbid } = baseline

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DATA = join(ROOT, 'tests', 'regression')
const cases = JSON.parse(readFileSync(join(DATA, 'forbid-cases.json'), 'utf8')).cases
const exceptions = Object.fromEntries(
  Object.entries(JSON.parse(readFileSync(join(DATA, 'forbid-exceptions.json'), 'utf8'))).filter(([k]) => !k.startsWith('$'))
)

const bufOf = (c) => (c.base64 !== undefined ? Buffer.from(c.base64, 'base64') : Buffer.from(c.text, 'utf8'))

function currentForbid(buf, file, pattern, flags = '') {
  const raw = decodeSource(buf).replaceAll('\r\n', '\n')
  const plain = buf.toString('utf8').replaceAll('\r\n', '\n')
  return forbidViews(raw, plain, file).some((v) => new RegExp(pattern, flags.replace(/g/g, '')).test(v))
}

/** Mã các ca mà bản đã phát hành ĐỎ còn bản hiện tại XANH. */
function greenerThanBaseline() {
  const out = new Set()
  for (const c of cases) {
    const buf = bufOf(c)
    for (const f of c.forbid) {
      if (baselineForbid(buf, c.file, f.pattern, f.flags) && !currentForbid(buf, c.file, f.pattern, f.flags)) out.add(c.id)
    }
  }
  return out
}

/** Kho có thẻ mốc không. Thiếu thẻ: trên CI là lỗi (đỏ), trên máy thì bỏ qua và nói ra. */
function hasTag() {
  try {
    execFileSync('git', ['-C', ROOT, 'rev-parse', '--verify', '--quiet', `${BASELINE_TAG}^{commit}`], {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return true
  } catch {
    return false
  }
}
const TAG = hasTag()
function requireTag(t) {
  if (TAG) return true
  if (process.env.CI) {
    assert.fail(
      `CI không có thẻ ${BASELINE_TAG} - mốc hồi quy không đối chiếu được với bản đã phát hành. ` +
        'Lấy đủ lịch sử (actions/checkout: fetch-depth: 0); bỏ qua ở đây là xanh giả.'
    )
  }
  t.skip(`kho không có thẻ ${BASELINE_TAG} (bản sao nông) - không đối chiếu được; trên CI thì đỏ`)
  return false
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

/*
 * Mốc phải là thẻ phát hành MỚI NHẤT (known-issues K6). Gắn thẻ mới mà quên sinh lại mốc thì bài so
 * vẫn so với thẻ cũ và xanh - đúng thứ bài hồi quy tồn tại để chặn, chỉ lùi một bản.
 *
 * Xét thẻ mới nhất mà commit CHA của HEAD với tới được: ở chính commit gắn thẻ, commit cha nằm TRƯỚC
 * thẻ nên mốc cũ còn hợp lệ (mốc chỉ sinh được SAU khi có thẻ); từ commit kế tiếp trở đi, chưa sinh
 * lại mốc là đỏ.
 */
const semver = (t) => {
  const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(t ?? '')
  return m ? m.slice(1).map(Number) : null
}
export function staleBaseline(baselineTag, latestTag) {
  const a = semver(baselineTag)
  const b = semver(latestTag)
  if (!a || !b) return false
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return b[i] > a[i]
  return false
}
export function latestReleaseTagBefore(root) {
  try {
    return execFileSync('git', ['-C', root, 'describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', 'HEAD^'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return null
  }
}

test('so phiên bản thẻ: mới hơn mới là "mốc cũ"', () => {
  assert.equal(staleBaseline('v0.3.0', 'v0.3.1'), true)
  assert.equal(staleBaseline('v0.3.0', 'v0.10.0'), true, 'so theo số, không theo chữ')
  assert.equal(staleBaseline('v0.3.1', 'v0.3.1'), false)
  assert.equal(staleBaseline('v0.3.1', 'v0.3.0'), false)
  assert.equal(staleBaseline('v0.3.0', null), false)
})

test('mốc cũ bị bắt ở commit SAU thẻ, không bị bắt ở chính commit gắn thẻ (repo tạm)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'r2t-k6-'))
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  git('init', '-q')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'user.name', 'test')
  const commit = (msg) => {
    writeFileSync(join(dir, 'f.txt'), msg)
    git('add', '-A')
    git('commit', '-q', '-m', msg)
  }
  commit('a')
  git('tag', 'v1.0.0')
  commit('b')
  commit('c - gắn thẻ ở đây')
  git('tag', 'v1.1.0')
  assert.equal(latestReleaseTagBefore(dir), 'v1.0.0', 'ở commit gắn thẻ: commit cha chỉ thấy thẻ cũ')
  assert.equal(staleBaseline('v1.0.0', latestReleaseTagBefore(dir)), false)
  commit('d - sau thẻ')
  assert.equal(latestReleaseTagBefore(dir), 'v1.1.0')
  assert.equal(staleBaseline('v1.0.0', latestReleaseTagBefore(dir)), true, 'quên sinh lại mốc → đỏ')
  assert.equal(staleBaseline('v1.1.0', latestReleaseTagBefore(dir)), false, 'đã sinh lại mốc → xanh')
})

test(`mốc ${BASELINE_TAG} là thẻ phát hành mới nhất trước commit này`, (t) => {
  if (!requireTag(t)) return
  const latest = latestReleaseTagBefore(ROOT)
  assert.ok(
    !staleBaseline(BASELINE_TAG, latest),
    `đã có thẻ ${latest} mới hơn mốc ${BASELINE_TAG} - sinh lại mốc: node tests/regression/make-baseline.mjs . ${latest}`
  )
})

test('mọi ngoại lệ của bài kiểm hồi quy có lý do kèm ngày', () => {
  const bad = Object.entries(exceptions).filter(([, why]) => !/\d{4}-\d{2}-\d{2}/.test(String(why)))
  assert.deepEqual(bad, [], 'ngoại lệ không có ngày thì không ai rà lại bao giờ')
})

test('mốc so sánh là bản sinh NGUYÊN VĂN từ thẻ đã phát hành', async (t) => {
  if (!requireTag(t)) return
  /* So NGUYÊN VĂN CẢ FILE với bản sinh lại từ thẻ - không chỉ các hàm có tên trong COPIED: một người
     kiểm độc lập sửa tay hàm bọc `baselineForbid` mà bài đối chiếu từng hàm vẫn xanh. */
  const expected = await renderBaseline(ROOT, BASELINE_TAG)
  const actual = readFileSync(join(DATA, 'forbid-baseline.mjs'), 'utf8').replaceAll('\r\n', '\n')
  assert.equal(
    actual,
    expected.replaceAll('\r\n', '\n'),
    `tests/regression/forbid-baseline.mjs khác bản sinh từ ${BASELINE_TAG} (node tests/regression/make-baseline.mjs . ` +
      `${BASELINE_TAG}) - mốc bị sửa tay`
  )
})

test('hàm bọc của mốc cho ĐÚNG kết quả runRules của thẻ trên mọi ca', async (t) => {
  if (!requireTag(t)) return
  /* Hàm bọc `baselineForbid` là khuôn viết tay trong make-baseline.mjs - sửa cả khuôn lẫn file mốc cho
     khớp nhau thì phép so nguyên văn ở trên vẫn xanh. Nên ở đây chạy CHÍNH `runRules` của thẻ (đọc
     file, chuẩn hoá đuôi dòng, cờ, mọi cách đọc - đúng đường người dùng đi) trên toàn bộ ca, và đòi
     hàm bọc cho cùng kết quả đỏ / xanh từng cặp (ca, mẫu).
     Mỗi ca ghi vào `c<i>/<tên file>`: cách gỡ chú thích chỉ tra TÊN file, không tra thư mục, nên bỏ thư
     mục gốc của ca (có ca nằm trong thư mục bị bỏ qua như `.next/`) không đổi kết quả. */
  const tagMod = await loadTagModule(ROOT, BASELINE_TAG)
  const dir = mkdtempSync(join(tmpdir(), 'forbid-cases-'))
  const rules = []
  const pairs = []
  cases.forEach((c, i) => {
    const name = c.file.split('/').pop()
    mkdirSync(join(dir, `c${i}`), { recursive: true })
    writeFileSync(join(dir, `c${i}`, name), bufOf(c))
    c.forbid.forEach((f, j) => {
      const id = `c${i}-${j}`
      rules.push({ id, files: [`c${i}/${name.replace(/[*?[\]{}]/g, '\\$&')}`], forbid: [f] })
      pairs.push({ id, c, f })
    })
  })
  const { results } = tagMod.runRules({ rules }, dir)
  const byId = new Map(results.map((r) => [r.rule.id, r]))
  let compared = 0
  const mismatch = []
  for (const { id, c, f } of pairs) {
    const r = byId.get(id)
    if (r.filesChecked !== 1) continue // file nhị phân theo đuôi: thẻ không quét - không so được
    compared += 1
    const tagRed = r.violations.some((v) => v.line !== undefined)
    if (tagRed !== baselineForbid(bufOf(c), c.file, f.pattern, f.flags)) mismatch.push(`${c.id} (thẻ ${tagRed ? 'ĐỎ' : 'xanh'})`)
  }
  assert.ok(compared >= 2000, `chỉ đối chiếu được ${compared} cặp - bài này không còn canh gì`)
  assert.deepEqual(mismatch, [], `hàm bọc baselineForbid cho kết quả khác runRules của ${BASELINE_TAG} - mốc không còn là bản đã phát hành`)
})
