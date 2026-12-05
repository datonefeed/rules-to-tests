#!/usr/bin/env node
/**
 * Sinh VÀ canh `docs/claude-code-features.md`.
 *
 * Vì sao file này tồn tại: vòng thử độc lập thứ ba tìm ra rằng cột "Dùng ở đâu" của bảng đang mô
 * tả một gói KHÁC với gói đang ship - nó khai `context: fork` ở một skill không có khoá đó, khai
 * `paths` ở một skill không có `paths`, khai lệnh chèn ở một skill không có lệnh chèn nào. Mà đó
 * lại đúng là trang tự quảng cáo "mọi dòng đều đã đối chiếu".
 *
 * Một bảng kiểm chứng SAI nguy hiểm hơn không có bảng, vì người đọc tin nó thay cho đọc code.
 *
 * Cách chặn: cột đó không còn được viết tay. Nó được ĐỌC RA TỪ REPO mỗi lần sinh, và có một bài
 * kiểm sinh lại trong bộ nhớ rồi so với file trên đĩa. Lệch là đỏ.
 *
 *   node tests/lib/feature-usage.mjs --write    # sinh lại file
 *   node --test "tests/*.test.mjs"              # canh file khớp với repo
 *
 * File này giống hệt nhau ở cả ba repo của bộ.
 */
import { readFileSync, existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const CLI_VERSION = '2.1.333'
export const FETCHED = 'v0.2.0'

const D = {
  manifest: 'https://code.claude.com/docs/en/plugins/manifest-reference.md',
  create: 'https://code.claude.com/docs/en/plugins/create.md',
  components: 'https://code.claude.com/docs/en/plugins/components.md',
  market: 'https://code.claude.com/docs/en/plugins/create-marketplace.md',
  marketRef: 'https://code.claude.com/docs/en/plugins/marketplace-reference.md',
  cli: 'https://code.claude.com/docs/en/plugins/cli-reference.md',
  evals: 'https://code.claude.com/docs/en/plugin-evals.md',
  skills: 'https://code.claude.com/docs/en/skills.md',
  agents: 'https://code.claude.com/docs/en/sub-agents.md',
  hooks: 'https://code.claude.com/docs/en/hooks.md',
  perms: 'https://code.claude.com/docs/en/permissions.md',
  artifacts: 'https://code.claude.com/docs/en/artifacts.md',
}

/** [mã, tính năng, 'co' | 'chua', phiên bản tối thiểu, khoá trang tài liệu] */
const ROWS = [
  ['F01', '`.claude-plugin/plugin.json` - `name` là khoá duy nhất bắt buộc', 'co', '-', 'manifest'],
  ['F02', '`author` là một đối tượng `{ "name": … }`', 'co', '-', 'manifest'],
  ['F03', '`author` viết dạng chuỗi', 'chua', '-', 'manifest'],
  ['F04', '`version`, `description`, `keywords`, `license`, `homepage`, `repository`', 'co', '-', 'manifest'],
  ['F05', 'Khoá lạ ở cấp cao nhất bị loại bỏ, không báo lỗi', 'co', '-', 'manifest'],
  ['F06', '`.claude-plugin/marketplace.json` cần `name`, `owner`, `plugins`', 'co', '-', 'market'],
  ['F07', 'Plugin nằm ngay gốc marketplace: `"source": "./"`', 'co', '-', 'marketRef'],
  ['F08', 'Mã cài = `<tên entry>@<tên marketplace>`; giữ hai tên trùng nhau', 'co', '-', 'market'],
  ['F09', '`claude plugin marketplace add <owner>/<repo>`', 'co', '-', 'market'],
  ['F10', '`skills/<thư-mục>/SKILL.md` → lệnh `/<plugin>:<thư-mục>`', 'co', '-', 'components'],
  ['F11', 'Skill lồng sâu (`skills/a/b/SKILL.md`)', 'chua', '-', 'components'],
  ['F12', 'Chỉ `plugin.json` được nằm trong `.claude-plugin/`', 'co', '-', 'create'],
  ['F13', '`agents/<tên>.md`; thư mục con được, thành `<plugin>:<thư-mục>:<tên>`', 'co', '-', 'agents'],
  ['F14', 'Agent `tools:` - danh sách công cụ, bỏ trống là thừa hưởng tất cả', 'co', '-', 'agents'],
  ['F15', 'Agent `tools: Bash(lệnh …)` lọc theo lệnh', 'chua', '-', 'agents'],
  ['F16', 'Agent của plugin bỏ qua `permissionMode`, `hooks`, `mcpServers`', 'co', '-', 'components'],
  ['F17', 'Agent `model`, `effort`, `color`, `maxTurns`', 'co', '-', 'agents'],
  ['F18', 'Nhiều agent chạy song song (mặc định ít nhất 20 cùng lúc)', 'co', '-', 'agents'],
  ['F19', '`hooks/hooks.json` ở gốc plugin, cùng khuôn với `settings.json`', 'co', '-', 'components'],
  ['F20', 'Hook thoát 0 + `systemMessage` → cảnh báo cho người dùng, không chặn', 'co', '-', 'hooks'],
  ['F21', 'Hook thoát 2 CHẶN ở các sự kiện chặn được (`Stop`, `PreToolUse`…)', 'co', '-', 'hooks'],
  ['F22', 'Tắt riêng một hook mà vẫn giữ nó trong cấu hình', 'chua', '-', 'hooks'],
  ['F23', 'Hook của plugin chạy ngay khi plugin được bật, không chờ skill', 'co', '-', 'components'],
  ['F24', '`${CLAUDE_PLUGIN_ROOT}` trong thân skill / agent và trong lệnh hook', 'co', '-', 'manifest'],
  ['F25', '`${CLAUDE_SKILL_DIR}` = thư mục chứa SKILL.md, **không phải** gốc plugin', 'co', '-', 'skills'],
  ['F26', 'Biến `${…}` KHÔNG có trong môi trường lệnh Bash mà Claude chạy', 'co', '-', 'manifest'],
  ['F27', 'Chèn kết quả lệnh vào thân skill bằng cú pháp `!` + lệnh trong dấu huyền', 'co', '-', 'skills'],
  ['F28', '`allowed-tools` chỉ MIỄN HỎI, **không** hạn chế công cụ', 'co', '-', 'skills'],
  ['F29', 'Lệnh ghép (`a && b`, `a || b`) không được `Bash(a *)` phủ', 'co', '-', 'perms'],
  ['F30', '`disable-model-invocation: true` - chỉ chạy khi người dùng gõ lệnh', 'co', '-', 'skills'],
  ['F31', '`user-invocable: false` - chỉ Claude gọi, ẩn khỏi menu `/`', 'co', '-', 'skills'],
  ['F32', '`context: fork` - chạy trong ngữ cảnh tách riêng', 'co', '-', 'skills'],
  ['F33', '`agent: Explore | Plan | general-purpose | <agent riêng>`', 'co', '-', 'skills'],
  ['F34', '`agent:` nhận agent của plugin (`<plugin>:<tên>`)', 'chua', '-', 'skills'],
  ['F35', '`effort: low | medium | high | xhigh | max`', 'co', '-', 'skills'],
  ['F36', '`paths` - glob quyết định skill tự kích hoạt ở loại file nào', 'co', '-', 'skills'],
  ['F37', '`paths` có LÀM HẸP hoàn toàn điều kiện kích hoạt không', 'chua', '-', 'skills'],
  ['F38', '`argument-hint`, `arguments`, `$ARGUMENTS`, `$0`, `$name`', 'co', '-', 'skills'],
  ['F39', '`when_to_use` (gạch DƯỚI, không phải gạch ngang)', 'co', '-', 'skills'],
  ['F40', '`disallowed-tools` trong frontmatter của SKILL.md', 'chua', '-', 'skills'],
  ['F41', '`model`, `shell`, `hooks` trong frontmatter của SKILL.md', 'co', '-', 'skills'],
  ['F42', 'Khoá sai tên bị bỏ qua IM LẶNG, không báo lỗi', 'co', '-', 'skills'],
  ['F43', 'Tải lên claude.ai / Skills API chỉ nhận 6 khoá của bản đặc tả chung', 'co', '-', 'skills'],
  ['F44', 'Khoá ngoài 6 khoá đó làm **hỏng hẳn** lượt tải lên, không bị bỏ qua', 'co', '-', 'skills'],
  ['F45', '`claude --plugin-dir <đường-dẫn>` - nạp thử một phiên, lặp lại được', 'co', '-', 'cli'],
  ['F46', 'Nạp cả một thư mục chứa nhiều plugin bằng `--plugin-dir`', 'co', '2.1.265', 'cli'],
  ['F47', '`/reload-plugins` nạp lại sau khi sửa file', 'co', '-', 'create'],
  ['F48', '`claude plugin validate <đường-dẫn> [--strict]`', 'co', '`--json`: 2.1.259', 'cli'],
  ['F49', '`claude plugin validate --profile directory` - theo luật thư mục plugin', 'co', '-', 'cli'],
  ['F50', '`claude plugin eval` - ca kiểm ở `evals/<ca>/prompt.md` + `graders/*.md`', 'co', '2.1.269', 'evals'],
  ['F51', '`claude plugin eval init` - lấy đúng khuôn thư mục `evals/`', 'co', '2.1.269', 'evals'],
  ['F52', '`~/.claude/skills/<tên>/` tự nạp thành plugin `<tên>@skills-dir`', 'co', '-', 'cli'],
  ['F53', 'SKILL.md nên dưới 500 dòng; `description` tối đa 1024 ký tự', 'co', '-', 'skills'],
  ['F54', 'Cài một bước: `/plugin install <tên> --marketplace <owner>/<repo>`', 'co', '2.1.275', 'market'],
  ['F55', '`network.hosts` - khai những host plugin chạm tới', 'co', '2.1.328', 'manifest'],
  ['F56', '`${CLAUDE_PLUGIN_DATA}` - thư mục dữ liệu sống qua các lần cập nhật', 'co', '-', 'components'],
  ['F57', 'Artifact được chia sẻ: đưa link cho Claude là Claude đọc được', 'co', '-', 'artifacts'],
  ['F58', 'Tên máy chủ / công cụ đọc artifact (để gọi đích danh hay khai miễn hỏi)', 'chua', '-', 'artifacts'],
  ['F59', 'Hook `UserPromptSubmit`: stdout thường được thêm vào ngữ cảnh của Claude (không hiện cho người dùng)', 'co', '-', 'hooks'],
]

/* ------------------------------------------------------------ đọc ra từ repo */

const read = (p) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n')
const code = (s) => '`' + s + '`'
const listOf = (xs) => (xs.length === 0 ? null : xs.map(code).join(', '))

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/)
  if (!m) return {}
  const out = {}
  let key = null
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
    if (kv) {
      key = kv[1]
      out[key] = kv[2]
    } else if (key && /^\s+/.test(line)) out[key] = `${out[key]} ${line.trim()}`.trim()
  }
  return out
}

function skillsOf(root) {
  const dir = join(root, 'skills')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => ({ name: e.name, text: read(join(dir, e.name, 'SKILL.md')) }))
    .map((s) => ({ ...s, fm: frontmatter(s.text) }))
}

function agentsOf(root) {
  const dir = join(root, 'agents')
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ name: f.replace(/\.md$/, ''), text: read(join(dir, f)) }))
    .map((a) => ({ ...a, fm: frontmatter(a.text) }))
}

/** Lệnh chèn: dấu chấm than ở đầu dòng hoặc sau khoảng trắng, rồi lệnh trong dấu huyền. */
function injectedIn(text) {
  const out = []
  const re = /(^|\s)!`([^`]+)`/g
  let m
  while ((m = re.exec(text)) !== null) out.push(m[2].trim())
  return out
}

export function deriveUsage(root) {
  const plugin = JSON.parse(read(join(root, '.claude-plugin', 'plugin.json')))
  const skills = skillsOf(root)
  const agents = agentsOf(root)
  const hooksPath = join(root, 'hooks', 'hooks.json')
  const hooks = existsSync(hooksPath) ? JSON.parse(read(hooksPath)) : null
  const u = {}

  const withKey = (k, pred = () => true) =>
    skills.filter((s) => s.fm[k] !== undefined && pred(s.fm[k])).map((s) => s.name)

  u.F01 = `plugin ${code(plugin.name)}`
  u.F02 = u.F04 = '`plugin.json`'
  u.F06 = u.F07 = '`marketplace.json`'
  u.F05 = u.F42 = 'lý do bảng này tồn tại'
  u.F08 = u.F09 = u.F54 = 'README, mục cài đặt'
  u.F10 = listOf(skills.map((s) => `/${plugin.name}:${s.name}`))
  u.F12 = 'cấu trúc repo'
  u.F13 = listOf(agents.map((a) => `agents/${a.name}.md`))
  u.F14 = agents.map((a) => `${a.name}: ${a.fm.tools ?? '(bỏ trống!)'}`).join(' · ')
  u.F16 = agents.every((a) => !/^(permissionMode|hooks|mcpServers):/m.test(a.text))
    ? 'biết để KHÔNG khai ba khoá đó trong `agents/`'
    : 'CÓ KHAI - sai, plugin bỏ qua'
  u.F17 = listOf([...new Set(agents.map((a) => `effort: ${a.fm.effort ?? '-'}`))])
  u.F18 = listOf(skills.filter((s) => /song song/i.test(s.text)).map((s) => s.name)) ?? 'không dùng'
  u.F19 = hooks ? listOf(Object.keys(hooks.hooks)) : 'không dùng'
  u.F20 = hooks ? 'hook của gói chỉ cảnh báo' : 'không dùng'
  u.F21 = 'biết để KHÔNG dùng - hook của gói luôn thoát 0'
  u.F23 = 'README, mục hook'
  u.F24 = listOf([
    ...skills.filter((s) => s.text.includes('${CLAUDE_PLUGIN_ROOT}')).map((s) => `skills/${s.name}`),
    ...(hooks && JSON.stringify(hooks).includes('${CLAUDE_PLUGIN_ROOT}') ? ['hooks/hooks.json'] : []),
  ])
  u.F25 = skills.some((s) => s.text.includes('${CLAUDE_SKILL_DIR}'))
    ? 'CÓ DÙNG - kiểm lại, script nằm ở gốc plugin'
    : 'không dùng - script nằm ở gốc plugin, nên dùng `${CLAUDE_PLUGIN_ROOT}`'
  u.F26 = 'vì sao hook đọc `process.env`, không nội suy chuỗi'
  u.F27 = listOf(skills.filter((s) => injectedIn(s.text).length > 0).map((s) => s.name))
  u.F28 = 'vì sao chặn ghi file nằm ở `agents/`, không ở skill'
  u.F29 = 'vì sao script có `--exit-zero` thay cho `|| true`'
  u.F30 = listOf(withKey('disable-model-invocation', (v) => v.trim() === 'true'))
  u.F31 = listOf(withKey('user-invocable')) ?? 'không dùng'
  u.F32 = listOf(withKey('context')) ?? 'không dùng'
  u.F33 = listOf(withKey('agent').map((n) => `${n} → ${skills.find((s) => s.name === n).fm.agent}`)) ?? 'không dùng'
  u.F35 = listOf(withKey('effort').map((n) => `${n}: ${skills.find((s) => s.name === n).fm.effort}`))
  u.F36 = listOf(withKey('paths')) ?? 'không dùng'
  u.F38 = listOf(
    skills
      .filter((s) => s.fm['argument-hint'] || s.fm.arguments || /\$ARGUMENTS|\$\d/.test(s.text))
      .map((s) => s.name)
  )
  u.F39 = listOf(withKey('when_to_use'))
  u.F41 = listOf(withKey('model').concat(withKey('shell'), withKey('hooks'))) ?? 'không dùng - giữ mặc định'
  u.F43 = u.F44 = `\`portable/${plugin.name}/SKILL.md\``
  u.F45 = u.F47 = 'README, cách 2'
  u.F46 = 'không dùng - một repo một plugin'
  u.F48 = u.F49 = 'CI, công việc `plugin-manifest`'
  const evalsDir = join(root, 'evals')
  const cases = existsSync(evalsDir)
    ? readdirSync(evalsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).length
    : 0
  u.F50 = `\`evals/\` - ${cases} ca`
  u.F51 = 'dùng lúc dựng `evals/`'
  u.F52 = 'README, cách 3'
  u.F53 = 'bài kiểm `skill-meta` canh'
  u.F55 = `\`plugin.json\` khai \`${JSON.stringify(plugin.network?.hosts ?? null)}\``
  /*
   * ĐỌC RA TỪ MÃ NGUỒN, không suy từ "có hooks.json hay không".
   *
   * Bản trước suy, và nó nói dối: ô này khẳng định hook đọc `CLAUDE_PLUGIN_DATA` ở một repo mà
   * hook của repo đó không hề đọc biến ấy. Một người duyệt độc lập còn gỡ hẳn dòng đọc biến khỏi
   * hai repo kia mà bài kiểm vẫn xanh. Cả trang này tồn tại để chống đúng kiểu câu đó.
   */
  const hookDir = join(root, 'hooks')
  const hookSrc = existsSync(hookDir)
    ? readdirSync(hookDir)
        .filter((f) => f.endsWith('.mjs'))
        .map((f) => read(join(hookDir, f)))
        .join('\n')
    : ''
  u.F56 = hookSrc.includes('CLAUDE_PLUGIN_DATA')
    ? 'hook đọc qua `process.env.CLAUDE_PLUGIN_DATA`'
    : 'không dùng - hook của repo này không ghi gì nên không cần thư mục dữ liệu'
  u.F57 = listOf(skills.filter((s) => /link thiết kế/i.test(s.text)).map((s) => s.name)) ?? 'không dùng'
  u.F59 = hooks?.hooks?.UserPromptSubmit ? 'hook chèn chỉ dẫn khi lời nhắn có link thiết kế' : 'không dùng'
  return u
}

/* ------------------------------------------------------------------- render */

export function renderDoc(root) {
  const u = deriveUsage(root)
  const L = []
  L.push('# Tính năng Claude Code mà gói này dùng - và chỗ đã kiểm chứng')
  L.push('')
  L.push(
    `Mọi dòng dưới đây được đối chiếu với tài liệu chính thức ở \`code.claude.com/docs\` khi gói ra bản`
  )
  L.push(`**${FETCHED}**, với \`claude --version\` **${CLI_VERSION}**.`)
  L.push('')
  L.push('**Luật của bảng này:** tính năng nào KHÔNG xác nhận được trong tài liệu chính thức thì')
  L.push('**không dùng**, và vẫn được ghi lại ở đây dưới trạng thái *chưa xác nhận*, kèm cách làm')
  L.push('thay thế. Lý do: một khoá frontmatter viết sai tên bị Claude Code **bỏ qua im lặng, không**')
  L.push('**báo lỗi** (F42) - nên một tính năng tưởng tượng trông y hệt một tính năng đang chạy.')
  L.push('')
  L.push('**Cột cuối không được viết tay.** Nó được đọc ra từ chính repo mỗi lần sinh lại file này,')
  L.push('và có một bài kiểm sinh lại trong bộ nhớ rồi so với file trên đĩa - lệch là đỏ. Lý do rất')
  L.push('cụ thể: ở vòng thử độc lập, cột này từng mô tả một gói **khác** với gói đang ship (khai')
  L.push('`context: fork` ở một skill không có khoá đó, khai lệnh chèn ở một skill không có lệnh')
  L.push('chèn nào). Một bảng kiểm chứng sai nguy hiểm hơn không có bảng, vì người đọc tin nó thay')
  L.push('cho đọc code.')
  L.push('')
  L.push('```bash')
  L.push('node tests/lib/feature-usage.mjs --write   # sinh lại file này từ repo')
  L.push('```')
  L.push('')
  L.push('| Mã | Tính năng | Có trong tài liệu? | Phiên bản tối thiểu | Dùng ở đâu trong repo này |')
  L.push('|---|---|---|---|---|')
  for (const [id, feat, status, ver, doc] of ROWS) {
    const ok = status === 'co' ? `[Có](${D[doc]})` : '**chưa xác nhận**'
    const where = status === 'co' ? (u[id] ?? '- (không dùng)') : '**không dùng** - xem cách thay thế bên dưới'
    L.push(`| ${id} | ${feat} | ${ok} | ${ver} | ${where} |`)
  }
  L.push('')
  L.push(TAIL)
  return L.join('\n')
}

const TAIL = `---

## Năm chỗ tài liệu nói khác với trực giác - đọc trước khi sửa gói này

**1. \`allowed-tools\` không hạn chế gì cả.** Tài liệu: *"It does not restrict which tools are
available: every tool remains callable"*. Nó chỉ **miễn hỏi phép** trong lượt gọi skill. Muốn một
vai thật sự không sửa được code thì phải khai ở **file agent** (\`tools:\`), không phải ở skill.

Nhưng nói cho đủ: khai \`tools:\` chặn được **con agent đó**, không chặn được **phiên chính**. Không
có khoá nào ép một pha phải đi qua một agent cụ thể. Khoảng cách vai là luật của **quy trình**, không
phải của phần mềm - skill nói rõ điều đó thay vì giả vờ ngược lại.

**2. \`\${CLAUDE_SKILL_DIR}\` không trỏ vào gốc plugin.** Nó trỏ vào **thư mục chứa SKILL.md**, tức
\`skills/<tên>/\`. Script của gói nằm ở \`scripts/\` cấp gốc, nên mọi lệnh trong gói dùng
\`\${CLAUDE_PLUGIN_ROOT}/scripts/…\`. Dùng nhầm thì lệnh chạy sai đường dẫn mà không có gì đỏ.

**3. Không dùng \`|| true\` sau lệnh chèn.** Tài liệu quyền: *"a rule like \`Bash(safe-cmd *)\`
won't give it permission to run the command \`safe-cmd && other-cmd\`"* - lệnh ghép không được quy
tắc \`Bash(… *)\` phủ. Thay bằng cờ \`--exit-zero\` ngay trong script.

**4. Không ship được hook tắt sẵn.** Hook của plugin chạy **ngay khi plugin được bật**, và
*"There is no way to disable an individual hook while keeping it in the configuration"*. Nên hook
của repo này **tự im**: nó thoát 0 không in gì khi dự án chưa có thứ nó cần soát. Cách tắt hẳn là
tắt cả plugin. Mục "Hook làm gì, bật tắt thế nào" ở README nói rõ mốc tự im của repo này là gì.

**5. Skill chạy trong ngữ cảnh tách riêng có thể không mở được file của plugin.**
Đã thử thật: một skill khai \`context: fork\` chạy qua \`claude --plugin-dir … -p "…"\` báo
*"không mở được references/… - chưa được cấp quyền"*, vì thư mục plugin nằm ngoài thư mục làm việc.
Tài liệu không nói gì về chuyện này, nên nó được ghi là **quan sát được**, không phải luật.

Hệ quả cho cách viết: **luật then chốt phải nằm ngay trong thân SKILL.md**, không chỉ nằm sau một
liên kết.

**6. Lệnh trong thân skill phải đi qua \`\${CLAUDE_PLUGIN_ROOT}\`; lệnh trong CI thì KHÔNG.**
Cài plugin rồi thì thư mục làm việc là **dự án của người dùng**, ở đó không có \`scripts/\`. Ngược
lại, CI của họ **không có plugin**, nên khối YAML mẫu giả định script đã được **chép vào repo của
họ**. Hai ngữ cảnh, hai cách viết - chỗ nào cũng nói rõ đang ở ngữ cảnh nào.

---

## Ba dòng không lấy từ trang tài liệu

**F52** (thư mục skill của người dùng tự nạp thành plugin) lấy từ phần trợ giúp của CLI
(\`claude plugin init --help\`, bản ${CLI_VERSION}). **F55** (\`network.hosts\`) lấy từ thông báo
của \`claude plugin validate\`; trang manifest-reference chỉ nói \`network\` là một đối tượng.

Cả hai kiểm chứng được bằng một lệnh trên máy bạn, nhưng nếu bạn chỉ tin trang tài liệu thì đây là
hai dòng cần tự tra lại.

**F58** ngược lại: đọc thử link thiết kế trên máy cho thấy Claude Code đọc nó bằng một bộ công cụ có
tên riêng, nhưng trang tài liệu chỉ nói *"give Claude its URL"* (F57), không nêu tên công cụ nào. Nên
skill chỉ dặn "đưa link cho công cụ đọc artifact mà phiên này có", không gọi đích danh, không khai
miễn hỏi cho nó - người dùng sẽ được hỏi quyền ở lần đọc đầu.

---

## Cách kiểm lại bảng này

\`\`\`bash
claude --version                      # phải ≥ phiên bản tối thiểu ở cột 4
claude plugin validate . --strict     # khoá lạ, thiếu metadata → thoát 1
claude plugin eval .                  # chạy bộ ca kiểm trong evals/
node --test "tests/*.test.mjs"        # bài kiểm của gói, gồm cả phép so bảng này với repo
\`\`\`

Tài liệu của Claude Code đổi thì **cột 3 và cột 4** sai mà không có gì đỏ - đó là thứ không kiểm
được bằng máy, nên nó được ghi là nợ chứ không giả vờ đã canh. Cột 5 thì có máy canh.
Lần đối chiếu gần nhất: bản **${FETCHED}**.
`

/* ---------------------------------------------------------------------- CLI */

if (process.argv[1]?.endsWith('feature-usage.mjs')) {
  const root = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
  const target = join(root, 'docs', 'claude-code-features.md')
  if (process.argv.includes('--write')) {
    writeFileSync(target, renderDoc(root), 'utf8')
    console.log('đã sinh lại', target)
  } else {
    const same = existsSync(target) && read(target) === renderDoc(root).replaceAll('\r\n', '\n')
    console.log(same ? 'Khớp.' : 'LỆCH - chạy lại với --write')
    process.exit(same ? 0 : 1)
  }
}
