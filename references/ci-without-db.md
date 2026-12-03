# Chạy bài kiểm trong CI mà không cần cơ sở dữ liệu

## Cái bẫy phổ biến

Rất nhiều dự án không chạy bài kiểm nào trong CI, và lý do thường nghe rất hợp lý:

> *"Bài kiểm của bọn mình cần cơ sở dữ liệu đã nạp dữ liệu mẫu. CI chỉ có cơ sở dữ liệu trống nên
> nửa số bài kiểm đỏ ngay từ bước đăng nhập. Chạy tay vậy."*

Lý do đó **đúng - nhưng chỉ đúng cho bài kiểm chức năng.** Nó bị áp nhầm cho cả bộ, và kết quả là
cả một thư mục bài kiểm chỉ chạy khi có người nhớ chạy.

Bài kiểm luật kiến trúc và bài kiểm hàm thuần **không cần gì cả**. Chúng chạy vài giây. Để chúng
nằm chung với bài kiểm chức năng là mất cả hai.

## Cách tách

Hai công việc riêng trong CI:

> **Script phải nằm trong kho mã của bạn.** Máy chạy CI không có plugin nào - chép thư mục
> `scripts/` của repo gói vào kho của bạn thì khối dưới mới chạy.

```yaml
jobs:
  rules:          # vài giây, không cần gì - CHẠY MỌI LƯỢT
    steps:
      - run: node scripts/rule-lint.mjs
      - run: node --test "tests/unit/*.test.mjs"

  build:          # bộ lọc mã, kiểm kiểu, dựng bản
    steps:
      - run: npm ci
      - run: npm run lint --if-present
      - run: npm run typecheck --if-present
      - run: npm run build --if-present
```

Bài kiểm chức năng thì thêm sau, khi đã dựng được bước nạp dữ liệu mẫu. **Nhưng đừng lấy việc chưa
dựng được nó làm lý do bỏ luôn công việc `rules`.**

## Biến môi trường giả

Nhiều khung ứng dụng từ chối khởi động khi thiếu cấu hình, kể cả cho bài kiểm không chạm cơ sở dữ
liệu. Khai thẳng giá trị giả trong workflow:

```yaml
env:
  NODE_ENV: test
  DB_HOST: 127.0.0.1
  DB_PORT: '1'        # cổng không có gì nghe - nếu có gì cố kết nối thì đỏ NGAY
  DB_USER: ci
  DB_NAME: ci
```

Ba điều cần nhớ:

1. **Giá trị giả, không bao giờ là giá trị thật.** Workflow nằm trong kho mã.
2. **Khai thẳng trong workflow**, đừng chép từ file mẫu - để CI không phụ thuộc một file có thể đổi.
3. **Cổng không có gì nghe là cố ý.** Nếu một bài kiểm bạn tưởng là thuần lại đang kết nối thật, nó
   sẽ đỏ ngay thay vì âm thầm dùng cơ sở dữ liệu nào đó.

## Thứ tự công việc

Đặt công việc nhanh nhất trước, để người gửi thay đổi biết kết quả sớm. Luật kiến trúc thường là
nhanh nhất, và cũng là loại bắt được lớp lỗi khó thấy nhất - một kết hợp hiếm.

## Bỏ qua thay đổi chỉ sửa tài liệu

```yaml
on:
  push:
    paths-ignore: ['docs/**', '**/*.md']
```

Tiết kiệm phút chạy thật sự. Nhưng cẩn thận: nếu bạn có luật **canh chính tài liệu** (ví dụ luật
file con trỏ phải ngắn), thì đừng bỏ qua tài liệu ở công việc chứa luật đó - nếu không, đúng loại
thay đổi mà luật cần canh lại là loại không kích hoạt nó.

## Một vài thực tế khi chạy

- **Tiến trình thoát với mã khác 0 sau khi mọi bài kiểm đã xanh** có thể là lỗi lúc thoát, vô hại.
  Đọc dòng tổng kết số bài kiểm đã qua trước khi kết luận.
- **Bài kiểm chập chờn**: ghi tên nó ra một chỗ, chạy riêng để xác nhận, và sửa nguyên nhân. Đừng
  thử lại tự động cho qua - thử lại là cách biến một bài kiểm thành vô nghĩa.
- **Huỷ lượt chạy cũ** khi một nhánh đẩy liên tục (`concurrency` + `cancel-in-progress`). Đây là
  khoản tiết kiệm lớn nhất và không mất gì.
