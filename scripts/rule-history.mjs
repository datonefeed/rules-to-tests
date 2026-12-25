#!/usr/bin/env node
/**
 * rule-history.mjs - chạy lùi một luật trên lịch sử git: nó đã bị phá mấy lần, ở commit nào.
 *
 * VÌ SAO TỒN TẠI: thang đo của gói là "lần thứ ba thì thành bài kiểm", nhưng số lần đó tới giờ lấy từ
 * trí nhớ - đúng thứ mà gói nói là không tin được. Lịch sử git thì đếm được. Và nó trả lời luôn câu thứ
 * hai: mẫu dò này có bắt đúng những lần đã hỏng thật không.
 *
 * Chạy được TRƯỚC khi có luật (truyền thẳng mẫu), nên dùng để quyết có dựng hay không.
 *
 *   node scripts/rule-history.mjs --only ARCH-01
 *   node scripts/rule-history.mjs --files "src/**\/*.js" --exclude "src/ledger.js" --forbid "points_ledger"
 *
 * MỘT LẦN BỊ PHÁ = một commit làm số chỗ vi phạm của ít nhất một file TĂNG lên so với commit cha. Đổi
 * tên file không tính. Commit gộp không tính (thay đổi đã được đếm ở commit gốc).
 *
 * Chỉ đọc. Gọi `git`, không gọi mạng (kho tải một phần cũng không tự tải thêm).
 * MÃ THOÁT: 0 chạy xong, dù đếm được bao nhiêu lần · 2 lỗi cấu hình hoặc không phải kho git.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkContent, inScope, runRules, validateConfig } from './rule-lint.mjs'

const MAX_BLOB = 1024 * 1024
const SHOWN = 8

const HELP = `rule-history.mjs - luật này đã bị phá mấy lần trong lịch sử git

  node scripts/rule-history.mjs --only <id>                    một luật trong rules.json
  node scripts/rule-history.mjs                                mọi luật trong rules.json
  node scripts/rule-history.mjs --files <glob> --forbid <mẫu>  luật CHƯA có, để quyết có dựng không

  --config <file>    mặc định rules.json
  --exclude <glob>   lặp lại được, cũng như --files, --forbid, --require
  --flags <cờ>       cờ regex cho --forbid / --require
  --max <n>          số commit gần nhất, mặc định 2000
  --json             in kết quả dạng JSON
  --exit-zero        luôn thoát 0`

function git(root, args, options = {}) {
  return execFileSync('git', ['-C', root, ...args], {
    maxBuffer: 1024 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_OPTIONAL_LOCKS: '0' },
    ...options,
  })
}

/** Mọi commit không phải commit gộp, cũ trước mới sau: { sha, date, subject, changes: [{ from, to, path }] }. */
function readLog(root, max) {
  const text = git(root, [
    'log', '--no-merges', `--max-count=${max}`, '--raw', '--no-abbrev', '-M', '--root', '--relative',
    '--no-color', '--no-show-signature', '--no-ext-diff', '-z', '--format=%x01%H%x02%cs%x02%s%x03',
  ]).toString('utf8')
  const commits = []
  for (const chunk of text.split('\u0001').slice(1)) {
    const cut = chunk.indexOf('\u0003')
    const [sha, date, subject] = chunk.slice(0, cut).split('\u0002')
    const changes = []
    const re = /:(\d+) (\d+) ([0-9a-f]+) ([0-9a-f]+) ([A-Z])\d*\0([^\0]+)\0/g
    const body = chunk.slice(cut + 1)
    let m
    while ((m = re.exec(body)) !== null) {
      let path = m[6]
      if (m[5] === 'R' || m[5] === 'C') {
        const end = body.indexOf('\0', re.lastIndex)
        path = body.slice(re.lastIndex, end)
        re.lastIndex = end + 1
      }
      /* Bỏ submodule (160000) và liên kết (120000): không phải mã nguồn. */
      const isFile = (mode) => mode.startsWith('100')
      if (!isFile(m[2])) continue
      changes.push({ from: isFile(m[1]) && m[5] !== 'C' ? m[3] : null, to: m[4], path })
    }
    commits.push({ sha, date, subject: subject.replace(/[\u0000-\u001f\u007f]/g, ' '), changes })
  }
  return commits.reverse()
}

/** Nội dung nhiều blob một lượt. File quá lớn thì bỏ và báo số lượng. */
function readBlobs(root, shas) {
  const blobs = new Map()
  let skipped = 0
  const wanted = []
  const sizes = shas.length === 0 ? '' : git(root, ['cat-file', '--batch-check'], { input: shas.join('\n') + '\n' }).toString('utf8')
  for (const line of sizes.split('\n')) {
    const m = /^([0-9a-f]+) blob (\d+)$/.exec(line)
    if (m && Number(m[2]) <= MAX_BLOB) wanted.push(m[1])
    else if (line !== '') skipped += 1
  }
  for (let i = 0; i < wanted.length; i += 400) {
    const out = git(root, ['cat-file', '--batch'], { input: wanted.slice(i, i + 400).join('\n') + '\n' })
    let at = 0
    while (at < out.length) {
      const eol = out.indexOf(10, at)
      const [sha, , size] = out.subarray(at, eol).toString('utf8').split(' ')
      const start = eol + 1
      blobs.set(sha, out.subarray(start, start + Number(size)))
      at = start + Number(size) + 1
    }
  }
  return { blobs, skipped }
}

export function ruleHistory(rules, root, max = 2000) {
  const commits = readLog(root, max)
  /* Bản sao nông: commit ở ranh giới trông như vừa thêm cả kho. Bỏ chúng, và nói ra. */
  const shallowFile = resolve(root, git(root, ['rev-parse', '--git-path', 'shallow']).toString('utf8').trim())
  const boundary = new Set(existsSync(shallowFile) ? readFileSync(shallowFile, 'utf8').split('\n').filter(Boolean) : [])

  const usable = commits.filter((c) => !boundary.has(c.sha))
  const touched = (rule) => (ch) => inScope(rule, ch.path) && !rule.allow?.[ch.path]
  const shas = new Set()
  for (const c of usable) {
    for (const ch of c.changes) {
      if (!rules.some((r) => touched(r)(ch))) continue
      shas.add(ch.to)
      if (ch.from) shas.add(ch.from)
    }
  }
  const { blobs, skipped } = readBlobs(root, [...shas])

  const results = rules.map((rule) => {
    const cache = new Map()
    const check = (sha, path) => {
      if (!sha || !blobs.has(sha)) return []
      const key = `${sha}:${path}`
      if (!cache.has(key)) cache.set(key, checkContent(rule, path, blobs.get(sha)).violations)
      return cache.get(key)
    }
    const breaks = []
    let seen = 0
    for (const c of usable) {
      const places = []
      for (const ch of c.changes.filter(touched(rule))) {
        seen += 1
        /* Bản cũ quá lớn để đọc thì không so được - đừng coi như trước đó sạch. */
        if (ch.from && !blobs.has(ch.from)) continue
        const before = check(ch.from, ch.path)
        const after = check(ch.to, ch.path)
        if (after.length <= before.length) continue
        const old = before.map((v) => v.match ?? v.message)
        const fresh = after.find((v) => !old.includes(v.match ?? v.message)) ?? after[after.length - 1]
        places.push({ file: ch.path, line: fresh.line ?? null, match: fresh.match ?? fresh.message })
      }
      if (places.length > 0) breaks.push({ sha: c.sha, date: c.date, subject: c.subject, places })
    }
    const now = runRules({ rules: [{ ...rule, identical: undefined, allowEmpty: true }] }, root).violations.length
    return { id: rule.id, title: rule.title, seen, breaks, now }
  })
  return { commits: usable.length, truncated: commits.length >= max, shallow: boundary.size > 0, skippedBlobs: skipped, results }
}

/* Con số chỉ nói MẪU đã khớp thêm mấy lần. Mẫu vô nghĩa cũng đếm ra số to, nên không được kết luận
   "đáng" thay người đọc. */
function verdict(n, seen) {
  if (seen === 0) return 'KHÔNG ĐẾM ĐƯỢC - phạm vi không khớp file nào trong lịch sử, kiểm lại glob'
  if (n >= 3) return `${n} lần - đủ ngưỡng ba, NẾU từng lần dưới đây là vi phạm thật; đọc rồi hãy quyết`
  if (n > 0) return `${n} lần - chưa tới ngưỡng ba; viết luật kèm lý do rồi theo dõi`
  return '0 lần - chưa ai phá, hoặc mẫu dò không khớp cách viết thật'
}

function parseArgs(argv, fail) {
  const args = { config: 'rules.json', only: null, max: 2000, flags: '', files: [], exclude: [], forbid: [], require: [], json: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const name = a.replace(/^--/, '')
    if (a === '--json') args.json = true
    else if (a === '--exit-zero') continue
    else if (a.startsWith('--') && name in args) {
      const v = argv[(i += 1)]
      if (v === undefined || v === '' || v.startsWith('--')) fail(`Cờ ${a} cần một giá trị (đang thấy: ${v || 'không có gì'}).`)
      if (Array.isArray(args[name])) args[name].push(v)
      else args[name] = v
    } else fail(`Không biết đối số ${a}. Xem: node scripts/rule-history.mjs --help`)
  }
  args.max = Number(args.max)
  if (!Number.isInteger(args.max) || args.max < 1) fail('--max phải là số nguyên dương.')
  return args
}

function main() {
  const argv = process.argv.slice(2)
  const exitZero = argv.includes('--exit-zero')
  const bye = (code) => process.exit(exitZero ? 0 : code)
  const fail = (message) => {
    console.log(message)
    bye(2)
  }
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP)
    return process.exit(0)
  }
  const args = parseArgs(argv, fail)

  let config
  let root = '.'
  if (args.forbid.length + args.require.length > 0) {
    if (args.only) return fail('--only đi với rules.json, --forbid / --require là luật chưa có. Chọn một.')
    if (args.files.length === 0) return fail('Thiếu --files: luật không có phạm vi thì đếm cả tài liệu lẫn mã sinh tự động.')
    const items = (list) => list.map((pattern) => ({ pattern, ...(args.flags ? { flags: args.flags } : {}) }))
    config = {
      contract: 'rules.json v1',
      rules: [{
        id: 'THỬ', title: 'luật đang cân nhắc', why: 'chưa dựng', files: args.files, exclude: args.exclude,
        ...(args.forbid.length > 0 ? { forbid: items(args.forbid) } : {}),
        ...(args.require.length > 0 ? { require: items(args.require) } : {}),
      }],
    }
  } else {
    if (args.files.length + args.exclude.length > 0) return fail('--files / --exclude cần đi kèm --forbid hoặc --require.')
    if (!existsSync(args.config)) return fail(`Không thấy ${args.config}. Chưa có luật thì truyền --files và --forbid.`)
    try {
      config = JSON.parse(readFileSync(args.config, 'utf8'))
    } catch (err) {
      return fail(`${args.config} không đọc được: ${err.message}`)
    }
    root = dirname(args.config)
  }
  const bad = validateConfig(config)
  if (bad.length > 0) return fail(bad.map((p) => `  CẤU HÌNH  ${p}`).join('\n'))

  let rules = config.rules
  if (args.only) {
    rules = rules.filter((r) => r.id === args.only)
    if (rules.length === 0) return fail(`--only ${args.only}: không có luật nào mang mã này.\nMã đang có: ${config.rules.map((r) => r.id).join(', ')}`)
  }
  const skippedRules = rules.filter((r) => !r.forbid && !r.require && !r.maxLines)
  rules = rules.filter((r) => !skippedRules.includes(r))

  let out
  try {
    git(root, ['rev-parse', '--verify', 'HEAD'])
  } catch (err) {
    return fail(err.code === 'ENOENT' ? 'Không thấy lệnh git.' : `${resolve(root)} không phải kho git có commit.`)
  }
  try {
    out = ruleHistory(rules, root, args.max)
  } catch (err) {
    return fail(`Không đọc được lịch sử git: ${String(err.stderr ?? err.message).trim().split('\n')[0]}`)
  }

  if (args.json) {
    console.log(JSON.stringify(out, null, 2))
    return bye(0)
  }
  console.log(`rule-history: đọc ${out.commits} commit (không tính commit gộp)`)
  if (out.truncated) console.log(`  NHẮC  chỉ đọc ${args.max} commit gần nhất - tăng bằng --max; số lần thật có thể nhiều hơn`)
  if (out.shallow) console.log('  NHẮC  bản sao nông (shallow) - số lần thật có thể nhiều hơn; lấy đủ bằng git fetch --unshallow')
  if (out.skippedBlobs > 0) console.log(`  NHẮC  bỏ qua ${out.skippedBlobs} bản file quá 1 MB hoặc không có trên máy`)
  for (const r of skippedRules) console.log(`  BỎ QUA  ${r.id}: luật "identical" so hai file, chưa chạy lùi được`)
  for (const r of out.results) {
    console.log(`  ${r.id} - ${r.title}`)
    console.log(`        ${verdict(r.breaks.length, r.seen)} · đã xem ${r.seen} bản file · hiện còn ${r.now} chỗ vi phạm`)
    for (const b of r.breaks.slice(-SHOWN).reverse()) {
      console.log(`        ${b.date}  ${b.sha.slice(0, 8)}  ${b.subject.slice(0, 70)}`)
      const p = b.places[0]
      console.log(`                    ${p.file}${p.line ? ':' + p.line : ''}  ${p.match}${b.places.length > 1 ? `  (và ${b.places.length - 1} file nữa)` : ''}`)
    }
    if (r.breaks.length > SHOWN) console.log(`        …và ${r.breaks.length - SHOWN} lần cũ hơn (xem đủ: --json)`)
  }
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
