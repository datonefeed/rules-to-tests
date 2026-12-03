/**
 * Luật cấm (`forbid`) của BẢN ĐÃ PHÁT HÀNH GẦN NHẤT - mốc của bài kiểm hồi quy
 * `tests/forbid-regression.test.mjs`.
 *
 * Bản mới không được XANH hơn mốc này ở ca nào trong `forbid-cases.json`, trừ ca ghi ở
 * `forbid-exceptions.json` (lý do + ngày). Đây là điều kiện phát hành từ v0.3.1.
 *
 * KHI PHÁT HÀNH một bản mới: sau khi gắn thẻ, thay file này bằng luật cấm của chính bản vừa phát hành
 * (chép NGUYÊN hàm, không viết lại), đổi `BASELINE_TAG`, chạy lại bài kiểm, và dọn `forbid-exceptions.json`
 * (ngoại lệ nào không còn đúng thì bài kiểm tự đỏ). Xem PUBLISH / CONTRIBUTING.
 *
 * Hàm `stripComments` dưới là bản chép NGUYÊN VĂN của `scripts/rule-lint.mjs` ở thẻ `v0.2.0`; bài kiểm
 * đối chiếu nó với thẻ thật khi kho có thẻ (CI lấy đủ lịch sử).
 */
export const BASELINE_TAG = 'v0.2.0'

export function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat((m.match(/\n/g) || []).length))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1')
}

/** v0.2.0: đọc utf8, đổi CRLF thành LF, gỡ chú thích (trừ khi keepComments), rồi dò. */
export function baselineForbid(buf, pattern, flags = '') {
  const raw = buf.toString('utf8').replaceAll('\r\n', '\n')
  return new RegExp(pattern, flags.replace(/g/g, '')).test(stripComments(raw))
}
