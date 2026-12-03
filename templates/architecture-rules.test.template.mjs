/**
 * MẪU - bài kiểm luật kiến trúc viết tay.
 *
 * Dùng mẫu này khi luật phức tạp hơn mức khai báo được trong `rules.json`: cần đọc nhiều file rồi
 * so với nhau, cần phân tích nhẹ, cần gọi lệnh bên ngoài.
 *
 * Chép vào `tests/unit/architecture-rules.test.mjs` rồi sửa. Chạy:
 *   node --test tests/unit/architecture-rules.test.mjs
 *
 * BA ĐIỀU LÀM NÊN MỘT BÀI KIỂM LUẬT TỐT:
 *   1. Không cần cơ sở dữ liệu, không cần mạng - để nó chạy được trong mọi lượt kiểm.
 *   2. Câu báo lỗi nói VÌ SAO luật tồn tại, không chỉ nói "khớp mẫu bị cấm".
 *   3. Có bài kiểm canh chính nó: ngoại lệ phải có ngày, và phạm vi quét không được rỗng.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', 'tmp'])

const rel = (file) => relative(ROOT, file).split(sep).join('/')
const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n')

function listFiles(dir, ext = /\.(js|mjs|ts)$/, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) listFiles(join(dir, entry.name), ext, out)
    } else if (ext.test(entry.name)) out.push(join(dir, entry.name))
  }
  return out
}

/**
 * Mẫu CẤM dò TOÀN VĂN, kể cả chú thích - KHÔNG gỡ chú thích trước.
 *
 * Gỡ chú thích bằng regex có lúc nuốt nhầm code: chuỗi `"image/*"` mở một "chú thích" kéo tới khối
 * `/**` kế tiếp, và vi phạm nằm trong phần bị nuốt thì luật XANH. Một câu chú thích chép nguyên văn
 * thứ bị cấm sẽ làm luật đỏ - viết lại câu đó; đỏ oan thì thấy được, xanh giả thì không.
 */
function violations(files, patterns, allow = {}) {
  const found = []
  for (const file of files) {
    if (allow[rel(file)]) continue
    const source = read(file)
    for (const pattern of patterns) {
      if (pattern.test(source)) found.push(`${rel(file)}  ~  ${pattern}`)
    }
  }
  return found
}

/**
 * Mẫu BẮT BUỘC thì ngược lại: phải gỡ chú thích, và gỡ THỪA - nếu không, mẫu chỉ nằm trong một câu
 * chú thích được tính là "có". Gỡ thừa (kể cả `//` trong chuỗi, khối chưa đóng) chỉ làm đỏ oan.
 */
function stripCommentsGreedy(source) {
  const blank = (m) => m.replace(/[^\n]/g, '')
  return source
    .replace(/\/\*[\s\S]*?(?:\*\/|$)/g, blank)
    .replace(/<!--[\s\S]*?(?:-->|$)/g, blank)
    .replace(/\/\/[^\n]*/g, '')
    .replace(/(^|[ \t])#[^\n]*/gm, (m, before) => before)
}

function missing(files, patterns, allow = {}) {
  const found = []
  for (const file of files) {
    if (allow[rel(file)]) continue
    const source = stripCommentsGreedy(read(file))
    for (const pattern of patterns) {
      if (!pattern.test(source)) found.push(`${rel(file)}  ~ thiếu ${pattern}`)
    }
  }
  return found
}

const HAS_DATE = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/

/* ------------------------------------------------------------------ luật */

test('ARCH-01: chỉ <một nơi> được ghi vào <bảng dùng chung>', () => {
  /* Vì sao: <chuyện đã hỏng - hậu quả cụ thể, mất bao lâu mới phát hiện>. */
  const ALLOW = {
    // 'src/legacy/importer.js': 'script nhập liệu một lần, gỡ sau đợt chuyển dữ liệu - 2026-03-18',
  }
  const files = listFiles(join(ROOT, 'src')).filter((f) => !rel(f).endsWith('src/ledger.js'))

  const found = violations(
    files,
    [
      /\.table\(\s*['"`]points_ledger['"`]\s*\)[^;]{0,200}?\.(insert|update|delete)\(/,
      /(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+points_ledger\b/i,
    ],
    ALLOW
  )

  assert.deepEqual(found, [], 'ghi thẳng vào sổ cái - phải gọi hàm trong src/ledger.js')
})

test('ARCH-02: hai bản khung hạ tầng phải GIỐNG HỆT', () => {
  /* Vì sao: hai bản lệch nhau thì lỗi chỉ xuất hiện ở một nhánh và rất khó tìm, vì ai cũng tin
     hai bên giống nhau. */
  const pairs = [['packages/x/src/http/response.js', 'packages/y/src/http/response.js']]

  for (const [a, b] of pairs) {
    const pa = join(ROOT, a)
    const pb = join(ROOT, b)
    assert.ok(existsSync(pa) && existsSync(pb), `thiếu một trong hai: ${a} / ${b}`)
    assert.equal(read(pa).trimEnd(), read(pb).trimEnd(), `${a} và ${b} phải giống hệt nhau`)
  }
})

test('ARCH-03: mọi migration phải có cột <người tạo>', () => {
  /* Vì sao: <thiếu cột đó thì không truy được ai tạo dòng nào - chuyện đã xảy ra>. Mẫu bắt buộc dò
     sau khi gỡ chú thích: một dòng `// created_by` không phải là cột. */
  const found = missing(listFiles(join(ROOT, 'migrations')), [/created_by/])
  assert.deepEqual(found, [], 'migration thiếu cột người tạo')
})

/* ------------------------------------------- bài kiểm canh chính bài kiểm */

test('META: phạm vi quét không rỗng', () => {
  /* Đổi cấu trúc thư mục làm danh sách file rỗng -> mọi luật trên xanh mà không kiểm gì.
     Đây là kiểu hỏng tệ nhất: lưới biến mất trong im lặng. */
  assert.ok(listFiles(join(ROOT, 'src')).length > 0, 'không quét được file nào - luật đang rỗng')
})

test('META: mọi ngoại lệ đều có lý do kèm NGÀY', () => {
  /* Ngoại lệ không có ngày thì không ai rà lại bao giờ. Gom mọi danh sách ngoại lệ vào đây. */
  const allAllowLists = [
    // ALLOW của từng luật ở trên - gom vào đây khi chúng là hằng số ở phạm vi file
  ]
  for (const list of allAllowLists) {
    for (const [path, reason] of Object.entries(list)) {
      assert.ok(HAS_DATE.test(reason), `ngoại lệ ${path} thiếu ngày: "${reason}"`)
    }
  }
})
