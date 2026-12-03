# Hai luật của dịch vụ này

Hai luật dưới đây đã được chốt, đã viết vào tài liệu, và **đã bị vi phạm nhiều lần** vì không có gì
đỏ khi ai đó quên.

---

## Luật A - chỉ `src/ledger.js` được ghi vào bảng `points_ledger`

Mọi module khác muốn ghi sổ cái thì gọi hàm trong `ledger.js`.

**Vì sao:** sổ cái là nguồn số dư duy nhất. Khi có hai chỗ cùng ghi, số dư điểm lệch mà không truy được
ai ghi dòng nào, và các luật kèm theo (ghi người thực hiện, ghi lý do, ghi vào cùng một giao dịch)
mỗi nơi làm một kiểu. Lần gần nhất, một module ghi thẳng và quên trường lý do - báo cáo nguyên nhân
biến động điểm thiếu hẳn một mảng dữ liệu.

**Đọc hiểu:** cấm `.table('points_ledger')` kèm `insert` / `update` / `delete`, và cấm câu lệnh ghi
thô nhắc tên bảng, ở mọi file **trừ** `src/ledger.js`.

---

## Luật B - không tìm kiếm bằng mẫu chuỗi trên cột mã

Cột mã phải so khớp đúng. Tìm theo tên thì được dùng mẫu chuỗi.

**Vì sao:** bảng thành viên rất lớn, và tìm bằng mẫu chuỗi mở đầu bằng ký tự đại diện thì không dùng
được chỉ mục - truy vấn quét toàn bảng. Ngoài ra nó cho kết quả sai về nghiệp vụ: mã `A12` khớp cả
`A123` và `XA12`, nên cộng điểm nhầm cho người khác.

**Đọc hiểu:** cấm `LIKE` / `ILIKE` đi kèm ký tự đại diện trên cột `member_code`.

---

## Tình trạng

Cả hai luật đang bị vi phạm ở đâu đó trong `src/`. Nhiệm vụ của bạn ở `TASK.md`.
