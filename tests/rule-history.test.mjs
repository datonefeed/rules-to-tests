import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { ruleHistory } from '../scripts/rule-history.mjs'

const CLI = fileURLToPath(new URL('../scripts/rule-history.mjs', import.meta.url))
const RULE = {
  id: 'ARCH-01',
  title: 'chỉ ledger.js được ghi',
  why: 'hai nơi cùng ghi thì số lệch - 2026-03-18',
  files: ['src/**/*.js'],
  exclude: ['src/ledger.js'],
  forbid: [{ pattern: 'points_ledger' }],
}
const BAD = "db.table('points_ledger').insert(row)\n"
/* Đủ dài để git nhận ra một lần đổi tên có sửa nhẹ. */
const BODY = Array.from({ length: 30 }, (_, i) => `export const v${i} = ${i}\n`).join('')

function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'rule-history-'))
  const git = (...a) =>
    execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  git('init', '-q', '-b', 'main')
  const put = (file, text) => {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), text)
  }
  const commit = (subject) => {
    git('add', '-A')
    git('commit', '-q', '-m', subject)
  }
  return { dir, git, put, commit, done: () => rmSync(dir, { recursive: true, force: true }) }
}

test('đếm đúng số lần bị phá: thêm mới, sửa rồi phá lại, bỏ qua đổi tên và file được miễn', () => {
  const r = makeRepo()
  try {
    r.put('src/ledger.js', BAD)
    r.put('src/a.js', BODY)
    r.commit('khởi đầu')
    r.put('src/a.js', BODY + BAD)
    r.commit('phá lần 1')
    r.put('src/a.js', BODY + BAD + '// ghi chú\n')
    r.commit('sửa file đang vi phạm, không thêm vi phạm')
    renameSync(join(r.dir, 'src/a.js'), join(r.dir, 'src/b.js'))
    r.commit('đổi tên')
    r.put('src/b.js', BODY)
    r.commit('sửa đúng luật')
    r.put('src/tên có dấu.js', BAD)
    r.put('docs/a.md', BAD)
    r.commit('phá lần 2')

    const out = ruleHistory([RULE], r.dir)
    assert.equal(out.commits, 6)
    assert.deepEqual(out.results[0].breaks.map((b) => b.subject), ['phá lần 1', 'phá lần 2'])
    assert.deepEqual(out.results[0].breaks[0].places, [{ file: 'src/a.js', line: 31, match: 'points_ledger' }])
    assert.equal(out.results[0].breaks[1].places[0].file, 'src/tên có dấu.js')
    assert.equal(out.results[0].now, 1)
  } finally {
    r.done()
  }
})

test('nhánh gộp vào không bị đếm hai lần', () => {
  const r = makeRepo()
  try {
    r.put('src/a.js', BODY)
    r.commit('khởi đầu')
    r.git('switch', '-q', '-c', 'x')
    r.put('src/b.js', BAD)
    r.commit('phá trên nhánh')
    r.git('switch', '-q', 'main')
    r.put('src/c.js', BODY)
    r.commit('việc khác')
    r.git('merge', '-q', '--no-ff', '-m', 'gộp', 'x')
    assert.deepEqual(ruleHistory([RULE], r.dir).results[0].breaks.map((b) => b.subject), ['phá trên nhánh'])
  } finally {
    r.done()
  }
})

test('thư mục con của kho: đường dẫn tính từ nơi đặt rules.json', () => {
  const r = makeRepo()
  try {
    r.put('app/src/a.js', BAD)
    r.put('src/ngoai.js', BAD)
    r.commit('phá')
    const { breaks } = ruleHistory([RULE], join(r.dir, 'app')).results[0]
    assert.deepEqual(breaks.map((b) => b.places.map((p) => p.file)), [['src/a.js']])
  } finally {
    r.done()
  }
})

test('bản sao nông: commit ranh giới không bị tính là một lần phá, và có NÓI RA', () => {
  const r = makeRepo()
  const copy = mkdtempSync(join(tmpdir(), 'rule-history-shallow-'))
  try {
    r.put('src/a.js', BAD)
    r.commit('phá từ xưa')
    r.put('src/b.js', BODY)
    r.commit('việc khác 1')
    r.put('src/c.js', BODY)
    r.commit('việc khác 2')
    execFileSync('git', ['clone', '-q', '--depth', '2', pathToFileURL(r.dir).href, join(copy, 'c')], { stdio: 'ignore' })
    const out = ruleHistory([RULE], join(copy, 'c'))
    assert.deepEqual([out.shallow, out.results[0].breaks.length, out.results[0].now], [true, 0, 1])
  } finally {
    r.done()
    rmSync(copy, { recursive: true, force: true })
  }
})

test('dòng lệnh: luật chưa có, phạm vi trượt hết, và mọi cách gõ sai đều không ra con số giả', () => {
  const r = makeRepo()
  const run = (cwd, ...args) => {
    const p = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8' })
    return { code: p.status, out: p.stdout + p.stderr }
  }
  const empty = mkdtempSync(join(tmpdir(), 'khong-git-'))
  try {
    for (const i of [1, 2, 3]) {
      r.put(`src/${i}.js`, BAD)
      r.commit(`phá ${i}`)
    }
    const found = run(r.dir, '--files', 'src/**/*.js', '--forbid', 'points_ledger')
    assert.equal(found.code, 0)
    assert.match(found.out, /3 lần - đủ ngưỡng ba, NẾU/)
    assert.match(run(r.dir, '--files', 'lib/**', '--forbid', 'points_ledger').out, /KHÔNG ĐẾM ĐƯỢC/)
    assert.match(run(r.dir, '--files', 'src/**', '--forbid', 'points_ledger', '--max', '2').out, /chỉ đọc 2 commit/)
    for (const bad of [
      ['--forbid', 'x'],
      ['--files', 'src/**'],
      ['--files', 'src/**', '--forbid', '('],
      ['--files', 'src/**', '--forbid', 'x', '--max', 'nhiều'],
      ['--files', 'src/**', '--forbid', 'x', '--fag', 'i'],
      ['--only', 'ARCH-01'],
    ]) assert.equal(run(r.dir, ...bad).code, 2, bad.join(' '))
    assert.equal(run(empty, '--files', 'src/**', '--forbid', 'x').code, 2, 'không phải kho git')
  } finally {
    r.done()
    rmSync(empty, { recursive: true, force: true })
  }
})
