#!/usr/bin/env node
/**
 * rule-lint.mjs - biến một tập luật khai báo trong `rules.json` thành một lượt kiểm mã nguồn.
 *
 * VÌ SAO LÀ SCRIPT: có một lớp luật mà người (và agent) quên đi quên lại - "chỉ một chỗ được ghi
 * vào bảng này", "không tìm kiếm bằng mẫu chuỗi trên cột mã", "khung hạ tầng hai nơi phải giống
 * hệt". Viết vào tài liệu lần thứ ba cũng không ai nhớ, vì không có gì đỏ khi vi phạm. Một lượt
 * quét mã nguồn thì đỏ ngay trên máy, không chờ ai soát.
 *
 * Nó KHÔNG thay trình phân tích cú pháp. Nó bắt đúng lớp luật mà một biểu thức chuỗi đủ sức bắt,
 * và nói thẳng ở references/beyond-grep.md những gì nó không bắt được.
 *
 * CHẠY:
 *   node scripts/rule-lint.mjs                      # đọc rules.json ở thư mục hiện tại
 *   node scripts/rule-lint.mjs --config rules.json --root .
 *   node scripts/rule-lint.mjs --only ARCH-01       # chạy một luật
 *   node scripts/rule-lint.mjs --json
 *
 * MÃ THOÁT: 0 đạt · 1 có vi phạm · 2 lỗi cấu hình.
 */

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, relative, sep, extname } from 'node:path'

/*
 * `--exit-zero` phải được tôn trọng KỂ CẢ ở nhánh lỗi đối số.
 *
 * Trợ giúp và CHANGELOG đều viết "LUÔN thoát 0". Nhưng lỗi đối số xảy ra lúc đang phân tích đối
 * số, tức là TRƯỚC khi biết có cờ đó hay không - nên bản trước vẫn thoát 2 ở những nhánh ấy, và
 * lời khai thành sai. Một người duyệt độc lập đo được năm nhánh như vậy.
 *
 * Đọc thẳng `process.argv` để lời khai đúng ở mọi nhánh.
 */
const ARGV_EXIT_ZERO = process.argv.includes('--exit-zero')
const failExit = (code) => process.exit(ARGV_EXIT_ZERO ? 0 : code)


/*
 * Thư mục bỏ qua. Danh sách này ngắn thì không sai kết quả, nhưng nó quyết định hook có kịp chạy
 * trong vài giây hay không: một kho Rust/Java/Python có target/, obj/, .venv/ chứa hàng vạn file.
 */
const SKIP_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', 'dist', 'build', 'coverage', 'tmp', '.next', 'vendor',
  'target', 'obj', 'bin', 'out', '.venv', 'venv', '__pycache__', '.gradle', '.idea', '.vscode',
  '.cache', '.turbo', '.pytest_cache', '.mypy_cache', 'Pods', 'DerivedData',
])

/* File nhị phân: dò mẫu chuỗi trên chúng chỉ sinh ra khớp rác. */
const BINARY_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz', '.tar', '.jar',
  '.woff', '.woff2', '.ttf', '.otf', '.eot', '.mp4', '.mp3', '.wasm', '.so', '.dll', '.exe',
])
const HAS_DATE = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/

const HELP = `rule-lint.mjs - chạy các luật khai báo trong rules.json

  node scripts/rule-lint.mjs [tuỳ chọn]

  --config <file>   mặc định rules.json
  --root <thư mục>  gốc vùng quét, mặc định thư mục chứa file cấu hình
  --only <id>       chỉ chạy một luật
  --json            in kết quả dạng JSON
  --quiet           chỉ in khi có vi phạm
  --exit-zero       luôn thoát 0 (kết quả vẫn in đủ). Dùng khi kết quả được chèn vào
                    một skill: mã thoát khác 0 có thể làm hỏng lượt gọi.
                    KHÔNG dùng trong CI - ở CI bạn CẦN nó đỏ.`

/**
 * Cờ cần giá trị mà bị bỏ trống, hoặc nuốt mất cờ kế tiếp, phải báo lỗi chứ không đi tiếp.
 * (Công cụ anh em `new-rule-test.mjs` đã có hàm này từ đầu; ở đây thì không, nên
 * `--only --json` lặng lẽ đặt mã luật = "--json" rồi lọc ra 0 luật và in "Tất cả đạt".)
 */
function valueOf(argv, i, flag) {
  const v = argv[i]
  if (v === undefined || v.startsWith('--')) {
    console.log(`Cờ ${flag} cần một giá trị (đang thấy: ${v ?? 'không có gì'}).`)
    failExit(2)
  }
  return v
}

function parseArgs(argv) {
  const args = {
    config: 'rules.json',
    root: null,
    only: null,
    json: false,
    quiet: false,
    exitZero: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--exit-zero') args.exitZero = true
    else if (a === '--config') args.config = valueOf(argv, ++i, '--config')
    else if (a === '--root') args.root = valueOf(argv, ++i, '--root')
    else if (a === '--only') {
      /* Chuỗi rỗng = "chạy hết". Lệnh chèn của skill truyền "$0", và người dùng gõ
         /…:lint không kèm mã thì $0 nở ra thành rỗng - đó không phải lỗi. */
      const v = argv[i + 1]
      if (v === undefined) args.only = null // `--only` ở cuối dòng = chạy hết
      else if (v.startsWith('--')) {
        // Nuốt mất cờ kế tiếp thì báo, đừng im: `--only --json` từng lặng lẽ bỏ cả hai cờ.
        console.log(`Cờ --only nuốt mất ${v}. Bỏ hẳn --only nếu muốn chạy tất cả.`)
        failExit(2)
      } else {
        i += 1
        args.only = v.trim() === '' ? null : v.trim()
      }
    } else if (a === '--json') args.json = true
    else if (a === '--quiet') args.quiet = true
    else if (a === '--help' || a === '-h') args.help = true
    else if (a.startsWith('--')) {
      console.log(`Không biết cờ ${a}. Xem: node scripts/rule-lint.mjs --help`)
      failExit(2)
    }
  }
  return args
}

/* ------------------------------------------------------------- glob nhỏ */

/**
 * Glob tối giản, đủ cho `src/**\/*.js` và `!**\/*.test.js`.
 * Tự viết thay vì kéo thư viện: script này phải chạy được trên một máy chỉ có Node.
 */
export function globToRegExp(pattern) {
  let out = ''
  for (let i = 0; i < pattern.length; i += 1) {
    const c = pattern[i]
    if (c === '*') {
      if (pattern[i + 1] === '*') {
        // `**/` nuốt luôn dấu gạch để `src/**\/*.js` khớp cả `src/a.js`
        if (pattern[i + 2] === '/') {
          out += '(?:.*/)?'
          i += 2
        } else {
          out += '.*'
          i += 1
        }
      } else {
        out += '[^/]*'
      }
    } else if (c === '?') out += '[^/]'
    else if ('.+^${}()|[]\\'.includes(c)) out += '\\' + c
    else out += c
  }
  return new RegExp(`^${out}$`)
}

const toPosix = (p) => p.split(sep).join('/')

function listFiles(root) {
  const out = []
  const walk = (dir) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name))
      } else {
        out.push(join(dir, entry.name))
      }
    }
  }
  walk(root)
  return out
}

function selectFiles(allFiles, root, include = [], exclude = []) {
  const inc = include.map(globToRegExp)
  const exc = exclude.map(globToRegExp)
  return allFiles.filter((f) => {
    const rel = toPosix(relative(root, f))
    // Không khai `files` thì luật quét CẢ KHO, kể cả rules.json và file nhị phân - và một luật
    // bắt được chính file cấu hình của nó trông như một lỗi của người dùng, không phải của luật.
    if (BINARY_EXT.has(extname(rel).toLowerCase())) return false
    if (inc.length === 0 && /(^|\/)rules\.json$/.test(rel)) return false
    if (inc.length > 0 && !inc.some((re) => re.test(rel))) return false
    if (exc.some((re) => re.test(rel))) return false
    return true
  })
}

/* --------------------------------------------------------- đọc mã nguồn */

/**
 * Gỡ chú thích trước khi dò. Không gỡ thì một câu giải thích nhắc đúng tên thứ bị cấm sẽ làm luật
 * đỏ - và người ta sẽ nới luật cho khỏi phiền, đó là cách luật chết.
 *
 * GIỮ NGUYÊN SỐ DÒNG: chú thích khối bị thay bằng đúng số dòng trống nó chiếm. Nếu xoá hẳn, mọi số
 * dòng phía dưới lệch đúng bằng chiều dài chú thích, và người dùng nhảy tới sai chỗ - đủ vài lần là
 * họ thôi tin con số đó.
 */
/*
 * GỠ CHÚ THÍCH BẰNG MỘT BỘ ĐỌC TUẦN TỰ, KHÔNG BẰNG REGEX.
 *
 * Bản trước dùng hai regex: `/\/\*[\s\S]*?\*\//g` rồi `\/\/[^\n]*`. Chúng không biết chuỗi là gì,
 * nên `"image/*"` (hay `"**\/*.js"`) mở một "chú thích" kéo tới `*\/` của khối `/** … *\/` gần nhất,
 * và mọi đoạn code nằm giữa bị gỡ khỏi phép dò. Một người dùng thử dựng lại được: hai file vi phạm
 * y hệt, chỉ một file bị báo - XANH GIẢ, đúng lớp lỗi gói này sinh ra để chặn.
 *
 * Bộ đọc này đi từng ký tự, biết khi nào đang ở trong chuỗi '…' / "…" / template literal / regex
 * literal, và CHỈ gỡ thứ chắc chắn là chú thích. Tính chất an toàn: đọc nhầm chỉ có thể làm BỚT
 * thứ bị gỡ - tức đỏ oan, không bao giờ xanh giả. Mọi dấu xuống dòng được giữ nguyên, nên số dòng
 * không lệch (bản sinh bài kiểm trước đây gỡ khối chú thích thành '' và làm lệch số dòng).
 *
 * `new-rule-test.mjs` chèn CHÍNH hàm này (qua `stripComments.toString()`) vào file kiểm nó sinh ra,
 * nên hai công cụ không bao giờ có hai bản khác nhau. Hàm phải tự chứa: không dùng gì ngoài thân nó.
 */
export function stripComments(source) {
  let out = ''
  let i = 0
  const n = source.length
  let prev = '' // ký tự có nghĩa gần nhất ngoài chú thích / khoảng trắng - để đoán `/` là regex hay phép chia
  while (i < n) {
    const c = source[i]
    const d = source[i + 1]
    if (c === '/' && d === '/') {
      while (i < n && source[i] !== '\n') i += 1
      continue
    }
    if (c === '/' && d === '*') {
      i += 2
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n'
        i += 1
      }
      i += 2
      continue
    }
    if (c === '"' || c === "'") {
      /* Chuỗi một dòng: dừng ở dấu đóng hoặc ở cuối dòng (dấu nháy lẻ trong văn bản thường không
         được nuốt cả file). */
      let j = i + 1
      while (j < n && source[j] !== c && source[j] !== '\n') j += source[j] === '\\' ? 2 : 1
      out += source.slice(i, Math.min(j + 1, n))
      i = j + 1
      prev = c
      continue
    }
    if (c === '`') {
      let j = i + 1
      while (j < n && source[j] !== '`') j += source[j] === '\\' ? 2 : 1
      out += source.slice(i, Math.min(j + 1, n))
      i = j + 1
      prev = c
      continue
    }
    if (c === '/' && (prev === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prev))) {
      /* Regex literal: bỏ qua tới `/` đóng, không tính `/` trong lớp ký tự `[...]`. */
      let j = i + 1
      let inClass = false
      while (j < n && source[j] !== '\n') {
        const ch = source[j]
        if (ch === '\\') {
          j += 2
          continue
        }
        if (ch === '[') inClass = true
        else if (ch === ']') inClass = false
        else if (ch === '/' && !inClass) break
        j += 1
      }
      if (j < n && source[j] === '/') {
        out += source.slice(i, j + 1)
        i = j + 1
        prev = '/'
        continue
      }
    }
    out += c
    if (!/\s/.test(c)) prev = c
    i += 1
  }
  return out
}

const read = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n')

function lineOf(text, index) {
  let line = 1
  for (let i = 0; i < index && i < text.length; i += 1) if (text[i] === '\n') line += 1
  return line
}

/* ---------------------------------------------------------- chạy một luật */

function checkRule(rule, allFiles, root) {
  const violations = []
  const skipped = []

  const files = selectFiles(allFiles, root, rule.files ?? [], rule.exclude ?? [])
  const allow = rule.allow ?? {}

  /* PHẠM VI RỖNG LÀ MỘT VI PHẠM, không phải "đạt".
     Đổi tên thư mục nguồn, đổi đuôi file, chuyển cấu trúc kho mã - glob trượt hết và luật xanh mãi
     mãi mà không canh gì. Đây là kiểu hỏng tệ nhất vì nó giả vờ đang bảo vệ bạn. Luật cố ý trỏ vào
     thư mục chưa tồn tại thì khai `"allowEmpty": true`. */
  if (!rule.allowEmpty && (rule.files?.length ?? 0) > 0 && files.length === 0) {
    violations.push({
      rule: rule.id,
      file: rule.files.join(' , '),
      message:
        'phạm vi quét rỗng - luật đang không canh gì cả. Kiểm lại glob `files` và thư mục gốc ' +
        '(--root, mặc định là thư mục chứa file cấu hình). Cố ý thì khai "allowEmpty": true.',
    })
  }

  for (const [path, reason] of Object.entries(allow)) {
    if (!HAS_DATE.test(String(reason))) {
      violations.push({
        rule: rule.id,
        file: path,
        message: `ngoại lệ không có ngày: "${reason}" - ngoại lệ không ngày thì không ai rà lại bao giờ`,
      })
    }
  }

  for (const file of files) {
    const rel = toPosix(relative(root, file))
    if (allow[rel]) {
      skipped.push({ file: rel, reason: allow[rel] })
      continue
    }

    let raw
    try {
      raw = read(file)
    } catch {
      continue
    }
    const source = rule.keepComments ? raw : stripComments(raw)

    for (const f of rule.forbid ?? []) {
      /* Báo MỌI khớp trong file, không chỉ khớp đầu tiên: một file ba chỗ vi phạm mà chỉ báo một
         chỗ thì người ta sửa xong lại đỏ, ba vòng mới sạch - và lần thứ ba thì họ bắt đầu ngờ công
         cụ thay vì ngờ code. Cờ `g` phải tự thêm để `exec` lặp được. */
      const flags = (f.flags ?? '').includes('g') ? f.flags : `${f.flags ?? ''}g`
      const re = new RegExp(f.pattern, flags)
      let m
      while ((m = re.exec(source)) !== null) {
        violations.push({
          rule: rule.id,
          file: rel,
          line: lineOf(source, m.index),
          match: m[0].slice(0, 90).replace(/\n/g, ' '),
          message: f.message ?? `khớp mẫu bị cấm: ${f.pattern}`,
        })
        if (m[0] === '') re.lastIndex += 1 // mẫu khớp rỗng: tránh lặp vô hạn
      }
    }

    for (const r of rule.require ?? []) {
      const re = new RegExp(r.pattern, r.flags ?? '')
      if (!re.test(source)) {
        violations.push({
          rule: rule.id,
          file: rel,
          message: r.message ?? `thiếu mẫu bắt buộc: ${r.pattern}`,
        })
      }
    }

    if (rule.maxLines && raw.trimEnd().split('\n').length > rule.maxLines) {
      violations.push({
        rule: rule.id,
        file: rel,
        message: `dài ${raw.trimEnd().split('\n').length} dòng, trần ${rule.maxLines}`,
      })
    }
  }

  // Hai nơi phải giống hệt nhau - luật kiểu "khung hạ tầng chép sang cả hai nhánh".
  for (const group of rule.identical ?? []) {
    const paths = group.map((p) => join(root, p))
    const missing = paths.filter((p) => !existsSync(p))
    if (missing.length > 0) {
      violations.push({
        rule: rule.id,
        file: toPosix(relative(root, missing[0])),
        message: 'file phải tồn tại ở cả hai nơi nhưng không thấy',
      })
      continue
    }
    const contents = paths.map((p) => read(p).trimEnd())
    if (new Set(contents).size > 1) {
      violations.push({
        rule: rule.id,
        file: group.join(' ≠ '),
        message: 'hai bản phải giống hệt nhau nhưng đang khác nhau',
      })
    }
  }

  return { violations, skipped, filesChecked: files.length }
}

/* ------------------------------------------------------------ chạy tất cả */

export function runRules(config, root) {
  const allFiles = listFiles(root)
  const results = []
  for (const rule of config.rules ?? []) {
    results.push({ rule, ...checkRule(rule, allFiles, root) })
  }
  const violations = results.flatMap((r) => r.violations)
  return { results, violations, totalFiles: allFiles.length }
}

/* ------------------------------------------------------------------ hợp đồng file */

export const CONTRACT = 'rules.json v1'

/**
 * Ba trường hợp, theo docs/interop.md.
 *
 * Trường hợp nguy hiểm là version LẠ: đọc một định dạng mới bằng luật cũ cho ra một bảng kết quả
 * trông hoàn toàn bình thường - vài luật "đạt", vài luật "đỏ" - mà không có gì nói rằng công cụ
 * vừa hiểu sai một nửa file. Thà dừng.
 */
export function checkContract(found) {
  if (found === undefined || found === null) {
    return {
      ok: true,
      level: 'nhac',
      message:
        `rules.json không khai "contract" - đang ĐOÁN là "${CONTRACT}". File viết trước v0.3.0 ` +
        `không có khoá này; thêm "contract": "${CONTRACT}" ở cấp cao nhất`,
    }
  }
  if (found === CONTRACT) return { ok: true, level: null, message: null }
  return {
    ok: false,
    level: 'error',
    message:
      `rules.json khai contract "${found}", công cụ này chỉ đọc được "${CONTRACT}". ` +
      'KHÔNG chạy luật nào - đọc định dạng lạ bằng luật cũ cho ra kết quả trông đúng mà sai. ' +
      'Nâng plugin rules-to-tests lên bản đọc được định dạng đó, hoặc sửa khoá contract nếu file thật sự là ' +
      `"${CONTRACT}".`,
  }
}

/*
 * DANH SÁCH TRẮNG KHOÁ, ở cả ba cấp. Khoá bắt đầu bằng `$` là ghi chú, luôn được phép.
 *
 * Bản trước chỉ kiểm khoá nó BIẾT. Khoá gõ sai thì bị bỏ qua im lặng - một người dùng thử gõ
 * `keepComment` thay cho `keepComments`, luật thôi đọc chú thích như ý muốn, và một vi phạm cài sẵn
 * cho ra `ĐẠT … Tất cả đạt.`, thoát 0. `docs/interop.md` hứa "kiểu sai phải ĐỎ ở bước đọc cấu
 * hình" - khoá gõ nhầm là đúng loại sai đó. Thêm khoá mới vào công cụ thì thêm vào đây VÀ vào bảng
 * khoá của hợp đồng trong `docs/interop.md` cùng lúc.
 */
export const TOP_KEYS = ['contract', 'rules']
export const RULE_KEYS = [
  'id', 'title', 'why', 'files', 'exclude', 'allow', 'allowEmpty',
  'forbid', 'require', 'identical', 'maxLines', 'keepComments',
]
export const ITEM_KEYS = ['pattern', 'flags', 'message']

function unknownKeys(obj, known) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return []
  return Object.keys(obj).filter((k) => !k.startsWith('$') && !known.includes(k))
}

export function validateConfig(config) {
  const problems = []
  const contract = checkContract(config.contract)
  if (!contract.ok) return [contract.message]
  if (!Array.isArray(config.rules)) return ['rules.json phải có mảng "rules"']
  for (const k of unknownKeys(config, TOP_KEYS)) {
    problems.push(`khoá lạ "${k}" ở gốc rules.json - gõ nhầm? Khoá hợp lệ: ${TOP_KEYS.join(', ')}`)
  }
  const ids = new Set()
  for (const [i, rule] of config.rules.entries()) {
    const where = rule.id ?? `rules[${i}]`
    for (const k of unknownKeys(rule, RULE_KEYS)) {
      problems.push(
        `${where}: khoá lạ "${k}" - gõ nhầm? Khoá lạ bị bỏ qua thì luật chạy khác ý bạn mà vẫn xanh. ` +
          `Khoá hợp lệ: ${RULE_KEYS.join(', ')}`
      )
    }
    for (const k of ['keepComments', 'allowEmpty']) {
      if (rule[k] !== undefined && typeof rule[k] !== 'boolean') {
        problems.push(`${where}: "${k}" phải là true hoặc false, đang là ${JSON.stringify(rule[k])}`)
      }
    }
    if (!rule.id) problems.push(`${where}: thiếu id`)
    else if (ids.has(rule.id)) problems.push(`${where}: id trùng`)
    else ids.add(rule.id)
    if (!rule.title) problems.push(`${where}: thiếu title`)
    // "why" là bắt buộc, có chủ đích: luật không nói vì sao sẽ bị nới ra ở lần phiền đầu tiên.
    if (!rule.why) problems.push(`${where}: thiếu why - luật không có lý do thì sớm muộn bị nới`)
    if (
      !rule.forbid &&
      !rule.require &&
      !rule.identical &&
      rule.maxLines === undefined
    ) {
      problems.push(`${where}: luật không kiểm gì cả`)
    }

    /*
     * Kiểm KIỂU, không chỉ kiểm sự có mặt.
     *
     * Vòng thử độc lập tìm ra ba cách làm công cụ vô hiệu trong im lặng, cả ba đều qua được bản
     * kiểm cũ:
     *   - `forbid: [{ regex: "..." }]` (gõ nhầm khoá) -> `new RegExp(undefined)` = /(?:)/, khớp
     *     MỌI vị trí. Đo thật trên một kho vừa: 57.290 "vi phạm" giả.
     *   - `maxLines: "muoi"` -> `lines > NaN` luôn false -> luật xanh vĩnh viễn.
     *   - `files: "src/**"` (chuỗi thay vì mảng) -> `include.map` ném TypeError, và hook nuốt
     *     ngoại lệ đó rồi im luôn.
     * Một luật hỏng phải ĐỎ Ở CẤU HÌNH, không được biến thành xanh giả hay rác giả.
     */
    for (const key of ['files', 'exclude']) {
      if (rule[key] !== undefined && !Array.isArray(rule[key])) {
        problems.push(`${where}: "${key}" phải là MẢNG glob, đang là ${typeof rule[key]}`)
      }
    }
    if (rule.identical !== undefined) {
      const bad =
        !Array.isArray(rule.identical) ||
        rule.identical.some((pair) => !Array.isArray(pair) || pair.length !== 2)
      if (bad) problems.push(`${where}: "identical" phải là mảng các CẶP [a, b]`)
    }
    if (rule.maxLines !== undefined) {
      if (!Number.isInteger(rule.maxLines) || rule.maxLines < 1) {
        problems.push(
          `${where}: "maxLines" phải là số nguyên dương, đang là ${JSON.stringify(rule.maxLines)}` +
            ' - giá trị không phải số làm phép so sánh luôn sai và luật xanh vĩnh viễn'
        )
      }
    }
    if (rule.allow !== undefined && (typeof rule.allow !== 'object' || Array.isArray(rule.allow))) {
      problems.push(`${where}: "allow" phải là một đối tượng { "đường/dẫn": "lý do - ngày" }`)
    }
    for (const key of ['forbid', 'require']) {
      if (rule[key] === undefined) continue
      if (!Array.isArray(rule[key])) {
        problems.push(`${where}: "${key}" phải là mảng`)
        continue
      }
      for (const [j, f] of rule[key].entries()) {
        if (!f || typeof f !== 'object') {
          problems.push(`${where}: ${key}[${j}] phải là một đối tượng có "pattern"`)
          continue
        }
        for (const k of unknownKeys(f, ITEM_KEYS)) {
          problems.push(`${where}: ${key}[${j}] có khoá lạ "${k}" - khoá hợp lệ: ${ITEM_KEYS.join(', ')}`)
        }
        if (typeof f.pattern !== 'string' || f.pattern === '') {
          const what =
            f.pattern === ''
              ? `${key}[${j}] có "pattern" nhưng nó là chuỗi RỖNG`
              : `${key}[${j}] THIẾU "pattern" (khoá có: ${Object.keys(f).join(', ') || 'không có'})`
          problems.push(`${where}: ${what} - mẫu rỗng khớp mọi vị trí và sinh ra hàng vạn vi phạm giả`)
          continue
        }
        try {
          new RegExp(f.pattern, f.flags ?? '')
        } catch (err) {
          problems.push(`${where}: mẫu không hợp lệ "${f.pattern}" - ${err.message}`)
        }
      }
    }
  }
  return problems
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const bye = (code) => process.exit(args.exitZero ? 0 : code)
  if (args.help) {
    console.log(HELP)
    process.exit(0)
  }
  if (!existsSync(args.config)) {
    console.log(`Không thấy file cấu hình: ${args.config}`)
    console.log('Tạo rules.json ở gốc dự án, hoặc chỉ đường bằng --config <file>.')
    return bye(2)
  }

  let config
  try {
    config = JSON.parse(readFileSync(args.config, 'utf8'))
  } catch (err) {
    console.log(`${args.config} không đọc được: ${err.message}`)
    return bye(2)
  }

  /* Hợp đồng file (docs/interop.md): thiếu khai thì NHẮC rồi chạy tiếp, khai LẠ thì dừng hẳn. */
  const contract = checkContract(config.contract)
  if (contract.level === 'nhac') console.log(`  NHẮC      ${contract.message}`)

  const problems = validateConfig(config)
  if (problems.length > 0) {
    for (const p of problems) console.log(`  CẤU HÌNH  ${p}`)
    return bye(2)
  }

  if (args.only) {
    /*
     * Gõ nhầm mã luật KHÔNG được ra "Tất cả đạt".
     *
     * Đây là cùng một lớp hỏng mà cả gói tồn tại để chống - "xanh vì không còn quét được gì" -
     * chỉ khác là ở mức LUẬT thay vì mức FILE. Và nó nguy hiểm hơn, vì `--only <mã>` chính là
     * lệnh mà quy trình kiểm ngược (đỏ -> xanh -> đỏ) dạy người ta dùng: gõ sai một ký tự thì cả
     * ba lần đều xanh, và người ta tin mình vừa dựng được một cái lưới.
     */
    const picked = config.rules.filter((r) => r.id === args.only)
    if (picked.length === 0) {
      console.log(`--only ${args.only}: không có luật nào mang mã này.`)
      console.log(`Mã đang có: ${config.rules.map((r) => r.id).join(', ') || '(không có luật nào)'}`)
      return bye(2)
    }
    config = { rules: picked }
  }

  const configDir = args.config.split(/[/\\]/).slice(0, -1).join(sep)
  const root = args.root ?? (configDir || '.')
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.log(`Không phải thư mục: ${root}`)
    return bye(2)
  }

  const out = runRules(config, root)

  if (args.json) {
    console.log(JSON.stringify(out, null, 2))
    return bye(out.violations.length === 0 ? 0 : 1)
  }

  const ok = out.violations.length === 0
  if (!ok || !args.quiet) {
    // "trên N file của dự án" chứ không phải "N file của luật này": một người thử nghiệm độc lập
    // đã đối chiếu con số này với phạm vi của một luật và tưởng phạm vi đang sai.
    console.log(
      `rule-lint: ${config.rules.length} luật · dự án có ${out.totalFiles} file ` +
        `(phạm vi từng luật in ở dòng của nó)`
    )
  }
  for (const r of out.results) {
    if (r.violations.length === 0) {
      if (!args.quiet) {
        // Con số này là thứ skill bảo người dùng nhìn trước khi mừng vì màu xanh, nên nó phải
        // nói cả phần ĐÃ BỎ QUA: khai hết file vào `allow` thì luật vô hiệu 100% mà "(1 file)"
        // vẫn trông bình thường.
        const skipped = r.skipped.length > 0 ? `, bỏ qua ${r.skipped.length}` : ''
        console.log(`  ĐẠT   ${r.rule.id} - ${r.rule.title} (${r.filesChecked} file${skipped})`)
      }
      for (const s of r.skipped) if (!args.quiet) console.log(`        bỏ qua ${s.file}: ${s.reason}`)
      continue
    }
    const skippedRed = r.skipped.length > 0 ? `, bỏ qua ${r.skipped.length}` : ''
    console.log(`  ĐỎ    ${r.rule.id} - ${r.rule.title} (${r.filesChecked} file${skippedRed})`)
    console.log(`        vì sao luật này tồn tại: ${r.rule.why}`)
    for (const v of r.violations) {
      const at = v.line ? `:${v.line}` : ''
      console.log(`        ${v.file}${at}  ${v.message}`)
      if (v.match) console.log(`          khớp: ${v.match}`)
    }
  }
  if (ok && !args.quiet) console.log('  Tất cả đạt.')

  return bye(ok ? 0 : 1)
}

if (process.argv[1]?.endsWith('rule-lint.mjs')) main()
