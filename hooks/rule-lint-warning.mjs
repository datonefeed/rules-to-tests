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
 * Nó cũng im khi bộ luật ĐANG XANH - chỉ nói khi có vi phạm.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'

const MAX_SHOWN = 4

function quiet() {
  process.exit(0)
}

try {
  const cwd = process.cwd()
  const configPath = join(cwd, 'rules.json')
  if (!existsSync(configPath)) quiet()

  const { runRules, validateConfig, checkContract } = await import(
    new URL('../scripts/rule-lint.mjs', import.meta.url).href
  )

  let config
  try {
    config = JSON.parse(readFileSync(configPath, 'utf8'))
  } catch {
    quiet() // rules.json hỏng là việc của rule-lint khi người ta chạy nó, không phải của hook
  }
  /*
   * Version LẠ thì PHẢI NÓI, không được im.
   *
   * `validateConfig` trả lỗi cho cả hai trường hợp, và bản đầu gộp chúng vào một nhánh `quiet()`.
   * Hệ quả: người dùng nâng định dạng `rules.json` lên v2, hook im hoàn toàn, và họ tưởng mọi luật
   * vẫn đang được canh. Cấu hình HỎNG thì im là đúng (việc của `rule-lint` lúc họ chạy nó); cấu
   * hình đúng mà công cụ quá cũ thì im là sai.
   */
  const contract = checkContract(config?.contract)
  if (!contract.ok) {
    console.log(JSON.stringify({ systemMessage: `[rules-to-tests] ${contract.message}` }))
    process.exit(0)
  }
  if (validateConfig(config).length > 0) quiet()

  const out = runRules(config, cwd)
  if (!out || out.violations.length === 0) quiet()

  /*
   * Không nhắc lại y nguyên một câu ở mọi lượt.
   *
   * Hook này chạy ở sự kiện `Stop`, tức là cuối MỖI lượt trả lời. Một dự án đang có một vi phạm
   * chờ sửa sẽ nhận đúng một khối cảnh báo ở cuối từng lượt, cả buổi - và người dùng học cách
   * phớt lờ nó, rồi phớt lờ luôn lần nó báo thứ mới. Chỉ nói khi tập vi phạm ĐỔI.
   * Chữ ký lưu theo từng thư mục làm việc, ngoài dự án của bạn.
   */
  const signature = JSON.stringify(
    out.violations.map((v) => `${v.file}:${v.line ?? ''}:${v.message}`).sort()
  )
  const store = join(process.env.CLAUDE_PLUGIN_DATA || tmpdir(), 'rule-lint-warning.json')
  let seen = {}
  try {
    seen = JSON.parse(readFileSync(store, 'utf8')).byCwd ?? {}
  } catch {
    seen = {}
  }
  if (seen[cwd] === signature) quiet()
  try {
    mkdirSync(dirname(store), { recursive: true })
    const entries = Object.entries({ ...seen, [cwd]: signature }).slice(-50)
    writeFileSync(store, JSON.stringify({ byCwd: Object.fromEntries(entries) }), 'utf8')
  } catch {
    /* không ghi được thì thôi, vẫn nói */
  }

  const shown = out.violations.slice(0, MAX_SHOWN)
  const more = out.violations.length - shown.length
  const lines = shown.map((v) => `  - ${v.file}${v.line ? ':' + v.line : ''}  ${v.message}`)
  if (more > 0) lines.push(`  - …và ${more} chỗ nữa`)

  // Đường dẫn script phải lấy từ BIẾN MÔI TRƯỜNG, không viết ${CLAUDE_PLUGIN_ROOT} vào chuỗi:
  // ở file .mjs đó là nội suy JavaScript, và nó sẽ văng ReferenceError ngay khi hook chạy.
  const script = join(process.env.CLAUDE_PLUGIN_ROOT ?? '.', 'scripts', 'rule-lint.mjs')

  // Mỗi luật tồn tại vì một lý do - in kèm, vì câu báo không nói vì sao sẽ bị bỏ qua.
  const why = [...new Set(out.results.filter((r) => r.violations.length > 0).map((r) => r.rule.why))]
    .slice(0, 2)
    .map((w) => `  vì sao: ${w}`)

  process.stdout.write(
    JSON.stringify({
      systemMessage:
        `[rules-to-tests] ${out.violations.length} chỗ đang vi phạm luật của dự án:\n` +
        lines.join('\n') +
        (why.length ? '\n' + why.join('\n') : '') +
        `\n  Xem đầy đủ: node "${script}"`,
    })
  )
  process.exit(0)
} catch {
  quiet()
}
