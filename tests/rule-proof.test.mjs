import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { proveRule, validateProof, PROOF_CONTRACT } from '../scripts/rule-proof.mjs'
import { VARIANTS, variantsOf } from '../scripts/rule-variants.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CLI = join(ROOT, 'scripts', 'rule-proof.mjs')
const json = (...p) => JSON.parse(readFileSync(join(ROOT, ...p), 'utf8'))

const RULE = {
  id: 'ARCH-01',
  title: 'chỉ ledger.js được ghi',
  why: 'hai nơi cùng ghi thì số lệch - 2026-03-18',
  files: ['src/**/*.js'],
  exclude: ['src/ledger.js'],
  forbid: [{ pattern: 'points_ledger' }],
}
const RED = { file: 'src/a.js', code: "await db.table('points_ledger').insert(row)" }
const GREEN = { file: 'src/a.js', code: 'await appendEntry(db, row)' }

function run(rules, proof, ...flags) {
  const dir = mkdtempSync(join(tmpdir(), 'rule-proof-'))
  try {
    writeFileSync(join(dir, 'rules.json'), JSON.stringify({ contract: 'rules.json v1', rules }))
    if (proof) writeFileSync(join(dir, 'rules.proof.json'), JSON.stringify(proof))
    const r = spawnSync(process.execPath, [CLI, '--config', join(dir, 'rules.json'), ...flags], { encoding: 'utf8' })
    return { code: r.status, out: r.stdout + r.stderr }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const withProofs = (proofs) => ({ contract: PROOF_CONTRACT, proofs })

/* ------------------------------------------------------------ chứng minh */

test('luật có mẫu đỏ, mẫu xanh, không lọt cách viết nào: đạt', () => {
  const r = proveRule(RULE, { red: [RED], green: [GREEN] })
  assert.deepEqual([r.problems, r.findings], [[], []])
  assert.ok(r.tried >= 8, `phải thử nhiều cách viết lại, mới thử ${r.tried}`)
})

test('mẫu dò không bao giờ khớp thì ĐỎ - đây là chỗ rule-lint không thấy được', () => {
  const r = proveRule({ ...RULE, forbid: [{ pattern: 'point_ledgers' }] }, { red: [RED], green: [GREEN] })
  assert.match(r.problems.join('\n'), /red\[0\].*KHÔNG làm luật đỏ/)
})

test('mẫu dò khớp mọi thứ thì ĐỎ nhờ mẫu xanh', () => {
  const r = proveRule({ ...RULE, forbid: [{ pattern: 'db' }] }, { red: [RED], green: [GREEN] })
  assert.match(r.problems.join('\n'), /green\[0\].*làm luật ĐỎ/)
})

test('thiếu mẫu đỏ hoặc thiếu mẫu xanh đều là chưa chứng minh', () => {
  assert.match(proveRule(RULE, { green: [GREEN] }).problems.join('\n'), /mẫu ĐỎ/)
  assert.match(proveRule(RULE, { red: [RED] }).problems.join('\n'), /mẫu XANH/)
})

test('mẫu nằm ngoài phạm vi hoặc trong allow không được tính là bằng chứng', () => {
  for (const file of ['src/ledger.js', 'test/a.js']) {
    assert.match(proveRule(RULE, { red: [RED], green: [{ ...GREEN, file }] }).problems.join('\n'), /NGOÀI phạm vi/, file)
  }
  const allowed = { ...RULE, allow: { 'src/a.js': 'mã cũ - 2026-01-01' } }
  assert.match(proveRule(allowed, { red: [RED], green: [GREEN] }).problems.join('\n'), /"allow"/)
})

test('mục forbid thứ hai không có mẫu đỏ nào chạm tới thì ĐỎ', () => {
  const rule = { ...RULE, forbid: [{ pattern: 'points_ledger' }, { pattern: 'khong_bao_gio_khop' }] }
  assert.match(proveRule(rule, { red: [RED], green: [GREEN] }).problems.join('\n'), /forbid\[1\].*khong_bao_gio_khop/)
})

test('maxLines không được làm một mẫu trông như đỏ', () => {
  const rule = { ...RULE, forbid: [{ pattern: 'khong_khop' }], maxLines: 1 }
  const r = proveRule(rule, { red: [{ file: 'src/a.js', code: 'a\nb\nc' }], green: [GREEN] })
  assert.match(r.problems.join('\n'), /red\[0\].*KHÔNG làm luật đỏ/)
})

test('require: mẫu bắt buộc chỉ nằm trong chú thích vẫn phải đỏ', () => {
  const rule = { ...RULE, forbid: undefined, require: [{ pattern: 'created_by' }] }
  const proof = { red: [{ file: 'src/a.js', code: '// TODO created_by' }], green: [{ file: 'src/a.js', code: "t.integer('created_by')" }] }
  assert.deepEqual(proveRule(rule, proof).problems, [])
})

/* --------------------------------------------------- lọt, đỏ oan, accept */

const NARROW = { ...RULE, forbid: [{ pattern: "\\.table\\('points_ledger'\\)\\.insert\\(" }] }

test('mẫu dò viết khít một cách viết: báo LỌT từng cách bình thường khác', () => {
  const keys = new Set(proveRule(NARROW, { red: [RED], green: [GREEN] }).findings.map((f) => f.key))
  for (const k of ['lot:doi-nhay', 'lot:dau-huyen', 'lot:xuong-dong-cham', 'lot:xuong-dong-ngoac', 'lot:cach-trong-ngoac', 'lot:cham-hoi', 'lot:tach-bien']) {
    assert.ok(keys.has(k), `phải báo ${k}, đang có: ${[...keys].join(', ')}`)
  }
})

test('câu LỌT / ĐỎ OAN nói khai accept Ở ĐÂU - đúng đường dẫn trong rules.proof.json (vòng người ngoài v0.4)', () => {
  /* Người dùng thử phải ĐOÁN chỗ đặt `accept`: câu cũ chỉ ghi `khai accept: "lot:tach-bien": …`, mẫu
     rules.proof.template.json chỉ nhắc accept trong $comment. */
  const r = run([NARROW], withProofs({ [NARROW.id]: { red: [RED], green: [GREEN] } }))
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /rules\.proof\.json, ở proofs\["ARCH-01"\]\.accept: \{ "lot:tach-bien": "<lý do> - <ngày>" \}/, r.out)
})

test('ĐỎ OAN: code đúng mà chỉ đổi khoảng trắng là đỏ', () => {
  /* Đúng mẫu dò của HOOK-01 trước khi có công cụ này: `\s*` lùi lại nên phép nhìn trước trượt. */
  const rule = { ...RULE, forbid: [{ pattern: 'process\\.exit\\(\\s*(?!0\\s*\\))' }] }
  const r = proveRule(rule, { red: [{ file: 'src/a.js', code: 'process.exit(2)' }], green: [{ file: 'src/a.js', code: 'process.exit(0)' }] })
  assert.ok(r.findings.some((f) => f.key === 'oan:cach-trong-ngoac'))
})

test('accept chỉ tha đúng cách viết được khai; khai thừa thì NHẮC gỡ', () => {
  const proof = { red: [RED], green: [GREEN], accept: { 'lot:tach-bien': 'x - 2026-12-24', 'oan:doi-nhay': 'x - 2026-12-24' } }
  const r = proveRule(NARROW, proof)
  assert.ok(!r.findings.some((f) => f.key === 'lot:tach-bien'))
  assert.ok(r.findings.some((f) => f.key === 'lot:doi-nhay'))
  assert.deepEqual([r.accepted, r.stale], [['lot:tach-bien'], ['oan:doi-nhay']])
})

/* ---------------------------------------------------------------- cấu hình */

test('cấu hình sai phải là LỖI, không được bỏ qua im lặng', () => {
  const ok = { red: [RED], green: [GREEN] }
  const cases = [
    [{ proofs: {} }, /contract/],
    [{ contract: 'rules.proof v9', proofs: {} }, /contract/],
    [withProofs({ 'ARCH-99': ok }), /không có luật nào mang mã này/],
    [withProofs({ 'ARCH-01': { ...ok, reds: [] } }), /khoá lạ "reds"/],
    [withProofs({ 'ARCH-01': { ...ok, red: RED } }), /phải là mảng/],
    [withProofs({ 'ARCH-01': { ...ok, red: [{ path: 'a', code: '' }] } }), /khoá lạ "path"/],
    [withProofs({ 'ARCH-01': { ...ok, red: [{ file: '../a.js', code: '' }] } }), /đường dẫn tương đối/],
    [withProofs({ 'ARCH-01': { ...ok, red: [{ file: 'src/a.js', code: 3 }] } }), /"code"/],
    [withProofs({ 'ARCH-01': { ...ok, accept: { 'lot:tach-bien': 'kệ' } } }), /không có ngày/],
    [withProofs({ 'ARCH-01': { ...ok, accept: { 'lot:tachbien': 'x - 2026-12-24' } } }), /không đúng khuôn/],
  ]
  for (const [proof, want] of cases) assert.match(validateProof(proof, [RULE]).join('\n'), want, JSON.stringify(proof))
  assert.deepEqual(validateProof(withProofs({ 'ARCH-01': ok }), [RULE]), [])
})

test('mã thoát: 0 đã chứng minh, 1 thiếu hoặc lọt, 2 cấu hình hỏng', () => {
  const ok = withProofs({ 'ARCH-01': { red: [RED], green: [GREEN] } })
  assert.equal(run([RULE], ok).code, 0)
  assert.equal(run([NARROW], ok).code, 1)
  assert.equal(run([NARROW], ok, '--exit-zero').code, 0)
  assert.equal(run([RULE], null).code, 1, 'chưa có bằng chứng nào thì không được xanh')
  assert.equal(run([RULE], null, '--allow-missing').code, 0)
  assert.equal(run([RULE], { contract: 'x' }).code, 2)
  assert.equal(run([RULE], ok, '--only', 'ARCH-1').code, 2, 'gõ nhầm mã không được ra xanh')
  assert.equal(run([RULE], ok, '--onyl', 'ARCH-01').code, 2)
})

test('--allow-missing không tha luật ĐÃ có bằng chứng mà bằng chứng đỏ', () => {
  assert.equal(run([NARROW], withProofs({ 'ARCH-01': { red: [RED], green: [GREEN] } }), '--allow-missing').code, 1)
})

test('luật của chính repo này và mẫu trong templates/ đều đã chứng minh', () => {
  for (const [rules, proof] of [
    [json('rules.json').rules, json('rules.proof.json')],
    [json('templates', 'rules.template.json').rules, json('templates', 'rules.proof.template.json')],
  ]) {
    assert.deepEqual(validateProof(proof, rules), [])
    for (const rule of rules.filter((r) => r.forbid || r.require)) {
      const r = proveRule(rule, proof.proofs[rule.id])
      assert.deepEqual([r.problems, r.findings.map((f) => f.code)], [[], []], rule.id)
    }
  }
})

/* ------------------------------------------------------------ cách viết lại */

test('mọi bản viết lại đều là JavaScript hợp lệ', () => {
  const samples = [
    "async function f(db, row) {\n  await db.table('points_ledger').insert({ 'a': 1, b: 'c' })\n}",
    "async function f(db, id) {\n  return db.table('m').whereRaw('code LIKE ?', [`%${id}%`]).first()\n}",
    "import { exit } from 'node:process'\nexit(2)",
    "import https from 'node:https'\nhttps.get('https://example.com/a')",
    "const { execSync } = require('child_process')\nexecSync('ls')",
    "const text = 'it' + \"don't\" + 'x' // chú thích có 'nháy'\nconsole.log(text)",
    "const o = { 'content-type': 'text/html' }\nconst re = /['\"](a|b)\\)/g\nre.test('a.b(c).d(e)')",
    'process.exit( 2 )',
    "if (ok) db.table('a').insert(b)\nlist.map((x) => db.table('a').insert(x))",
  ]
  const dir = mkdtempSync(join(tmpdir(), 'rule-variants-'))
  try {
    let n = 0
    const files = []
    for (const code of samples) {
      for (const v of [{ id: 'gốc', code }, ...variantsOf('a.mjs', code)]) {
        const file = join(dir, `${(n += 1)}.mjs`)
        writeFileSync(file, v.code)
        files.push({ file, v })
      }
    }
    for (const { file, v } of files) {
      const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
      assert.equal(r.status, 0, `${v.id} sinh ra code hỏng:\n${v.code}\n${r.stderr}`)
    }
    assert.ok(n > 40, `mới kiểm ${n} bản`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('viết lại không được đổi chữ bên trong chuỗi, chú thích, regex', () => {
  const code = "log('a.b(c).d(e)') // x.y(z).w('q')\nconst re = /f(g).h(i)/"
  for (const v of variantsOf('a.js', code).filter((x) => x.id !== 'doi-nhay' && x.id !== 'dau-huyen')) {
    assert.ok(v.code.includes("a.b(c).d(e)") && v.code.includes("// x.y(z).w('q')") && v.code.includes('/f(g).h(i)/'), v.code)
  }
})

test('không tách biến ở chỗ tách ra là đổi nghĩa', () => {
  for (const code of ["if (ok) db.table('a').insert(b)", "xs.map((x) => db.table('a').insert(x))", "f(db.table('a').insert(b))", "a ||\n  db.table('a').insert(b)"]) {
    assert.deepEqual(variantsOf('a.js', code).filter((v) => v.id === 'tach-bien'), [], code)
  }
})

test('chuỗi thường có chữ "update" không bị coi là SQL', () => {
  const ids = (code) => variantsOf('a.js', code).map((v) => v.id)
  assert.ok(!ids("emit('update')").includes('hoa-thuong-sql'))
  assert.ok(!ids("log('please update now')").includes('hoa-thuong-sql'))
  assert.ok(ids("q('code LIKE ?')").includes('hoa-thuong-sql'))
  assert.ok(ids("q('select a from b')").includes('hoa-thuong-sql'))
})

test('mỗi kiểu viết lại đều có ít nhất một đoạn code làm nó chạy - không có kiểu chết', () => {
  const samples = [
    ['a.js', "await db.table('m').whereRaw('code LIKE ?', [x]).first()"],
    ['a.js', "import { exit } from 'node:process'"],
    ['a.js', 'process.exit(2)'],
  ]
  const alive = new Set(samples.flatMap(([f, c]) => variantsOf(f, c).map((v) => v.id)))
  assert.deepEqual(VARIANTS.map((v) => v.id).filter((id) => !alive.has(id)), [])
})
