# Viết một bài kiểm đọc mã nguồn

Bài kiểm luật kiến trúc khác bài kiểm chức năng: nó **không chạy chương trình**, nó **đọc mã nguồn**
như một tài liệu. Vì vậy nó không cần cơ sở dữ liệu, không cần mạng, chạy trong vài giây, và đưa vào
mọi lượt kiểm được.

## Khung của một bài kiểm như thế

```
1. Liệt kê file trong phạm vi      → bỏ node_modules, bản dựng, thư mục tạm
2. Chú thích: cấm thì KHÔNG gỡ     → bắt buộc thì gỡ THỪA
3. Dò mẫu                          → forbid / require
4. Trừ danh sách ngoại lệ          → mỗi ngoại lệ có lý do VÀ ngày
5. So sánh với mảng rỗng           → câu báo lỗi nói VÌ SAO luật tồn tại
6. Hai bài kiểm canh chính nó      → phạm vi không rỗng; ngoại lệ có ngày
```

Bước 2 và bước 6 là hai bước hay làm sai, và cả hai đều từng gây hỏng thật.

## Bước 2 - chú thích: mẫu cấm không gỡ, mẫu bắt buộc gỡ thừa

Hai kiểu luật nguy hiểm theo hai hướng ngược nhau, nên xử lý chú thích ngược nhau.

**Mẫu cấm (`forbid`): đỏ khi khớp ở BẤT KỲ cách đọc nào - toàn văn, và bản đã gỡ chú thích nối
liền.** Gỡ chú thích cho đúng cần một bộ phân tích cú pháp cho từng ngôn ngữ. Đoán bằng regex thì có
lúc đoán nhầm code thành chú thích, và nếu CHỈ dò bản đã gỡ thì phần bị gỡ nhầm là phần không ai dò
nữa:

```js
const accept = "image/*"          // regex gỡ chú thích tưởng đây là chỗ mở /* ...
export const bad = () => ledger.write(x)   // ... nên dòng này bị gỡ - vi phạm không ai thấy
/** tài liệu */                   // ... tới dấu đóng của khối này
```

Bộ gỡ "biết chuỗi" vẫn bị phá theo cách khác (`/` sau `return`, template lồng nhau, `//` trong
Python, `http://` trong CSS). Một luật cấm xanh vì công cụ nuốt mất vi phạm là đúng loại hỏng tệ nhất.

Nhưng CHỈ dò toàn văn cũng hở theo chiều ngược lại: chú thích chèn giữa tên bị cấm - `eval`, một chú
thích khối, rồi `("1+1")` - vẫn là lời gọi `eval` thật, mà toàn văn không khớp `eval\(`. Bản đã gỡ chú
thích, nối liền không chừa dấu cách, thì khớp. Nên dò CẢ HAI và đỏ khi một trong hai khớp: hai cách
đọc vá lỗ của nhau, hợp của chúng không xanh hơn cách nào.

Giá phải trả: dòng giải thích `// không được gọi ledger.write() ở đây` làm luật đỏ. Cách xử lý: viết
lại câu đó - tả thứ bị cấm thay vì chép nó ("không ghi thẳng vào sổ cái ở đây"), hoặc làm mẫu hẹp hơn
(dò lời gọi `ledger\.write\(` thay vì tên trần). Đỏ oan thì người ta thấy và sửa được.

**Mẫu bắt buộc (`require`): gỡ chú thích trước, và gỡ THỪA.** Không gỡ thì một dòng `// created_by`
được tính là đã có cột. Gỡ THIẾU là xanh giả; gỡ thừa chỉ là đỏ oan - nên nghiêng về gỡ thừa:

- cú pháp chú thích **tra theo đuôi file**, không đoán một bộ chung cho mọi ngôn ngữ: `-- …` của
  SQL / Lua / Haskell, `{- -}`, `<# #>` của PowerShell, `{# #}` của Jinja, `=begin` của Ruby, `'` của
  VB, `%` của LaTeX… - một bộ chỉ biết `//`, `/* */`, `#` để lọt `-- TODO created_by` trong migration;
- chú thích khối **đếm độ sâu chỉ ở ngôn ngữ lồng** (Rust, Kotlin, Swift…; JS và C không lồng, đếm ở
  đó thì một glob `/*` trong chú thích nuốt code thật) và khối chưa đóng gỡ tới hết file;
- dấu chú thích dòng gỡ từ chỗ nó xuất hiện tới hết dòng, kể cả khi nằm trong chuỗi;
- đuôi lạ thì gỡ theo tập chung **và nói ra** - không im lặng tin rằng mình biết mọi ngôn ngữ;
- giữ đúng số dòng.

Không có bộ phân tích cú pháp thì việc này **không khép kín được**: `#if 0` của C, `(comment …)` của
Clojure, một cú pháp hiếm của một ngôn ngữ đã biết - mẫu nằm trong đó vẫn bị tính là "có". Ba vòng
kiểm độc lập liên tiếp, vòng nào cũng tìm thêm một kiểu. Luật bắt buộc mà sai thì nguy hiểm, nên mẫu
nên là cú pháp code chứ không phải một tên trần (`created_by\s*:` thay vì `created_by`).

Đừng viết lại hàm này. Lấy nguyên `stripComments` (và `decodeSource`, để đọc được file UTF-16) từ
`scripts/rule-lint.mjs` - mẫu `templates/architecture-rules.test.template.mjs` đã chép sẵn đúng hai
hàm đó, và có bài kiểm canh hai bản không lệch nhau.

## Bước 5 - câu báo lỗi phải nói vì sao

So sánh hai câu báo:

```
khớp mẫu bị cấm: /\.table\('points_ledger'\)/
```

```
ghi thẳng vào sổ cái - phải gọi hàm trong src/ledger.js
vì sao luật này tồn tại: hai nơi cùng ghi thì số dư lệch mà không truy được ai ghi dòng nào;
một module ghi thẳng và quên trường lý do thì báo cáo thiếu hẳn một mảng dữ liệu
```

Câu thứ nhất khiến người ta đi tìm cách làm cho nó im. Câu thứ hai khiến người ta sửa cho đúng.
Khác biệt này quyết định luật sống được bao lâu.

## Bước 6 - hai bài kiểm canh chính bài kiểm

**Phạm vi quét không rỗng.** Đổi cấu trúc thư mục, đổi đuôi file, đổi tên thư mục nguồn - phạm vi
trượt hết và luật xanh mãi mãi mà không kiểm gì. Đây là kiểu hỏng tệ nhất vì nó **giả vờ đang bảo
vệ bạn**.

```js
assert.ok(targetFiles().length > 0, 'phạm vi quét rỗng - luật đang không canh gì cả')
```

**Ngoại lệ có ngày.** Xem [allow-list.md](allow-list.md).

## Mẫu dò - viết hẹp, đừng viết rộng

Mẫu rộng bắt nhầm, và bắt nhầm là đường dẫn tới việc nới luật. Vài nguyên tắc:

- Neo vào thứ **khó trùng ngẫu nhiên**: tên bảng, tên hàm riêng của dự án, tên khoá cấu hình.
- Giới hạn khoảng cách khi dò hai thứ đi cùng nhau: `[^;]{0,200}` thay vì `[\s\S]*`.
- Dò **cả hai đường**: gọi qua hàm bọc và viết câu lệnh thô. Chặn một đường thì người ta đi đường kia,
  thường là vô tình.
- Viết mẫu từ **ba ví dụ thật** đã gặp, không viết từ tưởng tượng.

## Kiểm ngược - bắt buộc

Viết xong, **tạm làm sai một chỗ** và xem bài kiểm có đỏ không. Rồi khôi phục.

Chưa làm bước này thì bạn chưa biết mình vừa dựng cái gì. Một bài kiểm luôn xanh trông giống hệt một
bài kiểm đang bảo vệ bạn.

Ghi lại đã kiểm ngược thế nào vào hồ sơ luật
([templates/rule-record.template.md](../templates/rule-record.template.md)) - sáu tháng sau, đó là
bằng chứng duy nhất cho thấy cái lưới này từng thật.

## Khai báo hay viết tay

| | `rules.json` + `rule-lint.mjs` | bài kiểm viết tay |
|---|---|---|
| Hợp với | cấm mẫu, bắt buộc mẫu, hai bản giống hệt, ngưỡng dòng | luật cần đọc nhiều file rồi so, cần phân tích nhẹ, cần gọi lệnh ngoài |
| Thêm một luật | thêm một khối JSON | thêm một hàm |
| Ai sửa được | người không viết code cũng đọc hiểu | người viết code |

Bắt đầu bằng khai báo. Chuyển sang viết tay khi gặp luật mà khai báo không diễn đạt nổi - đừng bẻ
cong một mẫu chuỗi để làm việc của một trình phân tích cú pháp.
