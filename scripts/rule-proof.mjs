#!/usr/bin/env node
/**
 * rule-proof.mjs - chứng minh từng luật trong `rules.json` ĐỎ ĐƯỢC, và chứng minh lại mỗi lần chạy.
 *
 * VÌ SAO TỒN TẠI: `rule-lint` không biết mẫu dò của bạn có nghĩa hay không - một mẫu không bao giờ khớp
 * vẫn "đạt". Kiểm ngược đỏ-xanh-đỏ chữa chuyện đó, nhưng làm bằng tay MỘT lần, lúc dựng luật. Sáu tháng
 * sau có người sửa mẫu cho hết đỏ oan, và không ai làm lại ba lần chạy đó. Ở đây mẫu vi phạm được giữ
 * cạnh luật, nên sửa hỏng luật là đỏ ngay.
 *
 * Với mỗi luật có `forbid` / `require`, đọc `rules.proof.json` và đòi:
 *   1. mọi mẫu ĐỎ làm luật đỏ, và mỗi mục `forbid` / `require` có ít nhất một mẫu đỏ chạm tới;
 *   2. mọi mẫu XANH để luật yên;
 *   3. viết lại các mẫu đó theo cách bình thường (rule-variants.mjs) mà kết quả không đổi. Đổi thì là
 *      LỌT (vi phạm thành xanh) hoặc ĐỎ OAN (code đúng thành đỏ): sửa mẫu, hoặc khai vào `accept` kèm
 *      lý do và ngày.
 *
 * Phép kiểm là `checkContent` của chính `rule-lint.mjs`, không phải bản chép lại.
 *
 *   node scripts/rule-proof.mjs                    # rules.json + rules.proof.json ở thư mục hiện tại
 *   node scripts/rule-proof.mjs --only ARCH-01
 *
 * MÃ THOÁT: 0 mọi luật đã chứng minh · 1 có luật chưa chứng minh, lọt, hay đỏ oan · 2 lỗi cấu hình.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkContent, inScope, validateConfig, HAS_DATE } from './rule-lint.mjs'
import { VARIANTS, hasVariants, variantsOf } from './rule-variants.mjs'

export const PROOF_CONTRACT = 'rules.proof v1'
const LEAK = 'lot'
const FALSE_RED = 'oan'

const HELP = `rule-proof.mjs - chứng minh từng luật trong rules.json đỏ được

  node scripts/rule-proof.mjs [tuỳ chọn]

  --config <file>   mặc định rules.json
  --proof <file>    mặc định rules.proof.json cạnh file cấu hình
  --only <id>       chỉ một luật
  --allow-missing   luật chưa có bằng chứng thì chỉ NHẮC, không đỏ (lúc mới áp dụng)
  --json            in kết quả dạng JSON
  --exit-zero       luôn thoát 0. KHÔNG dùng trong CI - ở CI bạn CẦN nó đỏ.

Khuôn của rules.proof.json: templates/rules.proof.template.json`

/* ---------------------------------------------------------------- cấu hình */

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const extraKeys = (obj, known) => Object.keys(obj).filter((k) => !k.startsWith('$') && !known.includes(k))
const codeOf = (sample) => (Array.isArray(sample.code) ? sample.code.join('\n') : sample.code)

/** `maxLines` và `identical` là phép so tất định: không có mẫu dò nào để nghi, nên không đòi bằng chứng. */
const needsProof = (rule) => (rule.forbid?.length ?? 0) + (rule.require?.length ?? 0) > 0

export function validateProof(proof, rules) {
  const problems = []
  if (!isObject(proof)) return ['rules.proof.json phải là một đối tượng']
  if (proof.contract !== PROOF_CONTRACT) {
    return [`rules.proof.json phải khai "contract": "${PROOF_CONTRACT}", đang là ${JSON.stringify(proof.contract)}`]
  }
  for (const k of extraKeys(proof, ['contract', 'proofs'])) problems.push(`khoá lạ "${k}" ở gốc rules.proof.json`)
  if (!isObject(proof.proofs)) return [...problems, 'rules.proof.json phải có đối tượng "proofs"']

  const ids = new Set(rules.map((r) => r.id))
  const variantIds = new Set(VARIANTS.map((v) => v.id))
  for (const [id, p] of Object.entries(proof.proofs)) {
    if (id.startsWith('$')) continue
    /* Bằng chứng mồ côi: đổi mã luật mà quên đổi ở đây thì luật mới trông như chưa ai chứng minh. */
    if (!ids.has(id)) problems.push(`${id}: có bằng chứng nhưng rules.json không có luật nào mang mã này`)
    if (!isObject(p)) {
      problems.push(`${id}: phải là một đối tượng có "red" và "green"`)
      continue
    }
    for (const k of extraKeys(p, ['red', 'green', 'accept'])) problems.push(`${id}: khoá lạ "${k}"`)
    for (const side of ['red', 'green']) {
      if (p[side] === undefined) continue
      if (!Array.isArray(p[side])) {
        problems.push(`${id}: "${side}" phải là mảng mẫu`)
        continue
      }
      p[side].forEach((s, i) => {
        const at = `${id}: ${side}[${i}]`
        if (!isObject(s)) return problems.push(`${at} phải là { "file", "code" }`)
        for (const k of extraKeys(s, ['file', 'code'])) problems.push(`${at} có khoá lạ "${k}"`)
        if (typeof s.file !== 'string' || s.file === '' || /^[/\\]|^[A-Za-z]:|\\|(^|\/)\.\.?(\/|$)/.test(s.file)) {
          problems.push(`${at}: "file" phải là đường dẫn tương đối, dấu /, không có ".."`)
        }
        const okCode =
          typeof s.code === 'string' || (Array.isArray(s.code) && s.code.every((l) => typeof l === 'string'))
        if (!okCode) problems.push(`${at}: "code" phải là chuỗi, hoặc mảng các dòng`)
        return undefined
      })
    }
    if (p.accept === undefined) continue
    if (!isObject(p.accept)) {
      problems.push(`${id}: "accept" phải là { "${LEAK}:<kiểu>": "lý do - ngày" }`)
      continue
    }
    for (const [key, reason] of Object.entries(p.accept)) {
      const [kind, variant] = key.split(':')
      if (![LEAK, FALSE_RED].includes(kind) || !variantIds.has(variant)) {
        problems.push(
          `${id}: accept "${key}" không đúng khuôn "${LEAK}:<kiểu>" hoặc "${FALSE_RED}:<kiểu>". ` +
            `Kiểu hợp lệ: ${[...variantIds].join(', ')}`
        )
      }
      if (!HAS_DATE.test(String(reason))) {
        problems.push(`${id}: accept "${key}" không có ngày - ngoại lệ không ngày thì không ai rà lại bao giờ`)
      }
    }
  }
  return problems
}

/* --------------------------------------------------------- chứng minh một luật */

const isRed = (rule, file, code) => checkContent(rule, file, Buffer.from(code, 'utf8')).violations.length > 0

export function proveRule(rule, proof = {}) {
  /* `maxLines` làm một mẫu "đỏ" vì lý do không liên quan tới mẫu dò. */
  const probe = { ...rule, maxLines: undefined }
  const red = proof.red ?? []
  const green = proof.green ?? []
  const accept = proof.accept ?? {}
  const problems = []
  const findings = []
  const used = new Set()
  const noVariants = new Set()
  let tried = 0

  if (red.length === 0) problems.push('chưa có mẫu ĐỎ nào - chưa ai biết luật này đỏ được')
  if (green.length === 0) problems.push('chưa có mẫu XANH nào - một mẫu dò khớp mọi thứ cũng qua được')

  const runSide = (side, samples, wantRed) => {
    samples.forEach((s, i) => {
      const at = `${side}[${i}] (${s.file})`
      const code = codeOf(s)
      if (!inScope(rule, s.file)) {
        problems.push(`${at} nằm NGOÀI phạm vi của luật (files / exclude) - nó không chứng minh gì`)
        return
      }
      if (rule.allow?.[s.file]) {
        problems.push(`${at} nằm trong "allow" - luật không chạy trên file đó`)
        return
      }
      if (isRed(probe, s.file, code) !== wantRed) {
        problems.push(wantRed ? `${at} KHÔNG làm luật đỏ - mẫu dò đang bỏ lọt đúng vi phạm này` : `${at} làm luật ĐỎ - mẫu dò đang bắt nhầm code đúng`)
        return
      }
      if (!hasVariants(s.file)) noVariants.add(s.file.includes('.') ? s.file.slice(s.file.lastIndexOf('.')) : s.file)
      const kind = wantRed ? LEAK : FALSE_RED
      for (const v of variantsOf(s.file, code)) {
        tried += 1
        if (isRed(probe, s.file, v.code) === wantRed) continue
        const key = `${kind}:${v.id}`
        if (accept[key]) used.add(key)
        else if (!findings.some((f) => f.key === key && f.at === at)) findings.push({ key, kind, at, title: v.title, code: v.code })
      }
    })
  }
  runSide('red', red, true)
  runSide('green', green, false)

  /* Từng mục `forbid` / `require` phải có mẫu đỏ chạm tới, nếu không thì mục thứ hai trở đi có thể là
     một biểu thức không bao giờ khớp mà cả luật vẫn "đã chứng minh". */
  if (red.length > 0) {
    for (const key of ['forbid', 'require']) {
      for (const [i, item] of (rule[key] ?? []).entries()) {
        const alone = { ...probe, forbid: undefined, require: undefined, [key]: [item] }
        if (!red.some((s) => inScope(rule, s.file) && isRed(alone, s.file, codeOf(s)))) {
          problems.push(`${key}[${i}] chưa có mẫu đỏ nào chạm tới: ${item.pattern}`)
        }
      }
    }
  }

  const stale = Object.keys(accept).filter((k) => !used.has(k))
  return { id: rule.id, title: rule.title, problems, findings, accepted: [...used], stale, tried, noVariants: [...noVariants], red: red.length, green: green.length }
}

/* ------------------------------------------------------------------- dòng lệnh */

function parseArgs(argv, fail) {
  const args = { config: 'rules.json', proof: null, only: null, allowMissing: false, json: false, exitZero: false }
  const withValue = { '--config': 'config', '--proof': 'proof', '--only': 'only' }
  const flags = { '--allow-missing': 'allowMissing', '--json': 'json', '--exit-zero': 'exitZero' }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (withValue[a]) {
      const v = argv[(i += 1)]
      if (v === undefined || v.trim() === '' || v.startsWith('--')) fail(`Cờ ${a} cần một giá trị (đang thấy: ${v || 'không có gì'}).`)
      args[withValue[a]] = v
    } else if (flags[a]) args[flags[a]] = true
    else fail(`Không biết đối số ${a}. Xem: node scripts/rule-proof.mjs --help`)
  }
  return args
}

function main() {
  const argv = process.argv.slice(2)
  const bye = (code) => process.exit(argv.includes('--exit-zero') ? 0 : code)
  const fail = (message) => {
    console.log(message)
    bye(2)
  }
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP)
    return process.exit(0)
  }
  const args = parseArgs(argv, fail)

  const load = (file) => {
    try {
      return JSON.parse(readFileSync(file, 'utf8'))
    } catch (err) {
      return fail(`${file} không đọc được: ${err.message}`)
    }
  }
  if (!existsSync(args.config)) return fail(`Không thấy file cấu hình: ${args.config}`)
  const config = load(args.config)
  const bad = validateConfig(config)
  if (bad.length > 0) return fail(bad.map((p) => `  CẤU HÌNH  ${p}`).join('\n'))

  const proofPath = args.proof ?? join(dirname(args.config), 'rules.proof.json')
  if (args.proof && !existsSync(proofPath)) return fail(`Không thấy file bằng chứng: ${proofPath}`)
  const proof = existsSync(proofPath) ? load(proofPath) : { contract: PROOF_CONTRACT, proofs: {} }
  const badProof = validateProof(proof, config.rules)
  if (badProof.length > 0) return fail(badProof.map((p) => `  CẤU HÌNH  ${p}`).join('\n'))

  const rules = args.only ? config.rules.filter((r) => r.id === args.only) : config.rules
  if (args.only && rules.length === 0) {
    return fail(`--only ${args.only}: không có luật nào mang mã này.\nMã đang có: ${config.rules.map((r) => r.id).join(', ')}`)
  }

  const results = rules.map((rule) => {
    if (!needsProof(rule)) return { id: rule.id, title: rule.title, status: 'khong-can' }
    if (!proof.proofs[rule.id]) return { id: rule.id, title: rule.title, status: 'thieu' }
    const r = proveRule(rule, proof.proofs[rule.id])
    return { ...r, status: r.problems.length + r.findings.length > 0 ? 'do' : 'dat' }
  })
  const failed = results.some((r) => r.status === 'do' || (r.status === 'thieu' && !args.allowMissing))

  if (args.json) {
    console.log(JSON.stringify({ ok: !failed, results }, null, 2))
    return bye(failed ? 1 : 0)
  }

  const count = (s) => results.filter((r) => r.status === s).length
  console.log(`rule-proof: ${results.length} luật · ${count('dat')} đã chứng minh · ${count('do')} đỏ · ${count('thieu')} chưa có bằng chứng`)
  for (const r of results) {
    if (r.status === 'khong-can') {
      console.log(`  BỎ QUA  ${r.id} - ${r.title} (chỉ so hai file / đếm dòng, không có mẫu dò)`)
      continue
    }
    if (r.status === 'thieu') {
      console.log(`  ${args.allowMissing ? 'NHẮC  ' : 'THIẾU '}  ${r.id} - ${r.title}: chưa có bằng chứng trong ${proofPath}`)
      continue
    }
    console.log(`  ${r.status === 'dat' ? 'ĐẠT   ' : 'ĐỎ    '}  ${r.id} - ${r.title} (${r.red} mẫu đỏ, ${r.green} mẫu xanh, ${r.tried} cách viết lại)`)
    for (const p of r.problems) console.log(`          ${p}`)
    for (const f of r.findings) {
      console.log(`          ${f.kind === LEAK ? 'LỌT' : 'ĐỎ OAN'} ở ${f.at} khi ${f.title}:`)
      for (const line of f.code.split('\n')) console.log(`            | ${line}`)
      /* Nói Ở ĐÂU khai: người dùng thử (vòng người ngoài v0.4) phải đoán chỗ đặt `accept`. */
      console.log(
        `            sửa mẫu dò, hoặc chấp nhận cách viết này: khai trong ${basename(proofPath)}, ` +
          `ở proofs[${JSON.stringify(r.id)}].accept: { "${f.key}": "<lý do> - <ngày>" }`
      )
    }
    if (r.accepted.length > 0) console.log(`          chấp nhận: ${r.accepted.join(', ')}`)
    for (const k of r.stale) console.log(`          NHẮC accept "${k}" không còn cần - mẫu dò đã xử lý được, gỡ đi`)
    if (r.noVariants.length > 0) console.log(`          NHẮC chưa có cách viết lại nào cho ${r.noVariants.join(', ')} - chỉ mẫu gốc được thử`)
  }
  return bye(failed ? 1 : 0)
}

/* So đường dẫn THẬT: thư mục liên kết (macOS `/tmp`, junction của Windows) làm hai chuỗi khác nhau, và
   công cụ sẽ thoát 0 mà không in gì. */
const isMain = () => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}
if (isMain()) main()
