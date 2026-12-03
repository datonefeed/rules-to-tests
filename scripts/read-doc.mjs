#!/usr/bin/env node
/**
 * In ra một file tài liệu của CHÍNH plugin này (`references/`, `templates/`, `docs/`).
 *
 * VÌ SAO TỒN TẠI: skill trỏ tới file tham khảo bằng liên kết, và model mở chúng bằng công cụ đọc
 * file. Nhưng thư mục plugin luôn nằm NGOÀI thư mục làm việc của người dùng, và đọc ngoài thư mục
 * làm việc thì phải được duyệt. Trong phiên tương tác Claude Code hỏi người dùng; với `claude -p`,
 * CI hay agent gọi agent thì không ai trả lời, nên lệnh đọc bị từ chối và skill chạy tiếp mà
 * không có hướng dẫn của chính nó. Một người dùng thử độc lập gặp đúng chuyện này.
 *
 * Cách sửa khác là khai `Read` trần trong `allowed-tools` - nhưng đó là cho đọc MỌI file trên máy
 * mà không hỏi. Script này hẹp hơn hẳn: chỉ ba thư mục tài liệu của plugin, chỉ đọc, không ra
 * ngoài được (chặn `..`, đường dẫn tuyệt đối, liên kết vòng ra ngoài).
 *
 * File này giống hệt nhau ở cả ba repo của bộ.
 *
 *   node scripts/read-doc.mjs references/limitations.md
 *   node scripts/read-doc.mjs --list
 *   node scripts/read-doc.mjs ... --exit-zero    # luôn thoát 0 (dùng khi chèn vào một skill)
 */
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep, isAbsolute } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const ALLOWED_DIRS = ['references', 'templates', 'docs']

const HELP = `read-doc.mjs - in một file tài liệu của chính plugin này

  node scripts/read-doc.mjs <đường-dẫn-tương-đối>   ví dụ: references/limitations.md
  node scripts/read-doc.mjs --list                  liệt kê mọi file đọc được
  thêm --exit-zero để luôn thoát 0

Chỉ đọc trong ${ALLOWED_DIRS.map((d) => d + '/').join(', ')} của plugin. Không ghi gì.`

/**
 * Trả về đường dẫn tuyệt đối nếu `rel` nằm trong một thư mục được phép của `root`, hoặc
 * `{ error }` nếu không. Kiểm cả đường dẫn THẬT (sau khi giải liên kết), vì một liên kết trong
 * `references/` trỏ ra ngoài vẫn là một đường ra ngoài.
 */
export function resolveDoc(rel, root = ROOT) {
  if (typeof rel !== 'string' || rel.trim() === '') return { error: 'thiếu đường dẫn' }
  const clean = rel.trim().replace(/\\/g, '/').replace(/^\.\//, '')
  if (isAbsolute(clean) || /^[A-Za-z]:/.test(clean)) return { error: 'không nhận đường dẫn tuyệt đối' }
  if (clean.split('/').includes('..')) return { error: 'không nhận ".." trong đường dẫn' }
  const top = clean.split('/')[0]
  if (!ALLOWED_DIRS.includes(top)) {
    return { error: `chỉ đọc được trong ${ALLOWED_DIRS.map((d) => d + '/').join(', ')}` }
  }
  const full = resolve(root, clean)
  let real
  try {
    real = realpathSync(full)
  } catch {
    return { error: `không có file ${clean}` }
  }
  const allowedRoots = ALLOWED_DIRS.map((d) => {
    try {
      return realpathSync(join(root, d))
    } catch {
      return null
    }
  }).filter(Boolean)
  const inside = allowedRoots.some((r) => real === r || real.startsWith(r + sep))
  if (!inside) return { error: `${clean} trỏ ra ngoài thư mục tài liệu của plugin` }
  if (!statSync(real).isFile()) return { error: `${clean} không phải một file` }
  return { path: real }
}

export function listDocs(root = ROOT) {
  const out = []
  const walk = (dir) => {
    let entries = []
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.isFile()) out.push(relative(root, p).split(sep).join('/'))
    }
  }
  for (const d of ALLOWED_DIRS) walk(join(root, d))
  return out.sort()
}

function main() {
  const argv = process.argv.slice(2)
  const exitZero = argv.includes('--exit-zero')
  const bye = (code) => process.exit(exitZero ? 0 : code)
  const rest = argv.filter((a) => a !== '--exit-zero')

  if (rest.includes('--help') || rest.includes('-h')) {
    console.log(HELP)
    return process.exit(0)
  }
  if (rest.includes('--list')) {
    console.log(listDocs().join('\n'))
    return bye(0)
  }
  const unknown = rest.filter((a) => a.startsWith('--'))
  if (unknown.length > 0) {
    console.log(`Không biết đối số: ${unknown.join(' ')}. Xem --help`)
    return bye(2)
  }
  if (rest.length !== 1) {
    console.log(rest.length === 0 ? 'Thiếu đường dẫn tài liệu. Xem --help' : 'Mỗi lần đọc một file.')
    return bye(2)
  }
  const r = resolveDoc(rest[0])
  if (r.error) {
    console.log(`Không đọc: ${r.error}. Xem danh sách bằng --list`)
    return bye(2)
  }
  process.stdout.write(readFileSync(r.path, 'utf8'))
  return bye(0)
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}
