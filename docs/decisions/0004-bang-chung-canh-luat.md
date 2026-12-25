# 0004 - Bằng chứng nằm cạnh luật, và Claude nghe được vi phạm lúc vừa ghi file

- **Ngày:** 2026-12-24
- **Trạng thái:** đề xuất, đã làm trên nhánh phát triển

## Bối cảnh

Tài liệu của gói nói thẳng ba chỗ hở:

1. *"`rule-lint.mjs` không kiểm tra rằng mẫu dò của bạn có nghĩa."* Kiểm ngược chữa chuyện đó, nhưng làm
   bằng tay một lần, và không ai làm lại khi mẫu bị sửa.
2. *"Lần thứ ba thì thành bài kiểm"* - số lần đó lấy từ trí nhớ.
3. Hook cuối lượt nói qua `systemMessage`. Theo tài liệu hooks, trường đó hiện cho **người dùng**; Claude
   không nhận được.

Đo ngay trên luật của chính repo này, trước khi sửa: `HOOK-02` xanh với `import … from 'child_process'` và
`import https from 'https'` (chỉ bắt khi có tiền tố `node:`); `HOOK-01` xanh với `const { exit } = process`
và đỏ oan với `process.exit( 0 )`. Mẫu ví dụ trong `skills/new` xanh khi chuỗi viết bằng dấu huyền và khi
lệnh tách ra một biến có dấu `;`.

## Quyết định

- **File riêng `rules.proof.json`**, không thêm khoá vào `rules.json`. Thêm khoá thì `rule-lint` bản cũ
  báo "khoá lạ" và dừng, tức là phải lên `rules.json v2` ở cả ba repo của bộ. File riêng thì bản cũ không
  biết tới nó và vẫn chạy.
- **Viết lại bằng máy, chỉ những cách vô tình**, đúng phạm vi chống đã khai.
- **`LỌT` và `ĐỎ OAN` đều đỏ**, trừ khi khai `accept` có ngày. Chỉ báo `LỌT` thì người ta nới mẫu tới khi
  hết lọt, và đỏ oan khắp nơi.
- **`rule-history` không kết luận thay người đọc.** Nó in từng commit và nói "NẾU là vi phạm thật".
- **Thêm hook `PostToolUse`** (`hooks/edit-feedback.mjs`) dùng `additionalContext`. Vẫn không bao giờ chặn.

## Đã cân và bỏ

- **Hook `Stop` chặn lượt trả lời khi còn vi phạm.** Trái luật số 3 của phần plugin, và lý do của luật đó
  còn nguyên. CI là chỗ chặn.
- **Chỉ dặn trong skill "hãy thử nhiều cách viết".** Đó là thêm một luật phải nhớ.

## Còn nợ

- Bảng tính năng (`tests/lib/feature-usage.mjs`) là file dùng chung ba repo nên chưa thêm dòng cho
  `matcher` và `additionalContext`. Nguồn: https://code.claude.com/docs/en/hooks.md (đọc ngày 2026-12-24).
- `checkHookDependency` trong `tests/lib/skill-suite.mjs` cũng chỉ dò `'node:child_process'` viết nháy
  đơn, nên có đúng lỗ của `HOOK-02`. Cũng là file dùng chung.
