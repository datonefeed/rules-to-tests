/**
 * Bộ kiểm phần ĐÓNG GÓI của một plugin-skill: manifest, frontmatter, lệnh chèn, agent, hook,
 * bản portable, liên kết, và bảng tính năng.
 *
 * File này giống hệt nhau ở cả ba repo của bộ. Sửa thì chép sang cả ba VÀ bump `SUITE_VERSION`
 * rồi khai lại `suiteSha` trong `tests/skill-meta.test.mjs` của từng repo.
 *
 * Phép kiểm `suiteSha` bắt được chuyện **sửa một bản mà quên khai lại**. Nó KHÔNG bắt được chuyện
 * ba repo lệch nhau - ba repo nằm rời, không có vùng quét chung. Giới hạn đó được ghi ra chứ
 * không giả vờ đã canh.
 *
 * Nhiều phép kiểm ở đây sinh ra từ một vòng duyệt độc lập đã CHỨNG MINH bản cũ mù: nó kiểm
 * `tools` bằng danh sách đen 4 tên (thêm `Task` là lọt), và kiểm hook bằng cách dò chuỗi
 * `process.exit(2)` (viết `process.exit(1+1)` hay thêm `fetch(...)` là lọt). Mỗi chỗ như vậy có
 * một chú thích nói rõ nó đã mù thế nào.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve, relative, basename } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const SUITE_VERSION = '20'

/**
 * Đang chạy ở nơi SẮP GẮN THẺ (hoặc ĐÃ gắn) không: `main`, một commit có thẻ, hoặc khi đặt
 * `RELEASE_CHECK`. Trên CI đọc biến của GitHub Actions (PR chạy trên `refs/pull/…` - nhánh phát triển;
 * CI chạy cả khi đẩy thẻ `v*`); trên máy đọc nhánh hiện tại VÀ thẻ trỏ vào HEAD - bản đầu chỉ đọc tên
 * nhánh, nên gắn thẻ lên một commit ở nhánh `release/…` mà CHANGELOG còn `[Unreleased]` vẫn xanh (người
 * kiểm độc lập chỉ ra). Không xác định được thì trả `true` - phép kiểm phát hành chặt là mặc định an toàn.
 */
export function releaseTarget(root, env = process.env) {
  if (env.RELEASE_CHECK) return true
  if (env.GITHUB_REF) return env.GITHUB_REF === 'refs/heads/main' || env.GITHUB_REF.startsWith('refs/tags/')
  const git = (...args) =>
    execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  try {
    const branch = git('rev-parse', '--abbrev-ref', 'HEAD')
    return branch === 'main' || branch === 'HEAD' || git('tag', '--points-at', 'HEAD') !== ''
  } catch {
    return true
  }
}

/** TÁM file GIỐNG HỆT NHAU ở cả ba repo của bộ. Xem AGENTS.md mục "Một chỗ chưa canh được". */
export const SHARED_FILES = [
  'tests/lib/skill-suite.mjs',
  'tests/lib/feature-usage.mjs',
  'tests/trio-hint.test.mjs',
  'docs/interop.md',
  'docs/roadmap.md',
  'scripts/trio-hint.mjs',
  'scripts/read-doc.mjs',
  'docs/decisions/0001-dong-bo-file-dung-chung.md',
]

/* ---------------------------------------------------------------- dùng chung */

export const read = (p) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n')

const SKIP_DIRS = ['node_modules', '.git', 'results']

/** Mọi khoá frontmatter Claude Code công nhận cho SKILL.md (tài liệu skills.md). */
export const SKILL_KEYS = new Set([
  'name', 'description', 'allowed-tools', 'disable-model-invocation', 'context', 'agent',
  'hooks', 'effort', 'paths', 'argument-hint', 'arguments', 'model', 'license',
  'compatibility', 'metadata', 'when_to_use', 'user-invocable', 'shell',
])

/** Khoá hợp lệ khi tải lên claude.ai / Skills API. Thừa một khoá là HỎNG HẲN lượt tải. */
export const PORTABLE_KEYS = new Set([
  'name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools',
])

/** Khoá agent mà plugin dùng được (components.md). */
export const AGENT_KEYS = new Set([
  'name', 'description', 'model', 'effort', 'maxTurns', 'autoCompactWindow', 'tools',
  'disallowedTools', 'skills', 'memory', 'background', 'omitClaudeMd', 'isolation', 'color',
  'experimental',
])

/** Vai soát chỉ được có đúng ba công cụ này. DANH SÁCH TRẮNG, không phải danh sách đen. */
export const READ_ONLY_TOOLS = new Set(['Read', 'Grep', 'Glob'])

export function markdownFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.includes(entry.name)) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) markdownFiles(full, out)
    else if (entry.name.endsWith('.md')) out.push(full)
  }
  return out
}

export function stripCodeBlocks(text) {
  return text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
}

const isPlaceholder = (target) => /[<>$]/.test(target)

export function parseFrontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/)
  if (!m) return null
  const fields = {}
  const keys = []
  let key = null
  for (const line of m[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
    if (kv) {
      key = kv[1]
      keys.push(key)
      fields[key] = kv[2]
    } else if (key && /^\s+/.test(line)) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim()
    }
  }
  return { keys, fields }
}

const lineCount = (text) => text.trimEnd().split('\n').length

/** Mọi đường dẫn tương đối dưới một thư mục, đã sắp xếp - để so trước/sau một lượt chạy hook. */
function listAll(dir, base = dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name)
    if (e.isDirectory()) listAll(full, base, out)
    else out.push(relative(base, full).replace(/\\/g, '/'))
  }
  return out.sort()
}

/** Tách `allowed-tools` thành từng quy tắc, tôn trọng ngoặc (tài liệu cho phép cách nhau bằng dấu cách). */
export function parseAllowedTools(value) {
  const out = []
  let depth = 0
  let cur = ''
  for (const ch of String(value ?? '')) {
    if (ch === '(') depth += 1
    if (ch === ')') depth = Math.max(0, depth - 1)
    if (depth === 0 && (ch === ' ' || ch === ',')) {
      if (cur.trim()) out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/**
 * Tài liệu `.md` không mang dấu vết của một lần thay chuỗi hỏng.
 *
 * VÌ SAO (v0.3.0, hội đồng soát m1, V2): đồng bộ một file dùng chung bằng `String.replace` với nội
 * dung chứa `` $` `` đã chèn 7909 ký tự ĐẦU FILE vào giữa bảng khoá của `docs/interop.md` - 180 dòng
 * lặp, một dòng bảng gãy, một luật biến mất. Cả ba bộ kiểm vẫn xanh vì mã băm được khai lại theo
 * bản hỏng. `$'` chèn phần SAU, `$&` chèn lại chỗ khớp. Hai phép đo dưới bắt đúng dấu vết đó và
 * không báo nhầm trên mọi `.md` của ba repo lúc viết (157 file):
 *   - 120 ký tự đầu (hoặc cuối) file xuất hiện lần thứ hai;
 *   - một dòng bảng ngoài khối code có số ô khác hàng tiêu đề, hoặc không đóng bằng `|`.
 */
export function markdownIntegrity(text) {
  const problems = []
  const t = text.replaceAll('\r\n', '\n')
  if (t.length >= 240) {
    const head = t.slice(0, 120)
    const again = t.indexOf(head, 1)
    if (again !== -1) problems.push(`120 ký tự đầu file lặp lại ở ký tự ${again}`)
    const tail = t.slice(-120)
    const before = t.lastIndexOf(tail, t.length - 121)
    if (before !== -1) problems.push(`120 ký tự cuối file đã có ở ký tự ${before}`)
  }
  const cells = (l) => l.trim().replace(/\\\|/g, '').replace(/`[^`]*`/g, 'x').split('|').length
  let fence = false
  let want = 0
  t.split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence
      want = 0
      return
    }
    if (fence) return
    if (!/^\s*\|/.test(line)) {
      want = 0
      return
    }
    if (!/\|\s*$/.test(line)) problems.push(`dòng ${i + 1}: dòng bảng không đóng bằng |`)
    if (!want) {
      want = cells(line)
      return
    }
    if (cells(line) !== want) problems.push(`dòng ${i + 1}: ${cells(line) - 1} ô, hàng tiêu đề có ${want - 1}`)
  })
  return problems
}

/** Đối số đầu tiên của một lời gọi, cắt theo dấu phẩy ở ĐỘ SÂU 0 (không cắt giữa `dirname(store)`). */
function firstArg(text, from) {
  let depth = 0
  let out = ''
  for (let k = from; k < text.length; k += 1) {
    const ch = text[k]
    if (ch === '(') depth += 1
    else if (ch === ')') {
      if (depth === 0) break
      depth -= 1
    } else if (ch === ',' && depth === 0) break
    out += ch
  }
  return out.trim()
}

/**
 * Kiểm mã nguồn của CHÍNH file hook.
 *
 * Mô-đun mà hook `import` vào được kiểm riêng, nhẹ hơn (xem `checkHookDependency`): một script
 * vừa là thư viện vừa là CLI thì nó CÓ quyền `process.exit(2)` ở đường CLI, và dò mã nguồn không
 * phân biệt được hai đường đó. Thứ phân biệt được là **chạy thật** - xem bài kiểm "hook chạy thật
 * với đầu vào xấu".
 */
export function checkHookSource(label, src) {
  /* (a) KHÔNG CHẶN: mọi process.exit phải là hằng 0 viết thẳng.
     Bản cũ chỉ dò chuỗi "process.exit(2)", nên process.exit(1+1), process.exit(c) và
     process.exitCode = 2 đều lọt. */
  for (const m of src.matchAll(/process\.exit\(([^)]*)\)/g)) {
    assert.equal(
      m[1].trim(),
      '0',
      `${label}: process.exit(${m[1].trim()}) - hook chỉ được thoát 0, kể cả ở nhánh lỗi. ` +
        'Mã khác 0 CHẶN được ở các sự kiện chặn được.'
    )
  }
  assert.ok(!/process\.exitCode/.test(src), `${label}: process.exitCode cũng đặt được mã thoát`)

  checkHookDependency(label, src)

  /* (c) KHÔNG GHI VÀO DỰ ÁN CỦA NGƯỜI DÙNG.
     Bản cũ chỉ từ chối lệnh ghi CÙNG DÒNG có chữ `cwd`, nên gán biến ở dòng trên là lọt, và một
     đường dẫn tương đối trần (`writeFileSync('LEAK.json', …)`) cũng lọt - mà đường dẫn tương đối
     ghi thẳng vào thư mục làm việc.
     Luật nay hẹp và kiểm được: đối số thứ nhất phải là `store` (hoặc một hàm bọc quanh nó), và
     `store` phải được tính từ thư mục dữ liệu của plugin hoặc thư mục tạm. */
  const WRITE = /\b(writeFileSync|appendFileSync|rmSync|unlinkSync|renameSync|cpSync|mkdirSync)\s*\(/g
  const ALLOWED_TARGET = /^(store|dirname\(store\)|dataDir\(\))$/
  const lines = src.split('\n')
  const declaresStore = lines.some(
    (l) =>
      /\b(const|let)\s+store\s*=/.test(l) &&
      /(CLAUDE_PLUGIN_DATA|tmpdir\(\)|dataDir\(\))/.test(l)
  )
  const declaresDataDir = /function dataDir\(/.test(src)
  lines.forEach((line, i) => {
    for (const m of line.matchAll(WRITE)) {
      const arg = firstArg(line, m.index + m[0].length)
      assert.match(
        arg,
        ALLOWED_TARGET,
        `${label}:${i + 1}: ${m[1]}(${arg}…) - hook chỉ được ghi vào \`store\` hoặc thư mục của ` +
          'nó. Ghi vào dự án của người dùng là thứ README của gói hứa là không bao giờ xảy ra.'
      )
      assert.ok(
        declaresStore || declaresDataDir,
        `${label}: có lệnh ghi mà không chỗ nào tính đường dẫn từ thư mục dữ liệu của plugin`
      )
    }
  })
}

/**
 * Kiểm một mô-đun mà hook nạp vào. Nhẹ hơn: chỉ cấm mạng và tiến trình con.
 *
 * Không cấm `process.exit` khác 0 ở đây, vì mô-đun đó thường vừa là thư viện vừa là CLI. Phần
 * "hook không bao giờ thoát khác 0" được chứng minh bằng CHẠY THẬT, không bằng dò chữ.
 */
export function checkHookDependency(label, src) {
  for (const bad of [
    'fetch(', "'node:http", "'node:https", "'node:net", "'node:dgram", "'node:dns",
    "'node:child_process", 'XMLHttpRequest', 'WebSocket',
  ]) {
    assert.ok(!src.includes(bad), `${label}: đường chạy của hook không được dùng ${bad}`)
  }
  assert.ok(
    !/globalThis\s*\[/.test(src),
    `${label}: tra cứu động trên globalThis làm mọi phép dò tên trở nên vô nghĩa`
  )
  assert.ok(!/import\(\s*[^)]*\+/.test(src), `${label}: đường dẫn import ghép chuỗi - cũng vậy`)
}

/** Lệnh chèn trong thân skill. */
export function injectedCommands(text) {
  const out = []
  const re = /(^|\s)!`([^`]+)`/g
  let m
  while ((m = re.exec(text)) !== null) out.push(m[2].trim())
  return out
}

/* -------------------------------------------------------------------- bộ kiểm */

export function registerSkillMetaTests(cfg) {
  const { root, pluginName, marketplace, skills, agents, scripts, readOnlyAgents } = cfg
  const at = (...p) => join(root, ...p)

  /* ------------------------------------------- năm file chép tay, một phép canh (v0.3.0)
   *
   * Tới v0.3.0 bộ này có NĂM file giống hệt nhau ở ba repo, và đúng MỘT file có mã băm canh:
   * `skill-suite.mjs`. Một người duyệt độc lập sửa từng file còn lại rồi chạy - xanh hết.
   * Tệ hơn: AGENTS.md khai rằng `feature-usage.mjs` cũng được `suiteSha` canh. Không hề.
   *
   * Phép kiểm này băm CẢ SÁU. Nó vẫn KHÔNG bắt được "sửa ở một repo rồi quên chép sang hai repo
   * kia" - ba repo nằm rời nhau, không có vùng quét chung. Đó là giới hạn thật, và AGENTS.md
   * phải nói đúng như vậy.
   */
  test('mọi file chép tay giữa ba repo đều được khai mã băm', () => {
    const declared = cfg.sharedSha ?? {}
    const actual = {}
    for (const rel of SHARED_FILES) {
      actual[rel] = createHash('sha256').update(readFileSync(at(...rel.split('/')))).digest('hex').slice(0, 16)
    }
    assert.deepEqual(
      actual,
      declared,
      'file dùng chung đã đổi mà chưa khai lại sharedSha trong tests/skill-meta.test.mjs.\n' +
        '  Sửa file dùng chung thì phải CHÉP SANG CẢ BA REPO rồi khai lại ở từng repo.\n' +
        '  Giá trị hiện tại:\n' +
        Object.entries(actual)
          .map(([k, v]) => `    '${k}': '${v}',`)
          .join('\n')
    )
  })

  /* ------------------------------------------- danh sách scripts phải phủ hết (v0.3.0)
   *
   * `scripts:` là danh sách chép tay. Thêm một script mới mà quên khai = nó không được phép
   * kiểm nào chạm tới, im lặng. Người duyệt thêm `scripts/vo-canh.mjs` có `process.exit(7)`
   * và không có `--exit-zero` - cả bộ vẫn xanh.
   */
  test('danh sách scripts phủ HẾT thư mục scripts/', () => {
    let onDisk = []
    try {
      onDisk = readdirSync(at('scripts')).filter((f) => f.endsWith('.mjs')).sort()
    } catch {
      onDisk = []
    }
    /* `scriptsNotChecked` là CỬA THOÁT. Cửa thoát không ai canh thì sớm muộn thành chỗ gỡ
       bất kỳ script nào khỏi phép kiểm mà không ai biết - một người duyệt chuyển `check-parity.mjs`
       sang danh sách này và cả bộ vẫn xanh. Chuẩn của chính gói (`rules.json` khoá `allow`,
       `references/allow-list.md`) đòi "lý do - ngày"; cửa thoát của bộ kiểm phải theo cùng chuẩn. */
    const skipped = cfg.scriptsNotChecked ?? {}
    assert.ok(
      !Array.isArray(skipped) && typeof skipped === 'object',
      'scriptsNotChecked phải là đối tượng { "tên.mjs": "lý do - YYYY-MM-DD" }, không phải mảng'
    )
    for (const [name, reason] of Object.entries(skipped)) {
      assert.ok(
        typeof reason === 'string' && reason.trim().length >= 10,
        `scriptsNotChecked["${name}"] phải ghi LÝ DO, không để trống`
      )
      assert.match(
        reason,
        /\d{4}-\d{2}-\d{2}/,
        `scriptsNotChecked["${name}"] phải kèm NGÀY (YYYY-MM-DD) - ngoại lệ không có ngày thì không ai rà lại`
      )
    }
    const declared = [...(cfg.scripts ?? []), ...Object.keys(skipped)].sort()
    assert.deepEqual(
      onDisk,
      declared,
      'thư mục scripts/ và danh sách khai trong tests/skill-meta.test.mjs lệch nhau.\n' +
        '  Script không khai = không phép kiểm nào chạm tới nó.\n' +
        '  Script cố ý không kiểm thì khai vào scriptsNotChecked kèm lý do ở chú thích.'
    )
  })


  /* ------------------------------------------------- một số version, bốn nơi khai (v0.3.0)
   *
   * Bản 0.2.0 khai số version ở BỐN chỗ chép tay: plugin.json, package.json, frontmatter của bản
   * portable, và tiêu đề mục đầu trong CHANGELOG. Không có gì canh chúng khớp nhau. Lệch một chỗ
   * thì người cài nhận một con số, trang phát hành ghi một con số khác, và không ai biết cái nào
   * đúng - đúng lớp lỗi "xanh giả" mà cả gói này viết ra để chống.
   */
  test('[Unreleased] chỉ được ở nhánh phát triển - main, thẻ, RELEASE_CHECK là nơi phát hành', () => {
    const cases = [
      [{ GITHUB_REF: 'refs/heads/main' }, true],
      [{ GITHUB_REF: 'refs/tags/v1.2.3' }, true],
      [{ GITHUB_REF: 'refs/pull/7/merge' }, false],
      [{ GITHUB_REF: 'refs/heads/release/v1.2.3' }, false],
      [{ GITHUB_REF: 'refs/heads/feature', RELEASE_CHECK: '1' }, true],
    ]
    for (const [env, want] of cases) assert.equal(releaseTarget(root, env), want, JSON.stringify(env))
    assert.equal(releaseTarget(join(tmpdir(), 'khong-co-kho-git-o-day'), {}), true, 'không xác định được thì phải chặt')
    /* Trên máy: nhánh phát triển thì được; gắn thẻ lên chính commit đó thì thành nơi phát hành. */
    const repo = mkdtempSync(join(tmpdir(), 'release-target-'))
    const git = (...a) => execFileSync('git', ['-C', repo, ...a], { stdio: 'ignore' })
    git('init', '-q', '-b', 'release/v9.9.9')
    git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '--allow-empty', '-m', 'x')
    assert.equal(releaseTarget(repo, {}), false, 'nhánh phát triển, chưa thẻ')
    git('tag', 'v9.9.9')
    assert.equal(releaseTarget(repo, {}), true, 'HEAD đã có thẻ - [Unreleased] ở đây là thẻ sai')
  })

  test('một số version, khai ở đâu cũng phải khớp', () => {
    const semver = /^\d+\.\d+\.\d+$/

    const plugin = JSON.parse(readFileSync(at('.claude-plugin', 'plugin.json'), 'utf8')).version
    const pkg = JSON.parse(readFileSync(at('package.json'), 'utf8')).version

    const portable = readFileSync(at('portable', cfg.pluginName, 'SKILL.md'), 'utf8')
    const portableVersion = portable.match(/package-version:\s*"?([^"\n]+)"?/)?.[1]?.trim()

    const changelog = readFileSync(at('CHANGELOG.md'), 'utf8')
    const headings = [...changelog.matchAll(/^##\s*\[([^\]]+)\]/gm)].map((m) => m[1].trim())
    const firstHeading = headings[0]

    assert.match(plugin, semver, 'plugin.json: version phải là x.y.z')
    /* `[Unreleased]` ở đầu CHANGELOG: được trên nhánh phát triển (ghi thay đổi ngay lúc làm, khỏi nhớ
       lại lúc phát hành), KHÔNG được ở nơi sắp gắn thẻ - `main`, thẻ, hoặc khi đặt RELEASE_CHECK. Không
       biết đang ở đâu (không có git, HEAD rời) thì coi là nơi phát hành: thà đỏ oan. Khi được phép,
       số bản so ở mục thứ hai - bản đã phát hành mà plugin.json còn khai. */
    const unreleased = firstHeading === 'Unreleased'
    if (unreleased) {
      assert.ok(
        !releaseTarget(root),
        'mục đầu CHANGELOG còn là [Unreleased] trên main / thẻ / RELEASE_CHECK - chốt số bản rồi mới gắn thẻ'
      )
    }

    const where = {
      '.claude-plugin/plugin.json': plugin,
      'package.json': pkg,
      [`portable/${cfg.pluginName}/SKILL.md`]: portableVersion,
      [unreleased ? 'CHANGELOG.md (mục sau [Unreleased])' : 'CHANGELOG.md (mục đầu)']: unreleased ? headings[1] : firstHeading,
    }
    const distinct = [...new Set(Object.values(where))]
    assert.equal(
      distinct.length,
      1,
      'số version lệch nhau giữa các nơi khai:\n' +
        Object.entries(where)
          .map(([k, v]) => `  ${k}: ${v ?? '(không đọc được)'}`)
          .join('\n') +
        '\n  Thẻ dự kiến sẽ là: v' + plugin
    )
  })


  /* ----------------------------------------------- bản thân bộ kiểm dùng chung */

  test('bộ kiểm dùng chung khớp với bản được khai trong repo này', () => {
    assert.equal(cfg.suiteVersion, SUITE_VERSION, 'sửa skill-suite.mjs thì bump SUITE_VERSION và khai lại ở cả ba repo')
    const self = readFileSync(fileURLToPath(new URL('skill-suite.mjs', import.meta.url)))
    const sha = createHash('sha256').update(self).digest('hex').slice(0, 16)
    assert.equal(
      sha,
      cfg.suiteSha,
      'skill-suite.mjs đã đổi mà suiteSha trong tests/skill-meta.test.mjs chưa khai lại.\n' +
        `  sha hiện tại: ${sha}\n` +
        '  Sửa file dùng chung thì phải chép sang cả ba repo của bộ - phép kiểm này chỉ bắt được\n' +
        '  chuyện quên khai lại, KHÔNG bắt được chuyện ba repo lệch nhau (xem AGENTS.md).'
    )
  })

  /* ------------------------------------------------------------ manifest plugin */

  test('plugin.json hợp lệ và khớp tên thư mục', () => {
    const p = JSON.parse(read(at('.claude-plugin', 'plugin.json')))
    assert.equal(p.name, pluginName, 'name phải trùng tên thư mục repo')
    assert.match(p.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, 'name phải kebab-case')
    assert.match(p.version, /^\d+\.\d+\.\d+$/, 'version phải dạng x.y.z')
    assert.ok(p.description?.length > 40, 'description phải nói đủ plugin làm gì')
    assert.ok(
      typeof p.author === 'object' && p.author !== null && typeof p.author.name === 'string',
      'author phải là ĐỐI TƯỢNG có name - dạng chuỗi không có trong tài liệu'
    )
    assert.ok(p.author.name.trim().length > 0, 'author.name rỗng thì claude plugin validate đỏ')
    assert.ok(Array.isArray(p.keywords) && p.keywords.length >= 3, 'cần ít nhất 3 từ khoá')
    assert.ok(existsSync(at(p.icon)), `icon trỏ vào file không có: ${p.icon}`)
  })

  test('chỗ còn để TRỐNG phải được khai ra, không được im', () => {
    /*
     * Bản cũ khẳng định `author.name.trim().length > 0` như thể đã canh - mà `"TBD"` thì qua.
     * Một phép kiểm đọc như lời hứa nhưng chỉ chặn chuỗi rỗng thì tệ hơn không có: nó làm người
     * đọc tin rằng chỗ đó đã xong.
     */
    const p = JSON.parse(read(at('.claude-plugin', 'plugin.json')))
    const m = JSON.parse(read(at('.claude-plugin', 'marketplace.json')))
    const changelog = read(at('CHANGELOG.md'))
    const placeholders = []
    if (p.author.name === 'TBD') placeholders.push('plugin.json author.name')
    if (m.owner?.name === 'TBD') placeholders.push('marketplace.json owner.name')
    if (/TBD|chưa chọn/i.test(read(at('LICENSE')))) placeholders.push('LICENSE')
    if (placeholders.length === 0) return
    assert.match(
      changelog,
      /Biết nhưng chưa làm/,
      'repo còn chỗ để trống (' + placeholders.join(', ') + ') nhưng CHANGELOG không có mục "Biết nhưng chưa làm"'
    )
    for (const what of placeholders) {
      const key = what.includes('LICENSE') ? 'LICENSE' : what.includes('owner') ? 'owner.name' : 'author.name'
      assert.ok(
        changelog.includes(key),
        `${what} đang là chỗ trống mà CHANGELOG không nhắc "${key}" - chỗ trống phải được khai ra`
      )
    }
  })

  test('manifest không có khoá lạ', () => {
    /*
     * Khoá lạ ở cấp cao nhất bị Claude Code **loại bỏ im lặng** - gõ sai tên một khoá thì tính
     * năng đó không bao giờ bật, và không có gì báo. `claude plugin validate --strict` bắt được
     * chuyện này, nhưng CI của repo không chắc có lệnh `claude`, nên bộ kiểm phải tự canh.
     */
    const PLUGIN_KEYS = new Set([
      '$schema', 'name', 'displayName', 'version', 'description', 'author', 'homepage',
      'repository', 'license', 'keywords', 'metadata', 'icon', 'documentationUrl', 'supportUrl',
      'privacyPolicyUrl', 'termsOfServiceUrl', 'defaultEnabled', 'engines', 'dependencies',
      'network', 'userConfig', 'types', 'channels', 'skills', 'commands', 'agents', 'hooks',
      'mcpServers', 'lspServers', 'outputStyles', 'workflows', 'experimental',
    ])
    const MARKET_KEYS = new Set(['$schema', 'name', 'description', 'owner', 'plugins', 'metadata'])
    /* Đối chiếu code.claude.com/docs/en/plugins/marketplace-reference.md, mục "Plugin entries"
       (bắt buộc: name, source) và mục "Display fields". Thiếu khoá có thật ở đây thì bài kiểm
       ĐỎ OAN - đúng lớp lỗi mà chính nó được viết ra để chống. */
    const ENTRY_KEYS = new Set([
      // bắt buộc
      'name', 'source',
      // bảng "Plugin entries"
      'description', 'version', 'category', 'tags', 'strict', 'relevance', 'dependencies',
      'engines', 'defaultEnabled', 'displayName', 'metadata', 'headers', 'headersHelper',
      // "Display fields" - đặt được ở cả entry lẫn plugin.json
      'author', 'homepage', 'repository', 'license', 'keywords',
    ])

    const p = JSON.parse(read(at('.claude-plugin', 'plugin.json')))
    for (const k of Object.keys(p)) {
      assert.ok(PLUGIN_KEYS.has(k), `plugin.json: khoá "${k}" không có trong tài liệu - sẽ bị loại bỏ im lặng`)
    }
    const m = JSON.parse(read(at('.claude-plugin', 'marketplace.json')))
    for (const k of Object.keys(m)) {
      assert.ok(MARKET_KEYS.has(k), `marketplace.json: khoá "${k}" không có trong tài liệu`)
    }
    for (const entry of m.plugins) {
      for (const k of Object.keys(entry)) {
        assert.ok(ENTRY_KEYS.has(k), `marketplace.json plugins[]: khoá "${k}" không có trong tài liệu`)
      }
    }
  })

  test('marketplace.json cài được plugin trong chính repo này', () => {
    const m = JSON.parse(read(at('.claude-plugin', 'marketplace.json')))
    assert.equal(m.name, marketplace)
    assert.ok(m.owner?.name?.trim(), 'owner.name rỗng thì validate đỏ')
    assert.equal(m.plugins.length, 1)
    assert.equal(m.plugins[0].name, pluginName, 'tên entry phải trùng tên trong plugin.json')
    assert.equal(m.plugins[0].source, './', 'plugin ở gốc marketplace thì source là "./"')
  })

  test('README nói đúng mã cài, và có dòng cài một bước', () => {
    const readme = read(at('README.md'))
    assert.ok(readme.includes(`${pluginName}@${marketplace}`), `README phải có mã cài ${pluginName}@${marketplace}`)
    assert.ok(
      readme.includes(`/plugin install ${pluginName} --marketplace`),
      'thiếu dòng cài một bước mà trình kiểm của plugin directory đòi'
    )
  })

  /* -------------------------------------------------- đường cho người đóng góp */

  /*
   * Issue form và việc nháp chỉ dùng nhãn có trong docs/labels.md: nhãn gõ sai trong form thì GitHub lặng lẽ không
   * gắn gì, và bộ lọc "good first issue" không thấy issue đó - người mới không tìm ra việc.
   */
  test('issue form đủ trường, nhãn trong form và việc nháp đều có trong docs/labels.md, có CODEOWNERS', () => {
    const labelsDoc = read(at('docs', 'labels.md'))
    const known = new Set([...labelsDoc.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)].map((m) => m[1]))
    assert.ok(known.size >= 5, 'docs/labels.md phải liệt kê nhãn trong bảng')
    const dir = at('.github', 'ISSUE_TEMPLATE')
    const forms = readdirSync(dir).filter((f) => f.endsWith('.yml') && f !== 'config.yml')
    assert.ok(forms.length >= 2, 'cần ít nhất form báo lỗi và form đề xuất')
    assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith('.md')), [], 'mẫu .md cũ phải thay bằng issue form .yml')
    for (const f of forms) {
      const t = read(join(dir, f))
      // Khoá phải nằm ở ĐẦU dòng (cấp cao nhất): chữ "description:" lẫn trong body không được tính.
      for (const k of ['name', 'description', 'body']) assert.ok(new RegExp(`^${k}:`, 'm').test(t), `${f}: thiếu khoá ${k}: ở cấp cao nhất`)
      const m = t.match(/^labels:\s*\[([^\]]*)\]/m)
      assert.ok(m, `${f}: thiếu dòng labels: [...]`)
      for (const l of m[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean)) {
        assert.ok(known.has(l), `${f}: nhãn "${l}" không có trong docs/labels.md`)
      }
    }
    const drafts = read(at('docs', 'issues-draft.md'))
    // Mỗi việc đánh số (## n.) đủ bốn phần người mới cần: mức, file, tiêu chí xong, nhãn (ít nhất một).
    for (const sec of drafts.split(/(?=^## )/m).filter((s) => /^## \d+\./.test(s))) {
      const title = sec.split('\n')[0]
      for (const k of ['**Mức:**', '**File:**', '**Đạt khi:**']) assert.ok(sec.includes(k), `issues-draft "${title}": thiếu ${k}`)
      assert.match(sec, /^\*\*Nhãn:\*\*[^\n]*`[^`]+`/m, `issues-draft "${title}": dòng **Nhãn:** phải có ít nhất một nhãn`)
    }
    const tagged = [...drafts.matchAll(/^\*\*Nhãn:\*\*([^\n]*)/gm)]
    assert.ok(tagged.length >= 8, `docs/issues-draft.md: cần 8-10 việc có dòng **Nhãn:**, đang có ${tagged.length}`)
    for (const t of tagged) {
      for (const l of [...t[1].matchAll(/`([^`]+)`/g)].map((x) => x[1])) {
        assert.ok(known.has(l), `issues-draft: nhãn "${l}" không có trong docs/labels.md`)
      }
    }
    assert.ok(existsSync(at('.github', 'CODEOWNERS')), 'thiếu .github/CODEOWNERS')
  })

  /* ------------------------------------------------------- không link artifact */

  /*
   * Link artifact của claude.ai chỉ mở được với người cùng tổ chức được chia sẻ, nhưng ĐỌC được bởi
   * bất kỳ ai thấy repo công khai - và nó trỏ tới thiết kế thật của một người dùng thật. Không link nào
   * có id được nằm trong repo, kể cả ví dụ, benchmark, bài kiểm (bài kiểm dựng link lúc chạy). Mẫu bắt
   * mọi dạng `claude.ai/…/artifact(s)/<id>`; chữ trơn mô tả dạng link (không id) thì không bị bắt.
   * Duyệt cả file CHƯA commit: link lỡ dán vào một file nháp thì đỏ trước khi kịp commit.
   */
  test('không file nào trong repo chứa link artifact có id', () => {
    const re = /claude\.ai\/(?:[A-Za-z0-9-]+\/)*artifacts?\/[A-Za-z0-9][A-Za-z0-9_-]{7,}/
    const hits = []
    const walk = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name === '.git' || e.name === 'node_modules') continue
        const p = join(dir, e.name)
        if (e.isDirectory()) walk(p)
        else if (e.isFile() && re.test(readFileSync(p, 'latin1'))) hits.push(relative(root, p).replaceAll('\\', '/'))
      }
    }
    walk(root)
    assert.deepEqual(hits, [], `có link artifact có id trong: ${hits.join(', ')}`)
  })

  /* ---------------------------------------- gói tự áp luật một-nguồn-luật cho mình */

  test('repo có file luật thật và một con trỏ ngắn', () => {
    assert.ok(existsSync(at('AGENTS.md')), 'thiếu AGENTS.md - gói bán luật cho dự án khác thì phải có luật của chính nó')
    const pointer = read(at('CLAUDE.md'))
    const n = lineCount(pointer)
    assert.ok(n <= 10, `CLAUDE.md dài ${n} dòng - con trỏ phải ngắn, không chép nội dung`)
    assert.ok(pointer.includes('AGENTS.md'), 'CLAUDE.md không nói luật thật nằm ở đâu')
  })

  /* --------------------------------------------------------------- từng skill */

  test('mỗi skill có frontmatter hợp lệ, không có khoá lạ', () => {
    assert.ok(skills.length > 0, 'cấu hình bài kiểm phải liệt kê ít nhất một skill')
    for (const name of skills) {
      const file = at('skills', name, 'SKILL.md')
      assert.ok(existsSync(file), `thiếu skills/${name}/SKILL.md`)
      const fm = parseFrontmatter(read(file))
      assert.ok(fm, `${name}: phải có frontmatter ở ngay dòng 1`)
      assert.equal(fm.fields.name, name, `${name}: name phải trùng tên thư mục`)
      assert.match(fm.fields.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${name}: name phải kebab-case`)
      const d = fm.fields.description ?? ''
      assert.ok(d.length >= 120, `${name}: description quá ngắn để agent biết khi nào dùng`)
      assert.ok(d.length <= 1024, `${name}: description ${d.length} ký tự, trần của spec là 1024`)
      for (const k of fm.keys) {
        assert.ok(
          SKILL_KEYS.has(k),
          `${name}: khoá "${k}" không có trong tài liệu - Claude Code BỎ QUA IM LẶNG, ` +
            'nên một khoá viết sai tên trông y hệt một tính năng đang chạy'
        )
      }
      assert.ok(!fm.keys.includes('when-to-use'), `${name}: phải là when_to_use (gạch DƯỚI)`)
      const listing = d.length + (fm.fields.when_to_use ?? '').length
      assert.ok(listing <= 1536, `${name}: description + when_to_use = ${listing} ký tự, trần 1536`)
    }
  })

  test('đối số khai ra thì phải được DÙNG', () => {
    /*
     * Khai `argument-hint` / `arguments` mà thân skill không có `$0` / `$ARGUMENTS` nào là tệ hơn
     * không khai: trình gợi ý nói với người dùng rằng lệnh nhận tham số, họ gõ vào, và tham số đó
     * rơi vào hư không - không có gì báo.
     */
    for (const name of skills) {
      const text = read(at('skills', name, 'SKILL.md'))
      const fm = parseFrontmatter(text)
      const declares = fm.fields['argument-hint'] || fm.fields.arguments
      if (!declares) continue
      const body = text.split(/\n---\n/).slice(1).join('\n---\n')
      assert.match(
        body,
        /\$ARGUMENTS|\$\d|\$[a-z][\w]*/,
        `${name}: khai đối số mà thân skill không dùng $0 / $ARGUMENTS / $tên ở đâu cả`
      )
    }
  })

  test('skill GHI FILE thì không được tự kích hoạt', () => {
    const writers = cfg.writesFiles ?? []
    for (const name of writers) {
      assert.ok(skills.includes(name), `writesFiles nhắc tới skill không có: ${name}`)
      const fm = parseFrontmatter(read(at('skills', name, 'SKILL.md')))
      assert.equal(
        fm.fields['disable-model-invocation'],
        'true',
        `${name}: skill này ghi file nên phải có disable-model-invocation: true`
      )
    }
    for (const name of skills) {
      if (writers.includes(name)) continue
      for (const cmd of injectedCommands(read(at('skills', name, 'SKILL.md')))) {
        assert.ok(
          !/--out\b|--out-auto\b|>\s*\S/.test(cmd),
          `${name}: lệnh chèn GHI FILE nhưng skill không khai trong writesFiles - "${cmd}"`
        )
      }
    }
  })

  test('mỗi SKILL.md đủ ngắn để nạp mỗi phiên', () => {
    for (const name of skills) {
      const n = lineCount(read(at('skills', name, 'SKILL.md')))
      assert.ok(n <= 300, `skills/${name}: ${n} dòng, trần của gói là 300 (tài liệu khuyên 500)`)
    }
  })

  /* ------------------------------------------ lệnh chèn, allowed-tools, đường dẫn */

  test('mọi lệnh chèn trỏ đúng script, không phải lệnh ghép, và được allowed-tools phủ', () => {
    for (const name of skills) {
      const text = read(at('skills', name, 'SKILL.md'))
      const fm = parseFrontmatter(text)
      const rules = parseAllowedTools(fm.fields['allowed-tools'])
      for (const cmd of injectedCommands(text)) {
        assert.ok(
          !/(\|\||&&|;|\|)/.test(cmd),
          `${name}: lệnh chèn là lệnh GHÉP - "${cmd}". Quy tắc Bash(... *) không phủ lệnh ghép. ` +
            'Dùng cờ --exit-zero trong chính script thay cho "|| true".'
        )
        const ref = cmd.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/)
        assert.ok(ref, `${name}: lệnh chèn phải trỏ qua \${CLAUDE_PLUGIN_ROOT} - "${cmd}"`)
        assert.ok(existsSync(at(ref[1])), `${name}: lệnh chèn trỏ vào file không có - ${ref[1]}`)
        assert.ok(
          !cmd.includes('${CLAUDE_SKILL_DIR}/scripts'),
          `${name}: \${CLAUDE_SKILL_DIR} trỏ vào skills/${name}/, KHÔNG phải gốc plugin`
        )
        // Quy tắc phải khớp PHẦN ĐẦU của lệnh, không chỉ chứa chữ "Bash(node".
        const covered = rules.some((r) => {
          const m = r.match(/^Bash\((.*)\)$/s)
          if (!m) return false
          const prefix = m[1].replace(/\s*\*\s*$/, '').trim()
          return cmd.startsWith(prefix)
        })
        assert.ok(
          covered,
          `${name}: không quy tắc allowed-tools nào phủ lệnh chèn.\n  lệnh: ${cmd}\n  quy tắc: ${JSON.stringify(rules)}`
        )
      }
    }
  })

  /* ------------------------------------------ tài liệu của plugin đọc được khi chạy không tương tác
   *
   * Thư mục plugin luôn nằm ngoài thư mục làm việc, và đọc ngoài thư mục làm việc phải được duyệt.
   * Với `claude -p` không ai duyệt, nên mọi liên kết `references/…` trong skill bị từ chối đọc - một
   * người dùng thử độc lập gặp: skill `scan` chạy tiếp mà không có hướng dẫn của chính nó. Cách sửa
   * là `scripts/read-doc.mjs`, chạy bằng luật `Bash(node "${CLAUDE_PLUGIN_ROOT}/…")` - luật Bash là chỗ
   * DUY NHẤT tài liệu chính thức xác nhận biến được thay - và chỉ đọc trong thư mục tài liệu.
   */
  test('read-doc chỉ đọc trong thư mục tài liệu của plugin, không ra ngoài được', async () => {
    const { resolveDoc } = await import(pathToFileURL(at('scripts', 'read-doc.mjs')).href)
    for (const bad of ['../AGENTS.md', 'references/../AGENTS.md', 'AGENTS.md', 'scripts/read-doc.mjs',
      '/etc/passwd', 'C:/Windows/win.ini', '', 'references']) {
      assert.ok(resolveDoc(bad, root).error, `read-doc phải từ chối "${bad}"`)
    }
    const anyDoc = readdirSync(at('references')).find((f) => f.endsWith('.md'))
    assert.ok(resolveDoc(`references/${anyDoc}`, root).path, 'file tham khảo thật phải đọc được')
  })

  test('skill nào trỏ tới tài liệu thì phải có đường in tài liệu khi lệnh đọc bị từ chối', async () => {
    const { resolveDoc } = await import(pathToFileURL(at('scripts', 'read-doc.mjs')).href)
    const missing = []
    const unreadable = []
    for (const name of skills) {
      const text = read(at('skills', name, 'SKILL.md'))
      const links = [...text.matchAll(/\]\(\.\.\/\.\.\/([^)#\s]+)/g)].map((m) => m[1])
      if (links.length === 0) continue
      /* Tìm dòng LỆNH trong THÂN skill, không phải một chữ ở đâu cũng được: dòng `allowed-tools` trong
         frontmatter cũng chứa 'scripts/read-doc.mjs', nên bản đầu của bài kiểm này vẫn xanh khi gỡ cả
         mục hướng dẫn khỏi thân skill - lộ ra lúc làm sai thử. */
      const body = text.replace(/^---[\s\S]*?\n---/, '')
      if (!/^\s*node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/read-doc\.mjs"/m.test(body)) missing.push(`skills/${name}`)
      /* Liên kết trỏ vào chỗ read-doc không đọc được thì trong `claude -p` nó là liên kết chết. */
      for (const l of links) if (resolveDoc(l, root).error) unreadable.push(`skills/${name} -> ${l}`)
    }
    assert.deepEqual(missing, [], 'skill có liên kết tài liệu mà không chỉ cách in nó qua read-doc.mjs')
    assert.deepEqual(unreadable, [], 'skill trỏ tới file mà read-doc.mjs không in được')
  })

  test('skill nào bảo model chạy script của plugin thì phải dặn: Bash, MỘT lệnh đơn', () => {
    /*
     * Quyền miễn hỏi chỉ khai được cho luật `Bash(...)` - đó là chỗ duy nhất tài liệu chính thức xác
     * nhận `${CLAUDE_PLUGIN_ROOT}` được thay. Model gọi đúng script đó qua PowerShell, hay ghép thêm
     * `cd … &&`, thì lệnh không khớp luật và bị từ chối khi chạy `claude -p`. Một người dùng thử trên
     * Windows mất trắng bước kiểm ngược đúng vì vậy: cùng lệnh, cùng plugin, một lượt xong trọn, một
     * lượt không kiểm được gì - chỉ tuỳ model chọn công cụ shell nào.
     */
    const missing = []
    for (const name of skills) {
      const text = read(at('skills', name, 'SKILL.md'))
      const body = text.replace(/^---[\s\S]*?\n---/, '')
      if (!body.includes('${CLAUDE_PLUGIN_ROOT}/scripts/')) continue
      if (!/MỘT lệnh đơn/.test(body) || !/PowerShell/.test(body)) missing.push(`skills/${name}`)
    }
    assert.deepEqual(missing, [], 'skill gọi script của plugin mà không dặn gọi bằng Bash, một lệnh đơn')
  })

  test('skill nào giao việc cho agent của plugin thì phải dặn gọi agent ở TIỀN CẢNH', () => {
    /*
     * Quyền miễn hỏi của skill chỉ có hiệu lực trong lượt đã gọi skill. Agent chạy nền trả kết quả ở
     * lượt sau, và lúc đó script ở bước cuối bị từ chối khi chạy `claude -p`. Một người dùng thử gặp
     * ở cả `review` (check-parity cuối Pha 3) lẫn `new` (rule-lint sau khi rule-breaker xong).
     */
    const missing = []
    for (const name of skills) {
      const body = read(at('skills', name, 'SKILL.md')).replace(/^---[\s\S]*?\n---/, '')
      if (!agents.some((a) => body.includes(`\`${a}\``) || body.includes(`:${a}\``))) continue
      if (!body.includes('TIỀN CẢNH')) missing.push(`skills/${name}`)
    }
    assert.deepEqual(missing, [], 'skill giao việc cho agent mà không dặn gọi ở tiền cảnh')
  })

  test('đối số TUỲ CHỌN không được nằm trong dòng chèn `!`', () => {
    /*
     * Bỏ trống đối số thì `$0` còn nguyên là một biến shell, và Claude Code từ chối chạy dòng chèn
     * có biến chưa xét được: skill dừng ngay ở dòng đầu với "A variable in this command can't be
     * checked before it runs". `/rules-to-tests:lint` từng hỏng đúng ở cách gọi mặc định - không
     * đối số - trong khi `argument-hint` của nó ghi "bỏ trống thì chạy hết". Một người dùng thử độc
     * lập gặp, và một lượt `claude -p` tái hiện được.
     *
     * Đối số tuỳ chọn = `argument-hint` mở bằng `[`. Đối số bắt buộc (`<...>`) thì được dùng: gõ
     * thiếu thì skill không có gì để làm, và câu lỗi đó tự nói được nguyên nhân.
     */
    const bad = []
    for (const name of skills) {
      const text = read(at('skills', name, 'SKILL.md'))
      const fm = parseFrontmatter(text)
      const hint = String(fm.fields['argument-hint'] ?? '').replace(/^["']|["']$/g, '').trim()
      if (!hint.startsWith('[')) continue
      const names = String(fm.fields.arguments ?? '')
        .split(/[\s,]+/)
        .filter(Boolean)
      const vars = ['\\$\\d+', '\\$ARGUMENTS', ...names.map((n) => `\\$${n}\\b`)]
      const re = new RegExp(vars.join('|'))
      for (const cmd of injectedCommands(text)) {
        if (re.test(cmd)) bad.push(`skills/${name}: ${cmd}`)
      }
    }
    assert.deepEqual(bad, [], 'đối số tuỳ chọn trong dòng chèn - bỏ trống thì skill hỏng ngay dòng đầu')
  })

  test('lệnh plugin trong THÂN skill cũng phải được allowed-tools phủ', () => {
    /*
     * Phép kiểm ngay trên chỉ soi dòng chèn `!`. Nhưng thân skill còn bảo model tự chạy script ở
     * các bước sau - và lệnh nào không được `allowed-tools` phủ thì trong phiên không tương tác
     * (`claude -p`, CI, agent gọi agent) bị từ chối, bước đó mất trắng. Một người dùng thử độc lập
     * gặp đúng chuyện này: skill `review` dặn chạy `check-parity.mjs` ở bước cuối, mà chỉ khai quyền
     * cho `trio-hint.mjs`, nên bước cuối của Pha 3 không bao giờ chạy.
     *
     * Dòng nào gọi `${CLAUDE_PLUGIN_ROOT}/scripts/...` là dòng model tự chạy (khối CI mẫu cho người
     * dùng chép thì dùng đường dẫn tương đối - có bài kiểm riêng canh), nên đó là phạm vi đúng.
     */
    const missing = []
    for (const name of skills) {
      const text = read(at('skills', name, 'SKILL.md'))
      const rules = parseAllowedTools(parseFrontmatter(text).fields['allowed-tools'])
      const prefixes = rules
        .map((r) => r.match(/^Bash\((.*)\)$/s))
        .filter(Boolean)
        .map((m) => m[1].replace(/\s*\*\s*$/, '').trim())
      for (const raw of text.split(/\r?\n/)) {
        const m = raw.match(/^\s*(?:[A-Z_]+=\S*\s+)*(node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/[^"]+".*)$/)
        if (!m) continue
        const cmd = m[1]
        if (!prefixes.some((p) => cmd.startsWith(p))) missing.push(`skills/${name}: ${cmd.trim()}`)
      }
    }
    assert.deepEqual(
      missing,
      [],
      'skill bảo model chạy lệnh mà allowed-tools không phủ - trong phiên không tương tác lệnh đó bị từ chối'
    )
  })

  test('lệnh trong skills/ và hooks/ không được gọi script bằng đường dẫn tương đối', () => {
    /*
     * Cài plugin rồi thì thư mục làm việc là DỰ ÁN CỦA NGƯỜI DÙNG - ở đó không có `scripts/`.
     * Đây là lỗi làm người dùng mới bỏ gói ngay lượt đầu: lệnh in ra rất tự tin mà chạy là
     * "Cannot find module". Khối CI mẫu thì ngược lại: CI không có plugin, nên ở đó đường dẫn
     * tương đối mới đúng, và nó phải đi kèm câu nói rõ script đã được chép vào kho mã.
     */
    const bad = []
    /*
     * Phạm vi cũ chỉ có `skills/` + `hooks/`. Người duyệt chỉ ra bốn chỗ còn lại ở
     * `agents/`, `references/`, `templates/` - đều là chỗ model đọc rồi làm theo.
     * Một phép kiểm hẹp hơn lời hứa của nó còn tệ hơn không có: nó làm người ta thôi kiểm lại.
     *
     * `examples/` cố ý NẰM NGOÀI: ví dụ được chạy từ trong repo, nên `../../scripts/…` ở đó
     * mới là đúng.
     */
    for (const sub of ['skills', 'hooks', 'agents', 'references', 'templates']) {
      const dir = at(sub)
      if (!existsSync(dir)) continue
      const walk = (d) => {
        for (const e of readdirSync(d, { withFileTypes: true })) {
          const p = join(d, e.name)
          if (e.isDirectory()) walk(p)
          else {
            const text = read(p)
            const hasVendorNote =
              /Máy chạy CI không có plugin|kho mã của bạn|repo gốc|script CUA BAN/.test(text)
            text.split('\n').forEach((line, i) => {
              if (!/node\s+scripts\//.test(line)) return
              if (/-\s*run:|^\s*#/.test(line)) return // khối CI mẫu
              // Trong references/ và templates/, lệnh tương đối được phép NẾU trang đó nói rõ
              // script phải nằm trong kho mã của người dùng.
              if (hasVendorNote && /[\\/](references|templates)[\\/]/.test(p)) return
              bad.push(`${relative(root, p).replace(/\\/g, '/')}:${i + 1}  ${line.trim()}`)
            })
          }
        }
      }
      walk(dir)
    }
    assert.deepEqual(bad, [], 'lệnh gọi script bằng đường dẫn tương đối - phải qua ${CLAUDE_PLUGIN_ROOT}')
  })

  test('mọi script đều có --exit-zero, và cờ đó thật sự thoát 0', () => {
    for (const s of scripts) {
      const out = execFileSync(process.execPath, [at('scripts', s), '--help'], { encoding: 'utf8' })
      assert.match(out, /node scripts\//, `${s} --help phải in cách dùng`)
      assert.ok(
        out.includes('--exit-zero'),
        `${s} thiếu --exit-zero. CHANGELOG nói "cho mọi script", và bản kiểm cũ viết sao cho ` +
          'không bao giờ bắt được chuyện này (nó bỏ qua script nào không có cờ).'
      )
      // Gọi script với đúng một cờ --exit-zero: mọi script đều thiếu thứ nó cần, nên đây là
      // đường đi lỗi. Nó phải NÓI RA lý do trên stdout và vẫn thoát 0 (execFileSync ném nếu khác 0).
      const r = execFileSync(process.execPath, [at('scripts', s), '--exit-zero'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      assert.ok(r.length > 0, `${s} --exit-zero phải in lý do ra stdout, không im lặng`)
    }
  })

  /* ---------------------------------------------------------------- agent soát */

  test('agent soát chỉ có đúng ba công cụ chỉ-đọc (danh sách TRẮNG)', () => {
    /*
     * Bản cũ dùng danh sách ĐEN bốn tên (Write, Edit, NotebookEdit, Bash). Một vòng duyệt độc lập
     * đã chứng minh nó mù: thêm `Task` (mở được subagent có Write) hay `WebFetch` (gửi mã nguồn ra
     * ngoài) thì toàn bộ bài kiểm vẫn xanh. Lời hứa là "không có ĐƯỜNG NÀO ghi file", mà đường thì
     * đếm không hết - nên phải liệt kê thứ ĐƯỢC PHÉP, không liệt kê thứ bị cấm.
     */
    for (const name of agents) {
      const fm = parseFrontmatter(read(at('agents', `${name}.md`)))
      assert.ok(fm, `agents/${name}.md phải có frontmatter`)
      assert.equal(fm.fields.name, name, `agents/${name}.md: name phải trùng tên file`)
      assert.ok(fm.fields.description?.length > 60, `agents/${name}.md: description quá ngắn`)
      for (const k of fm.keys) {
        assert.ok(AGENT_KEYS.has(k), `agents/${name}.md: khoá "${k}" plugin không dùng được`)
      }
      if (!readOnlyAgents.includes(name)) continue
      // `tools` nhận chuỗi cách nhau bằng dấu phẩy HOẶC một danh sách YAML. Bản trước cắt thô
      // nên danh sách YAML hợp lệ (`- Read`) thành "Thừa: -, -, -" - đỏ oan, và đỏ oan thì người
      // ta nới phép kiểm.
      const tools = (fm.fields.tools ?? '')
        .split(/[,\s]+/)
        .map((t) => t.replace(/^-\s*/, '').trim())
        .filter((t) => t && t !== '-')
      assert.ok(tools.length > 0, `agents/${name}.md: bỏ trống tools là THỪA HƯỞNG HẾT, kể cả Write`)
      const extra = tools.filter((t) => !READ_ONLY_TOOLS.has(t))
      assert.deepEqual(
        extra,
        [],
        `agents/${name}.md: chỉ được có ${[...READ_ONLY_TOOLS].join(', ')}. Thừa: ${extra.join(', ')}`
      )
    }
  })

  /* ---------------------------------------------------------------------- hook */

  test('mục hook chỉ dùng khoá đã kiểm chứng trong tài liệu', () => {
    /* Khoá lạ trong hook bị Claude Code bỏ qua IM LẶNG, y như khoá lạ trong frontmatter. Một
       khoá gõ sai tên trông hệt một tính năng đang chạy. Bản v0.3.0 có `statusMessage` lọt vào
       mà bảng tính năng không có dòng nào về nó - một người duyệt độc lập tìm ra. */
    const HOOK_KEYS = new Set(['type', 'command', 'timeout'])
    const cfgHooks = JSON.parse(read(at('hooks', 'hooks.json')))
    for (const [event, groups] of Object.entries(cfgHooks.hooks ?? {})) {
      for (const g of groups) {
        for (const h of g.hooks ?? []) {
          for (const k of Object.keys(h)) {
            assert.ok(
              HOOK_KEYS.has(k),
              `hooks.json (${event}): khoá "${k}" chưa có trong docs/claude-code-features.md. ` +
                'Luật của repo: khoá không xác nhận được thì KHÔNG dùng.'
            )
          }
        }
      }
    }
  })

  test('hook không chặn, không ghi vào dự án, không gọi mạng', () => {
    const file = at('hooks', 'hooks.json')
    if (!existsSync(file)) return
    const conf = JSON.parse(read(file))
    assert.ok(conf.hooks, 'hooks.json phải có khoá "hooks" ở cấp cao nhất')
    let n = 0
    for (const [event, groups] of Object.entries(conf.hooks)) {
      for (const g of groups) {
        for (const h of g.hooks) {
          n += 1
          assert.equal(h.type, 'command')
          assert.ok(h.timeout > 0 && h.timeout <= 10, `${event}: timeout phải có và ngắn`)
          const ref = h.command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/)
          assert.ok(ref, `${event}: lệnh hook phải trỏ qua \${CLAUDE_PLUGIN_ROOT}`)
          assert.ok(existsSync(at(ref[1])), `${event}: hook trỏ vào file không có - ${ref[1]}`)

          /*
           * Quét CẢ MÔ-ĐUN HOOK NẠP VÀO, không chỉ file hook.
           *
           * Bản trước chỉ đọc file hook. Một người duyệt độc lập chứng minh được lỗ đó: hook
           * `await import` một script dùng chung, và chính script ấy gọi `process.exit(2)` khi
           * cấu hình của người dùng hỏng - tức là hook THOÁT 2 thật, trong khi cả chú thích lẫn
           * bài kiểm đều khẳng định nó không bao giờ làm vậy.
           */
          const files = [ref[1]]
          for (const m2 of read(at(ref[1])).matchAll(/import\(\s*new URL\(\s*['"]([^'"]+)['"]/g)) {
            const rel = join('hooks', m2[1]).replace(/\\/g, '/')
            if (existsSync(at(rel))) files.push(rel)
          }
          /* Dò TOÀN VĂN, kể cả chú thích (hội đồng soát m1, P3): gỡ chú thích bằng regex có lúc nuốt
             nhầm code, và phần bị nuốt là phần không ai dò. Chú thích chép nguyên văn thứ bị cấm thì
             viết lại câu đó. */
          checkHookSource(ref[1], read(at(ref[1])))
          for (const f of files.slice(1)) checkHookDependency(f, read(at(f)))
          if (event === 'UserPromptSubmit') {
            /* Hook chèn chỉ dẫn cho Claude (stdout → ngữ cảnh, theo tài liệu hooks). Không bao giờ
               chặn lời nhắn của người dùng: không có `decision` ở bất kỳ đâu. Không nói với người
               dùng (`systemMessage`): hook không đọc được nội dung link, nên không được tự kết luận
               trước mặt người dùng - lời nhắc sai chỗ là đúng thứ bị dặn không làm. */
            const src = read(at(ref[1]))
            assert.ok(!/\bdecision\b/.test(src), `${ref[1]}: hook UserPromptSubmit không được chặn (không "decision")`)
            assert.ok(!/systemMessage/.test(src), `${ref[1]}: hook UserPromptSubmit chỉ chèn ngữ cảnh, không nhắn người dùng`)
            /* `{"continue": false}` (kèm `stopReason`) cũng dừng xử lý lời nhắn mà không cần chữ `decision` - kiểm độc lập
               v0.4 chỉ ra. Dò khoá `continue` ở mọi dạng viết: `continue:`, `"continue"`, `['continue']`, `o.continue =`
               (câu lệnh `continue` trong vòng lặp không có dấu nháy, dấu chấm đứng trước, hay `:` / `=` theo sau). */
            assert.ok(
              !/["'`]continue["'`]|\bcontinue\s*[:=]|\.continue\b/.test(src),
              `${ref[1]}: hook UserPromptSubmit không được dừng lời nhắn (không khoá "continue")`
            )
            assert.ok(!/\bstopReason\b/.test(src), `${ref[1]}: hook UserPromptSubmit không được dừng lời nhắn (không "stopReason")`)
          } else {
            assert.ok(
              /systemMessage/.test(read(at(ref[1]))),
              `${ref[1]}: hook cảnh báo phải nói qua systemMessage`
            )
          }

        }
      }
    }
    assert.ok(n > 0, 'hooks.json có mà không khai hook nào')
  })

  test('hook CHẠY THẬT với đầu vào xấu: luôn thoát 0, và không ghi gì vào dự án', () => {
    /*
     * Đây là phép kiểm quan trọng nhất của mục hook, và nó là phép kiểm HÀNH VI, không phải dò mã.
     *
     * Dò mã nguồn không phân biệt được một mô-đun vừa-là-thư-viện-vừa-là-CLI: nó CÓ quyền
     * `process.exit(2)` ở đường CLI, nhưng hook gọi nó qua đường thư viện. Bản trước vì vậy vừa
     * bỏ lọt một lỗi thật (hook thoát 2 khi `.rules-allow.json` hỏng - người duyệt tìm ra bằng
     * cách CHẠY), vừa báo đỏ oan khi siết lại bằng cách dò chữ.
     *
     * Cách duy nhất đúng là chạy nó, với đúng những đầu vào xấu mà người dùng sẽ vô tình tạo ra.
     */
    const file = at('hooks', 'hooks.json')
    if (!existsSync(file)) return
    const conf = JSON.parse(read(file))
    const entry = Object.values(conf.hooks)[0][0].hooks[0]
    const script = at(entry.command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/)[1])

    const fixtures = cfg.hookFixtures ?? []
    assert.ok(fixtures.length >= 3, 'phải có ít nhất 3 tình huống, trong đó có tình huống đầu vào HỎNG')

    for (const fx of fixtures) {
      const dir = mkdtempSync(join(tmpdir(), 'hook-run-'))
      const data = mkdtempSync(join(tmpdir(), 'hook-data-'))
      for (const [rel, content] of Object.entries(fx.files)) {
        const full = join(dir, rel)
        mkdirSync(dirname(full), { recursive: true })
        writeFileSync(full, content, 'utf8')
      }
      const before = listAll(dir)

      const env = { ...process.env, CLAUDE_PLUGIN_ROOT: root, CLAUDE_PLUGIN_DATA: data }
      delete env.NODE_TEST_CONTEXT
      const r = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8', env })

      assert.equal(
        r.status,
        0,
        `[${fx.name}] hook thoát ${r.status} - phải LUÔN là 0.\n` +
          `  stderr: ${(r.stderr ?? '').trim().slice(0, 300)}`
      )
      assert.deepEqual(
        listAll(dir),
        before,
        `[${fx.name}] hook đã thay đổi thư mục dự án - nó chỉ được ĐỌC`
      )
      if (fx.mustSpeak) {
        assert.match(r.stdout ?? '', /systemMessage/, `[${fx.name}] hook phải nói ra`)
      }
      if (fx.mustBeQuiet) {
        assert.equal((r.stdout ?? '').trim(), '', `[${fx.name}] hook phải im`)
      }
    }
  })

  /* ------------------------------------------------------------------ portable */

  test('bản portable chỉ dùng khoá mà claude.ai và Skills API nhận', () => {
    const dir = at('portable', pluginName)
    const file = join(dir, 'SKILL.md')
    assert.ok(existsSync(file), `thiếu portable/${pluginName}/SKILL.md`)
    const fm = parseFrontmatter(read(file))
    assert.ok(fm, 'portable: phải có frontmatter')
    assert.equal(fm.fields.name, basename(dir), 'spec đòi name trùng tên thư mục cha')
    for (const k of fm.keys) {
      assert.ok(PORTABLE_KEYS.has(k), `portable: khoá "${k}" làm HỎNG HẲN lượt tải lên`)
    }
    assert.ok((fm.fields.description ?? '').length <= 1024, 'portable: description trần 1024')
    assert.ok((fm.fields.compatibility ?? '').length <= 500, 'portable: compatibility trần 500')
    const body = read(file).split(/\n---\n/).slice(1).join('\n---\n')
    assert.ok(
      !/\]\(\.\.\//.test(stripCodeBlocks(body)),
      'portable phải tự đứng được: không trỏ ra ngoài thư mục của nó'
    )
    for (const s of scripts) {
      if (!body.includes(s)) continue
      assert.match(
        body,
        /repo gốc|kho mã của bạn|chép .*scripts/i,
        `portable nhắc tới ${s} mà không nói lấy nó ở đâu - người đọc bản một file sẽ vào ngõ cụt`
      )
    }
  })

  /* ---------------------------------------------------------- tài liệu, liên kết */

  test('mọi liên kết tương đối trong tài liệu đều trỏ tới file có thật', () => {
    const broken = []
    for (const file of markdownFiles(root)) {
      const text = stripCodeBlocks(read(file))
      const re = /\[[^\]]*\]\(([^)\s]+)\)/g
      let m
      while ((m = re.exec(text)) !== null) {
        const target = m[1]
        if (/^(https?:|mailto:|#)/.test(target) || isPlaceholder(target)) continue
        const clean = target.split('#')[0]
        if (!clean) continue
        if (!existsSync(resolve(dirname(file), clean))) {
          broken.push(`${relative(root, file)} -> ${target}`)
        }
      }
    }
    assert.deepEqual(broken, [], 'liên kết chết trong tài liệu skill')
  })

  test('markdownIntegrity bắt đúng dấu vết của một lần thay chuỗi hỏng', () => {
    const body = ['# Tiêu đề', '', 'Đoạn mở đầu đủ dài để làm mốc so khớp cho phép đo đầu file. '.repeat(3),
      '', '| Khoá | Bắt buộc | Kiểu |', '|---|---|---|', '| `a` | có | chuỗi |', '| `b|c` | không | số \\| chữ |',
      '', 'Đoạn kết nói một điều chỉ có ở đây: bảng trên liệt kê các khoá mà công cụ đọc, mỗi khoá một dòng.',
      'Câu cuối cũng không lặp lại ở bất kỳ chỗ nào khác của văn bản mẫu này.'].join('\n')
    assert.deepEqual(markdownIntegrity(body), [], 'bản lành phải sạch - kể cả | trong code nội dòng và \\|')
    const at$ = body.indexOf('`a`')
    const dollarBacktick = body.slice(0, at$) + body.slice(0, at$) + body.slice(at$)
    assert.ok(markdownIntegrity(dollarBacktick).some((p) => /đầu file lặp/.test(p)), '$` (chèn phần trước) phải đỏ')
    const dollarQuote = body.slice(0, at$) + body.slice(at$) + body.slice(at$)
    assert.ok(markdownIntegrity(dollarQuote).some((p) => /cuối file/.test(p)), "$' (chèn phần sau) phải đỏ")
    const broken = body.replace('| `a` | có | chuỗi |', '| `a` | có |')
    assert.ok(markdownIntegrity(broken).some((p) => /ô, hàng tiêu đề/.test(p)), 'dòng bảng thiếu ô phải đỏ')
    const unclosed = body.replace('| `a` | có | chuỗi |', '| `a` | có | chuỗi')
    assert.ok(markdownIntegrity(unclosed).some((p) => /không đóng/.test(p)), 'dòng bảng không đóng phải đỏ')
  })

  test('mọi tài liệu .md: không lặp đầu / đuôi file, bảng đủ ô', () => {
    const bad = []
    for (const file of markdownFiles(root)) {
      for (const p of markdownIntegrity(read(file))) bad.push(`${relative(root, file)}: ${p}`)
    }
    assert.deepEqual(bad, [], 'tài liệu mang dấu vết thay chuỗi hỏng hoặc bảng gãy - xem markdownIntegrity')
  })

  test('mọi ảnh được nhắc tới đều tồn tại và không rỗng', () => {
    const missing = []
    for (const file of markdownFiles(root)) {
      const text = stripCodeBlocks(read(file))
      const re = /!\[[^\]]*\]\(([^)\s]+)\)|<img[^>]+src="([^"]+)"/g
      let m
      while ((m = re.exec(text)) !== null) {
        const target = m[1] ?? m[2]
        if (!target || /^https?:/.test(target) || isPlaceholder(target)) continue
        const abs = resolve(dirname(file), target.split('#')[0])
        if (!existsSync(abs) || statSync(abs).size === 0) missing.push(`${relative(root, file)} -> ${target}`)
      }
    }
    assert.deepEqual(missing, [], 'ảnh được nhắc tới nhưng không có hoặc rỗng')
  })

  test('repo có đủ file bắt buộc của một plugin-skill đóng gói', () => {
    for (const f of [
      'README.md', 'LICENSE', 'CHANGELOG.md', 'CONTRIBUTING.md', 'AGENTS.md', 'CLAUDE.md',
      '.gitignore', 'package.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json',
      'docs/claude-code-features.md', 'tests/lib/feature-usage.mjs',
    ]) {
      assert.ok(existsSync(at(f)), `thiếu ${f}`)
    }
    for (const d of [
      'references', 'templates', 'scripts', 'examples', 'tests', 'assets',
      'skills', 'agents', 'portable', 'docs', 'evals', '.github/workflows',
      ...(cfg.extraDirs ?? []),
    ]) {
      assert.ok(existsSync(at(d)), `thiếu thư mục ${d}`)
    }
    assert.ok(!existsSync(at('SKILL.md')), 'SKILL.md ở gốc repo sẽ nạp thành một skill thừa')
  })

  test('mọi file trong references/ và templates/ đều được một tài liệu nào đó trỏ tới', () => {
    const docs = markdownFiles(root).map((f) => read(f)).join('\n')
    const orphans = []
    for (const dir of ['references', 'templates']) {
      for (const name of readdirSync(at(dir))) {
        if (!docs.includes(`${dir}/${name}`)) orphans.push(`${dir}/${name}`)
      }
    }
    assert.deepEqual(orphans, [], 'file không ai trỏ tới - hoặc thêm liên kết, hoặc xoá file')
  })

  /* ---------------------------------------------------------------------- eval */

  test('bộ ca kiểm plugin đúng khuôn mà claude plugin eval đòi', () => {
    const dir = at('evals')
    const cases = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory())
    assert.ok(cases.length >= 2, 'cần ít nhất 2 ca kiểm')
    let negatives = 0
    for (const c of cases) {
      const cdir = join(dir, c.name)
      assert.ok(
        existsSync(join(cdir, 'prompt.md')) || existsSync(join(cdir, 'case.yaml')),
        `evals/${c.name}: thiếu prompt.md`
      )
      const graders = join(cdir, 'graders')
      assert.ok(existsSync(graders), `evals/${c.name}: thiếu graders/ - ca không có grader sẽ KHÔNG NẠP ĐƯỢC`)
      const files = readdirSync(graders).filter((f) => f.endsWith('.md'))
      assert.ok(files.length > 0, `evals/${c.name}/graders: phải có ít nhất một file .md`)
      assert.ok(
        files.some((f) => !/tool_used/.test(read(join(graders, f)))),
        `evals/${c.name}: phải có ít nhất một grader chấm KẾT QUẢ, không chỉ chấm skill có chạy hay không`
      )
      if (c.name.includes('neg')) negatives += 1
    }
    assert.ok(negatives >= 1, 'bộ ca kiểm phải có ít nhất một ca mà skill KHÔNG nên kích hoạt')
  })

  /* ------------------------------------------ bảng tính năng phải khớp với repo */

  test('bảng tính năng khớp với những gì repo thật sự dùng', async () => {
    /*
     * Cột "Dùng ở đâu" không được viết tay. Ở vòng duyệt độc lập, cột đó mô tả một gói KHÁC với
     * gói đang ship - trong khi chính trang đó tự quảng cáo "mọi dòng đều đã đối chiếu".
     */
    const { renderDoc } = await import(new URL('feature-usage.mjs', import.meta.url).href)
    const expected = renderDoc(root).replaceAll('\r\n', '\n')
    const actual = read(at('docs', 'claude-code-features.md'))
    assert.equal(
      actual,
      expected,
      'docs/claude-code-features.md không khớp repo. Sinh lại: node tests/lib/feature-usage.mjs --write'
    )
  })

  test('con số trong tài liệu khớp với con số thật', () => {
    /*
     * "50 tính năng" trong khi bảng có 56 dòng là loại sai không ai sửa, vì không có gì đỏ vì nó -
     * và nó làm người đọc bớt tin những con số khác trong cùng tài liệu. Gói này bán ý tưởng
     * "biến luật hay quên thành bài kiểm", nên nó phải tự áp cho chính mình.
     */
    const rows = read(at('docs', 'claude-code-features.md')).split('\n').filter((l) => /^\| F\d+ \|/.test(l)).length
    for (const file of ['CHANGELOG.md', 'README.md', 'README.vi.md', 'CONTRIBUTING.md', 'AGENTS.md']) {
      if (!existsSync(at(file))) continue
      const text = read(at(file))
      /* Bắt CẢ hai thứ tiếng. Sau khi README chính chuyển sang tiếng Anh ở v0.3.0, mẫu chỉ
         bắt "tính năng" đã làm bản nhiều người đọc nhất nằm ngoài tầm: chèn "120 verified Claude
         Code features" vào README.md mà cả bộ vẫn xanh. */
      for (const m of text.matchAll(/(\d+)\s+(?:tính năng|(?:verified\s+)?(?:Claude Code\s+)?features?)/gi)) {
        assert.equal(Number(m[1]), rows, `${file}: nói "${m[0]}" nhưng bảng có ${rows} dòng`)
      }
    }
  })

  test('con số về roadmap khớp số mục roadmap - kể cả khi viết bằng chữ', () => {
    /*
     * Vì sao có bài kiểm này, kể riêng: ở vòng sửa trước, chính bản vá thêm một mục vào
     * `roadmap.md` đã làm SÁU câu trong tài liệu nói sai - ba README tiếng Anh ("eight things")
     * và ba CHANGELOG tiếng Việt ("tám thứ"). Bài kiểm con số đang có không bắt được, vì nó dò
     * `(\d+) tính năng|features` - không bắt số viết bằng CHỮ, và không bắt danh từ khác.
     *
     * Một con số sai do chính bản sửa đẻ ra, lọt qua đúng vòng vừa siết, là bằng chứng rằng vòng
     * ấy chưa tự áp luật của nó. Nên phép kiểm dò theo LIÊN KẾT, không theo danh từ: bất kỳ dòng
     * nào trỏ tới `docs/roadmap.md` và có kèm một lượng đếm thì lượng đó phải đúng.
     */
    const WORDS = {
      one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
      ten: 10, eleven: 11, twelve: 12,
      một: 1, hai: 2, ba: 3, bốn: 4, năm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9, mười: 10,
    }
    const roadmap = at('docs', 'roadmap.md')
    if (!existsSync(roadmap)) return
    const items = read(roadmap).split('\n').filter((l) => /^\| \d+ \|/.test(l)).length
    assert.ok(items > 0, 'roadmap.md phải có ít nhất một mục đánh số')

    /*
     * KHÔNG dùng `\b`. Trong JavaScript `\b` dựng trên `\w`, tức chỉ [A-Za-z0-9_] - chữ có dấu
     * không phải ký tự từ, nên `thứ,` KHÔNG tạo ranh giới và `\btám\s+thứ\b` không khớp gì cả.
     * Bản đầu của chính bài kiểm này mắc đúng lỗi đó: nó bắt được "eight things" mà để lọt
     * "tám thứ" - một phép kiểm nửa mù, đúng loại sai nó sinh ra để chặn. Lộ ra lúc tạm làm sai
     * cả hai vế rồi xem vế nào đỏ.
     */
    const COUNT = new RegExp(
      `(?<![\\p{L}\\d])(\\d+|${Object.keys(WORDS).join('|')})\\s+` +
        `(?:things?|items?|entries|mục|thứ|việc)(?![\\p{L}])`,
      'iu'
    )
    for (const file of ['README.md', 'README.vi.md', 'CHANGELOG.md', 'AGENTS.md', 'CONTRIBUTING.md']) {
      if (!existsSync(at(file))) continue
      for (const line of read(at(file)).split('\n')) {
        if (!line.includes('docs/roadmap.md')) continue
        const m = line.match(COUNT)
        if (!m) continue
        const said = WORDS[m[1].toLowerCase()] ?? Number(m[1])
        assert.equal(said, items, `${file}: nói "${m[0]}" nhưng roadmap.md có ${items} mục`)
      }
    }
  })

  /* ----------------------------------------- tài liệu và công cụ nói cùng một bộ từ */

  test('tài liệu và công cụ nói CÙNG một bộ khái niệm', () => {
    for (const [source, mustAppear] of cfg.sharedVocabulary ?? []) {
      const text = read(at(source))
      for (const word of mustAppear) {
        assert.ok(text.includes(word), `${source} không nhắc tới "${word}"`)
      }
    }
  })
}
