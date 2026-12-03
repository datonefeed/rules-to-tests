# Lỗi đã biết - rules-to-tests

Những chỗ đã biết là chưa đúng ở v0.3.0, tìm ra bằng các lượt dùng thử độc lập và hội đồng soát.
Không chỗ nào thuộc loại **nặng** - báo xanh trên thứ hỏng, mất hoặc ghi đè dữ liệu người dùng, hay
lệnh chính không chạy được. Lỗi nặng thì được sửa trước khi phát hành, không ghi vào đây.

## Dự kiến sửa ở 0.3.1

- **K1 (nhẹ).** `/rules-to-tests:new` dặn "thiếu `id` thì hỏi người dùng, đừng tự điền", nhưng dưới
  `claude -p` không hỏi được, nên model tự đặt mã (có nói ra). Skill cần một nhánh cho chế độ không
  tương tác. *Cách tránh:* truyền mã luật ngay trong lời gọi.
- **K2 (nhẹ).** Mẫu dò model sinh ra có thể rất khó đọc bằng mắt (một lượt thử ra một regex hơn 200
  ký tự với lookbehind lồng nhau). Kiểm ngược vẫn chạy thật và `RULES.md` có giải thích, nhưng người
  sau muốn sửa luật thì gần như phải viết lại. *Cách tránh:* tách thành nhiều mục `forbid` đơn giản.

## Giới hạn có chủ ý

- **Mẫu cấm (`forbid`) dò cả chú thích.** Một câu chú thích chép nguyên văn thứ bị cấm làm luật đỏ.
  Đó là giá có chủ ý: mọi cách gỡ chú thích đã thử đều có lúc nuốt nhầm code, và vi phạm nằm trong
  phần bị nuốt thì luật xanh. Viết lại câu chú thích, hoặc làm mẫu hẹp hơn. Xem
  [decisions/0002](decisions/0002-chu-thich-forbid-require.md).
- **Mẫu bắt buộc (`require`) gỡ chú thích THỪA.** `//` trong chuỗi (`"http://…"`) và `#` sau khoảng
  trắng (` #id` trong CSS) cũng bị gỡ, nên luật bắt buộc có thể đỏ oan ở đó - không bao giờ xanh giả.
  Mẫu bắt buộc nằm đúng trên dòng như vậy thì đổi mẫu, hoặc khai `keepComments: true` nếu luật nói về
  chính chú thích.
- **Chưa đo trên `.vue`, `.svelte`, `.html`.** Bộ ca phá của hội đồng gồm JS, JSX, CSS, Python. Hướng
  của hai quy tắc trên không phụ thuộc ngôn ngữ (không gỡ / gỡ thừa), nên không có đường xanh giả mới
  được dự đoán - nhưng chưa có số đo.
