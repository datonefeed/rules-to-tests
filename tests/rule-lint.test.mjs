import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  runRules,
  validateConfig,
  globToRegExp,
  stripComments,
  checkContract,
  CONTRACT,
  TOP_KEYS,
  RULE_KEYS,
  ITEM_KEYS,
  decodeSource,
  stripCommentsLexed,
  SKIP_DIRS,
} from '../scripts/rule-lint.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CLI = join(ROOT, 'scripts', 'rule-lint.mjs')
const EXAMPLE = join(ROOT, 'examples', 'loyalty-service')

function makeProject(files) {
  const dir = mkdtempSync(join(tmpdir(), 'rule-lint-'))
  for (const [name, content] of Object.entries(files)) {
    const full = join(dir, name)
    mkdirSync(join(full, '..'), { recursive: true })
    writeFileSync(full, content, 'utf8')
  }
  return dir
}

function runCli(dir, configName, ...flags) {
  try {
    execFileSync(process.execPath, [CLI, '--config', join(dir, configName), '--root', dir, ...flags], {
      encoding: 'utf8',
    })
    return 0
  } catch (err) {
    return err.status ?? -1
  }
}

/* -------------------------------------------------------------- glob nhỏ */

test('glob khớp đúng cả khi ** đứng trước thư mục con', () => {
  const re = globToRegExp('src/**/*.js')
  assert.ok(re.test('src/a.js'), '** phải khớp cả khi không có thư mục con')
  assert.ok(re.test('src/deep/nested/b.js'))
  assert.ok(!re.test('test/a.js'))
  assert.ok(!re.test('src/a.ts'))
})

test('glob không để dấu chấm thành ký tự đại diện', () => {
  const re = globToRegExp('*.js')
  assert.ok(re.test('a.js'))
  assert.ok(!re.test('axjs'), 'dấu chấm phải được thoát')
})

/* ----------------------------------------------------------- chú thích */

/*
 * HỢP ĐỒNG (hội đồng soát m1, P3 - docs/decisions): `forbid` dò TOÀN VĂN, `require` dò bản đã gỡ
 * chú thích theo hướng gỡ THỪA. Mỗi hướng gỡ sai đều có thể thành xanh giả ở đúng một kiểu luật:
 * gỡ nhầm code ở `forbid` thì vi phạm không ai dò; gỡ thiếu chú thích ở `require` thì mẫu chỉ nằm
 * trong chú thích được tính là "có".
 */
const HIDE_FORBID = {
  id: 'F1', title: 'không đọc cờ canSubmit', why: 'cờ quyền rải rác - 2026-12-03',
  files: ['src/**'], forbid: [{ pattern: 'canSubmit' }],
}
const HIDE_REQUIRE = {
  id: 'R1', title: 'phải kiểm đầu vào', why: 'nhập liệu không kiểm - 2026-12-03',
  files: ['src/**'], require: [{ pattern: 'validate\\(' }],
}
const hits = (rule, files) =>
  runRules({ contract: CONTRACT, rules: [rule] }, makeProject(files)).violations.map((v) => v.file).sort()

test('forbid: MỌI cách giấu code sau một "chú thích" đoán nhầm đều vẫn bị bắt (0 xanh giả)', () => {
  /* Các ca phá thật của hội đồng: bản gỡ "biết chuỗi" v0.3.0 bỏ lọt 23/54, các bản sửa vẫn lọt 1-11. */
  const attacks = {
    'src/image.js': 'const accept = "image/*"\nexport const a = (p) => p.canSubmit\n/** doc */\n',
    'src/return-regex.js': 'function f(s) { return /x/.test(s) }\nconst c = "/*"\nlet z = p.canSubmit // */\n',
    'src/nested-tpl.js': 'const t = `a ${`b ${"/*"}`} c`\nexport const b = (p) => p.canSubmit\n/* */\n',
    'src/py.py': 'url = "//x"\ncan = p.canSubmit\n',
    'src/style.css': '.a { background: url(http://x/y.png) } .b { --flag: canSubmit; }\n',
    'src/view.jsx': 'const v = <a href="http://x">link</a>; const ok = p.canSubmit\n',
    'src/multi.js': 'const s = `\n/* ${x} `\n* p.canSubmit\n* */`\n',
  }
  assert.deepEqual(hits(HIDE_FORBID, attacks), Object.keys(attacks).sort())
})

test('forbid: tên bị cấm nằm trong chú thích CŨNG đỏ - giá có chủ ý của "không gỡ"', () => {
  /* Đổi so với v0.2: câu giải thích chép nguyên văn thứ bị cấm sẽ làm luật đỏ. Đỏ oan thấy được và
     sửa được (viết lại câu); xanh giả thì không ai thấy. */
  assert.deepEqual(hits(HIDE_FORBID, { 'src/a.js': '// đừng đọc canSubmit ở đây\nexport const x = 1\n' }), ['src/a.js'])
})

test('require: mẫu CHỈ nằm trong chú thích thì là THIẾU (gỡ thừa, mọi kiểu chú thích)', () => {
  const onlyInComment = {
    'src/line.js': '// validate(input)\nexport const x = 1\n',
    'src/block.js': '/* validate(input) */\nexport const x = 1\n',
    'src/unclosed.js': 'export const x = 1\n/* validate(input)\n',
    'src/hash.py': 'x = 1  # validate(input)\n',
    'src/page.html': '<!-- validate(input) -->\n<p>x</p>\n',
    'src/in-string.js': 'const u = "http://x"; // validate(input)\n',
  }
  assert.deepEqual(hits(HIDE_REQUIRE, onlyInComment), Object.keys(onlyInComment).sort())
  assert.deepEqual(hits(HIDE_REQUIRE, { 'src/ok.js': 'export const x = validate(input)\n' }), [])
})

test('require + keepComments: true - chữ trong chú thích được tính là có (luật về chính chú thích)', () => {
  const rule = { ...HIDE_REQUIRE, require: [{ pattern: '@parity: M\\d+' }], keepComments: true }
  assert.deepEqual(hits(rule, { 'src/a.js': '// @parity: M3\nexport const x = 1\n' }), [])
  assert.deepEqual(hits({ ...rule, keepComments: false }, { 'src/a.js': '// @parity: M3\nexport const x = 1\n' }), ['src/a.js'])
})

test('stripComments gỡ thừa và GIỮ SỐ DÒNG', () => {
  const src = 'a /* x\ny */ b\n// c\nd # e\n<!-- f\n-->g\n/* open\nh'
  const out = stripComments(src)
  assert.equal(out.split('\n').length, src.split('\n').length, 'lệch số dòng')
  for (const gone of ['x', 'y', ' c', ' e', ' f', 'open', 'h']) assert.ok(!out.includes(gone), `còn "${gone}": ${JSON.stringify(out)}`)
  for (const kept of ['a', 'b', 'd', 'g']) assert.ok(out.includes(kept), `mất "${kept}"`)
})

/* ------------------------------------------------------- kiểm cấu hình */

test('cấu hình thiếu "why" bị từ chối - luật không lý do thì sớm muộn bị nới', () => {
  const problems = validateConfig({
    rules: [{ id: 'A', title: 'x', forbid: [{ pattern: 'a' }] }],
  })
  assert.equal(problems.length, 1)
  assert.match(problems[0], /thiếu why/)
})

test('luật không kiểm gì cả bị từ chối', () => {
  const problems = validateConfig({ rules: [{ id: 'A', title: 'x', why: 'y' }] })
  assert.match(problems[0], /không kiểm gì/)
})

test('mã luật trùng nhau bị bắt', () => {
  const rule = { id: 'A', title: 'x', why: 'y', forbid: [{ pattern: 'a' }] }
  const problems = validateConfig({ rules: [rule, { ...rule }] })
  assert.match(problems[0], /id trùng/)
})

test('mẫu không hợp lệ bị bắt ngay ở bước cấu hình', () => {
  const problems = validateConfig({
    rules: [{ id: 'A', title: 'x', why: 'y', forbid: [{ pattern: '([' }] }],
  })
  assert.match(problems[0], /mẫu không hợp lệ/)
})

/* ------------------------------------------------------------ chạy luật */

const FORBID_RULE = {
  id: 'ARCH-01',
  title: 'chỉ một nơi được ghi sổ cái',
  why: 'hai nơi cùng ghi thì số lệch mà không truy được ai ghi - 2026-03-18',
  files: ['src/**/*.js'],
  exclude: ['src/ledger.js'],
  forbid: [{ pattern: "\\.table\\(\\s*'points_ledger'\\s*\\)[^;]{0,200}?\\.insert\\(", message: 'ghi thẳng vào sổ cái' }],
}

test('bắt được vi phạm và nói đúng file, đúng dòng', () => {
  const dir = makeProject({
    'src/ledger.js': "export const w = (db) => db.table('points_ledger').insert({})\n",
    'src/ok.js': "import { w } from './ledger.js'\nexport const a = (db) => w(db)\n",
    'src/bad.js': "export const b = (db) =>\n  db.table('points_ledger').insert({ qty: 1 })\n",
  })
  const { violations } = runRules({ rules: [FORBID_RULE] }, dir)
  assert.equal(violations.length, 1)
  assert.equal(violations[0].file, 'src/bad.js')
  assert.equal(violations[0].line, 2)
  assert.match(violations[0].message, /ghi thẳng/)
})

test('file trong exclude không bị tính', () => {
  const dir = makeProject({
    'src/ledger.js': "db.table('points_ledger').insert({})\n",
    'src/ok.js': 'export const a = 1\n', // giữ phạm vi quét khác rỗng - xem bài kiểm dưới
  })
  assert.deepEqual(runRules({ rules: [FORBID_RULE] }, dir).violations, [])
})

test('phạm vi quét RỖNG là vi phạm, không phải "đạt"', () => {
  /* Đổi tên thư mục nguồn, đổi đuôi file, chuyển cấu trúc kho mã - glob trượt hết và luật xanh mãi
     mãi mà không canh gì. Bản đầu in "ĐẠT (0 file)" và thoát 0: trong CI không ai đọc dòng ĐẠT, nên
     cả bộ luật tắt trong im lặng. Chính tài liệu gọi đây là kiểu hỏng tệ nhất. */
  const dir = makeProject({ 'lib/other.js': 'export const a = 1\n' })
  const { violations } = runRules({ rules: [FORBID_RULE] }, dir)

  assert.equal(violations.length, 1)
  assert.match(violations[0].message, /phạm vi quét rỗng/)

  // Và qua CLI cũng phải ĐỎ, vì trong CI không ai đọc dòng "ĐẠT".
  const withConfig = makeProject({
    'lib/other.js': 'export const a = 1\n',
    'rules.json': JSON.stringify({ rules: [FORBID_RULE] }),
  })
  assert.equal(runCli(withConfig, 'rules.json'), 1)
})

test('luật cố ý trỏ vào thư mục chưa có thì khai allowEmpty', () => {
  const dir = makeProject({ 'lib/other.js': 'export const a = 1\n' })
  const rule = { ...FORBID_RULE, allowEmpty: true }
  assert.deepEqual(runRules({ rules: [rule] }, dir).violations, [])
})

test('mọi khớp trong một file đều được báo, không chỉ khớp đầu tiên', () => {
  /* Báo một chỗ thì người ta sửa xong lại đỏ, ba vòng mới sạch - và lần thứ ba họ bắt đầu ngờ công
     cụ thay vì ngờ code. */
  const dir = makeProject({
    'src/a.js': [
      "db.table('points_ledger').insert({ a: 1 })",
      "db.table('points_ledger').insert({ b: 2 })",
      "db.table('points_ledger').insert({ c: 3 })",
    ].join('\n'),
  })
  const { violations } = runRules({ rules: [FORBID_RULE] }, dir)
  assert.equal(violations.length, 3)
  assert.deepEqual(violations.map((v) => v.line), [1, 2, 3])
})

test('số dòng KHÔNG lệch khi phía trên có chú thích khối', () => {
  /* Gỡ chú thích mà xoá hẳn thì mọi số dòng phía dưới lệch đúng bằng chiều dài chú thích, và người
     dùng nhảy tới sai chỗ. */
  const dir = makeProject({
    'src/a.js': `/**
 * Một chú thích khối
 * trải bốn dòng
 */
db.table('points_ledger').insert({})
`,
  })
  const { violations } = runRules({ rules: [FORBID_RULE] }, dir)
  assert.equal(violations.length, 1)
  assert.equal(violations[0].line, 5, 'phải là dòng thật trong file, không phải dòng sau khi gỡ chú thích')
})

test('ngoại lệ có ngày thì bỏ qua, không có ngày thì đỏ', () => {
  const files = { 'src/bad.js': "db.table('points_ledger').insert({})\n" }
  const withDate = runRules(
    { rules: [{ ...FORBID_RULE, allow: { 'src/bad.js': 'mã cũ, gỡ sau đợt chuyển - 2026-03-18' } }] },
    makeProject(files)
  )
  assert.deepEqual(withDate.violations, [])

  const noDate = runRules(
    { rules: [{ ...FORBID_RULE, allow: { 'src/bad.js': 'tạm thế đã' } }] },
    makeProject(files)
  )
  assert.equal(noDate.violations.length, 1)
  assert.match(noDate.violations[0].message, /không có ngày/)
})

test('luật "require" bắt file THIẾU mẫu bắt buộc', () => {
  const rule = {
    id: 'DATA-01',
    title: 'migration phải có cột theo dõi',
    why: 'thiếu cột người tạo thì không truy được ai làm',
    files: ['migrations/**/*.js'],
    require: [{ pattern: 'created_by', message: 'migration thiếu cột created_by' }],
  }
  const dir = makeProject({
    'migrations/001.js': 'table.timestamp("created_at"); table.integer("created_by")\n',
    'migrations/002.js': 'table.timestamp("created_at")\n',
  })
  const { violations } = runRules({ rules: [rule] }, dir)
  assert.equal(violations.length, 1)
  assert.equal(violations[0].file, 'migrations/002.js')
})

test('luật "identical" bắt hai bản lệch nhau', () => {
  const rule = {
    id: 'INFRA-01',
    title: 'khung hạ tầng hai nhánh giống hệt',
    why: 'lệch nhau thì lỗi chỉ xuất hiện ở một nhánh',
    identical: [['a/x.js', 'b/x.js']],
  }
  const same = makeProject({ 'a/x.js': 'export const v = 1\n', 'b/x.js': 'export const v = 1\n' })
  assert.deepEqual(runRules({ rules: [rule] }, same).violations, [])

  const diff = makeProject({ 'a/x.js': 'export const v = 1\n', 'b/x.js': 'export const v = 2\n' })
  assert.equal(runRules({ rules: [rule] }, diff).violations.length, 1)
})

test('luật maxLines bắt file quá dài', () => {
  const rule = {
    id: 'DOC-01',
    title: 'file con trỏ phải ngắn',
    why: 'file chép tay sẽ lệch bản gốc mà không ai biết',
    files: ['CLAUDE.md'],
    keepComments: true,
    maxLines: 10,
  }
  const dir = makeProject({ 'CLAUDE.md': 'x\n'.repeat(30) })
  assert.equal(runRules({ rules: [rule] }, dir).violations.length, 1)
})

/* --------------------------------------------------- chạy trên ví dụ thật */

test('ví dụ loyalty-service có đúng hai vi phạm cài sẵn', () => {
  const config = JSON.parse(
    `{"rules":[
      {"id":"ARCH-01","title":"chỉ src/ledger.js được ghi sổ cái",
       "why":"hai nơi cùng ghi thì số lệch - 2026-03-18",
       "files":["src/**/*.js"],"exclude":["src/ledger.js"],
       "forbid":[{"pattern":"\\\\.table\\\\(\\\\s*['\\"]points_ledger['\\"]\\\\s*\\\\)[^;]{0,200}?\\\\.(insert|update|delete)\\\\(","message":"ghi thẳng vào sổ cái"}]},
      {"id":"ARCH-02","title":"không tìm mẫu chuỗi trên cột mã",
       "why":"quét toàn bảng và khớp nhầm mã - 2026-05-07",
       "files":["src/**/*.js"],
       "forbid":[{"pattern":"member_code\\\\s+I?LIKE","flags":"i","message":"cột mã phải so khớp đúng"}]}
    ]}`
  )
  const { violations } = runRules(config, EXAMPLE)
  const byRule = Object.fromEntries(violations.map((v) => [v.rule, v.file]))

  assert.equal(violations.length, 2, 'ví dụ phải còn đúng hai vi phạm để người học tìm ra')
  assert.equal(byRule['ARCH-01'], 'src/returns.js')
  assert.equal(byRule['ARCH-02'], 'src/search.js')
})

test('file dùng đúng cách KHÔNG bị báo nhầm', () => {
  const config = {
    rules: [
      {
        id: 'ARCH-01',
        title: 'x',
        why: 'y',
        files: ['src/**/*.js'],
        exclude: ['src/ledger.js'],
        forbid: [{ pattern: "\\.table\\(\\s*'points_ledger'\\s*\\)[^;]{0,200}?\\.insert\\(" }],
      },
    ],
  }
  const files = runRules(config, EXAMPLE).violations.map((v) => v.file)
  for (const good of ['src/orders.js', 'src/reports.js']) {
    assert.ok(!files.includes(good), `${good} gọi qua hàm dùng chung, không được báo`)
  }
})

/* ----------------------------------------------------------------- CLI */

test('CLI thoát 1 khi có vi phạm, 0 khi sạch, 2 khi cấu hình hỏng', () => {
  const bad = makeProject({
    'src/bad.js': "db.table('points_ledger').insert({})\n",
    'rules.json': JSON.stringify({ rules: [FORBID_RULE] }),
  })
  assert.equal(runCli(bad, 'rules.json'), 1)

  const clean = makeProject({
    'src/ok.js': 'export const a = 1\n',
    'rules.json': JSON.stringify({ rules: [FORBID_RULE] }),
  })
  assert.equal(runCli(clean, 'rules.json'), 0)

  const broken = makeProject({
    'src/ok.js': 'export const a = 1\n',
    'rules.json': JSON.stringify({ rules: [{ id: 'A', title: 'x' }] }),
  })
  assert.equal(runCli(broken, 'rules.json'), 2)
})

test('CLI in VÌ SAO luật tồn tại khi báo đỏ', () => {
  const dir = makeProject({
    'src/bad.js': "db.table('points_ledger').insert({})\n",
    'rules.json': JSON.stringify({ rules: [FORBID_RULE] }),
  })
  let out = ''
  try {
    execFileSync(process.execPath, [CLI, '--config', join(dir, 'rules.json'), '--root', dir], {
      encoding: 'utf8',
    })
  } catch (err) {
    out = err.stdout ?? ''
  }
  assert.match(out, /vì sao luật này tồn tại/, 'báo đỏ phải kèm lý do, không chỉ kèm mẫu')
  assert.match(out, /không truy được ai ghi/)
})

test('--only chạy đúng một luật', () => {
  const dir = makeProject({
    'src/bad.js': "db.table('points_ledger').insert({})\nconst q = \"member_code LIKE ?\"\n",
    'rules.json': JSON.stringify({
      rules: [
        FORBID_RULE,
        { id: 'ARCH-02', title: 'x', why: 'y', files: ['src/**/*.js'], forbid: [{ pattern: 'member_code\\s+LIKE' }] },
      ],
    }),
  })
  assert.equal(runCli(dir, 'rules.json', '--only', 'ARCH-02'), 1)

  /*
   * HỒI QUY: mã không tồn tại phải ĐỎ, không phải "Tất cả đạt".
   *
   * Bản cũ của bài kiểm này đóng đinh hành vi ngược lại (`assert.equal(..., 0)`) - tức là gói tự
   * BẢO VỆ một đường ra xanh giả. Mà `--only <mã>` chính là lệnh mà quy trình kiểm ngược
   * (đỏ -> xanh -> đỏ) dạy người ta dùng: gõ sai một ký tự thì cả ba lần đều xanh, và người ta
   * tin mình vừa dựng được một cái lưới.
   */
  assert.equal(
    runCli(dir, 'rules.json', '--only', 'ARCH-99'),
    2,
    'gõ nhầm mã luật phải đỏ ở mức cấu hình, không được ra "Tất cả đạt"'
  )

  // Chuỗi rỗng = chạy hết: lệnh chèn của skill truyền "$0", người dùng không gõ mã thì nó rỗng.
  assert.equal(runCli(dir, 'rules.json', '--only', ''), 1, '--only rỗng phải chạy mọi luật')
})

test('mẫu trong templates/ là JSON hợp lệ và qua được bước kiểm cấu hình', async () => {
  const { readFileSync } = await import('node:fs')
  const raw = readFileSync(join(ROOT, 'templates', 'rules.template.json'), 'utf8')

  let config
  assert.doesNotThrow(() => {
    config = JSON.parse(raw)
  }, 'mẫu phải là JSON hợp lệ - người ta sẽ chép nó làm điểm xuất phát')

  assert.deepEqual(validateConfig(config), [], 'mẫu phải qua được chính bước kiểm của script')
  assert.ok(config.rules.length >= 4, 'mẫu nên có đủ các kiểu luật: forbid, require, identical, maxLines')
  for (const rule of config.rules) {
    assert.ok(rule.why && rule.why.length > 20, `${rule.id}: phần "vì sao" trong mẫu phải viết tử tế`)
  }
})

/* ------------------------------------------------------------------ HỒI QUY
 * Vòng duyệt độc lập (v0.2.0) tìm ra ba cách làm công cụ vô hiệu TRONG IM LẶNG, cả ba đều
 * qua được bản kiểm cũ. Mỗi ca dưới đây là một trong ba cách đó.
 */
test('HỒI QUY: forbid thiếu pattern phải ĐỎ ở cấu hình, không sinh vi phạm giả', () => {
  const problems = validateConfig({
    rules: [{ id: 'N1', title: 't', why: 'w - v0.2.0', files: ['src/**'], forbid: [{ regex: 'x' }] }],
  })
  /* Hai lỗi, cả hai đúng: thiếu `pattern`, VÀ `regex` là khoá lạ - tức đúng chỗ gõ nhầm. Bài kiểm
     này từng đòi đúng 1 lỗi, trước khi có danh sách trắng khoá. Nay đòi CẢ HAI, chặt hơn chứ không nới. */
  assert.ok(problems.some((p) => /THIẾU "pattern"/.test(p)), problems.join('\n'))
  assert.ok(problems.some((p) => /khoá lạ "regex"/.test(p)), problems.join('\n'))
  assert.equal(problems.length, 2)
})

test('khoá gõ sai ở MỌI cấp là lỗi cấu hình, không bị bỏ qua thành xanh giả', () => {
  /* Một người dùng thử gõ `keepComment` (thiếu s) - luật thôi đọc chú thích, vi phạm cài sẵn cho ra
     "ĐẠT", thoát 0. `exlcude` gõ sai cũng bị bỏ qua. docs/interop.md hứa kiểu sai phải ĐỎ ở cấu hình. */
  const base = { id: 'T1', title: 't', why: 'w - 2026-12-03', files: ['src/**'], forbid: [{ pattern: 'x' }] }
  const at = (cfg) => validateConfig({ contract: CONTRACT, ...cfg })
  assert.ok(at({ rules: [{ ...base, keepComment: true }] }).some((p) => /khoá lạ "keepComment"/.test(p)))
  assert.ok(at({ rules: [{ ...base, exlcude: ['a'] }] }).some((p) => /khoá lạ "exlcude"/.test(p)))
  assert.ok(at({ rules: [base], rule: [] }).some((p) => /khoá lạ "rule" ở gốc/.test(p)))
  assert.ok(
    at({ rules: [{ ...base, forbid: [{ pattern: 'x', mesage: 'y' }] }] }).some((p) => /khoá lạ "mesage"/.test(p))
  )
  assert.ok(at({ rules: [{ ...base, keepComments: 'yes' }] }).some((p) => /keepComments.*true hoặc false/.test(p)))
  /* Chiều ngược lại: khoá hợp lệ và khoá ghi chú `$…` không được thành lỗi oan. */
  assert.deepEqual(at({ $comment: 'x', rules: [{ ...base, keepComments: true, allowEmpty: false, $note: 'y' }] }), [])
})

test('CLI: khoá gõ sai làm rule-lint dừng ở CẤU HÌNH, thoát 2 - không phải ĐẠT', () => {
  const dir = makeProject({
    'rules.json': JSON.stringify({
      contract: CONTRACT,
      rules: [{ id: 'T1', title: 't', why: 'w - 2026-12-03', files: ['src/**/*.js'], keepComment: true,
        forbid: [{ pattern: 'console\\.log' }] }],
    }),
    'src/a.js': '// console.log trong chú thích\n',
  })
  assert.equal(runCli(dir, 'rules.json'), 2)
})

test('HỒI QUY: maxLines không phải số nguyên dương phải ĐỎ', () => {
  for (const bad of ['muoi', 1.5, -3, null, '10']) {
    const problems = validateConfig({
      rules: [{ id: 'N2', title: 't', why: 'w - v0.2.0', files: ['src/**'], maxLines: bad }],
    })
    assert.ok(
      problems.some((p) => /maxLines/.test(p)),
      'maxLines = ' + JSON.stringify(bad) + ' phải bị từ chối - so sánh với NaN luôn sai'
    )
  }
})

test('HỒI QUY: files / exclude / identical / allow sai kiểu phải ĐỎ, không ném TypeError', () => {
  for (const extra of [{ files: 'src/**' }, { exclude: 'x' }, { identical: ['a', 'b'] }, { allow: ['x'] }]) {
    const problems = validateConfig({
      rules: [{ id: 'N3', title: 't', why: 'w - v0.2.0', forbid: [{ pattern: 'x' }], ...extra }],
    })
    assert.ok(problems.length > 0, JSON.stringify(extra) + ' phải bị từ chối')
  }
})

test('HỒI QUY: luật không khai files thì KHÔNG tự bắt chính rules.json', () => {
  const dir = makeProject({
    'rules.json': '{}',
    'src/a.js': 'const x = 1\n',
  })
  const out = runRules(
    { rules: [{ id: 'N4', title: 't', why: 'w - v0.2.0', forbid: [{ pattern: 'rules' }] }] },
    dir
  )
  assert.deepEqual(
    out.violations.filter((v) => v.file.endsWith('rules.json')),
    [],
    'một luật bắt được chính file cấu hình của nó trông như lỗi của người dùng'
  )
})

/* ======================================================= hợp đồng rules.json (v0.3.0) */

test('hợp đồng rules.json: đúng version thì im', () => {
  const r = checkContract(CONTRACT)
  assert.equal(r.ok, true)
  assert.equal(r.level, null)
})

test('hợp đồng rules.json: THIẾU khai thì NHẮC, vẫn chạy luật', () => {
  const r = checkContract(undefined)
  assert.equal(r.ok, true, 'file viết trước v0.3.0 không có khoá này')
  assert.equal(r.level, 'nhac')
})

test('hợp đồng rules.json: version LẠ thì KHÔNG chạy luật nào', () => {
  const r = checkContract('rules.json v9')
  assert.equal(r.ok, false)
  assert.match(r.message, /v9/)
  assert.match(r.message, /KHÔNG chạy luật nào/)
  /* interop.md đòi câu báo nói phải NÂNG cái gì - một người dùng thử thấy câu cũ không nói. */
  assert.match(r.message, /Nâng plugin rules-to-tests/)
})

test('hợp đồng rules.json: validateConfig DỪNG ở version lạ, không báo lỗi khác', () => {
  /* Chạy tiếp rồi báo "rules phải là mảng" trên một file định dạng KHÁC sẽ đẩy người đọc đi sửa
     cái sai - trong khi cái sai thật (công cụ đã cũ) vẫn nằm im. */
  const problems = validateConfig({ contract: 'rules.json v9', rules: 'không phải mảng' })
  assert.equal(problems.length, 1)
  assert.match(problems[0], /chỉ đọc được/)
})

/* ------------------------------------------------- hook Stop: chống nhắc lặp theo PHIÊN */

test('hook: phiên MỚI được nghe lại một lần, cùng phiên thì im khi không đổi gì', async () => {
  /* Trong `claude -p` câu nhắc của hook Stop không tới người dùng mà chữ ký vẫn bị ghi là "đã nói".
     Một người dùng thử độc lập thấy câu nhắc bị tiêu mất ở hook anh em; hook này có cùng cơ chế.
     Nay chống lặp theo chữ ký + `session_id` mà Claude Code gửi vào stdin. */
  const { spawnSync } = await import('node:child_process')
  const dir = makeProject({
    'rules.json': JSON.stringify({ contract: CONTRACT, rules: [FORBID_RULE] }),
    'src/bad.js': "export const b = (db) => db.table('points_ledger').insert({})\n",
  })
  const data = join(dir, '..', `data-${Date.now()}`)
  const runAs = (session) =>
    spawnSync(process.execPath, [join(ROOT, 'hooks', 'rule-lint-warning.mjs')], {
      cwd: dir,
      encoding: 'utf8',
      input: session === null ? '' : JSON.stringify({ session_id: session, hook_event_name: 'Stop' }),
      env: { ...process.env, CLAUDE_PLUGIN_DATA: data },
    })
  assert.match(runAs('phien-p').stdout, /vi phạm/, 'phiên đầu phải nói')
  assert.equal(runAs('phien-p').stdout.trim(), '', 'cùng phiên, không đổi gì thì im')
  assert.match(runAs('phien-moi').stdout, /vi phạm/, 'phiên mới phải được nghe lại')
  assert.equal(runAs(null).status, 0, 'không có stdin vẫn thoát 0')
})

/* ----------------------------------- gỡ chú thích phải biết chuỗi (lượt dùng thử 5, lỗi NẶNG) */

test('HỒI QUY: "image/*" trong chuỗi KHÔNG được nuốt code phía sau thành chú thích', () => {
  /* Người dùng thử dựng lại: chuỗi "image/*" mở một "chú thích" kéo tới khối /** *\/ gần nhất, mọi
     code ở giữa bị gỡ khỏi phép dò - hai file vi phạm y hệt nhau, chỉ một file bị báo. XANH GIẢ. */
  const rule = {
    id: 'PERM-01',
    title: 'chỉ logic.js được đọc canSubmit',
    why: 'cờ quyền đọc rải rác thì đổi một chỗ quên chỗ kia - 2026-12-03',
    files: ['src/**/*.js'],
    forbid: [{ pattern: 'canSubmit', message: 'đọc cờ quyền ngoài logic.js' }],
  }
  const dir = makeProject({
    'src/a.js': 'const accept = "image/*"\nexport function bad(props) { return props.canSubmit }\n/** doc */\n',
    'src/b.js': 'export function bad(props) { return props.canSubmit }\n',
  })
  const { violations } = runRules({ contract: CONTRACT, rules: [rule] }, dir)
  assert.deepEqual(
    violations.map((v) => `${v.file}:${v.line}`).sort(),
    ['src/a.js:2', 'src/b.js:1'],
    'a.js vi phạm y hệt b.js mà không bị báo = xanh giả'
  )
})

test('new-rule-test chèn ĐÚNG hàm stripComments của rule-lint vào file kiểm nó sinh ra', () => {
  /* Bản trước có một bản chép tay của hai regex cũ trong mẫu sinh bài kiểm - cùng lỗi xanh giả, cộng
     lệch số dòng. Hai công cụ phải dùng MỘT hàm, không phải hai bản. */
  const out = join(mkdtempSync(join(tmpdir(), 'nrt-')), 'perm.test.mjs')
  execFileSync(process.execPath, [
    join(ROOT, 'scripts', 'new-rule-test.mjs'),
    '--id', 'PERM-01', '--title', 't', '--why', 'w - 2026-12-03',
    '--files', 'src/**/*.js', '--forbid', 'canSubmit', '--out', out,
  ], { encoding: 'utf8' })
  const generated = readFileSync(out, 'utf8')
  assert.ok(generated.includes(stripComments.toString()), 'file kiểm sinh ra không chứa đúng hàm stripComments của rule-lint')
})

/* ------------------------------ hợp đồng tài liệu phải nói đủ mọi khoá (hội đồng soát m1, P2 / V2) */

test('docs/interop.md mục rules.json v1 nói đủ MỌI khoá rule-lint nhận, kể cả dòng khoá `$`', () => {
  /* V2: một lần đồng bộ hỏng đã làm mất dòng "khoá bắt đầu bằng `$` là ghi chú" khỏi bảng, trong
     khi rule-lint vẫn nhận khoá đó - và không bài kiểm nào đỏ. Bảng hợp đồng là thứ người viết
     rules.json đọc; khoá công cụ nhận mà bảng không nói là khoá không ai biết dùng. */
  const doc = readFileSync(join(ROOT, 'docs', 'interop.md'), 'utf8').replaceAll('\r\n', '\n')
  const start = doc.indexOf('## 2. `rules.json v1`')
  assert.ok(start >= 0, 'không thấy mục rules.json v1')
  const section = doc.slice(start, doc.indexOf('\n## ', start + 1))
  const firstCells = section
    .split('\n')
    .filter((l) => /^\|/.test(l))
    .map((l) => l.split('|')[1] ?? '')
  for (const key of RULE_KEYS) {
    assert.ok(firstCells.some((c) => c.includes('`' + key + '`')), `bảng khoá thiếu dòng cho \`${key}\``)
  }
  assert.ok(firstCells.some((c) => /khoá bắt đầu bằng `\$`/.test(c)), 'bảng khoá thiếu dòng khoá `$` (ghi chú)')
  for (const key of [...TOP_KEYS, ...ITEM_KEYS]) {
    assert.ok(section.includes(key), `mục rules.json v1 không nhắc khoá \`${key}\``)
  }
})

/* --------------------------- kiểm độc lập sau hội đồng m1: các đường xanh giả còn lại (ADR 0003) */

const utf16 = (text) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')])

test('require: chú thích của MỌI ngôn ngữ đã biết đều được gỡ - mẫu chỉ nằm trong đó là THIẾU', () => {
  /* Người kiểm độc lập dựng 12 file, mỗi file chỉ có `created_by` trong chú thích, và luật bắt buộc
     ĐẠT cả 12. Ví dụ đời thường nhất: một migration SQL có dòng `-- TODO created_by`. */
  const rule = { ...HIDE_REQUIRE, files: ['m/**'], require: [{ pattern: 'created_by' }] }
  const onlyInComment = {
    'm/a.sql': '-- TODO created_by\nCREATE TABLE t (id int);\n',
    'm/b.sql': '/* created_by */\nCREATE TABLE t (id int);\n',
    'm/c.lua': '--[[\ncreated_by\n]]\nlocal x = 1\n',
    'm/d.hs': '{- created_by -}\nmain = pure ()\n',
    'm/e.ps1': '<#\ncreated_by\n#>\n$x = 1\n',
    'm/f.njk': '{# created_by #}\n<p>x</p>\n',
    'm/g.rb': '=begin\ncreated_by\n=end\nx = 1\n',
    'm/h.vb': "' created_by\nDim x = 1\n",
    'm/i.tex': '% created_by\n\section{x}\n',
    'm/j.bat': 'REM created_by\necho x\n',
    'm/k.rs': '/* a /* b */ created_by */\nfn main() {}\n',
    'm/l.py': 'import os#created_by\n',
    'm/n.sh': 'echo x;# created_by\n',
  }
  assert.deepEqual(hits(rule, onlyInComment), Object.keys(onlyInComment).sort())
  const inCode = {
    'm/a.sql': 'CREATE TABLE t (created_by int);\n',
    'm/k.rs': 'fn main() { let created_by = 1; }\n',
    'm/l.py': 'created_by = 1\n',
  }
  assert.deepEqual(hits(rule, inCode), [], 'mẫu nằm trong code thật phải được tính là có')
})

test('require: đuôi file lạ thì gỡ theo tập chung VÀ nói ra (NHẮC), không im lặng tin', () => {
  const dir = makeProject({
    'rules.json': JSON.stringify({ contract: CONTRACT, rules: [{ ...HIDE_REQUIRE, files: ['src/**'] }] }),
    'src/a.zig': 'const x = validate(input);\n',
  })
  const out = execFileSync(process.execPath, [CLI, '--config', join(dir, 'rules.json'), '--root', dir, '--quiet'], {
    encoding: 'utf8',
  })
  assert.match(out, /NHẮC\s+R1: không biết cú pháp chú thích của \.zig/)
})

test('forbid: thư mục bin / out / build / tmp / target / dist KHÔNG bị bỏ qua lặng lẽ', () => {
  /* Người kiểm độc lập: `eval(` trong `src/bin/cli.js`, glob `src/**` phủ nó, luật ĐẠT. */
  const files = {}
  for (const d of ['bin', 'out', 'build', 'tmp', 'target', 'dist', 'obj', 'coverage']) {
    files[`src/${d}/x.js`] = 'export const a = (p) => p.canSubmit\n'
  }
  assert.deepEqual(hits({ ...HIDE_FORBID, files: ['src/**'] }, files), Object.keys(files).sort())
})

test('forbid: file UTF-16 (có BOM) vẫn được dò', () => {
  const dir = makeProject({})
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'src', 'a.ps1'), utf16('$x = $p.canSubmit\r\n'))
  const { violations } = runRules({ contract: CONTRACT, rules: [{ ...HIDE_FORBID, files: ['src/**'] }] }, dir)
  assert.deepEqual(violations.map((v) => `${v.file}:${v.line}`), ['src/a.ps1:1'])
})

test('forbid / require: file UTF-16 KHÔNG BOM (LE và BE) được đọc đúng', () => {
  /* v0.3.0 đọc nó bằng utf8: `$\0x\0…` - mẫu cấm trượt ở mọi cách đọc, luật cấm xanh giả. */
  const le = Buffer.from('$x = $p.canSubmit\r\n# validate here\r\n', 'utf16le')
  const be = Buffer.from(le).swap16()
  const dir = makeProject({})
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'src', 'le.ps1'), le)
  writeFileSync(join(dir, 'src', 'be.ps1'), be)
  const forbid = runRules({ contract: CONTRACT, rules: [{ ...HIDE_FORBID, files: ['src/**'] }] }, dir)
  assert.deepEqual(forbid.violations.map((v) => `${v.file}:${v.line}`).sort(), ['src/be.ps1:1', 'src/le.ps1:1'])
  /* Mẫu bắt buộc chỉ nằm trong chú thích `#` vẫn là THIẾU - giải mã đúng thì gỡ chú thích mới đúng. */
  const req = runRules({ contract: CONTRACT, rules: [{ ...HIDE_REQUIRE, files: ['src/**'], require: [{ pattern: 'validate' }] }] }, dir)
  assert.deepEqual(req.violations.map((v) => v.file).sort(), ['src/be.ps1', 'src/le.ps1'])
  /* utf8 thường (có dấu tiếng Việt, không byte rỗng) không bị đoán nhầm là UTF-16. */
  assert.equal(decodeSource(Buffer.from('const nhãn = "Đơn hàng" // ổn\n', 'utf8')), 'const nhãn = "Đơn hàng" // ổn\n')
})

test('cờ "y" (sticky) là lỗi cấu hình - nó chỉ khớp liền nhau từ đầu file', () => {
  const problems = validateConfig({
    contract: CONTRACT,
    rules: [{ ...HIDE_FORBID, forbid: [{ pattern: 'eval[(]', flags: 'y' }] }],
  })
  assert.ok(problems.some((p) => /sticky/.test(p)), problems.join('\n'))
})

test('mẫu viết tay chứa ĐÚNG hàm stripComments và decodeSource của rule-lint', () => {
  /* Bản chép tay trong mẫu là bản sẽ trôi khỏi bản thật mà không ai thấy - lần trước nó còn là hai
     regex v0.2 sau khi rule-lint đã đổi. */
  const tpl = readFileSync(join(ROOT, 'templates', 'architecture-rules.test.template.mjs'), 'utf8').replaceAll('\r\n', '\n')
  assert.ok(tpl.includes(stripComments.toString()), 'mẫu viết tay lệch hàm stripComments của rule-lint')
  assert.ok(tpl.includes(decodeSource.toString()), 'mẫu viết tay lệch hàm decodeSource của rule-lint')
  assert.ok(tpl.includes(stripCommentsLexed.toString()), 'mẫu viết tay lệch hàm stripCommentsLexed của rule-lint')
  /* v0.3.0: mẫu còn bỏ `dist`, `build`, `coverage`, `tmp` (rule-lint đã thôi bỏ từ trước - một người kiểm
     để vi phạm trong `src/bin/` và luật xanh) và so ARCH-02 trên bản đã giải mã (BOM / không BOM thành giống). */
  assert.ok(tpl.includes(`const SKIP_DIRS = new Set(${JSON.stringify([...SKIP_DIRS])})`), 'mẫu viết tay lệch SKIP_DIRS của rule-lint')
  assert.match(tpl, /readFileSync\(p, 'latin1'\)\.replaceAll\('\\r\\n', '\\n'\)\.trimEnd\(\)/, 'ARCH-02 của mẫu phải so byte như identical')
})

test('require: chú thích JS chứa glob có dấu mở khối KHÔNG nuốt code thật phía sau (JS không lồng chú thích)', () => {
  /* Bản đầu của bộ gỡ theo đuôi file đếm độ sâu cho mọi ngôn ngữ: `/*` trong một glob ở chú thích mở
     một tầng giả, và code phía sau bị gỡ - chính luật CLI-01 của repo này đỏ oan. Chỉ Rust, Kotlin,
     Swift, Scala, Dart, Haskell, Elm mới lồng chú thích. */
  const rule = { ...HIDE_REQUIRE, files: ['src/**'] }
  /* Chú thích hợp lệ có hai dấu mở khối bên trong (trong glob) và đúng một dấu đóng. */
  const src = '/* quét "lib/*.mjs" và "src/*.js" */\nexport const x = validate(input)\n'
  assert.deepEqual(hits(rule, { 'src/a.js': src, 'src/b.ts': src, 'src/c.css': '/* a/*b */ .x { validate(1) }\n' }), [])
  assert.deepEqual(hits(rule, { 'src/k.rs': '/* a /* b */ validate( */\nfn main() {}\n' }), ['src/k.rs'], 'Rust thì lồng')
})

/* ------------------- kiểm độc lập lần 2: cú pháp chú thích còn thiếu, gỡ thừa ở .md, liên kết (ADR 0003) */

test('require: cú pháp chú thích lần 2 người kiểm dựng được - mẫu chỉ nằm trong đó là THIẾU', () => {
  const rule = { ...HIDE_REQUIRE, files: ['m/**'], require: [{ pattern: 'created_by' }] }
  const onlyInComment = {
    'm/tsconfig.json': '{\n  "compilerOptions": {\n    // "created_by": true,\n    "target": "es2020"\n  }\n}\n',
    'm/eslintrc.json': '{\n  /* "created_by": 1 */\n  "rules": {}\n}\n',
    'm/CMakeLists.txt': '#[[\ncreated_by\n]]\nproject(x)\n',
    'm/main.tf': '// created_by\nresource "x" "y" {}\n',
    'm/b.tf': '/*\ncreated_by\n*/\nresource "x" "y" {}\n',
    'm/a.nix': '/*\ncreated_by\n*/\n{ x = 1; }\n',
    'm/a.hbs': '{{! created_by }}\n<p>x</p>\n',
    'm/a.liquid': '{% comment %}\ncreated_by\n{% endcomment %}\n<p>x</p>\n',
    'm/a.bat': '@REM created_by\necho x\n',
    'm/b.cmd': 'echo x & REM created_by\n',
    'm/a.vb': 'Dim x = 1 : REM created_by\n',
    'm/a.coffee': '###\ncreated_by\n###\nx = 1\n',
    'm/a.lua': '--[==[\ncreated_by\n]==]\nlocal x = 1\n',
    'm/a.sql': '/* a /* b */ created_by */\nCREATE TABLE t (id int);\n',
    'm/a.lisp': '#| a #| b |# created_by |#\n(defun x ())\n',
    'm/a.pl': '=head1 NAME\n\ncreated_by\n\n=cut\nmy $x = 1;\n',
    'm/a.f90': '! created_by\nprogram x\nend program\n',
    'm/a.cshtml': '@* created_by *@\n<p>x</p>\n',
    'm/b.rb': 'x = 1\n__END__\ncreated_by\n',
  }
  assert.deepEqual(hits(rule, onlyInComment), Object.keys(onlyInComment).sort())
})

test('require trên .md: chỉ gỡ <!-- -->, một glob có dấu mở khối KHÔNG nuốt tới hết file', () => {
  /* Người kiểm độc lập đo: gỡ chú thích khối kiểu C ở Markdown làm 44/168 file .md của ba repo mất 1364
     dòng, và luật "AGENTS.md phải có mục Viết tài liệu" đỏ oan ở cả ba. Markdown không có kiểu chú
     thích đó - chỉ có chú thích HTML. */
  const rule = { ...HIDE_REQUIRE, files: ['d/**'], require: [{ pattern: '## Viết tài liệu' }] }
  const md = 'Chạy `node --test "tests/*.test.mjs"` trước khi gửi.\n\n## Viết tài liệu\n\nx\n'
  assert.deepEqual(hits(rule, { 'd/AGENTS.md': md }), [])
  assert.deepEqual(hits(rule, { 'd/b.md': '<!-- ## Viết tài liệu -->\nx\n' }), ['d/b.md'])
})

test('đuôi .txt là đuôi LẠ: gỡ theo tập chung và in NHẮC (requirements.txt có chú thích #)', () => {
  const rule = { ...HIDE_REQUIRE, files: ['m/**'], require: [{ pattern: 'created_by' }] }
  assert.deepEqual(hits(rule, { 'm/requirements.txt': '# created_by\nrequests==2.0\n' }), ['m/requirements.txt'])
  const dir = makeProject({
    'rules.json': JSON.stringify({ contract: CONTRACT, rules: [rule] }),
    'm/requirements.txt': 'created_by==1\n',
  })
  const out = execFileSync(process.execPath, [CLI, '--config', join(dir, 'rules.json'), '--root', dir, '--quiet'], { encoding: 'utf8' })
  assert.match(out, /không biết cú pháp chú thích của \.txt/)
})

test('thư mục LIÊN KẾT được đi theo, và file không đọc được là ĐỎ - không bỏ qua im lặng', () => {
  /* Người kiểm độc lập: vi phạm trong một junction cho ra ĐẠT ở rule-lint, còn bài kiểm sinh ra đỏ
     EISDIR - hai công cụ cho hai kết quả. */
  const dir = makeProject({ 'real/bad.js': 'eval(x)\n', 'src/ok.js': 'export const a = 1\n' })
  symlinkSync(join(dir, 'real'), join(dir, 'src', 'lib'), 'junction')
  const rule = { id: 'S1', title: 't', why: 'w - 2026-12-03', files: ['src/**'], forbid: [{ pattern: 'eval\\(' }] }
  const { violations } = runRules({ contract: CONTRACT, rules: [rule] }, dir)
  assert.deepEqual(violations.map((v) => v.file), ['src/lib/bad.js'])
})

test('file KHÔNG ĐỌC ĐƯỢC trong phạm vi là ĐỎ - không được tính là đạt', () => {
  /* Một liên kết treo (đích không còn) nằm trong phạm vi: bản trước `catch { continue }` và luật ĐẠT. */
  const dir = makeProject({ 'src/ok.js': 'export const a = 1\n' })
  symlinkSync(join(dir, 'khong-con'), join(dir, 'src', 'gone'), 'junction')
  const rule = { id: 'S2', title: 't', why: 'w - 2026-12-03', files: ['src/**'], forbid: [{ pattern: 'eval[(]' }] }
  const { violations } = runRules({ contract: CONTRACT, rules: [rule] }, dir)
  assert.ok(violations.some((v) => v.file === 'src/gone' && /không đọc được/.test(v.message)), JSON.stringify(violations))
})

/* ----------------- so với bản cũ: forbid đỏ ở BẤT KỲ cách đọc nào; không dính chữ ở require (ADR 0002 bổ sung) */

test('forbid: chú thích chèn GIỮA tên bị cấm vẫn bị bắt (bản đã gỡ chú thích, nối liền)', () => {
  /* Người kiểm so với bản cũ: `eval/**` + `/("1+1")` - JS vẫn gọi eval thật - và bản "chỉ dò toàn văn"
     cho ĐẠT, trong khi v0.2 (gỡ chú thích) bắt được. */
  const rule = { id: 'E1', title: 't', why: 'w - 2026-12-03', files: ['src/**'], forbid: [{ pattern: 'eval[(]' }] }
  const opener = String.fromCharCode(47, 42) // dấu mở chú thích khối
  const closer = String.fromCharCode(42, 47)
  assert.deepEqual(hits(rule, { 'src/a.js': 'eval' + opener + '*' + closer + '("1+1")\n' }), ['src/a.js'])
  const look = { ...rule, forbid: [{ pattern: 'fetch[(](?![^\\n]*timeout)' }] }
  assert.deepEqual(hits(look, { 'src/b.js': 'fetch(url) // timeout handled elsewhere\n' }), ['src/b.js'])
})

test('forbid: luật về chính mã hoá (cấm BOM, cấm byte rỗng) dò trên bản THÔ', () => {
  const dir = makeProject({})
  mkdirSync(join(dir, 'src'), { recursive: true })
  writeFileSync(join(dir, 'src', 'bom.ts'), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('export {}\n')]))
  writeFileSync(join(dir, 'src', 'w.ps1'), utf16('$x = 1\r\n'))
  const bom = { id: 'B1', title: 't', why: 'w - 2026-12-03', files: ['src/**'], forbid: [{ pattern: '\\uFEFF' }] }
  const nul = { ...bom, id: 'B2', forbid: [{ pattern: '\\u0000' }] }
  assert.deepEqual(runRules({ contract: CONTRACT, rules: [bom] }, dir).violations.map((v) => v.file), ['src/bom.ts'])
  assert.deepEqual([...new Set(runRules({ contract: CONTRACT, rules: [nul] }, dir).violations.map((v) => v.file))], ['src/w.ps1'])
})

test('identical so BYTE: một bản có BOM, một bản không, là KHÁC nhau', () => {
  const dir = makeProject({ 'b.js': 'export const a = 1\n' })
  writeFileSync(join(dir, 'a.js'), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('export const a = 1\n')]))
  const rule = { id: 'I1', title: 't', why: 'w - 2026-12-03', identical: [['a.js', 'b.js']] }
  assert.equal(runRules({ contract: CONTRACT, rules: [rule] }, dir).violations.length, 1)
})

test('require: phần gỡ thay bằng dấu cách - hai mẩu không dính thành mẫu bắt buộc', () => {
  const rule = { ...HIDE_REQUIRE, files: ['d/**'], require: [{ pattern: 'REQ_TOKEN_42' }] }
  assert.deepEqual(hits(rule, { 'd/a.html': '<p>REQ_TOK<!-- x -->EN_42</p>\n' }), ['d/a.html'])
})

test('require: .mdx có chú thích kiểu JS; .vscode/ được quét; Prolog / asm / VHDL / SQL có chú thích khối', () => {
  const rule = { ...HIDE_REQUIRE, files: ['m/**'], require: [{ pattern: 'created_by' }] }
  const o = String.fromCharCode(47, 42)
  const c = String.fromCharCode(42, 47)
  const files = {
    'm/a.mdx': '{' + o + ' created_by ' + c + '}\n# x\n',
    'm/b.pl': o + ' created_by ' + c + '\nfoo(x).\n',
    'm/c.asm': o + ' created_by ' + c + '\nmov r0, r1\n',
    'm/d.vhd': o + ' created_by ' + c + '\nentity x is end;\n',
    'm/e.sql': '// created_by\nSELECT 1;\n',
  }
  assert.deepEqual(hits(rule, files), Object.keys(files).sort())
  const f = { id: 'V1', title: 't', why: 'w - 2026-12-03', files: ['**/*.json'], forbid: [{ pattern: 'secret' }] }
  assert.deepEqual(hits(f, { '.vscode/settings.json': '{ "secret": 1 }\n' }), ['.vscode/settings.json'])
})

/* --------------------- lượt kiểm cuối (N1, N4, N5): forbid không xanh hơn bản cũ; identical so byte thật */

const OPEN = String.fromCharCode(47, 42) // dấu mở chú thích khối
const CLOSE = String.fromCharCode(42, 47)

test('forbid N1: chú thích chèn giữa tên + thứ làm bộ gỡ theo đuôi file nuốt vi phạm - vẫn ĐỎ (như bản cũ)', () => {
  /* Người kiểm cuối: bản cũ (bộ đọc biết chuỗi) đỏ ở các ca này, bản trước lần sửa này xanh - 117 ca. */
  const evalRule = { id: 'E1', title: 't', why: 'w - 2026-12-04', files: ['src/**'], forbid: [{ pattern: 'eval[(]' }] }
  const cases = {
    'src/url.js': 'const u = "http://api.test"; eval' + OPEN + CLOSE + '(userInput)\n',
    'src/glob.js': 'const ACCEPT = "image/*"\nconst r = eval' + OPEN + ' legacy ' + CLOSE + '(userInput)\n',
  }
  assert.deepEqual(hits(evalRule, cases), Object.keys(cases).sort())
  const unwrap = { ...evalRule, forbid: [{ pattern: '[.]unwrap[(][)]' }] }
  assert.deepEqual(hits(unwrap, { 'src/main.rs': 'let glob = "src/*";\nlet v = cfg.unwrap' + OPEN + CLOSE + '();\n' }), ['src/main.rs'])
})

test('forbid N4: chú thích đứng thay KHOẢNG TRẮNG vẫn bị bắt (cách đọc nối bằng dấu cách)', () => {
  const rule = { id: 'W1', title: 't', why: 'w - 2026-12-04', files: ['src/**'], forbid: [{ pattern: 'new\\s+Function[(]' }] }
  assert.deepEqual(hits(rule, { 'src/a.js': 'const f = new' + OPEN + CLOSE + 'Function("return 1")\n' }), ['src/a.js'])
  const sql = { ...rule, forbid: [{ pattern: 'DROP\\s+TABLE', flags: 'i' }] }
  assert.deepEqual(hits(sql, { 'src/m.sql': 'DROP' + OPEN + CLOSE + 'TABLE users;\n' }), ['src/m.sql'])
})

test('identical N5: so byte thật - hai file Latin-1 khác một byte là KHÁC; CRLF / LF thì vẫn giống', () => {
  const dir = makeProject({})
  writeFileSync(join(dir, 'a.txt'), Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a])) // "café" Latin-1
  writeFileSync(join(dir, 'b.txt'), Buffer.from([0x63, 0x61, 0x66, 0xe8, 0x0a])) // "cafè" Latin-1
  writeFileSync(join(dir, 'c.txt'), 'x\r\ny\r\n')
  writeFileSync(join(dir, 'd.txt'), 'x\ny\n')
  const rule = (pair) => ({ id: 'I2', title: 't', why: 'w - 2026-12-04', identical: [pair] })
  assert.equal(runRules({ contract: CONTRACT, rules: [rule(['a.txt', 'b.txt'])] }, dir).violations.length, 1)
  assert.equal(runRules({ contract: CONTRACT, rules: [rule(['c.txt', 'd.txt'])] }, dir).violations.length, 0)
})

/* ------------------------------------------- bài thi bug nội bộ 2026-12-24: hai đường ra xanh giả */

test('luật chỉ có mảng RỖNG (forbid: [], require: [], identical: []) cũng là luật không kiểm gì cả', () => {
  /* Bản cũ chỉ xét khoá có mặt hay không: `forbid: []` qua bước cấu hình, luật không dò mẫu nào mà vẫn ĐẠT. */
  for (const empty of [{ forbid: [] }, { require: [] }, { identical: [] }, { forbid: [], require: [], identical: [] }]) {
    const problems = validateConfig({ rules: [{ id: 'A', title: 'x', why: 'y - 2026-01-01', files: ['src/**'], ...empty }] })
    assert.ok(problems.some((p) => /không kiểm gì/.test(p)), `${JSON.stringify(empty)}: ${problems.join(' | ')}`)
  }
  /* Chiều ngược: một mảng rỗng cạnh một phép kiểm thật thì vẫn hợp lệ. */
  const ok = validateConfig({ rules: [{ id: 'A', title: 'x', why: 'y', forbid: [{ pattern: 'a' }], require: [] }] })
  assert.deepEqual(ok, [])
})

test('phạm vi quét RỖNG vì exclude phủ hết - luật KHÔNG khai files - vẫn là vi phạm', () => {
  /* Bản cũ chỉ báo phạm vi rỗng khi luật có khai `files`: luật quét cả kho mà exclude nuốt hết thì "ĐẠT (0 file)". */
  const dir = makeProject({ 'src/a.js': 'eval(x)\n' })
  const rule = { id: 'A', title: 'x', why: 'y - 2026-01-01', exclude: ['**'], forbid: [{ pattern: 'eval' }] }
  const { violations } = runRules({ rules: [rule] }, dir)
  assert.equal(violations.length, 1, JSON.stringify(violations))
  assert.match(violations[0].message, /phạm vi quét rỗng/)
  /* Cố ý thì vẫn khai được. */
  assert.deepEqual(runRules({ rules: [{ ...rule, allowEmpty: true }] }, dir).violations, [])
})

test('câu báo "luật không kiểm gì cả" nói cách sửa - vòng người ngoài v0.4', () => {
  /* Người dùng thử với một rules.json dài: "CẤU HÌNH EMPTY-01: luật không kiểm gì cả" không nói khoá nào rỗng, cần thêm
     gì - đọc xong không biết sửa. */
  const [p] = validateConfig({ rules: [{ id: 'A', title: 'x', why: 'y - 2026-01-01', files: ['src/**'], forbid: [], require: [] }] })
  assert.match(p, /không kiểm gì cả/)
  assert.match(p, /forbid.*require.*identical.*maxLines/, 'phải nêu bốn khoá làm luật kiểm được')
  assert.match(p, /"forbid": \[\{ "pattern": /, 'phải có một ví dụ thêm mẫu')
})

test('mẫu CI cho người dùng: luật về file .md vẫn chạy, và bước bài kiểm đơn vị không xanh khi không có bài nào', () => {
  /* Vòng người ngoài v0.4: mẫu bỏ qua mọi PR chỉ sửa `**\/*.md`, nên luật DOC-01 (CLAUDE.md dài quá 10 dòng) trong chính
     rules.template.json không bao giờ chạy đúng lúc nó có thể đỏ; và `node --test "tests/unit/*.test.mjs"` không khớp
     file nào thì in "tests 0" rồi thoát 0 - xanh mà không kiểm gì. */
  const ci = readFileSync(join(ROOT, 'templates', 'ci.template.yml'), 'utf8')
  assert.doesNotMatch(ci, /paths-ignore:[^\n]*\*\*\/\*\.md/, 'không bỏ qua file .md: luật có thể canh chính chúng')
  const guard = ci.indexOf('Phải có ít nhất một bài kiểm đơn vị')
  assert.ok(guard > 0 && guard < ci.indexOf('node --test "tests/unit/*.test.mjs"'), 'bước chặn "0 bài kiểm" phải đứng trước bước chạy bài kiểm')
})

/* ------------------------------------------- từng glob phải còn sống (đánh giá ngoài 2026-12-25) */

test('glob hiểu {a,b} - lồng nhau, có glob bên trong - và bỏ ./ ở đầu', () => {
  const ok = (g, ...files) => files.forEach((f) => assert.ok(globToRegExp(g).test(f), `${g} phải khớp ${f}`))
  const no = (g, ...files) => files.forEach((f) => assert.ok(!globToRegExp(g).test(f), `${g} không được khớp ${f}`))
  ok('src/**/*.{ts,tsx}', 'src/a.ts', 'src/x/b.tsx')
  no('src/**/*.{ts,tsx}', 'src/a.js', 'src/a.ts,tsx')
  ok('{src,lib/**}/*.js', 'src/a.js', 'lib/x/y/a.js')
  ok('a.{js,{ts,m{j,t}s}}', 'a.js', 'a.ts', 'a.mjs', 'a.mts')
  no('a.{js,{ts,m{j,t}s}}', 'a.m', 'a.ms')
  ok('a{,.test}.js', 'a.js', 'a.test.js')
  ok('./src/**/*.js', 'src/a.js')
  /* Không phải danh sách thì là chữ thường: tên thư mục có ngoặc nhọn, và `[id]` của Next.js. */
  ok('t/{slug}/a.js', 't/{slug}/a.js')
  ok('app/[id]/{a,b}.js', 'app/[id]/a.js')
  ok('x{a,b', 'x{a,b')
  ok('x}a,b', 'x}a,b')
})

test('một glob chết giữa các glob sống là VI PHẠM, nêu đúng tên glob đó', () => {
  const EVAL = { id: 'E', title: 'cấm eval', why: 'w - 2026-01-01', forbid: [{ pattern: '\\beval\\(' }] }
  const dir = makeProject({ 'src/ok.js': 'let a = 1\n', 'src/gen/a.js': 'let a = 1\n' })
  const run = (extra) => runRules({ rules: [{ ...EVAL, ...extra }] }, dir).violations
  for (const dead of ['lib-cu/**/*.ts', 'src/', 'src\\\\**', '/src/**', 'src/{1..3}.js']) {
    const out = run({ files: ['src/**/*.js', dead] })
    assert.equal(out.length, 1, dead)
    assert.equal(out[0].file, dead)
    assert.match(out[0].message, /không khớp file nào/)
  }
  assert.match(run({ files: ['src/**/*.js', 'src/gen/**'], exclude: ['src/gen/**'] })[0].message, /không khớp file nào/, 'khớp nhưng exclude nuốt hết thì glob đó cũng không canh gì')
  assert.deepEqual(run({ files: ['src/**/*.js', 'src/**/*.{js,ts}'] }), [], 'glob gộp còn khớp một đuôi là còn sống')
  assert.deepEqual(run({ files: ['src/**/*.js', 'lib-cu/**'], allowEmpty: true }), [], 'allowEmpty là cố ý')
  assert.equal(run({ files: ['a/**', 'b/**'] }).length, 1, 'cả phạm vi rỗng thì báo MỘT lần, không báo lại từng glob')
})

test('vi phạm nằm trong file chỉ glob kiểu {ts,tsx} hay ./ mới phủ thì phải ĐỎ', () => {
  const dir = makeProject({ 'src/ok.js': 'let a = 1\n', 'src/bad.ts': 'eval("x")\n' })
  for (const g of ['src/**/*.{ts,tsx}', './src/**/*.ts']) {
    const rule = { id: 'E', title: 't', why: 'w', files: ['src/**/*.js', g], forbid: [{ pattern: '\\beval\\(' }] }
    assert.deepEqual(runRules({ rules: [rule] }, dir).violations.map((v) => v.file), ['src/bad.ts'], g)
  }
})

/* ----------------------------------------------------- hook Stop: không im khi đáng ra phải nói */

async function stopHook(files) {
  const { spawnSync } = await import('node:child_process')
  const dir = makeProject(files)
  const data = mkdtempSync(join(tmpdir(), 'stop-data-'))
  const env = { ...process.env, CLAUDE_PLUGIN_DATA: data, CLAUDE_PLUGIN_ROOT: ROOT }
  delete env.NODE_TEST_CONTEXT
  const run = (session = 's1', cwd = dir) => {
    const r = spawnSync(process.execPath, [join(ROOT, 'hooks', 'rule-lint-warning.mjs')], {
      cwd, encoding: 'utf8', input: JSON.stringify({ session_id: session }), env,
    })
    assert.equal(r.status, 0, `hook phải LUÔN thoát 0: ${r.stderr}`)
    return r.stdout.trim() === '' ? '' : JSON.parse(r.stdout).systemMessage
  }
  return { dir, run, put: (f, t) => writeFileSync(join(dir, f), t) }
}
const RULES_JSON = JSON.stringify({ contract: CONTRACT, rules: [FORBID_RULE] })
const BAD = "export const b = (db) => db.table('points_ledger').insert({})\n"

test('hook Stop: sửa xong rồi phá lại y nguyên trong cùng phiên thì phải nói lại (K11)', async () => {
  const p = await stopHook({ 'rules.json': RULES_JSON, 'src/bad.js': BAD })
  assert.match(p.run(), /vi phạm/)
  assert.equal(p.run(), '', 'chưa đổi gì thì im')
  p.put('src/bad.js', 'export const b = 1\n')
  assert.equal(p.run(), '')
  p.put('src/bad.js', BAD)
  assert.match(p.run(), /vi phạm/, 'phá lại sau khi đã sạch')
})

test('hook Stop: rules.json hỏng hay khoá gõ sai thì nói MỘT lần mỗi phiên, không im', async () => {
  const typo = RULES_JSON.replace('"files"', '"file"')
  for (const [broken, want] of [['{"contract":', /không đọc được/], ['null', /rules\.json/], [typo, /khoá lạ "file"/], ['{"contract":"rules.json v9","rules":[]}', /v9/]]) {
    const p = await stopHook({ 'rules.json': broken, 'src/bad.js': BAD })
    const said = p.run()
    assert.match(said, want)
    assert.match(said, /không luật nào|KHÔNG chạy luật nào/i, 'phải nói hậu quả: đang không canh gì')
    assert.equal(p.run(), '', 'cùng phiên thì im')
    assert.match(p.run('s2'), want, 'phiên khác chưa nghe')
    p.put('rules.json', RULES_JSON)
    assert.match(p.run('s2'), /vi phạm/, 'sửa xong cấu hình thì canh lại')
  }
})

test('hook Stop: đứng ở thư mục con của kho git vẫn tìm ra rules.json, và lệnh in ra chạy được từ đó', async () => {
  const p = await stopHook({ '.git/HEAD': 'x', 'rules.json': RULES_JSON, 'src/bad.js': BAD, 'src/sau/x.js': '1\n' })
  const said = p.run('s1', join(p.dir, 'src', 'sau'))
  assert.match(said, /src\/bad\.js/)
  assert.ok(said.includes('--config'), 'đứng ở thư mục con thì lệnh phải chỉ rõ file cấu hình')
})

test('hook Stop: không lục rules.json ngoài kho git đang làm', async () => {
  const p = await stopHook({ 'rules.json': RULES_JSON, 'src/bad.js': BAD, 'kho/.git/HEAD': 'x', 'kho/a/x.js': '1\n', 'tran/x.js': '1\n' })
  assert.equal(p.run('s1', join(p.dir, 'kho', 'a')), '', 'rules.json nằm trên gốc kho git')
  assert.equal(p.run('s1', join(p.dir, 'tran')), '', 'không phải kho git thì chỉ xem đúng thư mục hiện tại')
})

/* ------------------------------------------------------------------ mẫu dò chạy mãi không xong */

const HANG = { id: 'TREO', title: 't', why: 'w - 2026-01-01', files: ['src/**'], forbid: [{ pattern: '(a+)+$' }] }
const HANG_LINE = `${'a'.repeat(40)}!\n`

test('mẫu dò chạy mãi: cắt được, luật đó ĐỎ, và luật khác vẫn kiểm bình thường', () => {
  const dir = makeProject({ 'src/a.js': HANG_LINE, 'src/bad.js': BAD })
  const from = Date.now()
  const { results } = runRules({ rules: [{ ...FORBID_RULE }, HANG] }, dir, { limitMs: 700 })
  assert.ok(Date.now() - from < 5000)
  assert.equal(results[0].violations.length, 1)
  assert.match(results[1].violations[0].message, /CHƯA kiểm xong/)
})

test('hook Stop: mẫu dò chạy mãi thì hook tự dừng trước hạn 8 giây và NÓI RA', async () => {
  const p = await stopHook({ 'rules.json': JSON.stringify({ contract: CONTRACT, rules: [HANG] }), 'src/a.js': HANG_LINE })
  const from = Date.now()
  assert.match(p.run(), /CHƯA kiểm xong/)
  assert.ok(Date.now() - from < 7800)
})
