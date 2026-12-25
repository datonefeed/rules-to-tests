#!/usr/bin/env node
/**
 * Hook NÓI VỚI CLAUDE ngay sau khi nó ghi một file: file đó đang vi phạm luật nào.
 *
 * VÌ SAO CÓ, khi đã có `rule-lint-warning.mjs`: hook kia nói qua `systemMessage`, và tài liệu nói trường
 * đó hiện cho NGƯỜI DÙNG. Claude - bên vừa viết ra vi phạm - không nghe thấy gì, nên người dùng phải tự
 * chép câu cảnh báo vào khung chat. Ở sự kiện `PostToolUse`, `additionalContext` tới được Claude, ngay
 * cạnh kết quả của lệnh ghi, lúc sửa còn rẻ.
 *
 * Giữ đúng ba luật của hook kia: không bao giờ chặn (luôn thoát 0; file đã ghi xong rồi, đây là một câu
 * báo), không ghi vào dự án, im khi dự án không có `rules.json`.
 *
 * Chỉ kiểm ĐÚNG MỘT file vừa ghi, nên không quét kho. Luật `identical` là việc của lượt quét đầy đủ.
 */
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

const MAX_SHOWN = 6
const LIMIT_MS = 2000

function quiet() {
  process.exit(0)
}

try {
  if (process.stdin.isTTY) quiet()
  const input = JSON.parse(readFileSync(0, 'utf8'))
  const target = input?.tool_input?.file_path
  if (typeof target !== 'string' || target === '') quiet()

  const { checkContent, findRulesRoot, inScope, validateConfig, withLimit } = await import(
    new URL('../scripts/rule-lint.mjs', import.meta.url).href
  )
  const cwd = process.cwd()
  const root = findRulesRoot(cwd)
  if (root === null) quiet()

  /* Đường dẫn THẬT ở cả hai bên: trên macOS `/tmp` là liên kết, so chuỗi thô thì mọi file nằm "ngoài". */
  const full = realpathSync(resolve(cwd, target))
  const rel = relative(realpathSync(root), full).split(sep).join('/')
  if (rel === '' || rel.startsWith('../') || isAbsolute(rel)) quiet()

  /* Cấu hình hỏng hoặc khai version lạ: hook cuối lượt nói ra, một lần mỗi phiên. */
  const config = JSON.parse(readFileSync(join(root, 'rules.json'), 'utf8'))
  if (validateConfig(config).length > 0) quiet()

  const buf = readFileSync(full)
  /* Hết giờ thì im: một mẫu dò chạy mãi mà bắt Claude chờ sau MỖI lần ghi file thì tệ hơn. Hook cuối lượt và
     `rule-lint` nói ra luật nào chưa kiểm xong. */
  const check = withLimit(LIMIT_MS, () =>
    config.rules
      .filter((rule) => inScope(rule, rel) && !rule.allow?.[rel])
      .map((rule) => ({ rule, violations: checkContent(rule, rel, buf).violations }))
      .filter((h) => h.violations.length > 0)
  )
  if (!check.done) quiet()
  const hits = check.value

  /* Một file có vi phạm cũ sẽ được sửa nhiều lần liền. Chỉ nói lại khi tập vi phạm ĐỔI - chữ ký không
     tính số dòng, vì thêm một dòng ở đầu file không phải một vi phạm mới. */
  const store = join(process.env.CLAUDE_PLUGIN_DATA || tmpdir(), 'edit-feedback.json')
  const key = `${input.session_id ?? ''}|${full}`
  const signature = hits.flatMap((h) => h.violations.map((v) => `${v.rule}:${v.message}:${v.match ?? ''}`)).sort().join('\n')
  let seen = {}
  try {
    seen = JSON.parse(readFileSync(store, 'utf8')).seen ?? {}
  } catch {
    seen = {}
  }
  if ((seen[key] ?? '') === signature) quiet()
  try {
    mkdirSync(dirname(store), { recursive: true })
    /* Gỡ mục cũ rồi mới thêm: ghi đè giữ nguyên VỊ TRÍ của khoá, nên file vừa ghi vẫn đứng đầu hàng và là
       thứ bị loại trước - đúng ngược với "giữ những mục gần nhất". */
    delete seen[key]
    const entries = Object.entries({ ...seen, [key]: signature }).filter(([, v]) => v !== '').slice(-200)
    writeFileSync(store, JSON.stringify({ seen: Object.fromEntries(entries) }), 'utf8')
  } catch {
    /* không ghi được thì thôi, vẫn nói */
  }
  if (hits.length === 0) quiet()

  const total = hits.reduce((n, h) => n + h.violations.length, 0)
  const lines = []
  let left = MAX_SHOWN
  for (const { rule, violations } of hits) {
    lines.push(`${rule.id} - ${rule.title}`, `  vì sao: ${rule.why}`)
    for (const v of violations.slice(0, Math.max(left, 1))) lines.push(`  ${rel}${v.line ? ':' + v.line : ''}  ${v.message}`)
    left -= violations.length
  }
  if (total > MAX_SHOWN) lines.push(`  (tổng cộng ${total} chỗ, trên đây chỉ in một phần)`)

  process.stdout.write(
    JSON.stringify({
      systemMessage: `[rules-to-tests] đã báo Claude: ${rel} vi phạm ${hits.map((h) => h.rule.id).join(', ')}`,
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        /* Hai câu dặn dưới đây đến từ một lượt thử thật (2026-12-24, 4 lượt nhận câu báo): cả ba lượt tự
           sửa đều kể với người dùng là hook đã CHẶN bản đầu, trong khi file đã ghi xong; và 3/4 lượt
           chuyển sang tiếng Anh dù người dùng viết tiếng Việt, còn các lượt không nhận câu báo thì không. */
        additionalContext:
          'File vừa ghi vi phạm luật khai trong rules.json của dự án này. Đây là câu nhắc, không phải lệnh ' +
          `chặn: file đã được ghi xong.\n${lines.join('\n')}\n` +
          'Sửa code cho đúng luật, và vẫn trả lời người dùng bằng ngôn ngữ họ đang dùng. Đừng nới mẫu dò ' +
          'trong rules.json. Nếu chỗ này chính đáng phải phá lệ, hỏi người dùng trước khi thêm vào "allow" kèm lý do và ngày.',
      },
    })
  )
  process.exit(0)
} catch {
  quiet()
}
