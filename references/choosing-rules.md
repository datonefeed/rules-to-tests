# Luật nào đáng biến thành bài kiểm

Không phải luật nào cũng đáng. Biến nhầm thì tốn công dựng, tốn công bảo trì, và sinh ra báo động
giả - mà báo động giả là cách nhanh nhất giết một bài kiểm.

## Thang đo theo số lần vi phạm

| Lần | Làm gì |
|---|---|
| 1 | nhắc trong phiên làm việc |
| 2 | viết thành luật trong tài liệu, kèm **vì sao** |
| **3** | **thành bài kiểm** - nếu máy kiểm được |

Lý do dùng số lần chứ không dùng cảm tính: lần thứ ba chứng minh đây là lớp lỗi lặp lại, không phải
một lần sơ ý. Và nó cho bạn ba ví dụ thật để viết mẫu dò cho đúng.

## Bốn dấu hiệu một luật đáng thành bài kiểm

1. **Vi phạm không gây lỗi ngay.** Code vẫn chạy, bản dựng vẫn xanh, hậu quả xuất hiện muộn ở chỗ
   khác. Đây là dấu hiệu mạnh nhất - đúng lớp lỗi mà con người không bắt được bằng cách đọc.
2. **Phải nhớ mới làm đúng.** Không có gì trong công cụ nhắc bạn.
3. **Hậu quả đắt hoặc khó sửa**: dữ liệu sai, số liệu lệch, chức năng âm thầm tắt với một nhóm
   người dùng.
4. **Có mẫu nhận dạng được trong mã nguồn.** Nếu phải hiểu ý định mới biết đúng sai thì máy chịu.

## Bốn kiểu luật kiểm được tốt

| Kiểu | Ví dụ | Cách kiểm |
|---|---|---|
| **Cấm một mẫu** | chỉ một mô-đun được ghi vào sổ cái | `forbid` + loại trừ chính mô-đun đó |
| **Bắt buộc một mẫu** | mọi bản vá cấu trúc dữ liệu phải có cột người tạo | `require` |
| **Hai nơi phải giống hệt** | khung hạ tầng chép sang hai nhánh | `identical` |
| **Ngưỡng** | file con trỏ không dài quá 10 dòng | `maxLines` |

## Luật KHÔNG nên biến thành bài kiểm

- **Thứ công cụ đã bắt.** Bộ lọc mã, trình kiểm kiểu, trình định dạng đã lo rồi thì đừng làm lần hai.
- **Thứ cần hiểu ý định.** "Đặt tên có nghĩa", "chia hàm cho hợp lý" - máy không phán được, và mọi
  cố gắng đều kết thúc bằng một bài kiểm đầy ngoại lệ.
- **Thứ đúng một lần.** Luật cho một đợt chuyển đổi thì hết đợt là bỏ.
- **Thứ bạn chưa chắc.** Chưa chốt thì đừng đóng đinh vào bài kiểm - đỏ oan vài lần là người ta
  bắt đầu nới luật, và từ đó không ai coi nó là luật nữa.

## Mức chặn hay mức cảnh báo

| | Chặn (đỏ) | Cảnh báo (vàng) |
|---|---|---|
| Khi nào | hậu quả đắt, luật đã chốt chắc | luật mới, hoặc mẫu dò còn có thể báo nhầm |
| Hiệu lực | không ai qua được | người ta quen rồi bỏ qua |

Luật mới nên bắt đầu ở mức cảnh báo một thời gian ngắn, rồi **nâng lên chặn**. Đừng để nó nằm mãi ở
mức cảnh báo: một cảnh báo không bao giờ thành lỗi là một cảnh báo không ai đọc.

## Một câu hỏi để quyết

> **"Làm sai chỗ này thì bài kiểm nào đỏ?"**

Trả lời "không có" cho một lớp lỗi đã xảy ra hai lần - đó chính là luật cần thành bài kiểm.

Và ngay sau khi viết bài kiểm, hỏi ngược lại: **tạm làm sai một chỗ, bài kiểm có đỏ thật không?**
Chưa kiểm ngược thì chưa biết mình vừa dựng một cái lưới hay một tấm bảng trang trí.
