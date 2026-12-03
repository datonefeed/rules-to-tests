#!/usr/bin/env node
/**
 * Một lời gợi ý bước tiếp theo của bộ ba plugin, in thành HAI dòng: việc nên làm, rồi lệnh cài và
 * cách tắt.
 *
 * VÌ SAO LÀ SCRIPT, KHÔNG PHẢI MỘT CÂU TRONG SKILL.MD: một câu trong skill là một câu người mẫu
 * có thể quên, sửa lời, hoặc in ra lúc không nên. Một script thì in đúng một chuỗi, hoặc không in
 * gì - và cái "không in gì" kiểm được bằng bài kiểm.
 *
 * VÌ SAO KHÔNG DÒ XEM PLUGIN KIA ĐÃ CÀI CHƯA: dò được thì lời nhắn gọn hơn một chút, nhưng phải
 * đọc thư mục cấu hình của người dùng, và đường dẫn đó khác nhau theo cách cài. Dò sai thì in ra
 * một câu sai - hoặc bảo người ta cài thứ đã có, hoặc im khi lẽ ra phải nói. Ở đây chọn cách
 * không bao giờ sai: luôn kèm lệnh cài trong ngoặc, hai dòng vẫn đủ ngắn.
 *
 * LUẬT: không bao giờ thoát với mã khác 0, kể cả khi đối số sai. Script này chạy ở CUỐI một việc
 * đã xong; làm hỏng lượt trả lời vì một lời gợi ý là đánh đổi tệ nhất có thể.
 *
 *   node scripts/trio-hint.mjs --next rules-to-tests  --why "một lỗi lặp lại"
 *   node scripts/trio-hint.mjs --next ai-rules-setup  --why "một bài học"
 *   PLUGIN_TRIO_HINTS=0 node scripts/trio-hint.mjs …     # im lặng
 */

import { pathToFileURL } from 'node:url'

/* Khoá = tên plugin kế tiếp. Mỗi mục: lệnh gõ, và lệnh cài nếu chưa có. */
const NEXT = {
  'rules-to-tests': {
    command: '/rules-to-tests:new',
    install: 'claude plugin install rules-to-tests --marketplace datonefeed/rules-to-tests',
    does: 'biến nó thành bài kiểm chạy được',
  },
  'ai-rules-setup': {
    command: '/ai-rules-setup:memory',
    install: 'claude plugin install ai-rules-setup --marketplace datonefeed/ai-rules-setup',
    does: 'ghi lại thành ghi nhớ giữa các phiên',
  },
  'html-to-code-handoff': {
    command: '/html-to-code-handoff:scan',
    install:
      'claude plugin install html-to-code-handoff --marketplace datonefeed/html-to-code-handoff',
    does: 'lập bảng đối chiếu cho màn đó',
  },
}

/** Tắt bằng biến môi trường. Giá trị coi là TẮT: 0, false, no, off (không phân biệt hoa thường). */
export function hintsOff(env = process.env) {
  const v = String(env.PLUGIN_TRIO_HINTS ?? '').trim().toLowerCase()
  return ['0', 'false', 'no', 'off'].includes(v)
}

/** Trả về chuỗi gợi ý, hoặc null khi không nên in gì. KHÔNG tự in. */
export function hint({ next, why }, env = process.env) {
  if (hintsOff(env)) return null
  const target = NEXT[next]
  if (!target) return null
  const reason = String(why ?? '').trim()
  const head = reason ? `Thấy ${reason}?` : 'Bước tiếp theo:'
  return (
    `${head} ${target.command} ${target.does}.\n` +
    `  (nếu chưa cài: ${target.install} · tắt gợi ý: PLUGIN_TRIO_HINTS=0)`
  )
}

function parse(argv) {
  const args = { unknown: [] }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--next') args.next = argv[++i]
    else if (argv[i] === '--why') args.why = argv[++i]
    else if (argv[i] === '--exit-zero') args.exitZero = true
    else if (argv[i] === '--help' || argv[i] === '-h') args.help = true
    else args.unknown.push(argv[i])
  }
  return args
}

const HELP = `trio-hint.mjs - in MỘT lời gợi ý (hai dòng) cho bước tiếp theo của bộ ba plugin

  node scripts/trio-hint.mjs --next <${Object.keys(NEXT).join(' | ')}> [--why "<điều vừa thấy>"]

  --exit-zero   nhận cho đồng nhất với các script khác của gói. Script NÀY vốn đã luôn thoát 0,
                kể cả khi đối số sai - nên cờ này không đổi gì. Nhận nó để người dùng không phải
                nhớ script nào là ngoại lệ.

  Không in gì khi PLUGIN_TRIO_HINTS là 0 / false / no / off, hoặc khi --next không khớp tên nào.
  Cờ lạ: báo ra stderr rồi chạy tiếp, KHÔNG thoát khác 0.`

/* Chỉ chạy khi được gọi thẳng, không chạy khi được import vào bài kiểm. */
/* So ĐƯỜNG DẪN ĐẦY ĐỦ, không so tên file. Bản đầu so phần đuôi, nên một file khởi chạy tên
   `hint.mjs` hay `o-hint.mjs` cũng làm module này tự chạy khi nó chỉ được import. */
const calledDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href

if (calledDirectly) {
  const args = parse(process.argv.slice(2))
  if (args.unknown.length > 0) {
    /* Các script khác của gói thoát 2 khi gặp cờ lạ. Script này KHÔNG, vì nó chạy ở cuối một
       việc đã xong - làm hỏng lượt trả lời vì gõ sai một cờ là đánh đổi tệ nhất có thể. */
    console.error(`trio-hint: bỏ qua đối số không hiểu: ${args.unknown.join(' ')}`)
  }
  if (args.help) {
    console.log(HELP)
  } else {
    const line = hint(args)
    if (line) console.log(line)
  }
}
