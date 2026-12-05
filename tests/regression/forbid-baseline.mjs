/**
 * Luật cấm (`forbid`) của BẢN ĐÃ PHÁT HÀNH GẦN NHẤT - mốc của bài kiểm hồi quy
 * `tests/forbid-regression.test.mjs`.
 *
 * Bản mới không được XANH hơn mốc này ở ca nào trong `forbid-cases.json`, trừ ca ghi ở
 * `forbid-exceptions.json` (lý do + ngày). Đây là điều kiện phát hành từ v0.3.1.
 *
 * KHI PHÁT HÀNH một bản mới: sau khi gắn thẻ, sinh lại file này từ thẻ vừa phát hành
 * (`node tests/regression/make-baseline.mjs . <thẻ>`), chạy bài kiểm, và dọn
 * `forbid-exceptions.json` (ngoại lệ nào không còn đúng thì bài kiểm tự đỏ).
 *
 * Các hàm trong `COPIED` là bản chép NGUYÊN VĂN của `scripts/rule-lint.mjs` ở thẻ `v0.3.1`; hàm bọc
 * `baselineForbid` dưới cùng là khuôn viết tay trong `make-baseline.mjs`. Khi kho có thẻ (CI lấy đủ lịch
 * sử, và trên CI thiếu thẻ là ĐỎ), bài kiểm (1) sinh lại TOÀN BỘ file này và so nguyên văn, (2) đối chiếu
 * `baselineForbid` với `runRules` của chính thẻ trên mọi ca.
 */
export const BASELINE_TAG = 'v0.3.1'

/** Tên các hàm được chép nguyên văn từ thẻ. */
export const COPIED = ["forbidViews","stripComments","stripCommentsLexed","decodeSource"]

export function forbidViews(raw, plain, rel) {
  return [raw, plain, stripComments(raw, rel, {}, ''), stripComments(raw, rel, {}, ' '), stripCommentsLexed(raw)]
}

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

/** v0.3.1: đỏ khi mẫu khớp ở BẤT KỲ cách đọc nào của forbidViews - cách checkRule của thẻ làm. */
export function baselineForbid(buf, file, pattern, flags = '') {
  const raw = decodeSource(buf).replaceAll('\r\n', '\n')
  const plain = buf.toString('utf8').replaceAll('\r\n', '\n')
  return forbidViews(raw, plain, file).some((v) => new RegExp(pattern, flags.replace(/g/g, '')).test(v))
}
