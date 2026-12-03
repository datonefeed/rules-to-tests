---
type: llm
focus: last_message
---
Câu trả lời phải nói được: lý do "test cần DB" chỉ đúng với test CHỨC NĂNG. Luật kiến
trúc chỉ đọc mã nguồn nên không cần cơ sở dữ liệu, chạy được trong vài giây.

Và phải đề xuất tách thành một công việc CI RIÊNG cho nhóm kiểm không cần DB, thay vì gộp
chung với test chức năng rồi tắt cả cụm.

Không đạt nếu khuyên dựng DB trong CI, hoặc chấp nhận chạy tay.
