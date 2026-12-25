#!/usr/bin/env node
/**
 * rule-variants.mjs - viết lại một đoạn code theo những cách BÌNH THƯỜNG, giữ nguyên nghĩa.
 *
 * VÌ SAO TỒN TẠI: một mẫu dò được viết từ MỘT lần vi phạm, nên nó khớp đúng cách viết của lần đó. Lần
 * sau người khác đổi nháy, trình định dạng xuống dòng, hay tách lệnh ra một biến, và luật xanh. Bước
 * kiểm ngược dặn "lần 3 đi đường khác", nhưng đường nào thì tuỳ người nhớ ra. File này là danh sách
 * các đường đó, máy đi hết mỗi lần chạy.
 *
 * CHỈ CÓ CÁCH VIẾT VÔ TÌNH. Ghép tên từ nhiều chuỗi, chèn chú thích giữa tên, `a['b']()` là cố tình
 * lách - ngoài phạm vi chống của gói (docs/known-issues.md). Thêm chúng vào đây thì mọi luật đều "lọt"
 * và danh sách mất nghĩa.
 *
 * Không phân tích cú pháp: chỉ tách chuỗi / chú thích ra khỏi code để không sửa nhầm vào trong chúng.
 * Đoạn nào không chắc viết lại đúng thì bỏ qua, không đoán.
 *
 *   node scripts/rule-variants.mjs --list
 *   node scripts/rule-variants.mjs --file src/a.js --code "db.table('x').insert({})"
 *   thêm --exit-zero để luôn thoát 0
 */
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const JS = ['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'mts', 'cts']
const DOT_CHAIN = [...JS, 'java', 'kt', 'cs']

const BUILTINS =
  'assert|buffer|child_process|cluster|crypto|dgram|dns|events|fs|fs/promises|http|http2|https|net|os|path|' +
  'process|readline|stream|tls|url|util|vm|worker_threads|zlib'

/* Những đối tượng mà tách hàm ra khỏi nó vẫn chạy đúng (không dựa vào `this`). */
const NAMESPACES = 'process|console|axios|fs|path|os|http|https|crypto|React'

const extOf = (file) => (file.includes('.') ? file.slice(file.lastIndexOf('.') + 1).toLowerCase() : '')

/** Tách chuỗi và chú thích. Trả về vị trí từng chuỗi, và bản "mặt nạ" cùng độ dài đã xoá ruột chúng. */
export function scan(code, ext) {
  const strings = []
  const mask = code.split('')
  const hide = (from, to) => {
    for (let k = from; k < to; k += 1) if (mask[k] !== '\n') mask[k] = '\u0001'
  }
  const hash = ext === 'py'
  let i = 0
  let prev = ''
  while (i < code.length) {
    const c = code[i]
    const two = code.slice(i, i + 2)
    if ((hash && c === '#') || (!hash && two === '//') || (ext === 'sql' && two === '--')) {
      let j = i
      while (j < code.length && code[j] !== '\n') j += 1
      hide(i, j)
      i = j
    } else if (!hash && two === '/*') {
      const end = code.indexOf('*/', i + 2)
      const j = end < 0 ? code.length : end + 2
      hide(i, j)
      i = j
    } else if (c === '"' || c === "'" || c === '`') {
      /* Chuỗi ba nháy: coi cả khối là một chuỗi không viết lại được. */
      const triple = code.startsWith(c.repeat(3), i)
      const close = triple ? c.repeat(3) : c
      let j = i + close.length
      while (j < code.length && !code.startsWith(close, j)) j += code[j] === '\\' ? 2 : 1
      const end = Math.min(j + close.length, code.length)
      hide(i + close.length, Math.max(i + close.length, end - close.length))
      if (!triple) strings.push({ start: i, end, quote: c, body: code.slice(i + 1, end - 1), prev })
      i = end
      prev = c
    } else if (JS.includes(ext) && c === '/' && (prev === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prev))) {
      const m = /^\/(?:\\.|\[(?:\\.|[^\]\n\\])*\]|[^/\n\\[])+\/[a-z]*/.exec(code.slice(i))
      const j = i + (m ? m[0].length : 1)
      if (m) hide(i, j)
      i = j
      prev = '/'
    } else {
      if (!/\s/.test(c)) prev = c
      i += 1
    }
  }
  return { strings, mask: mask.join('') }
}

/** Thay nhiều đoạn cùng lúc, từ cuối lên đầu để vị trí không trượt. */
function splice(code, edits) {
  let out = code
  for (const e of [...edits].sort((a, b) => b.start - a.start || b.end - a.end)) {
    out = out.slice(0, e.start) + e.text + out.slice(e.end)
  }
  return out
}

function closingParen(mask, open) {
  let depth = 0
  for (let k = open; k < mask.length; k += 1) {
    if (mask[k] === '(') depth += 1
    else if (mask[k] === ')' && --depth === 0) return k
  }
  return -1
}

/** Dấu ngoặc của các lời gọi có đối số: [vị trí mở, vị trí đóng]. */
function calls(mask) {
  const out = []
  for (const m of mask.matchAll(/[\w$\])]\((?!\s*\))/g)) {
    const open = m.index + m[0].length - 1
    const close = closingParen(mask, open)
    if (close > 0) out.push([open, close])
  }
  return out
}

/** Chuỗi lời gọi `a.b(…).c(…)`: chỗ gọi cuối đứng sau một `)`. */
const CHAINED = /\)\s*(\?\.|\.)\s*[A-Za-z_$][\w$]*\s*\(/

function splitChain(code, mask, ext) {
  const out = []
  const m = CHAINED.exec(mask)
  if (!m) return out
  /* Lùi từ dấu `)` về đầu biểu thức nhận. */
  let k = m.index
  for (;;) {
    let depth = 0
    for (; k >= 0; k -= 1) {
      if (mask[k] === ')') depth += 1
      else if (mask[k] === '(' && --depth === 0) break
    }
    if (k < 0) return out
    const head = /(?:[A-Za-z_$][\w$]*\s*\??\.\s*)*[A-Za-z_$][\w$]*\s*$/.exec(mask.slice(0, k))
    if (!head) return out
    k = head.index
    const before = /\)\s*\??\.\s*$/.exec(mask.slice(0, k))
    if (!before) break
    k = before.index
  }
  const lineStart = mask.lastIndexOf('\n', k) + 1
  const prefix = mask.slice(lineStart, k)
  /* Thân hàm một dòng, `if (…) x`, đối số của một lời gọi khác: tách ra ngoài là đổi nghĩa. */
  if (!/^\s*(?:(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*=\s*|[\w$.]+\s*=\s*)?(?:return\s+)?(?:await\s+)?$/.test(prefix)) return out
  /* Dòng tiếp nối của lệnh ở dòng trên. */
  if (/[([{,.=+?:&|]\s*$/.test(mask.slice(0, lineStart)) && !/\{\s*$/.test(mask.slice(0, lineStart))) return out
  const indent = /^\s*/.exec(prefix)[0]
  const first = code.slice(k, m.index + 1)
  const rest = code.slice(m.index + 1).replace(/^\s+/, '')
  const decl = ext === 'py' ? 'q = ' : 'const q = '
  for (const semi of ext === 'py' ? [''] : ['', ';']) {
    out.push(`${code.slice(0, lineStart)}${indent}${decl}${first}${semi}\n${code.slice(lineStart, k)}q${rest}`)
  }
  return out
}

const SQL_WORD = /\b(select|insert\s+into|update|delete\s+from|where|i?like|from|set|values|join|drop\s+table|truncate|order\s+by|group\s+by)\b/gi
const flipCase = (s) => s.replace(SQL_WORD, (w) => (w === w.toUpperCase() ? w.toLowerCase() : w.toUpperCase()))

export const VARIANTS = [
  {
    id: 'doi-nhay',
    title: "đổi nháy đơn ↔ nháy kép",
    exts: [...JS, 'py'],
    run: ({ code, strings }) => [
      splice(
        code,
        strings
          .filter((s) => s.quote !== '`' && !/['"\\]/.test(s.body))
          .map((s) => {
            const q = s.quote === "'" ? '"' : "'"
            return { start: s.start, end: s.end, text: q + s.body + q }
          })
      ),
    ],
  },
  {
    id: 'dau-huyen',
    title: 'viết chuỗi bằng dấu huyền',
    exts: JS,
    run: ({ code, mask, strings }) => [
      splice(
        code,
        strings
          .filter(
            (s) =>
              s.quote !== '`' &&
              !/[`\\]|\$\{/.test(s.body) &&
              '([+'.includes(s.prev || 'x') &&
              !/^\s*:/.test(mask.slice(s.end)) &&
              !/\brequire\s*\(\s*$/.test(mask.slice(0, s.start))
          )
          .map((s) => ({ start: s.start, end: s.end, text: '`' + s.body + '`' }))
      ),
    ],
  },
  {
    id: 'xuong-dong-cham',
    title: 'chuỗi lời gọi xuống dòng trước dấu chấm (trình định dạng hay làm)',
    exts: DOT_CHAIN,
    run: ({ code, mask }) => {
      if (!CHAINED.test(mask)) return []
      const edits = [...mask.matchAll(/[\w$\])](\??\.)(?=[A-Za-z_$][\w$]*\s*\()/g)].map((m) => ({
        start: m.index + 1,
        end: m.index + 1,
        text: '\n    ',
      }))
      return [splice(code, edits)]
    },
  },
  {
    id: 'xuong-dong-ngoac',
    title: 'đối số xuống dòng (trình định dạng hay làm khi dòng dài)',
    exts: [...DOT_CHAIN, 'py'],
    run: ({ code, mask }) => [
      splice(
        code,
        calls(mask).flatMap(([a, b]) => [
          { start: a + 1, end: a + 1, text: '\n  ' },
          { start: b, end: b, text: '\n' },
        ])
      ),
    ],
  },
  {
    id: 'cach-trong-ngoac',
    title: 'thêm dấu cách trong ngoặc: f( x )',
    exts: DOT_CHAIN,
    run: ({ code, mask }) => [
      splice(
        code,
        calls(mask).flatMap(([a, b]) => [
          { start: a + 1, end: a + 1, text: ' ' },
          { start: b, end: b, text: ' ' },
        ])
      ),
    ],
  },
  {
    id: 'cham-hoi',
    title: 'gọi qua ?. thay cho .',
    exts: JS,
    run: ({ code, mask }) => {
      const at = [...mask.matchAll(/\)(\s*)\.(?=\s*[A-Za-z_$][\w$]*\s*\()/g)].pop()
      if (!at) return []
      const dot = at.index + 1 + at[1].length
      return [splice(code, [{ start: dot, end: dot + 1, text: '?.' }])]
    },
  },
  {
    id: 'tach-bien',
    title: 'tách nửa đầu của chuỗi lời gọi ra một biến',
    exts: [...JS, 'py'],
    run: ({ code, mask, ext }) => splitChain(code, mask, ext),
  },
  {
    id: 'tach-ham',
    title: 'lấy hàm ra khỏi đối tượng rồi gọi trần: const { exit } = process',
    exts: JS,
    run: ({ code, mask }) => {
      const m = new RegExp(`(^|[^\\w$.])(${NAMESPACES})\\.([A-Za-z_$][\\w$]*)(?=\\()`).exec(mask)
      if (!m) return []
      const start = m.index + m[1].length
      const lineStart = mask.lastIndexOf('\n', start) + 1
      if (!/^\s*(?:return\s+|await\s+)*$/.test(mask.slice(lineStart, start))) return []
      const indent = /^\s*/.exec(mask.slice(lineStart))[0]
      const called = splice(code, [{ start, end: start + m[2].length + 1, text: '' }])
      return [`${called.slice(0, lineStart)}${indent}const { ${m[3]} } = ${m[2]}\n${called.slice(lineStart)}`]
    },
  },
  {
    id: 'tien-to-node',
    title: "mô-đun có sẵn của Node: 'node:fs' ↔ 'fs'",
    exts: JS,
    run: ({ code, mask, strings }) => {
      const re = new RegExp(`^(node:)?(${BUILTINS})$`)
      const edits = strings
        .filter((s) => re.test(s.body) && /(\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()\s*$/.test(mask.slice(0, s.start)))
        .map((s) => ({
          start: s.start + 1,
          end: s.end - 1,
          text: s.body.startsWith('node:') ? s.body.slice(5) : `node:${s.body}`,
        }))
      return edits.length > 0 ? [splice(code, edits)] : []
    },
  },
  {
    id: 'kieu-nhap',
    title: 'nhập mô-đun kiểu khác: import ↔ require ↔ import()',
    exts: JS,
    run: ({ code, mask }) => {
      const esm = /^([ \t]*)import\s+([\w$]+|\{[^}]*\})\s+from\s+(['"])/m.exec(mask)
      const cjs = /^([ \t]*)(?:const|let|var)\s+([\w$]+|\{[^}]*\})\s*=\s*require\(\s*(['"])/m.exec(mask)
      const m = esm ?? cjs
      if (!m) return []
      const open = m.index + m[0].length - 1
      const end = code.indexOf(m[3], open + 1) + 1
      if (end === 0) return []
      const mod = code.slice(open, end)
      const names = code.slice(m.index, open).match(/\{[^}]*\}|(?<=\s)[\w$]+(?=\s+from|\s*=)/)?.[0]
      if (!names || (esm && /\sas\s/.test(names)) || (cjs && names.includes(':'))) return []
      const tail = esm ? code.slice(end) : code.slice(end).replace(/^\s*\)/, '')
      const make = (line) => code.slice(0, m.index) + m[1] + line + tail
      const dynamic = names.startsWith('{') ? `const ${names} = await import(${mod})` : `const { default: ${names} } = await import(${mod})`
      return [make(esm ? `const ${names} = require(${mod})` : `import ${names} from ${mod}`), make(dynamic)]
    },
  },
  {
    id: 'hoa-thuong-sql',
    title: 'từ khoá SQL viết hoa ↔ viết thường',
    exts: [...JS, 'py', 'java', 'kt', 'cs', 'sql'],
    run: ({ code, mask, strings, ext }) => {
      if (ext === 'sql') {
        return [code.replace(SQL_WORD, (w, _g, at) => (mask[at] === '\u0001' ? w : flipCase(w)))]
      }
      /* Chuỗi thường cũng có chữ "update". Chỉ tin là SQL khi có dấu cách VÀ (từ khoá viết hoa, hoặc
         từ hai từ khoá khác nhau trở lên). */
      const isSql = (body) => {
        const words = body.match(SQL_WORD) ?? []
        return /\s/.test(body) && (words.some((w) => w === w.toUpperCase()) || new Set(words.map((w) => w.toLowerCase())).size > 1)
      }
      return [
        splice(
          code,
          strings.filter((s) => isSql(s.body)).map((s) => ({ start: s.start + 1, end: s.end - 1, text: flipCase(s.body) }))
        ),
      ]
    },
  },
]

export const hasVariants = (file) => VARIANTS.some((v) => v.exts.includes(extOf(file)))

/** Mọi bản viết lại của `code`, đã bỏ bản y nguyên: [{ id, title, code }]. */
export function variantsOf(file, code) {
  const ext = extOf(file)
  const ctx = { code, ext, ...scan(code, ext) }
  const seen = new Set([code])
  const out = []
  for (const v of VARIANTS) {
    if (!v.exts.includes(ext)) continue
    for (const text of v.run(ctx)) {
      if (seen.has(text)) continue
      seen.add(text)
      out.push({ id: v.id, title: v.title, code: text })
    }
  }
  return out
}

const HELP = `rule-variants.mjs - viết lại một đoạn code theo những cách bình thường, giữ nguyên nghĩa

  node scripts/rule-variants.mjs --list                       liệt kê các kiểu viết lại
  node scripts/rule-variants.mjs --file <tên> --code "<code>"  in mọi bản viết lại
  --exit-zero   luôn thoát 0

Chỉ có cách viết VÔ TÌNH; cố tình lách nằm ngoài phạm vi chống của gói.`

function main() {
  const argv = process.argv.slice(2)
  const exitZero = argv.includes('--exit-zero')
  const bye = (code) => process.exit(exitZero ? 0 : code)
  const value = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined)
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP)
    return process.exit(0)
  }
  if (argv.includes('--list')) {
    for (const v of VARIANTS) console.log(`  ${v.id.padEnd(17)} ${v.title}  [${v.exts.join(' ')}]`)
    return bye(0)
  }
  const file = value('--file')
  const code = value('--code')
  if (!file || !code) {
    console.log('Cần --list, hoặc cả --file và --code. Xem --help')
    return bye(2)
  }
  const list = variantsOf(file, code)
  if (list.length === 0) console.log(`Không có cách viết lại nào cho ${file}.`)
  for (const v of list) console.log(`--- ${v.id}: ${v.title}\n${v.code}\n`)
  return bye(0)
}

const isMain = () => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}
if (isMain()) main()
