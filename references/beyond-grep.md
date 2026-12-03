# Giới hạn của việc dò mẫu chuỗi

`rule-lint.mjs` và các bài kiểm sinh bởi `new-rule-test.mjs` đều dò **mẫu chuỗi trên mã nguồn**.
Cách này bắt được nhiều hơn người ta tưởng, và ít hơn người ta mong. Biết ranh giới thì không bị bất
ngờ.

## Nó bắt tốt

- Gọi một hàm hoặc một tên bảng cụ thể ở nơi không được phép.
- Thiếu một chuỗi bắt buộc (tên cột, một lời gọi khởi tạo).
- Hai file phải giống hệt nhau.
- File vượt ngưỡng dòng.
- Mẫu cú pháp cố định: một cách nối chuỗi, một cách gọi thư viện.

Điểm chung: **cái cần tìm xuất hiện nguyên văn trong mã nguồn.**

## Nó bắt kém hoặc không bắt được

| Trường hợp | Vì sao | Làm gì |
|---|---|---|
| Tên dựng lúc chạy: `db.table(name)` | tên không có trong mã nguồn | kiểm ở tầng thấp hơn - bọc hàm truy cập và cấm gọi thẳng thư viện |
| Gọi gián tiếp qua nhiều lớp | phải lần theo luồng | giới hạn **lối vào**: cấm nhập khẩu mô-đun đó từ ngoài vùng cho phép |
| Luật phụ thuộc kiểu dữ liệu | mẫu chuỗi không biết kiểu | dùng trình kiểm kiểu, đó là việc của nó |
| Luật về thứ tự thực hiện | nằm ở hành vi, không nằm ở hình thức | bài kiểm chức năng |
| Mã đã nén | không còn tên gốc | kiểm trước khi nén |
| Cần hiểu ý định | máy không phán được | để cho người rà |

## Khi nào nên nâng lên phân tích cú pháp

Ba dấu hiệu:

1. Mẫu dò của bạn **dài hơn ba dòng** và phải xử lý khoảng trắng, xuống dòng, thứ tự tham số.
2. Bạn phải thêm ngoại lệ **cho những chỗ không thật sự vi phạm** - tức là mẫu đang báo nhầm.
3. Luật cần biết **ngữ cảnh**: biến này từ đâu tới, hàm này được gọi ở đâu.

Lúc đó dùng một trình phân tích cú pháp thật. Giữ nguyên cấu trúc đã có - mã luật, phần "vì sao",
danh sách ngoại lệ, hai bài kiểm canh chính nó - chỉ thay phần dò. Chi phí chuyển đổi thấp nếu bạn
đã tách phần dò khỏi phần báo cáo ngay từ đầu.

Đừng nâng cấp sớm. Phần lớn luật đáng viết đều rơi vào nhóm "bắt tốt" ở trên, và một mẫu chuỗi mười
dòng chạy hôm nay có ích hơn một trình phân tích hoàn hảo viết tháng sau.

## Một kiểu hỏng cần biết

**Luật vẫn xanh vì không còn quét được file nào.** Đổi tên thư mục nguồn, đổi đuôi file, chuyển sang
cấu trúc kho mã khác - phạm vi quét trượt hết, và bài kiểm báo xanh mãi mãi.

Đây là kiểu hỏng tệ nhất vì nó **trông giống đang bảo vệ bạn**. Cả hai công cụ trong skill này đều
sinh sẵn một bài kiểm chặn chuyện đó:

```js
assert.ok(targetFiles().length > 0, 'phạm vi quét rỗng - luật đang không canh gì cả')
```

Đừng xoá nó khi dọn code.

## Nói thật trong hồ sơ luật

Mỗi luật nên ghi một dòng **"bài kiểm này KHÔNG bắt được gì"**
([templates/rule-record.template.md](../templates/rule-record.template.md)). Người đọc cần biết
màu xanh kia nghĩa là gì - và quan trọng hơn, nó **không** nghĩa là gì.
