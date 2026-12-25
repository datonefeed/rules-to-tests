#!/usr/bin/env node
/**
 * Hook NHẮC cuối lượt, không chặn.
 *
 * Nhắc gì: mã nguồn trong thư mục làm việc đang vi phạm một luật đã khai trong `rules.json`.
 * Nhắc ngay lúc vừa sửa xong thì rẻ hơn nhiều so với lúc CI đỏ, mà lại không cản ai.
 *
 * Ba luật tự áp cho chính mình:
 *
 *   1. KHÔNG BAO GIỜ CHẶN. Luôn thoát 0. Sự kiện `Stop` CHẶN ĐƯỢC bằng mã thoát 2 - file này
 *      không bao giờ trả 2, kể cả khi hỏng. Một hook chặn lượt trả lời vì một luật kiến trúc là
 *      một hook sẽ bị gỡ trong tuần đầu.
 *   2. KHÔNG GHI VÀO DỰ ÁN CỦA BẠN, KHÔNG GỌI MẠNG. Thư mục làm việc chỉ được ĐỌC. Nó có ghi
 *      đúng một file nhỏ NGOÀI dự án (thư mục dữ liệu của plugin, không có thì thư mục tạm),
 *      chứa một chữ ký để khỏi nhắc lại y nguyên một câu ở mọi lượt.
 *   3. IM KHI KHÔNG ĐƯỢC MỜI. Chọn tham gia = thư mục làm việc có `rules.json`. Chưa có thì dự án
 *      chưa khai luật nào, và hook không có quyền đưa ra ý kiến không ai hỏi.
 *
 * Nó cũng im khi bộ luật ĐANG XANH - chỉ nói khi có vi phạm, hoặc khi `rules.json` hỏng tới mức không luật
 * nào chạy được.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'

const MAX_SHOWN = 4
/* Claude Code giết hook ở giây thứ 8 (hooks.json) và không ai biết. Tự dừng trước đó thì còn nói ra được. */
const LIMIT_MS = 5000

/**
 * `session_id` từ dữ liệu Claude Code gửi vào stdin (trường chung của mọi hook). Không có, là bàn
 * phím, hay JSON hỏng thì trả null - hook không bao giờ được chết vì đầu vào.
 */
function sessionIdFromStdin() {
  try {
    if (process.stdin.isTTY) return null
    const id = JSON.parse(readFileSync(0, 'utf8'))?.session_id
    return typeof id === 'string' && id.length > 0 ? id : null
  } catch {
    return null
  }
}

function quiet() {
  process.exit(0)
}

/*
 * Không nhắc lại y nguyên một câu ở mọi lượt.
 *
 * Hook này chạy ở sự kiện `Stop`, tức là cuối MỖI lượt trả lời. Một dự án đang có một vi phạm chờ sửa sẽ nhận
 * đúng một khối cảnh báo ở cuối từng lượt, cả buổi - và người dùng học cách phớt lờ nó, rồi phớt lờ luôn lần
 * nó báo thứ mới. Chỉ nói khi chữ ký ĐỔI, hoặc khi sang phiên mới: trong `claude -p` câu nhắc không tới người
 * dùng mà chữ ký vẫn bị ghi là "đã nói".
 *
 * Chữ ký RỖNG = dự án đang sạch: xoá mục cũ. Không xoá thì vi phạm đã sửa rồi quay lại y nguyên bị coi là "đã
 * nói" (K11).
 */
function shouldSpeak(root, signature) {
  const store = join(process.env.CLAUDE_PLUGIN_DATA || tmpdir(), 'rule-lint-warning.json')
  let seen = {}
  try {
    seen = JSON.parse(readFileSync(store, 'utf8')).byCwd ?? {}
  } catch {
    seen = {}
  }
  const session = sessionIdFromStdin()
  const prev = typeof seen[root] === 'string' ? { sig: seen[root], session: null } : seen[root]
  if (signature === '' && prev === undefined) return false
  if (signature !== '' && prev?.sig === signature && (session === null || prev.session === session)) return false
  try {
    mkdirSync(dirname(store), { recursive: true })
    /* Gỡ mục cũ rồi mới thêm: ghi đè giữ nguyên VỊ TRÍ của khoá, nên dự án đang dùng vẫn bị coi là cũ nhất
       và bị loại khi có dự án thứ 51 - rồi bị nhắc lại y nguyên. */
    delete seen[root]
    if (signature !== '') seen[root] = { sig: signature, session }
    writeFileSync(store, JSON.stringify({ byCwd: Object.fromEntries(Object.entries(seen).slice(-50)) }), 'utf8')
  } catch {
    /* không ghi được thì thôi, vẫn nói */
  }
  return signature !== ''
}

function say(text) {
  process.stdout.write(JSON.stringify({ systemMessage: `[rules-to-tests] ${text}` }))
  process.exit(0)
}

try {
  const { findRulesRoot, runRules, validateConfig } = await import(
    new URL('../scripts/rule-lint.mjs', import.meta.url).href
  )
  const cwd = process.cwd()
  const root = findRulesRoot(cwd)
  if (root === null) quiet()
  const configPath = join(root, 'rules.json')

  /* Đường dẫn script phải lấy từ BIẾN MÔI TRƯỜNG, không viết ${CLAUDE_PLUGIN_ROOT} vào chuỗi: ở file .mjs đó là
     nội suy JavaScript, và nó sẽ văng ReferenceError ngay khi hook chạy. Đứng ở thư mục con thì phải chỉ rõ file
     cấu hình, không thì lệnh chép ra báo "không thấy rules.json". */
  const script = join(process.env.CLAUDE_PLUGIN_ROOT ?? '.', 'scripts', 'rule-lint.mjs')
  const command = `node "${script}"${root === cwd ? '' : ` --config "${configPath}"`}`

  /*
   * Cấu hình hỏng thì PHẢI NÓI. Bản trước im ở mọi kiểu hỏng trừ version lạ, với lý do "đó là việc của
   * rule-lint lúc họ chạy nó" - nhưng người dựa vào hook thì không chạy nó, và im trông y hệt "không có vi
   * phạm". Gõ `file` thay cho `files` là cả bộ luật ngừng canh mà không ai biết (đánh giá ngoài 2026-12-25).
   */
  let config
  let broken
  try {
    config = JSON.parse(readFileSync(configPath, 'utf8'))
    broken = validateConfig(config)
  } catch (err) {
    broken = [`không đọc được: ${err.message}`]
  }
  if (broken.length > 0) {
    if (!shouldSpeak(root, `cấu hình:${broken.join('|')}`)) quiet()
    const rest = broken.length > 1 ? `\n  - …và ${broken.length - 1} lỗi nữa` : ''
    say(`rules.json đang hỏng, nên KHÔNG luật nào được canh:\n  - ${broken[0]}${rest}\n  Xem đầy đủ: ${command}`)
  }

  const out = runRules(config, root, { limitMs: LIMIT_MS })
  const signature = out.violations.map((v) => `${v.file}:${v.line ?? ''}:${v.message}`).sort()
  if (!shouldSpeak(root, signature.length === 0 ? '' : JSON.stringify(signature))) quiet()

  const shown = out.violations.slice(0, MAX_SHOWN)
  const more = out.violations.length - shown.length
  const lines = shown.map((v) => `  - ${v.file}${v.line ? ':' + v.line : ''}  ${v.message}`)
  if (more > 0) lines.push(`  - …và ${more} chỗ nữa`)

  // Mỗi luật tồn tại vì một lý do - in kèm, vì câu báo không nói vì sao sẽ bị bỏ qua.
  const why = [...new Set(out.results.filter((r) => r.violations.length > 0).map((r) => r.rule.why))]
    .slice(0, 2)
    .map((w) => `  vì sao: ${w}`)

  say(
    `${out.violations.length} chỗ đang vi phạm luật của dự án:\n` +
      [...lines, ...why].join('\n') +
      `\n  Xem đầy đủ: ${command}`
  )
} catch {
  quiet()
}
