/**
 * Bài kiểm cho `scripts/trio-hint.mjs` - file GIỐNG HỆT NHAU ở cả ba repo của bộ.
 *
 * Vì sao file này tồn tại: tới v0.3.0 script đó không có một bài kiểm nào, trong khi chú thích
 * đầu file của nó tự khai *"một script thì in đúng một chuỗi, hoặc không in gì - và cái 'không in
 * gì' kiểm được bằng bài kiểm."* Không có bài kiểm đó. Một người duyệt độc lập nối thêm một dòng
 * vào script và cả bộ vẫn xanh.
 *
 * Thứ đáng canh nhất ở đây KHÔNG phải nội dung lời gợi ý, mà là ba lời hứa:
 *   1. tắt được bằng biến môi trường, và tắt là im HOÀN TOÀN;
 *   2. không bao giờ thoát khác 0 - nó chạy ở cuối một việc đã xong;
 *   3. không bao giờ ghi gì vào dự án.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { hint, hintsOff } from '../scripts/trio-hint.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CLI = join(ROOT, 'scripts', 'trio-hint.mjs')

/* spawnSync chứ không phải execFileSync: execFileSync chỉ trả stdout khi thành công, nên lời
   cảnh báo về cờ lạ - vốn in ra stderr - sẽ biến mất khỏi bài kiểm. Một bài kiểm không nhìn thấy
   thứ nó tuyên bố canh là một bài kiểm trang trí. */
function run(args = [], env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  })
  return { code: r.status ?? -1, out: String(r.stdout ?? '') + String(r.stderr ?? '') }
}

/* ------------------------------------------------------------------ tắt được */

test('công tắc nhận cả bốn cách viết TẮT', () => {
  for (const v of ['0', 'false', 'no', 'off', 'OFF', ' 0 ']) {
    assert.equal(hintsOff({ PLUGIN_TRIO_HINTS: v }), true, `"${v}" phải là tắt`)
  }
})

test('mọi giá trị khác KHÔNG tắt - kể cả giá trị lạ', () => {
  /* Một biến đặt sai giá trị mà lại tắt mất gợi ý thì người dùng không hiểu vì sao im. */
  for (const v of ['1', 'true', 'yes', 'on', '', 'bật', undefined]) {
    assert.equal(hintsOff({ PLUGIN_TRIO_HINTS: v }), false, `"${v}" không được coi là tắt`)
  }
})

test('tắt rồi thì im HOÀN TOÀN, không in một chữ nào', () => {
  const r = run(['--next', 'rules-to-tests', '--why', 'x'], { PLUGIN_TRIO_HINTS: '0' })
  assert.equal(r.code, 0)
  assert.equal(r.out.trim(), '', 'tắt mà vẫn in gì đó thì công tắc vô nghĩa: ' + r.out)
})

/* ------------------------------------------------------------------ không bao giờ thoát khác 0 */

test('LUÔN thoát 0 - kể cả đối số sai, thiếu, hay lạ hoàn toàn', () => {
  /* Script này chạy ở CUỐI một việc đã xong. Làm hỏng lượt trả lời vì một lời gợi ý là đánh đổi
     tệ nhất có thể - nên nó là script DUY NHẤT của bộ không từ chối cờ lạ bằng mã thoát. */
  const cases = [
    [],
    ['--next'],
    ['--next', 'khong-co-plugin-nay'],
    ['--why', 'thiếu --next'],
    ['--co-lung-tung'],
    ['--next', 'rules-to-tests', '--co-lung-tung', '--why'],
  ]
  for (const args of cases) {
    assert.equal(run(args).code, 0, `thoát khác 0 với: ${args.join(' ')}`)
  }
})

test('cờ lạ được BÁO ra stderr, không nuốt im lặng', () => {
  const r = run(['--next', 'rules-to-tests', '--co-lung-tung'])
  assert.equal(r.code, 0)
  assert.match(r.out, /bỏ qua đối số không hiểu/)
})

/* ------------------------------------------------------------------ nội dung lời gợi ý */

test('gợi ý là MỘT lời, hai dòng: việc cần làm + cách cài và cách tắt', () => {
  const line = hint({ next: 'ai-rules-setup', why: 'một bài học' }, {})
  assert.ok(line, 'phải có gợi ý')
  const lines = line.split('\n')
  assert.equal(lines.length, 2, 'đúng hai dòng, đừng dài hơn')
  assert.match(lines[0], /\/ai-rules-setup:memory/, 'dòng đầu phải có lệnh gõ được')
  assert.match(lines[1], /claude plugin install/, 'phải kèm lệnh cài cho người chưa có')
  assert.match(lines[1], /PLUGIN_TRIO_HINTS=0/, 'phải nói cách tắt - gợi ý không tắt được là quảng cáo')
})

test('tên plugin không có trong danh sách thì KHÔNG đoán, trả về null', () => {
  assert.equal(hint({ next: 'plugin-khong-ton-tai' }, {}), null)
})

test('thiếu --why thì vẫn ra lời gợi ý dùng được, không vỡ', () => {
  const line = hint({ next: 'rules-to-tests' }, {})
  assert.match(line, /Bước tiếp theo:/)
})

/* ------------------------------------------------------------------ không ghi gì */

test('chạy xong KHÔNG để lại file nào trong thư mục làm việc', () => {
  /* Hook và script của gói chạy trên máy người dùng. Một file lạ xuất hiện trong kho mã của họ
     là thứ họ sẽ commit nhầm, rồi không hiểu nó ở đâu ra. */
  const dir = mkdtempSync(join(tmpdir(), 'trio-hint-'))
  writeFileSync(join(dir, 'README.md'), '# dự án của người dùng\n', 'utf8')
  const before = readdirSync(dir).sort()

  execFileSync(process.execPath, [CLI, '--next', 'rules-to-tests', '--why', 'x'], {
    cwd: dir,
    encoding: 'utf8',
    stdio: 'pipe',
  })

  assert.deepEqual(readdirSync(dir).sort(), before, 'script không được ghi gì vào dự án')
})
