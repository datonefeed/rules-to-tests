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

import { readFileSync, readdirSync, existsSync, statSync, realpathSync } from 'node:fs'
import { dirname, join, relative, sep, extname } from 'node:path'
import { runInNewContext } from 'node:vm'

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
 * Thư mục bỏ qua: CHỈ thứ không bao giờ là mã của dự án - kho quản lý phiên bản, thư mục phụ thuộc
 * cài về, bộ nhớ đệm của công cụ.
 *
 * Bản trước bỏ cả `bin`, `out`, `build`, `tmp`, `target`, `obj`, `dist`, `coverage` cho nhanh. Một người
 * kiểm độc lập đặt `eval(` vào `src/bin/cli.js`, glob `src/**` phủ nó, và luật cấm ĐẠT - thư mục bị
 * bỏ lặng lẽ, số file in ra không để lộ. Quét thừa chỉ có thể sinh đỏ oan (khai `exclude`); bỏ sót
 * thì sinh xanh giả. `new-rule-test.mjs` chèn đúng danh sách này vào bài kiểm nó sinh ra.
 */
export const SKIP_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', '.venv', 'venv', '__pycache__', '.gradle',
  '.cache', '.turbo', '.next', '.pytest_cache', '.mypy_cache', 'Pods', 'DerivedData',
])

/* File nhị phân: dò mẫu chuỗi trên chúng chỉ sinh ra khớp rác. */
const BINARY_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.gz', '.tar', '.jar',
  '.woff', '.woff2', '.ttf', '.otf', '.eot', '.mp4', '.mp3', '.wasm', '.so', '.dll', '.exe',
])
export const HAS_DATE = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/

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
 * Glob tối giản, đủ cho `src/**\/*.js`, `src/**\/*.{ts,tsx}` và `./src/a.js`.
 * Tự viết thay vì kéo thư viện: script này phải chạy được trên một máy chỉ có Node.
 *
 * `{a,b}` là danh sách, lồng nhau được. Ngoặc nhọn không có dấu phẩy, hay không khép, là chữ thường; `[id]`
 * cũng là chữ thường, vì Next.js đặt tên thư mục như vậy. Thứ glob này không hiểu thì không khớp file nào, và
 * `checkRule` báo ĐỎ từng glob như thế.
 *
 * `new-rule-test.mjs` chèn CHÍNH hàm này vào bài kiểm nó sinh ra, nên hàm phải tự chứa.
 */
export function globToRegExp(pattern) {
  const glob = pattern.replace(/^(?:\.\/)+/, '')
  /* Đọc trước cặp ngoặc nào là danh sách: khép được, và có dấu phẩy ở đúng tầng của nó. */
  const role = new Map()
  const open = []
  for (let i = 0; i < glob.length; i += 1) {
    if (glob[i] === '{') open.push({ at: i, commas: [] })
    else if (glob[i] === ',' && open.length > 0) open[open.length - 1].commas.push(i)
    else if (glob[i] === '}' && open.length > 0) {
      const list = open.pop()
      if (list.commas.length === 0) continue
      role.set(list.at, '(?:').set(i, ')')
      for (const c of list.commas) role.set(c, '|')
    }
  }
  let out = ''
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i]
    if (role.has(i)) out += role.get(i)
    else if (c === '*') {
      if (glob[i + 1] === '*') {
        // `**/` nuốt luôn dấu gạch để `src/**\/*.js` khớp cả `src/a.js`
        if (glob[i + 2] === '/') {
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

/*
 * Đi theo cả thư mục LIÊN KẾT (symlink, junction của Windows): bản trước coi chúng là file, đọc lỗi
 * EISDIR rồi bỏ qua im lặng - vi phạm `forbid` trong đó cho ra ĐẠT, trong khi bài kiểm sinh ra lại đỏ
 * (người kiểm độc lập chỉ ra). `seen` chặn vòng liên kết.
 */
function listFiles(root) {
  const out = []
  /* Chặn vòng bằng TỔ TIÊN trên đường đang duyệt, không bằng mọi thư mục đã gặp: hai đường dẫn tới
     cùng một thư mục (`real/` và `src/lib` trỏ vào nó) là hai cái tên mà glob nhìn khác nhau - bỏ
     cái thứ hai là bỏ đúng cái tên luật đang canh. */
  const walk = (dir, ancestors) => {
    let real = dir
    try {
      real = realpathSync(dir)
    } catch {
      /* giữ đường dẫn gốc */
    }
    if (ancestors.has(real)) return
    const seen = new Set(ancestors).add(real)
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(dir, entry.name)
      let isDir = entry.isDirectory()
      if (!isDir && !entry.isFile()) {
        try {
          isDir = statSync(full).isDirectory()
        } catch {
          isDir = false
        }
      }
      if (isDir) {
        if (!SKIP_DIRS.has(entry.name)) walk(full, seen)
      } else {
        out.push(full)
      }
    }
  }
  walk(root, new Set())
  return out
}

/* `inScope` được gọi cho TỪNG file, nên dịch mỗi glob một lần rồi giữ lại. */
const GLOB_CACHE = new Map()
function globMatches(glob, rel) {
  if (!GLOB_CACHE.has(glob)) GLOB_CACHE.set(glob, globToRegExp(glob))
  return GLOB_CACHE.get(glob).test(rel)
}

/** Một đường dẫn (tương đối, dấu `/`) có thuộc phạm vi của luật không - KHÔNG tính `allow`. */
export function inScope(rule, rel) {
  // Không khai `files` thì luật quét CẢ KHO, kể cả rules.json và file nhị phân - và một luật
  // bắt được chính file cấu hình của nó trông như một lỗi của người dùng, không phải của luật.
  if (BINARY_EXT.has(extname(rel).toLowerCase())) return false
  const include = rule.files ?? []
  if (include.length === 0 && /(^|\/)rules\.json$/.test(rel)) return false
  if (include.length > 0 && !include.some((g) => globMatches(g, rel))) return false
  return !(rule.exclude ?? []).some((g) => globMatches(g, rel))
}

function selectFiles(allFiles, root, rule) {
  return allFiles.filter((f) => inScope(rule, toPosix(relative(root, f))))
}

/* --------------------------------------------------------- đọc mã nguồn */

/**
 * Gỡ chú thích - CHỈ dùng cho `require`, và gỡ THỪA chứ không gỡ thiếu.
 *
 * VÌ SAO `forbid` KHÔNG GỠ GÌ. Gỡ chú thích cho đúng cần một bộ phân tích cú pháp cho từng ngôn ngữ.
 * Đoán thì có lúc đoán nhầm code thành chú thích, và với `forbid` phần bị gỡ nhầm là phần KHÔNG AI
 * DÒ NỮA - vi phạm nằm đó, luật xanh. v0.2 dùng hai regex và `"image/*"` nuốt mọi code tới khối
 * `/** … *\/` kế tiếp. Bản "biết chuỗi" thay cho nó (v0.3.0, lượt dùng thử 5) vẫn bị phá bằng `/` sau
 * `return`, template lồng `${…}`, `//` trong Python, `http://` trong CSS / JSX. Hội đồng soát đo bảy
 * cách trên 69 ca phá: mọi cách còn gỡ thì còn đường lọt; chỉ "không gỡ" ra 0 xanh giả.
 *
 * VÌ SAO `require` GỠ THỪA, VÀ THEO ĐUÔI FILE. Với `require` hướng nguy hiểm đảo lại: gỡ THIẾU thì
 * một mẫu chỉ nằm trong chú thích được tính là "có" - xanh giả. Bản chỉ biết `//`, `/* *\/`, `#`
 * bị một người kiểm độc lập phá bằng `-- created_by` trong một migration SQL, `{- -}` của Haskell,
 * `<# #>` của PowerShell, chú thích khối LỒNG NHAU của Rust / Kotlin / Swift… Nên cú pháp chú thích
 * tra theo đuôi file; khối được đếm độ sâu ở ngôn ngữ lồng chú thích, khối chưa đóng gỡ tới hết file; dấu chú thích
 * dòng gỡ từ chỗ nó xuất hiện tới hết dòng, kể cả khi nằm trong chuỗi. Gỡ thừa chỉ có thể làm luật
 * bắt buộc ĐỎ oan. Đuôi lạ thì gỡ theo tập chung và đặt `info.known = false` để công cụ NÓI RA -
 * không được im lặng tin rằng nó biết chú thích của mọi ngôn ngữ.
 *
 * Chuỗi nhiều dòng (docstring Python) là CHUỖI, không phải chú thích: không gỡ.
 *
 * GIỮ NGUYÊN SỐ DÒNG: phần gỡ được thay bằng đúng số dấu xuống dòng nó chiếm.
 *
 * `new-rule-test.mjs` chèn CHÍNH hàm này (qua `stripComments.toString()`) vào file kiểm nó sinh ra,
 * nên hai công cụ không có hai bản khác nhau. Hàm phải tự chứa: không dùng gì ngoài thân nó.
 */
export function stripComments(source, file = '', info = {}, joiner = ' ') {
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

/**
 * Bộ đọc "biết chuỗi" của bản trước (đi từng ký tự, biết chuỗi / template / regex literal) - giữ lại
 * làm MỘT cách đọc nữa của `forbid`, không dùng một mình.
 *
 * VÌ SAO GIỮ: một người kiểm so với bản cũ dựng được `const u = "http://api.test"; eval/**\/(x)` -
 * bản thô không khớp (chú thích chèn giữa tên), bản gỡ theo đuôi file mất luôn vi phạm (`//` trong
 * chuỗi gỡ tới hết dòng), còn bộ đọc cũ thì khớp. Có nó trong hợp các cách đọc thì `forbid` không
 * bao giờ xanh hơn bản cũ. Một mình nó thì vẫn hở (`/` sau `return`, template lồng) - nên chỉ là
 * một trong các cách đọc. Hàm tự chứa: bài kiểm sinh ra chèn đúng thân hàm này.
 */
export function stripCommentsLexed(source) {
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

/**
 * Đọc nội dung một file thành chuỗi, biết BOM và nhận UTF-16 không BOM. File UTF-16 (PowerShell, file sinh từ Windows) đọc
 * bằng utf8 ra toàn ký tự rỗng xen giữa, và mọi mẫu dò trượt - một người kiểm độc lập để `eval(`
 * trong một `.ps1` UTF-16 và luật cấm vẫn ĐẠT. Tự chứa vì bài kiểm sinh ra chèn đúng thân hàm này.
 */
export function decodeSource(buf) {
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

/**
 * Các cách đọc một file mà `forbid` dò - đỏ khi mẫu khớp ở BẤT KỲ cách nào (xem chú thích ở
 * `checkRule`). Tách ra hàm để bài kiểm hồi quy (`tests/regression/`) chạy ĐÚNG code này, so với bản
 * đã phát hành gần nhất.
 */
export function forbidViews(raw, plain, rel) {
  return [raw, plain, stripComments(raw, rel, {}, ''), stripComments(raw, rel, {}, ' '), stripCommentsLexed(raw)]
}

/* ---------------------------------------------------------- chạy một luật */

/**
 * Kiểm NỘI DUNG một file với một luật (`forbid`, `require`, `maxLines`). Không đọc đĩa, không xét phạm
 * vi hay ngoại lệ - người gọi lo.
 *
 * Tách ra vì có ba nơi cần đúng phép kiểm này: lượt quét ở dưới, `rule-proof.mjs` (chạy mẫu đỏ / xanh)
 * và `rule-history.mjs` (chạy trên bản cũ trong git). Chép lại thì sớm muộn bằng chứng nói về một công
 * cụ khác với công cụ CI chạy.
 */
export function checkContent(rule, rel, buf) {
  const violations = []
  let commentUnknown = null
  const raw = decodeSource(buf).replaceAll('\r\n', '\n')
  const plain = buf.toString('utf8').replaceAll('\r\n', '\n')
  /* `require` dò bản đã gỡ chú thích (gỡ thừa) - xem stripComments. */
  const info = {}
  const required = rule.keepComments || !rule.require?.length ? raw : stripComments(raw, rel, info)
  if (info.known === false) {
    commentUnknown = rel.includes('.') ? rel.slice(rel.lastIndexOf('.')) : rel
  }

  /*
   * `forbid` ĐỎ KHI MẪU KHỚP Ở BẤT KỲ CÁCH ĐỌC NÀO: bản thô (giữ BOM, byte UTF-16 như utf8 đọc ra),
   * bản đã giải mã, và bản đã gỡ chú thích. Mỗi cách đọc vá lỗ của cách kia:
   *   - gỡ chú thích có lúc nuốt nhầm code (`"image/*"`) -> bản không gỡ vẫn thấy vi phạm;
   *   - chú thích chèn GIỮA tên bị cấm (`eval/**\/("1+1")` - JS vẫn gọi eval thật) -> chỉ bản đã gỡ thấy;
   *   - luật về chính mã hoá (cấm BOM, cấm byte rỗng) -> chỉ bản thô thấy.
   *   - chú thích đứng thay KHOẢNG TRẮNG (`new/**\/Function(`, `DROP/**\/TABLE`) -> bản gỡ nối bằng
   *     dấu cách thấy; bản nối liền thì dính thành `newFunction`;
   *   - chú thích chèn giữa tên, và trước nó có thứ làm bộ gỡ theo đuôi file nuốt luôn vi phạm
   *     (`"http://…"` cùng dòng) -> bộ đọc biết chuỗi của bản cũ (`stripCommentsLexed`) thấy.
   * Hội đồng soát chọn "chỉ dò toàn văn" sau khi đo 69 ca phá; bộ ca đó không có ca chèn chú thích vào
   * giữa tên, và hai lượt so với bản cũ tìm ra các ca trên. Có đủ năm cách đọc - trong đó có đúng cách
   * đọc của bản cũ - thì luật cấm không xanh hơn bất kỳ cách nào, kể cả bản cũ.
   * Báo MỌI khớp, nhưng mỗi dòng một lần cho mỗi mẫu.
   */
  const views = forbidViews(raw, plain, rel)
  for (const f of rule.forbid ?? []) {
    const flags = (f.flags ?? '').includes('g') ? f.flags : `${f.flags ?? ''}g`
    const byLine = new Map()
    for (const text of views) {
      const re = new RegExp(f.pattern, flags)
      let m
      let line = 1
      let at = 0
      while ((m = re.exec(text)) !== null) {
        for (; at < m.index; at += 1) if (text[at] === '\n') line += 1
        if (!byLine.has(line)) byLine.set(line, m[0].slice(0, 90).replace(/\n/g, ' '))
        if (m[0] === '') re.lastIndex += 1 // mẫu khớp rỗng: tránh lặp vô hạn
      }
    }
    for (const [line, match] of [...byLine].sort((a, b) => a[0] - b[0])) {
      violations.push({ rule: rule.id, file: rel, line, match, message: f.message ?? `khớp mẫu bị cấm: ${f.pattern}` })
    }
  }

  for (const r of rule.require ?? []) {
    const re = new RegExp(r.pattern, r.flags ?? '')
    if (!re.test(required)) {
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

  return { violations, commentUnknown }
}

function checkRule(rule, allFiles, root) {
  const violations = []
  const skipped = []
  const commentUnknown = new Set()

  const files = selectFiles(allFiles, root, rule)
  const allow = rule.allow ?? {}

  /* PHẠM VI RỖNG LÀ MỘT VI PHẠM, không phải "đạt".
     Đổi tên thư mục nguồn, đổi đuôi file, chuyển cấu trúc kho mã - glob trượt hết và luật xanh mãi
     mãi mà không canh gì. Đây là kiểu hỏng tệ nhất vì nó giả vờ đang bảo vệ bạn. Luật cố ý trỏ vào
     thư mục chưa tồn tại thì khai `"allowEmpty": true`. */
  /* Áp cả khi luật KHÔNG khai `files` (quét cả kho) mà `exclude` nuốt hết: bản cũ chỉ xét luật có `files`, nên ca
     đó in "ĐẠT (0 file)" (bài thi bug nội bộ 2026-12-24). Luật chỉ có `identical` không quét theo phạm vi. */
  const declared = (rule.files?.length ?? 0) > 0
  const scans = (rule.forbid?.length ?? 0) > 0 || (rule.require?.length ?? 0) > 0 || rule.maxLines !== undefined
  if (!rule.allowEmpty && (declared || scans) && files.length === 0) {
    violations.push({
      rule: rule.id,
      unchecked: true,
      file: declared ? rule.files.join(' , ') : '(cả kho, trừ exclude)',
      message:
        'phạm vi quét rỗng - luật đang không canh gì cả. Kiểm lại glob `files` / `exclude` và thư mục gốc ' +
        '(--root, mặc định là thư mục chứa file cấu hình). Cố ý thì khai "allowEmpty": true.',
    })
  }

  /* TỪNG GLOB phải còn canh được gì, không chỉ cả nhóm. Bản trước chỉ đỏ khi tổng phạm vi rỗng, nên một glob
     gõ sai hay trỏ vào thư mục đã đổi tên nấp sau một glob còn sống: `eval(` nằm trong `src/bad.ts`, luật khai
     `["src/**\/*.js", "src/**\/*.{ts,tsx}"]`, và công cụ in "ĐẠT (1 file)" (đánh giá ngoài 2026-12-25). */
  if (!rule.allowEmpty && files.length > 0) {
    const rels = files.map((f) => toPosix(relative(root, f)))
    for (const glob of rule.files ?? []) {
      if (rels.some((rel) => globMatches(glob, rel))) continue
      violations.push({
        rule: rule.id,
        unchecked: true,
        file: glob,
        message:
          'glob này không khớp file nào (sau khi trừ `exclude`) - phần nó định canh đang không ai canh. Sửa hoặc xoá ' +
          'glob; dự án chỉ dùng một trong vài đuôi thì gộp lại, ví dụ "src/**/*.{js,ts}". Cố ý thì khai "allowEmpty": true.',
      })
    }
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

    let buf
    try {
      buf = readFileSync(file)
    } catch (err) {
      /* Không đọc được thì KHÔNG kiểm được - phải nói ra, không được tính là đạt. */
      violations.push({
        rule: rule.id,
        file: rel,
        message: `không đọc được file (${err.code ?? err.message}) - luật không kiểm được nó; cố ý thì khai "exclude"`,
      })
      continue
    }
    const one = checkContent(rule, rel, buf)
    violations.push(...one.violations)
    if (one.commentUnknown) commentUnknown.add(one.commentUnknown)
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
    /* So BYTE, chỉ bỏ qua hai thứ cố ý: CRLF / LF (Git trên Windows đổi đuôi dòng khi checkout) và
       khoảng trắng cuối file. Đọc bằng latin1 để mỗi byte là một ký tự: đọc utf8 thì mọi byte không hợp
       lệ thành cùng một ký tự thay thế, và hai file Latin-1 khác nhau (é / è) thành "giống hệt"; giải mã
       trước thì một bên có BOM, một bên không, cũng thành giống (hai người kiểm độc lập chỉ ra). */
    const contents = paths.map((p) => readFileSync(p, 'latin1').replaceAll('\r\n', '\n').trimEnd())
    if (new Set(contents).size > 1) {
      violations.push({
        rule: rule.id,
        file: group.join(' ≠ '),
        message: 'hai bản phải giống hệt nhau nhưng đang khác nhau',
      })
    }
  }

  return { violations, skipped, filesChecked: files.length, commentUnknown: [...commentUnknown] }
}

/* ------------------------------------------------------------ chạy tất cả */

/**
 * Chạy `fn`, cắt sau `ms` mili giây - cắt được cả một regex đang chạy.
 *
 * Mẫu dò là do người dùng (hay Claude) viết. `(a+)+$` gặp một dòng 32 chữ a là chạy hàng phút: CI treo tới hết
 * hạn, còn hook bị Claude Code giết trong im lặng ở giây thứ 8 - trông y hệt "không có vi phạm" (đánh giá
 * ngoài 2026-12-25). Hạn giờ của `node:vm` cắt được mọi JS đang chạy, kể cả hàm ở ngoài gọi vào.
 */
export function withLimit(ms, fn) {
  let value
  const run = () => {
    value = fn()
  }
  try {
    runInNewContext('run()', { run }, { timeout: Math.max(1, Math.floor(ms)) })
    return { done: true, value }
  } catch (err) {
    if (err?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return { done: false }
    throw err
  }
}

/**
 * `limitMs` là tổng thời gian cho cả bộ luật. Luật chưa kiểm xong là ĐỎ, không phải đạt.
 * Vi phạm mang `unchecked: true` nói về chính LUẬT (phạm vi rỗng, glob chết, hết giờ), không phải về code.
 */
export function runRules(config, root, { limitMs = 120000 } = {}) {
  const deadline = Date.now() + limitMs
  const allFiles = listFiles(root)
  const results = []
  for (const rule of config.rules ?? []) {
    const run = withLimit(deadline - Date.now(), () => checkRule(rule, allFiles, root))
    results.push({
      rule,
      ...(run.done
        ? run.value
        : {
            violations: [{
              rule: rule.id,
              unchecked: true,
              file: (rule.files ?? ['(cả kho)']).join(' , '),
              message:
                'CHƯA kiểm xong vì hết giờ. Thường do mẫu dò có lặp lồng lặp, kiểu (a+)+ hay (.*)* - viết lại mẫu. ' +
                'Kho rất lớn thì thu hẹp `files`.',
            }],
            skipped: [], filesChecked: 0, commentUnknown: [],
          }),
    })
  }
  const violations = results.flatMap((r) => r.violations)
  return { results, violations, totalFiles: allFiles.length }
}

/* -------------------------------------------------------- tìm rules.json cho hook */

/**
 * Thư mục chứa `rules.json` cho một hook đang đứng ở `cwd`.
 *
 * Bản trước hook chỉ nhìn đúng `cwd`: mở phiên ở `src/` hay `packages/a/` là cả hai hook im, và im trông y hệt
 * "không có vi phạm".
 *
 * Chỉ đi ngược lên TỚI GỐC KHO GIT. Ngoài kho git thì chỉ xem `cwd`: đi tiếp là nhặt nhầm rules.json của một
 * dự án khác, hay một file nằm quên trong thư mục nhà, và hook nói chuyện không ai mời.
 */
export function findRulesRoot(cwd) {
  if (existsSync(join(cwd, 'rules.json'))) return cwd
  let found = null
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (found === null && existsSync(join(dir, 'rules.json'))) found = dir
    if (existsSync(join(dir, '.git'))) return found
    if (dirname(dir) === dir) return null
  }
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
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    return ['rules.json phải là một đối tượng { "contract": …, "rules": [ … ] }']
  }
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
    /* Mảng RỖNG cũng là không kiểm gì: bản cũ chỉ xét khoá có mặt, nên `"forbid": []` qua bước cấu hình và luật
       ĐẠT mãi (bài thi bug nội bộ 2026-12-24). Khoá sai kiểu (không phải mảng) để phần kiểm kiểu dưới đây báo. */
    const checks = (v) => (Array.isArray(v) ? v.length > 0 : v !== undefined)
    if (!checks(rule.forbid) && !checks(rule.require) && !checks(rule.identical) && rule.maxLines === undefined) {
      /* Nói cách sửa: người dùng thử (vòng người ngoài v0.4) đọc câu trần "luật không kiểm gì cả" mà không biết khoá nào
         rỗng, thêm gì vào. */
      problems.push(
        `${where}: luật không kiểm gì cả - forbid, require, identical đều rỗng hoặc không có, và không có maxLines. ` +
          'Thêm ít nhất một mẫu dò, ví dụ "forbid": [{ "pattern": "<mẫu>" }], hoặc xoá luật'
      )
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
        if (String(f.flags ?? '').includes('y')) {
          problems.push(
            `${where}: ${key}[${j}] có cờ "y" (sticky) - mẫu chỉ khớp liền nhau từ đầu file, bỏ lọt mọi vi phạm sau đó`
          )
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
  const contract = checkContract(config?.contract)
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
    if (r.commentUnknown.length > 0) {
      console.log(
        `  NHẮC  ${r.rule.id}: không biết cú pháp chú thích của ${r.commentUnknown.join(', ')} - mẫu bắt buộc ` +
          'nằm trong một kiểu chú thích lạ có thể bị tính là "có". Xem docs/known-issues.md'
      )
    }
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
