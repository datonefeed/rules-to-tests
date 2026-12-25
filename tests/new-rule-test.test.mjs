import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { renderTest } from '../scripts/new-rule-test.mjs'
import { globToRegExp } from '../scripts/rule-lint.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CLI = join(ROOT, 'scripts', 'new-rule-test.mjs')

const BASE = {
  id: 'ARCH-01',
  title: 'chỉ một nơi được ghi sổ cái',
  why: 'hai nơi cùng ghi thì số lệch mà không truy được ai ghi - 2026-03-18',
  files: ['src/**/*.js'],
  exclude: ['src/ledger.js'],
  forbid: ["\\.table\\('points_ledger'\\)"],
  require: [],
}

/**
 * Chạy một file bài kiểm bằng một tiến trình Node RIÊNG.
 *
 * `NODE_TEST_CONTEXT` phải được gỡ: khi `node --test` chạy lồng trong `node --test`, tiến trình con
 * thấy biến này và chuyển sang chế độ báo cáo nội bộ thay vì in kết quả ra màn hình - ta sẽ nhận
 * được chuỗi rỗng và tưởng bài kiểm không chạy.
 */
function runNodeTest(file) {
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  const r = spawnSync(process.execPath, ['--test', file], { encoding: 'utf8', env })
  return { code: r.status ?? -1, out: (r.stdout ?? '') + (r.stderr ?? '') }
}

/**
 * Dựng một dự án giả rồi CHẠY THẬT bài kiểm vừa sinh ra.
 * Sinh ra code chạy được hay không là thứ duy nhất đáng kiểm ở đây - kiểm chuỗi thì không chứng
 * minh được gì.
 */
function runGeneratedTest(sourceFiles, args = BASE) {
  const dir = mkdtempSync(join(tmpdir(), 'gen-rule-'))
  for (const [name, content] of Object.entries(sourceFiles)) {
    const full = join(dir, name)
    mkdirSync(join(full, '..'), { recursive: true })
    writeFileSync(full, content, 'utf8')
  }
  mkdirSync(join(dir, 'tests'), { recursive: true })
  const testFile = join(dir, 'tests', 'rule.test.mjs')
  writeFileSync(testFile, renderTest(args), 'utf8')
  return runNodeTest(testFile)
}

test('bài kiểm sinh ra CHẠY ĐƯỢC và xanh khi không có vi phạm', () => {
  const { code } = runGeneratedTest({
    'src/ledger.js': "export const w = (db) => db.table('points_ledger').insert({})\n",
    'src/ok.js': "import { w } from './ledger.js'\nexport const a = (db) => w(db)\n",
  })
  assert.equal(code, 0)
})

test('bài kiểm sinh ra ĐỎ khi có vi phạm, và nói đúng file', () => {
  const { code, out } = runGeneratedTest({
    'src/ledger.js': "export const w = (db) => db.table('points_ledger').insert({})\n",
    'src/bad.js': "export const b = (db) => db.table('points_ledger').insert({})\n",
  })
  assert.equal(code, 1)
  assert.match(out, /src\/bad\.js/)
  assert.ok(!out.includes('src/ledger.js ~'), 'file trong danh sách loại trừ không được báo')
})

test('bài kiểm sinh ra: mẫu CẤM dò toàn văn - code sau một "chú thích" đoán nhầm vẫn bị bắt', () => {
  /* Cùng hợp đồng với rule-lint (hội đồng soát m1, P3): đoán nhầm code thành chú thích thì vi phạm
     không ai dò nữa. Chuỗi "image/*" từng nuốt code phía sau tới khối /** kế tiếp. */
  const hidden = runGeneratedTest({
    'src/ledger.js': "export const w = (db) => db.table('points_ledger').insert({})\n",
    'src/bad.js': 'const a = "image/*"\nexport const b = (db) => db.table(\'points_ledger\').insert({})\n/** x */\n',
  })
  assert.equal(hidden.code, 1, 'vi phạm sau "image/*" phải bị bắt')
  assert.match(hidden.out, /src\/bad\.js/)

  /* Giá có chủ ý: chép nguyên văn mẫu cấm vào chú thích thì cũng đỏ. */
  const inComment = runGeneratedTest({
    'src/ledger.js': "export const w = (db) => db.table('points_ledger').insert({})\n",
    'src/ok.js': "// đừng gọi db.table('points_ledger') ở đây\nexport const a = 1\n",
  })
  assert.equal(inComment.code, 1)
})

test('bài kiểm sinh ra: mẫu BẮT BUỘC chỉ nằm trong chú thích là THIẾU', () => {
  const args = {
    ...BASE, id: 'DATA-02', title: 't', why: 'w - 2026-12-03', files: ['m/**/*.js'], exclude: [],
    forbid: [], require: ['created_by'],
  }
  assert.equal(runGeneratedTest({ 'm/1.js': '// created_by\ntable.timestamp("x")\n' }, args).code, 1)
  assert.equal(runGeneratedTest({ 'm/1.js': 'table.timestamp("x")\n/* created_by\n' }, args).code, 1)
  assert.equal(runGeneratedTest({ 'm/1.js': 'table.integer("created_by")\n' }, args).code, 0)
})

test('bài kiểm sinh ra ĐỎ khi phạm vi quét rỗng - lưới không được biến mất trong im lặng', () => {
  const { code, out } = runGeneratedTest({ 'lib/other.js': 'export const a = 1\n' })
  assert.equal(code, 1)
  assert.match(out, /phạm vi quét rỗng|đang không canh gì/)
})

test('bài kiểm sinh ra mang theo lý do của luật, không chỉ mang mẫu', () => {
  const code = renderTest(BASE)
  assert.match(code, /Vì sao luật này tồn tại: hai nơi cùng ghi/)
  assert.match(code, /ARCH-01/)
})

test('luật kiểu "require" cũng sinh ra bài kiểm chạy được', () => {
  const args = {
    ...BASE,
    id: 'DATA-01',
    title: 'migration phải có cột theo dõi',
    why: 'thiếu cột người tạo thì không truy được ai làm - 2026-04-09',
    files: ['migrations/**/*.js'],
    exclude: [],
    forbid: [],
    require: ['created_by'],
  }
  const good = runGeneratedTest({ 'migrations/001.js': 'table.integer("created_by")\n' }, args)
  assert.equal(good.code, 0)

  const bad = runGeneratedTest({ 'migrations/002.js': 'table.timestamp("created_at")\n' }, args)
  assert.equal(bad.code, 1)
  assert.match(bad.out, /thiếu/)
})

test('bài kiểm sinh ra tự canh ngoại lệ phải có ngày', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gen-allow-'))
  mkdirSync(join(dir, 'src'), { recursive: true })
  mkdirSync(join(dir, 'tests'), { recursive: true })
  writeFileSync(join(dir, 'src', 'a.js'), 'export const a = 1\n', 'utf8')

  const withBadAllow = renderTest(BASE).replace(
    'const ALLOW = {',
    "const ALLOW = {\n  'src/a.js': 'tam the da',"
  )
  writeFileSync(join(dir, 'tests', 'rule.test.mjs'), withBadAllow, 'utf8')

  const { code, out } = runNodeTest(join(dir, 'tests', 'rule.test.mjs'))
  assert.equal(code, 1)
  assert.match(out, /ngoại lệ không có ngày/)
})

test('CLI từ chối khi thiếu đối số bắt buộc hoặc không kiểm gì', () => {
  const run = (args) => {
    try {
      execFileSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
      return 0
    } catch (err) {
      return err.status ?? -1
    }
  }
  assert.equal(run(['--id', 'A']), 2, 'thiếu title và why')
  assert.equal(run(['--id', 'A', '--title', 't', '--why', 'w']), 2, 'không có forbid lẫn require')
  assert.equal(run(['--id', 'A', '--title', 't', '--why', 'w', '--forbid', 'x']), 0)
})

/**
 * Chuỗi độc, mỗi cái vỡ ở một chỗ khác nhau trong file sinh ra:
 *  '   đóng sớm tên bài kiểm (chữ "don't" trong một câu luật là đủ)
 *  "   đóng sớm chuỗi JSON
 *  `   và ${  mở nội suy trong template literal
 *  dấu đóng chú thích  đóng sớm khối /** ở đầu file
 *  \   nuốt ký tự sau nó
 */
const NASTY = ["x'y", 'x"y', 'x`y', 'x${y}z', 'x*' + '/y', 'x\\y']

for (const field of ['id', 'title', 'why']) {
  test(`chuỗi độc trong --${field} không làm vỡ code sinh ra`, () => {
    /* Bản đầu của bài kiểm này đặt nháy KÉP vào `title` và nháy ĐƠN vào `why` - đúng hai chỗ không
       thể vỡ, vì tên bài kiểm nằm trong chuỗi nháy đơn còn `why` nằm trong khối chú thích. Nó chạy,
       nó xanh, và nó không chứng minh gì về trường nó tự nhận là đang kiểm. Ca đúng là thử MỌI ký
       tự độc trên MỌI trường. */
    for (const nasty of NASTY) {
      const generated = renderTest({ ...BASE, [field]: nasty })

      const dir = mkdtempSync(join(tmpdir(), 'gen-escape-'))
      mkdirSync(join(dir, 'src'), { recursive: true })
      mkdirSync(join(dir, 'tests'), { recursive: true })
      writeFileSync(join(dir, 'src', 'a.js'), 'export const a = 1\n', 'utf8')
      const file = join(dir, 'tests', 'rule.test.mjs')
      writeFileSync(file, generated, 'utf8')

      const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
      assert.equal(
        check.status,
        0,
        `--${field} = ${JSON.stringify(nasty)} làm vỡ cú pháp:\n${check.stderr}`
      )
    }
  })
}

test('công cụ TỪ CHỐI ghi một file không biên dịch được', () => {
  /* Hàng rào cuối: dù chuyện thoát chuỗi có sót ca nào, công cụ cũng không được báo thành công cho
     một file hỏng. Ở đây ép hỏng bằng cách chèn thêm sau khi sinh, rồi kiểm chính hàng rào đó. */
  const dir = mkdtempSync(join(tmpdir(), 'gen-guard-'))
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'src', 'a.js'), 'export const a = 1\n', 'utf8')

  const out = join(dir, 'rule.test.mjs')
  const r = spawnSync(
    process.execPath,
    [CLI, '--id', 'A', '--title', "don't stop", '--why', 'w - v0.2.0', '--files', 'src/**/*.js',
     '--forbid', 'zzz', '--out', out],
    { encoding: 'utf8' }
  )
  assert.equal(r.status, 0, `câu luật có dấu nháy đơn phải sinh được file chạy được:\n${r.stderr}`)
  assert.equal(
    spawnSync(process.execPath, ['--check', out], { encoding: 'utf8' }).status,
    0,
    'file sinh ra phải biên dịch được'
  )
})

/* ------------------------------------------------------------------ HỒI QUY
 * Vòng duyệt độc lập (v0.2.0): công cụ báo "Đã ghi" + thoát 0 cho một bài kiểm sẽ NỔ lúc
 * chạy, vì nó chỉ kiểm cú pháp file sinh ra chứ không kiểm mẫu dò có phải regex hợp lệ. Bài kiểm
 * hỏng đỏ trông y hệt bài kiểm vừa bắt được vi phạm, nên người dùng tưởng luật đang chạy.
 */
function newDir() {
  return mkdtempSync(join(tmpdir(), 'hoi-quy-'))
}

function gen(args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
  return { status: r.status ?? -1, out: (r.stdout ?? '') + (r.stderr ?? '') }
}

test('HỒI QUY: mẫu dò không hợp lệ bị từ chối TRƯỚC khi ghi file', () => {
  const out = join(newDir(), 'x.test.mjs')
  const r = gen(['--id', 'A', '--title', 't', '--why', 'w - v0.2.0', '--forbid', '(', '--out', out])
  assert.equal(r.status, 2, 'phải thoát 2, không phải 0')
  assert.match(r.out, /Mẫu dò không hợp lệ/)
  assert.equal(existsSync(out), false, 'không được ghi file nào')
})

test('HỒI QUY: --root trỏ vào chỗ không có thì từ chối, không ghi file', () => {
  const out = join(newDir(), 'y.test.mjs')
  const r = gen([
    '--id', 'A', '--title', 't', '--why', 'w - v0.2.0', '--forbid', 'x',
    '--root', './khong-co-dau', '--out', out,
  ])
  assert.equal(r.status, 2)
  assert.equal(existsSync(out), false)
})

test('HỒI QUY: không ghi đè file đã có khi chưa có --force', () => {
  const dir = newDir()
  const out = join(dir, 'z.test.mjs')
  const args = ['--id', 'A', '--title', 't', '--why', 'w - v0.2.0', '--forbid', 'x', '--root', '.', '--out', out]
  assert.equal(gen(args).status, 0, 'lần đầu phải ghi được')

  const edited = readFileSync(out, 'utf8').replace(
    'const ALLOW = {',
    "const ALLOW = {\n  'a.js': 'ngoại lệ sửa tay - v0.2.0',"
  )
  writeFileSync(out, edited, 'utf8')

  assert.equal(gen(args).status, 2, 'lần hai phải từ chối')
  assert.match(readFileSync(out, 'utf8'), /ngoại lệ sửa tay/, 'phần sửa tay phải còn nguyên')
  assert.equal(gen([...args, '--force']).status, 0, '--force thì cho ghi đè')
})

test('HỒI QUY: cờ gõ sai bị từ chối, không âm thầm đổi phạm vi quét', () => {
  const r = gen(['--id', 'A', '--title', 't', '--why', 'w - v0.2.0', '--file', 'src/**', '--forbid', 'x'])
  assert.equal(r.status, 2)
  assert.match(r.out, /Không biết cờ --file/)
})

test('HỒI QUY: --flags đi vào file sinh ra và thật sự đổi hành vi lúc chạy', () => {
  const dir = newDir()
  writeFileSync(join(dir, 'a.js'), "db.raw('INSERT INTO points_ledger')\n", 'utf8')
  const out = join(dir, 'f.test.mjs')
  const args = [
    '--id', 'F1', '--title', 't', '--why', 'w - v0.2.0', '--files', '*.js',
    '--forbid', 'insert into points_ledger', '--root', '.', '--out', out,
  ]

  assert.equal(gen(args).status, 0)
  assert.equal(runNodeTest(out).code, 0, 'không có cờ i thì mẫu chữ thường KHÔNG bắt được chữ hoa')

  assert.equal(gen([...args, '--flags', 'i', '--force']).status, 0)
  assert.match(readFileSync(out, 'utf8'), /const FLAGS = "i"/, 'cờ phải nằm trong file sinh ra')
  assert.notEqual(runNodeTest(out).code, 0, 'có cờ i thì phải bắt được')
})

test('bài kiểm sinh ra: dò cả bin/ out/ build/, và đọc được file UTF-16 - cùng chuẩn với rule-lint', () => {
  /* Hai công cụ từng lệch: bài sinh ra bỏ ít thư mục hơn rule-lint, và cả hai đọc UTF-16 bằng utf8. */
  const args = { ...BASE, files: ['src/**'], exclude: [] }
  for (const d of ['bin', 'out', 'build']) {
    /* Có một file sạch để phạm vi không rỗng - nếu không, bài "phạm vi rỗng" làm nó đỏ nhầm lý do. */
    const r = runGeneratedTest({
      'src/ok.js': 'export const a = 1\n',
      [`src/${d}/x.js`]: "export const b = (db) => db.table('points_ledger').insert({})\n",
    }, args)
    assert.equal(r.code, 1, `vi phạm trong src/${d}/ phải bị bắt`)
    assert.ok(r.out.includes(`src/${d}/x.js ~ cấm`), `câu báo phải nêu src/${d}/x.js`)
  }
  const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("$x = db.table('points_ledger')\r\n", 'utf16le')])
  const u = runGeneratedTest({ 'src/ok.js': 'export const a = 1\n', 'src/a.ps1': utf16 }, args)
  assert.ok(u.out.includes('src/a.ps1 ~ cấm'), 'file UTF-16 phải được dò')
  /* UTF-16 KHÔNG BOM: v0.3.0 đọc bằng utf8 ở cả hai công cụ, mẫu cấm trượt. */
  const noBom = Buffer.from("$x = db.table('points_ledger')\r\n", 'utf16le')
  const v = runGeneratedTest({ 'src/ok.js': 'export const a = 1\n', 'src/b.ps1': noBom }, args)
  assert.ok(v.out.includes('src/b.ps1 ~ cấm'), 'file UTF-16 không BOM phải được dò')
})

test('bài kiểm sinh ra: đi theo thư mục LIÊN KẾT như rule-lint, kể cả khi đích đã có tên khác', () => {
  /* Hai đường dẫn tới cùng một thư mục (`real/` và `src/lib`) là hai cái tên mà glob nhìn khác nhau. */
  const dir = mkdtempSync(join(tmpdir(), 'gen-link-'))
  mkdirSync(join(dir, 'real'), { recursive: true })
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'real', 'bad.js'), "export const b = (db) => db.table('points_ledger').insert({})\n")
  writeFileSync(join(dir, 'src', 'ok.js'), 'export const a = 1\n')
  symlinkSync(join(dir, 'real'), join(dir, 'src', 'lib'), 'junction')
  mkdirSync(join(dir, 'tests'), { recursive: true })
  const testFile = join(dir, 'tests', 'rule.test.mjs')
  writeFileSync(testFile, renderTest({ ...BASE, files: ['src/**'], exclude: [] }), 'utf8')
  const r = runNodeTest(testFile)
  assert.equal(r.code, 1)
  assert.ok(r.out.includes('src/lib/bad.js ~ cấm'), 'vi phạm trong thư mục liên kết phải bị bắt')
})

test('bài kiểm sinh ra: chú thích chèn giữa tên bị cấm vẫn bị bắt, như rule-lint', () => {
  const o = String.fromCharCode(47, 42)
  const c = String.fromCharCode(42, 47)
  const r = runGeneratedTest(
    { 'src/a.js': 'export const w = (db) => db.table' + o + ' x ' + c + "('points_ledger').insert({})\n" },
    { ...BASE, files: ['src/**/*.js'], exclude: [] }
  )
  assert.equal(r.code, 1)
  assert.ok(r.out.includes('src/a.js ~ cấm'), 'chú thích chèn giữa tên bị cấm mà bài sinh ra vẫn xanh')
})

test('bài kiểm sinh ra N1: chuỗi có // cùng dòng + chú thích chèn giữa tên - vẫn ĐỎ, như rule-lint', () => {
  const o = String.fromCharCode(47, 42)
  const c = String.fromCharCode(42, 47)
  const r = runGeneratedTest(
    { 'src/a.js': 'const u = "http://x"; db.table' + o + c + "('points_ledger').insert({})\n" },
    { ...BASE, files: ['src/**/*.js'], exclude: [] }
  )
  assert.equal(r.code, 1)
  assert.ok(r.out.includes('src/a.js ~ cấm'))
})

test('HỒI QUY (bài thi bug 2026-12-24): mẫu RỖNG ở --forbid hay --require bị từ chối, không ghi file - cùng chuẩn với rule-lint', () => {
  /* rule-lint từ chối mẫu rỗng. new-rule-test cũ nhận `--require ""`: mẫu rỗng khớp mọi file nên phần require không
     bao giờ đỏ; `--forbid ""` thì đỏ trên mọi file - bài kiểm hỏng trông y hệt bài vừa bắt được vi phạm. */
  for (const flag of ['--forbid', '--require']) {
    const out = join(newDir(), 'rong.test.mjs')
    const r = gen(['--id', 'A', '--title', 't', '--why', 'w - 2026-12-24', '--files', 'src/**/*.js', flag, '', '--out', out])
    assert.equal(r.status, 2, `${flag} "": phải thoát 2\n${r.out}`)
    assert.equal(existsSync(out), false, `${flag} "": không được ghi file`)
  }
})

test('bài kiểm sinh ra: glob chết nấp sau glob sống thì ĐỎ, và {ts,tsx} được hiểu - cùng hàm với rule-lint', () => {
  const files = { 'src/ok.js': 'let a = 1\n', 'src/bad.ts': "db.table('points_ledger')\n" }
  const caught = runGeneratedTest(files, { ...BASE, files: ['src/**/*.js', './src/**/*.{ts,tsx}'] })
  assert.equal(caught.code, 1)
  assert.match(caught.out, /src\/bad\.ts/)
  const dead = runGeneratedTest({ 'src/ok.js': 'let a = 1\n' }, { ...BASE, files: ['src/**/*.js', 'lib-cu/**'] })
  assert.equal(dead.code, 1)
  assert.match(dead.out, /lib-cu/)
  assert.ok(renderTest(BASE).includes(globToRegExp.toString()))
})
