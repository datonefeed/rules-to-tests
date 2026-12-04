---
name: rules-to-tests
description: Biến những luật hay bị quên thành bài kiểm tự động chạy được - luật kiến trúc, luật dữ liệu, luật tài liệu - để vi phạm đỏ ngay trên máy thay vì chờ người soát. Dùng khi một luật đã bị vi phạm lần thứ ba, khi muốn canh "chỉ một nơi được ghi vào bảng này", "mọi bảng phải có cột người tạo", "hai nhánh phải giống hệt nhau", khi cần chạy bài kiểm trong CI mà không có cơ sở dữ liệu, hoặc khi cần kiểm định kỳ những thứ hỏng lúc bạn không làm gì. Gồm cách chọn luật đáng dựng, bốn kiểu kiểm được, bước kiểm ngược bắt buộc, luật về danh sách ngoại lệ phải có ngày, và cách tách công việc CI không cần cơ sở dữ liệu. Từ khoá - architecture test, fitness function, luật kiến trúc, lint tự viết, CI không có DB.
license: SEE LICENSE IN LICENSE
compatibility: Bản rút gọn, một file, không cần công cụ gì. Bản đầy đủ (hai công cụ Node - một trình chạy luật khai báo và một trình sinh bài kiểm, 6 trang tham khảo, 5 mẫu, một dự án mẫu đã cài sẵn vi phạm) cần Node 18 trở lên và nằm trong repo gốc.
metadata:
  package-version: "0.3.1"
  full-package: rules-to-tests (repo gốc có scripts/, references/, templates/, examples/)
  rule-kinds: "4"
---

# Biến luật thành bài kiểm

Có một lớp luật mà người (và agent) quên đi quên lại. Vài ví dụ quen thuộc: *chỉ một nơi được ghi
vào sổ cái*, *đừng tìm bằng mẫu chuỗi trên cột mã*, *hai bản cấu hình chép tay phải giống hệt*. Viết vào tài liệu lần thứ
ba cũng không ai nhớ - vì **không có gì đỏ khi vi phạm**.

| Lần vi phạm | Làm gì |
|---|---|
| 1 | nhắc trong phiên |
| 2 | viết thành luật, kèm vì sao |
| **3** | **thành bài kiểm** - nếu máy kiểm được |

---

## 1. Chọn luật - không phải luật nào cũng đáng

**Bốn dấu hiệu đáng:** vi phạm không gây lỗi ngay (bản dựng vẫn xanh) · phải nhớ mới làm đúng · hậu
quả đắt hoặc khó sửa · có mẫu nhận dạng được trong mã nguồn.

**Bốn dấu hiệu không nên:** công cụ sẵn có đã bắt · cần hiểu ý định mới phán được · chỉ đúng một lần
· bạn chưa chắc luật này đúng (đóng đinh sớm rồi đỏ oan vài lần là người ta bắt đầu nới).

**Bốn kiểu kiểm được tốt:**

| Kiểu | Khi nào |
|---|---|
| cấm một mẫu | "không chỗ nào được làm X, trừ một nơi" |
| bắt buộc một mẫu | "mọi file loại này phải có Y" |
| hai nơi phải giống hệt | "khung hạ tầng hai nhánh không được lệch" |
| ngưỡng | "file con trỏ không được dài quá N dòng" |

---

## 2. Dựng - bốn phần, thiếu một là chưa dựng được

| Phần | Là gì | Vì sao bắt buộc |
|---|---|---|
| mã | ví dụ `ARCH-01` | để câu báo lỗi trỏ về đúng một chỗ |
| tiêu đề | một câu mệnh lệnh | người đọc câu báo phải hiểu ngay |
| **vì sao** | **tốt nhất là chỗ nó đã hỏng thật, kèm ngày** | luật không nói vì sao sẽ bị **nới** ở lần phiền đầu tiên |
| phạm vi | glob file áp dụng + nơi được phép phá lệ | luật không có phạm vi là luật đỏ oan |

Hãy làm **vì sao** thành một trường bắt buộc của công cụ, không phải một khuyến nghị. Đó là cách
biến một lời khuyên về văn hoá thành một thứ không bỏ qua được.

Một bài kiểm đọc mã nguồn nên có sẵn: **mẫu cấm đỏ khi khớp ở toàn văn HOẶC ở bản đã gỡ chú thích**
(gỡ chú thích bằng regex có lúc nuốt nhầm code - `"image/*"` mở một "chú thích" tới khối `/**` kế tiếp -
nên phải dò cả toàn văn; còn chú thích chèn giữa tên bị cấm thì chỉ bản đã gỡ mới thấy) · **mẫu bắt
buộc dò sau khi gỡ thừa chú thích** (giữ đúng số dòng) ·
danh sách ngoại lệ · câu báo lỗi **mang theo lý do của luật** · và hai ca canh chính nó (xem mục 5).

---

## 3. KIỂM NGƯỢC - bắt buộc, đừng bỏ

Chạy ba lần, giữ cả ba kết quả:

| Lần | Làm gì | Phải ra |
|---|---|---|
| 1 | chạy trên code hiện tại | **ĐỎ** nếu luật đang bị vi phạm thật |
| 2 | sửa chỗ vi phạm | **XANH** |
| 3 | cố ý làm sai lại, theo **một đường khác** với lần 1 | **ĐỎ** |

Lần 3 phải đi đường khác: nếu vi phạm gốc là câu lệnh thô thì lần này dùng trình dựng truy vấn, và
ngược lại. Lặp lại đúng vi phạm cũ thì bạn mới chứng minh mẫu dò khớp đúng một chuỗi, chưa chứng
minh nó là một cái lưới.

Chưa làm bước này thì bạn chưa biết mình vừa dựng cái gì: **một bài kiểm luôn xanh trông giống hệt
một bài kiểm đang bảo vệ bạn.**

---

## 4. Ngoại lệ - chỗ luật chết nếu làm sai

Gặp chỗ chính đáng phải phá lệ: **đừng nới mẫu dò.** Nới một lần là lỏng với **mọi** file, kể cả
những file chưa ai viết - và không ai nhớ ra để siết lại.

Thêm đúng file đó vào danh sách ngoại lệ, kèm **lý do VÀ ngày**:

```js
const ALLOW = {
  'src/legacy/importer.js': 'script nhập liệu một lần, gỡ sau đợt chuyển dữ liệu - 2026-03-18',
}
```

Hãy làm phép kiểm **đỏ khi ngoại lệ thiếu ngày**: ngoại lệ không ngày thì không ai rà lại bao giờ.

Phân biệt hai thứ hay bị lẫn: *loại trừ khỏi phạm vi* là **luật không áp** cho nhóm file đó (file
kiểm thử, mã sinh tự động). *Ngoại lệ* là **luật có áp, nhưng chỗ này được tha, vì lý do này, từ
ngày này**. Chọn nhầm là mất dấu vết của một món nợ.

---

## 5. Hai ca canh chính bài kiểm

Mỗi bài kiểm luật nên mang theo hai ca kiểm chính nó. Đừng xoá chúng khi dọn code:

1. **Ngoại lệ phải có ngày** - thiếu ngày là đỏ.
2. **Phạm vi quét không được rỗng** - đây là kiểu hỏng nguy hiểm nhất và nó **im lặng**: đổi cấu
   trúc thư mục là glob trượt hết, luật xanh vĩnh viễn. Một luật quét 0 file phải bị coi là **một
   vi phạm**, trừ khi nó cố ý trỏ vào một thư mục chưa tồn tại và bạn khai rõ điều đó.

Nhìn con số "quét được N file" mỗi lần chạy, đừng chỉ nhìn màu.

---

## 6. Chạy trong CI

Tách **công việc riêng**, không gộp với bài kiểm chức năng:

```yaml
jobs:
  rules:                      # vài giây, không cần gì
    steps:
      - run: node scripts/rule-lint.mjs
      - run: node --test "tests/unit/*.test.mjs"
```

Lý do *"bài kiểm cần cơ sở dữ liệu nên CI không chạy bài kiểm"* chỉ đúng cho bài kiểm **chức năng**.
Luật kiến trúc chỉ đọc mã nguồn. Để chúng chạy tay nghĩa là chúng không chạy.

---

## 7. Luật về thứ hỏng khi bạn không làm gì

Bản vá bảo mật, phiên bản hết hỗ trợ, chứng chỉ hết hạn, hạn ngạch sắp cạn - những thứ này hỏng
**trong lúc bạn không gửi thay đổi nào**, nên mọi lượt kiểm gắn với việc gửi thay đổi đều bỏ sót.

Chúng cần một lượt chạy **định kỳ**, so với nguồn chính chủ, và phân biệt rõ **đỏ** (phải xử ngay)
với **vàng** (sắp tới hạn, lên lịch).

---

## 8. Ghi hồ sơ luật - mục quan trọng nhất hay bị bỏ trống

Mỗi luật một hồ sơ ngắn: vì sao · đã hỏng thế nào · kiểm ngược ra sao · **không bắt được gì**.

Mục cuối là mục quan trọng nhất. Công cụ dò **mẫu chuỗi** không bắt được: tên dựng lúc chạy · gọi
gián tiếp qua nhiều lớp · luật phụ thuộc kiểu dữ liệu · luật về thứ tự thực hiện · mã đã nén. Người
sau sẽ tin luật này canh nhiều hơn nó thật sự canh, trừ khi bạn viết ra.

---

---

## Hai công cụ của bản đầy đủ - và chúng sống ở đâu

Bản một file này không kèm công cụ. Trong **repo gốc của gói** có hai công cụ Node thuần, không
phụ thuộc gì:

| Công cụ | Làm gì |
|---|---|
| `rule-lint.mjs` | chạy các luật khai báo trong `rules.json` |
| `new-rule-test.mjs` | sinh một file bài kiểm đọc mã nguồn, chạy bằng `node --test` |

Muốn dùng chúng thì **chép thư mục `scripts/` của repo gốc vào kho mã của bạn** rồi gọi
`node scripts/<tên>.mjs`. Đó cũng là cách mục 6 ở trên chạy được trong CI - máy chạy CI không có
plugin nào cả, nên nó chỉ thấy thứ nằm trong kho mã của bạn. Đây là lý do khối YAML mẫu viết
`node scripts/…` chứ không viết đường dẫn của plugin.

Không có hai công cụ đó thì cách làm ở trên vẫn đúng - bạn tự viết bài kiểm đọc mã nguồn bằng bộ
kiểm sẵn có của dự án.

## Không dùng khi

- Luật mới chốt, chưa ai vi phạm lần nào.
- Luật cần hiểu ý định mới phán được đúng sai.
- Công cụ sẵn có (bộ lọc mã, trình kiểm kiểu) đã bắt rồi.
