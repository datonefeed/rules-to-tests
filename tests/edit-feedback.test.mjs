/** Hook `PostToolUse`: chạy THẬT với đúng khuôn đầu vào Claude Code gửi, kể cả đầu vào hỏng. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const HOOK = join(ROOT, 'hooks', 'edit-feedback.mjs')
const RULES = {
  contract: 'rules.json v1',
  rules: [
    {
      id: 'ARCH-01',
      title: 'chỉ ledger.js được ghi',
      why: 'hai nơi cùng ghi thì số lệch - 2026-03-18',
      files: ['src/**/*.js'],
      exclude: ['src/ledger.js'],
      allow: { 'src/cu.js': 'mã cũ - 2026-01-01' },
      forbid: [{ pattern: 'points_ledger|sổ_cái', message: 'ghi thẳng vào sổ cái' }],
    },
  ],
}

function project(rules = JSON.stringify(RULES)) {
  const base = mkdtempSync(join(tmpdir(), 'edit-feedback-'))
  const dir = join(base, 'p')
  const put = (file, text) => {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), text)
  }
  put('README.md', '#\n')
  if (rules !== null) put('rules.json', rules)
  const raw = (input) => {
    const env = { ...process.env, CLAUDE_PLUGIN_ROOT: ROOT, CLAUDE_PLUGIN_DATA: join(base, 'data') }
    delete env.NODE_TEST_CONTEXT
    const before = JSON.stringify(readdirSync(dir, { recursive: true }).sort())
    const r = spawnSync(process.execPath, [HOOK], { cwd: dir, input, encoding: 'utf8', env })
    assert.equal(r.status, 0, `hook phải LUÔN thoát 0: ${r.stderr}`)
    assert.equal(JSON.stringify(readdirSync(dir, { recursive: true }).sort()), before, 'hook không được ghi vào dự án')
    return r.stdout.trim()
  }
  const edit = (file, session = 's1') =>
    raw(JSON.stringify({ session_id: session, hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: { file_path: join(dir, file) } }))
  return { base, dir, put, raw, edit, done: () => rmSync(base, { recursive: true, force: true }) }
}

test('file vừa ghi vi phạm luật: Claude nhận được mã luật, vì sao, và đúng dòng', () => {
  const p = project()
  try {
    p.put('src/a.js', "// a\ndb.table('points_ledger').insert(x)\n")
    const out = JSON.parse(p.edit('src/a.js'))
    assert.equal(out.hookSpecificOutput.hookEventName, 'PostToolUse')
    const text = out.hookSpecificOutput.additionalContext
    for (const want of ['ARCH-01', 'hai nơi cùng ghi', 'src/a.js:2', 'ghi thẳng vào sổ cái', 'không phải lệnh chặn', 'ngôn ngữ họ đang dùng']) assert.ok(text.includes(want), want)
    assert.match(out.systemMessage, /ARCH-01/, 'người dùng phải thấy là plugin vừa nói gì đó với Claude')
    assert.equal(out.decision, undefined, 'không bao giờ chặn')
  } finally {
    p.done()
  }
})

test('không nhắc lại y nguyên; vi phạm mới, phiên mới, hay phá lại sau khi sửa thì nói', () => {
  const p = project()
  try {
    p.put('src/a.js', 'points_ledger\n')
    assert.notEqual(p.edit('src/a.js'), '')
    p.put('src/a.js', '// thêm một dòng\npoints_ledger\n')
    assert.equal(p.edit('src/a.js'), '', 'chỉ đổi số dòng thì im')
    assert.notEqual(p.edit('src/a.js', 's2'), '', 'phiên khác chưa nghe')
    p.put('src/a.js', 'points_ledger\nsổ_cái\n')
    assert.notEqual(p.edit('src/a.js'), '', 'thêm vi phạm')
    p.put('src/a.js', 'sạch\n')
    assert.equal(p.edit('src/a.js'), '')
    p.put('src/a.js', 'points_ledger\nsổ_cái\n')
    assert.notEqual(p.edit('src/a.js'), '', 'sửa xong rồi phá lại')
  } finally {
    p.done()
  }
})

test('sổ nhớ đầy: loại mục CŨ nhất, không loại mục vừa dùng - ở cả hai hook', () => {
  const p = project()
  const data = join(p.base, 'data')
  const stop = (dir) => {
    const env = { ...process.env, CLAUDE_PLUGIN_ROOT: ROOT, CLAUDE_PLUGIN_DATA: data }
    delete env.NODE_TEST_CONTEXT
    return spawnSync(process.execPath, [join(ROOT, 'hooks', 'rule-lint-warning.mjs')], {
      cwd: dir, input: '{"session_id":"s1"}', encoding: 'utf8', env,
    }).stdout.trim()
  }
  /* Thêm mục lạ vào SAU mục đang có, cho sổ đầy đúng trần. */
  const fill = (file, field, max, value) => {
    const book = JSON.parse(readFileSync(join(data, file), 'utf8'))
    for (let i = Object.keys(book[field]).length; i < max; i += 1) book[field][`lạ ${i}`] = value
    writeFileSync(join(data, file), JSON.stringify(book))
  }
  try {
    p.put('src/a.js', 'points_ledger\n')
    assert.notEqual(p.edit('src/a.js'), '')
    fill('edit-feedback.json', 'seen', 200, 'x')
    p.put('src/a.js', 'points_ledger\nsổ_cái\n')
    assert.notEqual(p.edit('src/a.js'), '', 'vi phạm mới - a.js giờ là mục vừa dùng')
    p.put('src/b.js', 'points_ledger\n')
    assert.notEqual(p.edit('src/b.js'), '', 'mục thứ 201 đẩy một mục ra')
    assert.equal(p.edit('src/a.js'), '', 'mục bị đẩy ra không được là a.js')

    assert.notEqual(stop(p.dir), '')
    fill('rule-lint-warning.json', 'byCwd', 50, { sig: 'x', session: 's0' })
    p.put('src/c.js', 'points_ledger\n')
    assert.notEqual(stop(p.dir), '', 'vi phạm mới - dự án này giờ là mục vừa dùng')
    const other = join(p.base, 'p2')
    mkdirSync(join(other, 'src'), { recursive: true })
    writeFileSync(join(other, 'rules.json'), JSON.stringify(RULES))
    writeFileSync(join(other, 'src', 'a.js'), 'points_ledger\n')
    assert.notEqual(stop(other), '', 'dự án thứ 51 đẩy một mục ra')
    assert.equal(stop(p.dir), '', 'mục bị đẩy ra không được là dự án đang dùng')
  } finally {
    p.done()
  }
})

test('im khi file sạch, ngoài phạm vi, trong exclude / allow, hay ngoài dự án', () => {
  const p = project()
  try {
    p.put('src/ok.js', 'const a = 1\n')
    for (const f of ['src/ledger.js', 'src/cu.js', 'docs/a.md', '../ngoai/src/a.js']) p.put(f, 'points_ledger\n')
    for (const f of ['src/ok.js', 'src/ledger.js', 'src/cu.js', 'docs/a.md', '../ngoai/src/a.js', 'src/khong-co.js']) {
      assert.equal(p.edit(f), '', f)
    }
  } finally {
    p.done()
  }
})

test('đầu vào hoặc rules.json hỏng: im và thoát 0', () => {
  for (const rules of [null, '{ hỏng', '[]', '{"rules":[{"id":"X"}]}', '{"contract":"rules.json v9","rules":[]}']) {
    const p = project(rules)
    try {
      p.put('src/a.js', 'points_ledger\n')
      assert.equal(p.edit('src/a.js'), '', String(rules))
    } finally {
      p.done()
    }
  }
  const p = project()
  try {
    for (const input of ['', 'x', 'null', '{}', '{"tool_input":{"file_path":7}}', '{"tool_input":null}']) assert.equal(p.raw(input), '', input)
  } finally {
    p.done()
  }
})

test('hooks.json: hook này gắn đúng sự kiện và chỉ chạy sau lệnh ghi file', () => {
  const { hooks } = JSON.parse(readFileSync(join(ROOT, 'hooks', 'hooks.json'), 'utf8'))
  const [group] = hooks.PostToolUse
  assert.equal(group.matcher, 'Write|Edit')
  assert.match(group.hooks[0].command, /edit-feedback\.mjs/)
})

test('đứng ở thư mục con của kho git: vẫn tìm ra rules.json và báo đường dẫn tính từ gốc', () => {
  const p = project()
  try {
    p.put('.git/HEAD', 'x')
    p.put('src/a.js', 'points_ledger\n')
    const env = { ...process.env, CLAUDE_PLUGIN_ROOT: ROOT, CLAUDE_PLUGIN_DATA: join(p.base, 'data') }
    delete env.NODE_TEST_CONTEXT
    const input = JSON.stringify({ session_id: 's1', tool_input: { file_path: join(p.dir, 'src/a.js') } })
    const r = spawnSync(process.execPath, [HOOK], { cwd: join(p.dir, 'src'), input, encoding: 'utf8', env })
    assert.equal(r.status, 0)
    assert.match(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, /src\/a\.js:1/)
  } finally {
    p.done()
  }
})
