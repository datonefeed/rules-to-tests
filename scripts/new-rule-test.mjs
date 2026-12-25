#!/usr/bin/env node
/**
 * new-rule-test.mjs - sinh khung một bài kiểm luật kiến trúc (đọc mã nguồn, không cần cơ sở dữ liệu).
 *
 * VÌ SAO LÀ SCRIPT: rào cản lớn nhất của việc "biến luật thành bài kiểm" không phải ý tưởng, mà là
 * mười lăm phút ngồi dựng khung: duyệt thư mục, gỡ chú thích, danh sách ngoại lệ, câu báo lỗi nói
 * rõ vì sao. Mười lăm phút đó đủ để người ta chọn viết thêm một dòng tài liệu thay vì một bài kiểm.
 * Script này xoá rào cản đó.
 *
 * CHẠY:
 *   node scripts/new-rule-test.mjs --id ARCH-01 --title "chỉ một nơi được ghi vào sổ cái" \
 *     --why "hai nơi cùng ghi thì số không khớp, và không truy được ai ghi" \
 *     --files "src/**\/*.js" --forbid "ledger\\.write\\(" --out tests/arch-01.test.mjs
 *
 *   node scripts/new-rule-test.mjs --id DOC-02 --title "..." --why "..." \
 *     --files "docs/**\/*.md" --require "^# " --out tests/doc-02.test.mjs
 *
 *   # Không có --out thì in ra màn hình để xem trước.
 *
 * MÃ THOÁT: 0 bình thường · 2 thiếu đối số bắt buộc.
 */

import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { stripComments, stripCommentsLexed, decodeSource, forbidViews, SKIP_DIRS } from './rule-lint.mjs'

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

const HELP = `new-rule-test.mjs - sinh khung bài kiểm cho một luật kiến trúc

  node scripts/new-rule-test.mjs --id <ID> --title <câu luật> --why <lý do> [tuỳ chọn]

  --id <ID>          mã luật, ví dụ ARCH-01 (bắt buộc)
  --title <chữ>      luật nói gì, một câu (bắt buộc)
  --why <chữ>        vì sao có luật này - tốt nhất là sự cố thật (bắt buộc)
  --files <glob>     phạm vi quét, lặp lại được (mặc định src/**/*)
  --exclude <glob>   loại trừ, lặp lại được
  --forbid <regex>   mẫu bị cấm, lặp lại được
  --require <regex>  mẫu bắt buộc phải có, lặp lại được
  --message <chữ>    câu báo khi vi phạm (mặc định: tiêu đề + vì sao)
  --flags <cờ>       cờ regex cho MỌI mẫu, ví dụ i (mặc định không có)
                     rules.json có "flags"; chuyển một luật sang đây mà quên thì mẫu
                     âm thầm thành phân biệt hoa thường - nên cờ này tồn tại.
  --force            cho phép GHI ĐÈ file --out đã có
  --root <đường dẫn> gốc dự án, TÍNH TỪ thư mục chứa file bài kiểm (mặc định '..')
                     đặt bài kiểm ở tests/unit/ thì phải truyền --root ../..
  --out <file>       ghi ra file (không có thì in ra màn hình)
  --exit-zero        luôn thoát 0 (vẫn in đủ lý do). Dùng khi kết quả được chèn vào
                     một skill. KHÔNG dùng trong CI.`

/** Cờ cần giá trị mà bị bỏ trống, hoặc nuốt mất cờ kế tiếp (`--forbid --out x`), phải báo lỗi. */
function valueOf(argv, i, flag) {
  const v = argv[i + 1]
  if (v === undefined || v.startsWith('--')) {
    console.error(`Cờ ${flag} cần một giá trị (đang thấy: ${v ?? 'không có gì'}).`)
    failExit(2)
  }
  return v
}

function parseArgs(argv) {
  const args = {
    files: [],
    exclude: [],
    forbid: [],
    require: [],
    root: null,
    flags: '',
    force: false,
    exitZero: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const NO_VALUE = ['--help', '-h', '--force', '--exit-zero']
    const v = a.startsWith('--') && !NO_VALUE.includes(a) ? valueOf(argv, i, a) : argv[i + 1]
    if (a === '--id') (args.id = v), i++
    else if (a === '--title') (args.title = v), i++
    else if (a === '--why') (args.why = v), i++
    else if (a === '--root') (args.root = v), i++
    else if (a === '--files') args.files.push(v), i++
    else if (a === '--exclude') args.exclude.push(v), i++
    else if ((a === '--forbid' || a === '--require') && v === '') {
      /* Cùng chuẩn với rule-lint: mẫu rỗng khớp mọi vị trí. `--require ""` sinh bài kiểm không bao giờ đỏ,
         `--forbid ""` sinh bài kiểm đỏ trên mọi file (bài thi bug nội bộ 2026-12-24). */
      console.error(`Cờ ${a} có mẫu RỖNG - mẫu rỗng khớp mọi vị trí, bài kiểm sinh ra sẽ vô nghĩa.`)
      failExit(2)
    } else if (a === '--forbid') args.forbid.push(v), i++
    else if (a === '--require') args.require.push(v), i++
    else if (a === '--message') (args.message = v), i++
    else if (a === '--out') (args.out = v), i++
    else if (a === '--flags') (args.flags = v), i++
    else if (a === '--force') args.force = true
    else if (a === '--exit-zero') args.exitZero = true
    else if (a === '--help' || a === '-h') args.help = true
    else if (a.startsWith('--')) {
      // Cờ gõ sai KHÔNG được bỏ qua im lặng: `--file` thay cho `--files` làm phạm vi quét
      // âm thầm quay về mặc định, và bài kiểm sinh ra canh nhầm chỗ.
      console.error(`Không biết cờ ${a}. Xem: node new-rule-test.mjs --help`)
      failExit(2)
    }
  }
  return args
}

const today = () => new Date().toISOString().slice(0, 10)
const jsString = (s) => JSON.stringify(String(s ?? ''))
const jsArray = (arr) => `[${arr.map(jsString).join(', ')}]`

/**
 * Chuỗi đi vào khối chú thích của file sinh ra.
 *
 * Dấu đóng chú thích nằm trong chữ của người dùng sẽ đóng khối sớm và làm vỡ cả file. (Chính dòng
 * này từng viết dấu đó ra nguyên văn và làm vỡ đúng file đang đọc - nên ở đây gọi tên nó bằng lời.)
 */
const commentSafe = (s) =>
  String(s ?? '')
    .replaceAll('*/', '* /')
    .replace(/\r?\n/g, ' ')

export function renderTest(args) {
  const files = args.files.length > 0 ? args.files : ['src/**/*']
  /* Câu báo lỗi mang theo LÝ DO của luật. Chỉ dán lại tiêu đề + mẫu dò thì người đọc log đi tìm
     cách làm cho nó im; biết vì sao thì họ sửa cho đúng. */
  const message = args.message ?? `${args.title} - vì sao: ${args.why}`
  const root = args.root ?? '..'

  return `import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync, realpathSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'


/**
 * ${commentSafe(args.id)} - ${commentSafe(args.title)}
 *
 * Vì sao luật này tồn tại: ${commentSafe(args.why)}
 *
 * Sinh bởi new-rule-test.mjs ngày ${today()}.
 *
 * NGOẠI LỆ: thêm vào ALLOW kèm lý do VÀ ngày. Không nới luật cho lọt - một luật bị nới một lần thì
 * lần sau không còn ai coi nó là luật.
 */

/* Gốc dự án, tính TỪ thư mục chứa file này. Đặt bài kiểm sâu thêm một cấp (tests/unit/) mà quên
   sửa chỗ này thì glob trượt hết và luật xanh giả - bài kiểm cuối file chặn đúng chuyện đó. */
const ROOT = fileURLToPath(new URL(${jsString(root.endsWith('/') ? root : root + '/')}, import.meta.url))

const INCLUDE = ${jsArray(files)}
const EXCLUDE = ${jsArray(args.exclude)}
const FORBID = ${jsArray(args.forbid)}
const REQUIRE = ${jsArray(args.require)}

/* Cờ regex áp cho MỌI mẫu trên. Để trống là phân biệt hoa thường.
   rules.json cũng có trường "flags" - giữ hai bên giống nhau khi chuyển luật qua lại. */
const FLAGS = ${jsString(args.flags ?? '')}

/** @type {Record<string, string>} đường dẫn -> "lý do - ngày" */
const ALLOW = {
  // 'src/legacy/thing.js': 'mã cũ, gỡ khi bỏ nhánh legacy - ${today()}',
}

/* Đúng danh sách của rule-lint.mjs, chèn lúc sinh file: chỉ bỏ thứ không bao giờ là mã của dự án. */
const SKIP_DIRS = new Set(${JSON.stringify([...SKIP_DIRS])})

function globToRegExp(pattern) {
  let out = ''
  for (let i = 0; i < pattern.length; i += 1) {
    const c = pattern[i]
    if (c === '*') {
      if (pattern[i + 1] === '*') {
        if (pattern[i + 2] === '/') {
          out += '(?:.*/)?'
          i += 2
        } else {
          out += '.*'
          i += 1
        }
      } else out += '[^/]*'
    } else if (c === '?') out += '[^/]'
    else if ('.+^\${}()|[]\\\\'.includes(c)) out += '\\\\' + c
    else out += c
  }
  return new RegExp(\`^\${out}$\`)
}

/* Đi theo cả thư mục liên kết (symlink, junction) như rule-lint.mjs. Chặn vòng bằng TỔ TIÊN trên
   đường đang duyệt: hai đường dẫn tới cùng một thư mục là hai cái tên glob nhìn khác nhau. */
function listFiles(dir, out = [], ancestors = new Set()) {
  const real = realpathSync(dir)
  if (ancestors.has(real)) return out
  const seen = new Set(ancestors).add(real)
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    const isDir = entry.isDirectory() || (!entry.isFile() && statSync(full).isDirectory())
    if (isDir) {
      if (!SKIP_DIRS.has(entry.name)) listFiles(full, out, seen)
    } else out.push(full)
  }
  return out
}

/** Gỡ chú thích - CHỈ cho mẫu bắt buộc, và gỡ THỪA: mẫu chỉ nằm trong chú thích không được tính
    là "có". Mẫu cấm dò TOÀN VĂN: đoán nhầm code thành chú thích thì vi phạm đó không ai dò nữa.
    Cú pháp chú thích tra theo đuôi file; đuôi lạ thì in cảnh báo. Đây là ĐÚNG hàm của rule-lint.mjs,
    chèn vào lúc sinh file - hai công cụ dùng một bản. */
${stripComments.toString()}

/** Đọc file biết BOM (UTF-16 từ Windows). Đúng hàm của rule-lint.mjs. */
${decodeSource.toString()}

/** Bộ đọc "biết chuỗi" của bản cũ - một cách đọc nữa của mẫu cấm. Đúng hàm của rule-lint.mjs. */
${stripCommentsLexed.toString()}

/** Các cách đọc của mẫu cấm - đúng hàm của rule-lint.mjs. */
${forbidViews.toString()}

function targetFiles() {
  const inc = INCLUDE.map(globToRegExp)
  const exc = EXCLUDE.map(globToRegExp)
  return listFiles(ROOT)
    .map((f) => ({ abs: f, rel: relative(ROOT, f).split(sep).join('/') }))
    .filter(({ rel }) => inc.some((re) => re.test(rel)) && !exc.some((re) => re.test(rel)))
}

test(${jsString(args.id + ': ' + args.title)}, () => {
  const found = []
  const unknownSyntax = new Set()

  for (const { abs, rel } of targetFiles()) {
    if (ALLOW[rel]) continue
    const buf = readFileSync(abs)
    const raw = decodeSource(buf).replaceAll('\\r\\n', '\\n')
    const info = {}
    const required = stripComments(raw, rel, info)
    if (REQUIRE.length > 0 && info.known === false) unknownSyntax.add(rel)

    /* Mẫu cấm đỏ khi khớp ở BẤT KỲ cách đọc nào - đúng các cách đọc của rule-lint.mjs (forbidViews). */
    const views = forbidViews(raw, buf.toString('utf8').replaceAll('\\r\\n', '\\n'), rel)
    for (const pattern of FORBID) {
      if (views.some((t) => new RegExp(pattern, FLAGS).test(t))) found.push(\`\${rel} ~ cấm /\${pattern}/\${FLAGS}\`)
    }
    for (const pattern of REQUIRE) {
      if (!new RegExp(pattern, FLAGS).test(required)) found.push(\`\${rel} ~ thiếu /\${pattern}/\${FLAGS}\`)
    }
  }

  if (unknownSyntax.size > 0) {
    console.warn(
      'Không biết cú pháp chú thích của: ' + [...unknownSyntax].join(', ') +
        ' - mẫu bắt buộc nằm trong một kiểu chú thích lạ có thể bị tính là "có".'
    )
  }
  assert.deepEqual(found, [], ${jsString(message)})
})

test(${jsString(args.id + ': mọi ngoại lệ đều có lý do kèm ngày')}, () => {
  const bad = Object.entries(ALLOW).filter(
    ([, reason]) => !/\\b(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})\\b/.test(reason)
  )
  assert.deepEqual(bad, [], 'ngoại lệ không có ngày thì không ai rà lại bao giờ')
})

test(${jsString(args.id + ': luật còn quét được file nào đó')}, () => {
  // Đổi cấu trúc thư mục làm glob trượt hết -> bài kiểm xanh mà không kiểm gì. Chặn ngay tại đây.
  assert.ok(targetFiles().length > 0, 'phạm vi quét rỗng - luật đang không canh gì cả')
})
`
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    console.log(HELP)
    process.exit(0)
  }
  const bye = (c) => process.exit(args.exitZero ? 0 : c)
  const missing = ['id', 'title', 'why'].filter((k) => !args[k])
  if (missing.length > 0) {
    console.log(`Thiếu đối số bắt buộc: ${missing.map((m) => '--' + m).join(', ')}\n`)
    console.log(HELP)
    return bye(2)
  }
  if (args.forbid.length === 0 && args.require.length === 0) {
    console.error('Cần ít nhất một --forbid hoặc một --require, nếu không bài kiểm sẽ không kiểm gì.\n')
    return bye(2)
  }

  /*
   * MẪU DÒ PHẢI LÀ REGEX HỢP LỆ.
   *
   * Trước đây công cụ chỉ chạy `node --check` - tức là chỉ kiểm CÚ PHÁP của file sinh ra. Một mẫu
   * như `(` sinh ra file biên dịch sạch, công cụ in "Đã ghi" và thoát 0, rồi `node --test` nổ
   * SyntaxError LÚC CHẠY. Tệ hơn: bài kiểm hỏng đỏ trông y hệt bài kiểm vừa bắt được vi phạm, nên
   * người dùng tưởng luật đang chạy.
   * Công cụ anh em `rule-lint.mjs` kiểm việc này từ đầu; hai công cụ cùng gói phải cùng chuẩn.
   */
  for (const pat of [...args.forbid, ...args.require]) {
    try {
      new RegExp(pat, args.flags)
    } catch (err) {
      console.error(`Mẫu dò không hợp lệ: ${pat}`)
      console.error(`  ${err.message}`)
      console.error('Chưa ghi file nào. Sửa mẫu rồi chạy lại.')
      return bye(2)
    }
  }
  if (args.flags && !/^[dgimsuvy]*$/.test(args.flags)) {
    console.error(`--flags "${args.flags}" không phải cờ regex hợp lệ.`)
    return bye(2)
  }
  if (args.flags.includes('y')) {
    console.error('--flags có "y" (sticky): mẫu chỉ khớp liền nhau từ đầu file, bỏ lọt mọi vi phạm sau đó.')
    return bye(2)
  }

  /* Suy gốc dự án từ ĐỘ SÂU của --out: tests/x.test.mjs -> '..', tests/unit/x.test.mjs -> '../..'.
     Không suy thì người đặt bài kiểm sâu thêm một cấp sẽ nhận một bài kiểm XANH mà không canh gì -
     đúng kiểu hỏng mà skill này tồn tại để chống. */
  if (!args.root && args.out) {
    const depth = args.out.split(/[/\\]/).filter((p) => p && p !== '.').length - 1
    args.root = depth > 0 ? Array(depth).fill('..').join('/') : '.'
  }

  // --root trỏ vào chỗ không có thì bài kiểm sinh ra quét 0 file và nổ lúc chạy, trong khi
  // công cụ đã kịp in "Đã ghi". Kiểm trước, từ chối trước.
  if (args.root && args.out) {
    const base = dirname(args.out) || '.'
    const resolved = join(base, args.root)
    if (!existsSync(resolved)) {
      console.error(`--root "${args.root}" tính từ ${base} ra "${resolved}" - không có thư mục này.`)
      console.error('Chưa ghi file nào.')
      return bye(2)
    }
  }

  const code = renderTest(args)
  if (args.out) {
    /*
     * KHÔNG GHI ĐÈ IM LẶNG.
     *
     * Chính file sinh ra bảo người dùng sửa tay vào khối ALLOW của nó ("thêm ngoại lệ kèm lý do
     * VÀ ngày"). Sinh lại lần nữa mà ghi đè im lặng là xoá trắng đúng phần họ được dặn phải sửa -
     * và mất luôn dấu vết của những món nợ đã khai.
     */
    if (existsSync(args.out) && !args.force) {
      console.error(`${args.out} đã có rồi. Công cụ KHÔNG ghi đè.`)
      console.error('File đó có thể đang giữ danh sách ngoại lệ bạn sửa tay - ghi đè là mất hết.')
      console.error('Muốn ghi đè thật thì thêm --force, hoặc đổi --out sang tên khác.')
      return bye(2)
    }
    const dir = dirname(args.out)
    if (dir && !existsSync(dir)) mkdirSync(dir, { recursive: true })
    writeFileSync(args.out, code, 'utf8')

    /* TỰ KIỂM THỨ VỪA VIẾT. Một công cụ sinh code mà báo thành công cho một file không biên dịch
       được thì tệ hơn là không có công cụ: người dùng tin nó, đem đi chạy, và nhận một lỗi cú pháp
       ở file họ không viết. Chữ như "don't" trong một câu luật là đủ để vỡ. */
    const check = spawnSync(process.execPath, ['--check', args.out], { encoding: 'utf8' })
    if (check.status !== 0) {
      console.error(`File sinh ra KHÔNG biên dịch được - đây là lỗi của công cụ, không phải của bạn.`)
      console.error(check.stderr?.trim() ?? '')
      console.error('Báo lỗi kèm đúng câu --title / --why bạn đã dùng.')
      return bye(2)
    }

    console.error(`Đã ghi ${args.out}`)
    console.error(`Chạy thử:  node --test ${args.out}`)
    console.error(`Nhớ kiểm NGƯỢC: tạm làm sai một chỗ, bài kiểm phải đỏ, rồi khôi phục.`)
  } else {
    console.log(code)
  }
}

if (process.argv[1]?.endsWith('new-rule-test.mjs')) main()
