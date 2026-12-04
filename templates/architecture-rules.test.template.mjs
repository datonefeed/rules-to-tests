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
/* Chỉ bỏ thư mục KHÔNG phải mã của dự án (bộ cài, kho VCS, bộ nhớ đệm) - đúng danh sách của
   `rule-lint`. Bỏ `dist`, `build`, `tmp`… là bỏ cả `src/build/x.js` mà glob của bạn vẫn tưởng đang phủ:
   luật xanh, số file không để lộ. Thư mục sinh ra thì loại bằng chính danh sách file của từng luật. */
const SKIP_DIRS = new Set(["node_modules",".git",".hg",".svn",".venv","venv","__pycache__",".gradle",".cache",".turbo",".next",".pytest_cache",".mypy_cache","Pods","DerivedData"])

const rel = (file) => relative(ROOT, file).split(sep).join('/')
const read = (file) => decodeSource(readFileSync(file)).replaceAll('\r\n', '\n')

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
    /* Đỏ khi khớp ở BẤT KỲ cách đọc nào: toàn văn (gỡ chú thích có lúc nuốt nhầm code), và bản đã gỡ
       chú thích nối liền (chú thích chèn giữa tên bị cấm: `eval` + chú thích + `(` vẫn gọi eval thật). */
    const source = read(file)
    const views = [source, readFileSync(file, 'utf8'), stripComments(source, rel(file), {}, ''), stripComments(source, rel(file), {}, ' '), stripCommentsLexed(source)]
    for (const pattern of patterns) {
      if (views.some((t) => pattern.test(t))) found.push(`${rel(file)}  ~  ${pattern}`)
    }
  }
  return found
}

/**
 * Mẫu BẮT BUỘC thì ngược lại: phải gỡ chú thích, và gỡ THỪA - nếu không, mẫu chỉ nằm trong một câu
 * chú thích được tính là "có". Cú pháp chú thích tra theo đuôi file (`-- …` của SQL, `{- -}` của
 * Haskell, khối lồng nhau của Rust…); đuôi lạ thì `info.known = false`.
 * Hai hàm dưới là bản chép ĐÚNG từ `scripts/rule-lint.mjs` của rules-to-tests - đừng sửa ở đây,
 * lấy bản mới từ đó. Bản chép tay tự viết lại là bản sẽ có lỗ.
 */
function stripComments(source, file = '', info = {}, joiner = ' ') {
  let name = String(file).split(/[\\/]/).pop().toLowerCase()
  if (name === 'cmakelists.txt') name = 'x.cmake'
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot + 1) : name
  const SYNTAX = {}
  const add = (exts, blocks, lines) => {
    for (const e of exts.split(' ')) SYNTAX[e] = { blocks, lines }
  }
  /* Một mục `blocks` là [mở, đóng] hoặc [mở, đóng, true] - `true` = ngôn ngữ đó LỒNG chú thích khối,
     phải đếm độ sâu. Đừng đếm cho ngôn ngữ không lồng: chú thích JS ghi `src/**` + `/*.js` mở một tầng
     giả, và code thật phía sau bị gỡ. Mục là RegExp thì gỡ theo đúng biểu thức đó. */
  const C = [['/*', '*/']]
  add('js mjs cjs jsx ts tsx mts cts java c h cc cpp cxx hpp cs go groovy gradle', C, ['//'])
  add('rs kt kts swift scala sc dart', [['/*', '*/', true]], ['//'])
  /* JSON: tsconfig, eslint, VS Code… đều cho chú thích kiểu JS - xếp JSON là "không có chú thích"
     thì `// "strict": true` được tính là đã bật. */
  add('scss less sass styl json jsonc json5', C, ['//'])
  add('css', C, [])
  add('csv tsv', [], [])
  add('php', C, ['//', '#'])
  add('md', [['<!--', '-->']], [])
  add('mdx', [['<!--', '-->'], ...C], ['//'])
  add('html htm xhtml xml svg vue svelte astro', [['<!--', '-->'], ...C], ['//'])
  add('njk twig jinja j2 jinja2', [['<!--', '-->'], ['{#', '#}'], ...C], ['//'])
  add('hbs handlebars', [['<!--', '-->'], ['{{!--', '--}}'], ['{{!', '}}'], ...C], ['//'])
  add('liquid', [['<!--', '-->'], [/\{%-?\s*comment\s*-?%\}[\s\S]*?(?:\{%-?\s*endcomment\s*-?%\}|$)/g], ...C], ['//'])
  add('py pyw sh bash zsh fish ksh yml yaml toml r conf cfg env ex exs makefile dockerfile gitignore dockerignore editorconfig', [], ['#'])
  add('tf hcl', C, ['#', '//'])
  add('nix', C, ['#'])
  add('coffee', [['###', '###']], ['#'])
  add('cmake', [[/#\[(=*)\[[\s\S]*?(?:\]\1\]|$)/g]], ['#'])
  add('rb', [['=begin', '=end'], [/^__END__\b[\s\S]*/m]], ['#'])
  /* `.pl` là Perl HOẶC Prolog: gỡ chú thích của cả hai (gỡ thừa chỉ làm luật bắt buộc đỏ oan). */
  add('pl pm', [[/^=[A-Za-z][\s\S]*?(?:^=cut\b[^\n]*|$(?![\s\S]))/gm], [/^__(?:END|DATA)__\b[\s\S]*/m], ...C], ['#', '%'])
  add('ps1 psm1 psd1', [['<#', '#>']], ['#'])
  add('sql', [['/*', '*/', true]], ['--', '#', '//'])
  add('lua', [[/--\[(=*)\[[\s\S]*?(?:\]\1\]|$)/g]], ['--'])
  add('hs lhs elm', [['{-', '-}', true]], ['--'])
  add('ada adb ads', [], ['--'])
  add('vhd vhdl', C, ['--'])
  add('tex sty bib erl hrl', [], ['%'])
  add('m', [['%{', '%}'], ...C], ['%', '//', '#'])
  add('vb vbs bas frm', [], ["'"])
  add('f f90 f95 f03 f08 for', [], ['!'])
  add('cshtml razor', [['@*', '*@'], ['<!--', '-->'], ...C], ['//'])
  add('bat cmd', [], ['::'])
  add('ini', [], [';', '#'])
  add('lisp lsp el clj cljs edn scm rkt', [['#|', '|#', true]], [';', '#'])
  add('asm s', C, [';', '#', '//', '@'])
  const known = Object.prototype.hasOwnProperty.call(SYNTAX, ext)
  info.known = known
  const syn = known ? SYNTAX[ext] : { blocks: [['/*', '*/'], ['<!--', '-->']], lines: ['//', '#', '--'] }

  /* Phần gỡ thay bằng `joiner` (giữ dấu xuống dòng). Mặc định DẤU CÁCH, cho `require`: thay bằng chuỗi
     rỗng thì `TOK<!-- x -->EN` dính thành `TOKEN` - một mẫu bắt buộc "có" mà code không hề có. `forbid`
     gọi với chuỗi rỗng: `eval/**\/(` phải dính thành `eval(` - dính thêm chỉ có thể làm đỏ thêm. */
  const blank = (m) => m.replace(/[^\n]+/g, joiner)
  let s = source
  for (const b of syn.blocks) {
    if (b[0] instanceof RegExp) {
      s = s.replace(b[0], blank)
      continue
    }
    const [open, close, nests] = b
    let out = ''
    let start = 0
    let depth = 0
    for (let i = 0; i < s.length; ) {
      if (depth > 0 && s.startsWith(close, i)) {
        depth -= 1
        i += close.length
        if (depth === 0) {
          out += blank(s.slice(start, i))
          start = i
        }
      } else if ((depth === 0 || nests) && s.startsWith(open, i)) {
        if (depth === 0) {
          out += s.slice(start, i)
          start = i
        }
        depth += 1
        i += open.length
      } else i += 1
    }
    s = out + (depth > 0 ? blank(s.slice(start)) : s.slice(start))
  }
  if (syn.lines.length > 0) {
    const esc = syn.lines.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, (c) => '\\' + c))
    s = s.replace(new RegExp('(?:' + esc.join('|') + ')[^\\n]*', 'g'), joiner)
  }
  if (ext === 'vb' || ext === 'vbs' || ext === 'bas' || ext === 'frm' || ext === 'bat' || ext === 'cmd') {
    s = s.replace(/(^|[&|(@:])[ \t]*rem\b[^\n]*/gim, (m, before) => before + joiner)
  }
  return s
}

function decodeSource(buf) {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString('utf16le')
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const body = Buffer.from(buf.subarray(2, 2 + ((buf.length - 2) & ~1)))
    return body.swap16().toString('utf16le')
  }
  /* UTF-16 KHÔNG BOM: mã nguồn gần như toàn ký tự ASCII, nên trong UTF-16 cứ một byte lại có một byte
     rỗng, cùng một phía. Text utf8 không bao giờ chứa byte rỗng. Chỉ xét 4096 byte đầu. */
  const n = Math.min(buf.length, 4096) & ~1
  if (n >= 4) {
    let zeroEven = 0
    let zeroOdd = 0
    for (let i = 0; i < n; i += 2) {
      if (buf[i] === 0) zeroEven += 1
      if (buf[i + 1] === 0) zeroOdd += 1
    }
    const half = n / 2
    const body = Buffer.from(buf.subarray(0, buf.length & ~1))
    if (zeroOdd >= half * 0.6 && zeroEven <= half * 0.05) return body.toString('utf16le')
    if (zeroEven >= half * 0.6 && zeroOdd <= half * 0.05) return body.swap16().toString('utf16le')
  }
  return buf.toString('utf8').replace(/^﻿/, '')
}

function stripCommentsLexed(source) {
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

function missing(files, patterns, allow = {}) {
  const found = []
  for (const file of files) {
    if (allow[rel(file)]) continue
    const info = {}
    const source = stripComments(read(file), rel(file), info)
    if (info.known === false) console.warn(`không biết cú pháp chú thích của ${rel(file)}`)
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
    /* So BYTE (đọc latin1: mỗi byte một ký tự), chỉ bỏ qua CRLF và khoảng trắng cuối file - như
       `identical` của rule-lint. Giải mã trước thì bản có BOM và bản không BOM thành "giống hệt". */
    const bytes = (p) => readFileSync(p, 'latin1').replaceAll('\r\n', '\n').trimEnd()
    assert.equal(bytes(pa), bytes(pb), `${a} và ${b} phải giống hệt nhau`)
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
