# 0003 - `require`: cú pháp chú thích theo đuôi file; không bỏ qua thư mục mã; đọc UTF-16

- **Ngày:** 2026-12-03
- **Trạng thái:** đã quyết, đã làm (v0.3.0)
- **Bổ sung cho:** [0002](0002-chu-thich-forbid-require.md)

## Bối cảnh

Sau khi làm 0002, một người kiểm độc lập (agent mới, không biết quá trình trước) thử phá và dựng lại
được bốn đường xanh giả - lỗi **nặng** theo định nghĩa của bộ. Ba đường có từ v0.2.0, nhưng tài liệu
của 0002 khẳng định "gỡ thừa chỉ có thể làm đỏ oan", tức là khẳng định không có chúng:

1. **`require` ĐẠT khi mẫu chỉ nằm trong chú thích** của ngôn ngữ ngoài họ JS: 12 file, mỗi file chỉ có
   `created_by` trong chú thích - SQL `-- …`, Lua `--[[ ]]`, Haskell `{- -}`, PowerShell `<# #>`, Jinja
   `{# #}`, Ruby `=begin`, VB `'`, LaTeX `%`, batch `REM`, khối lồng nhau của Rust, `#` dính chữ trong
   Python, `#` sau `;` trong shell. Ca đời thường nhất: migration SQL có dòng `-- TODO created_by`.
2. **`forbid` bỏ lọt vi phạm trong `bin/`, `out/`, `build/`, `tmp/`, `target/`, `obj/`, `dist/`,
   `coverage/`** dù glob phủ chúng - danh sách thư mục bỏ qua lọc lặng lẽ. Hai công cụ còn lệch nhau
   (bài kiểm sinh ra bỏ ít thư mục hơn `rule-lint`).
3. **`forbid` bỏ lọt file UTF-16** (có BOM): đọc bằng utf8 thì mọi mẫu trượt.
4. Cờ `y` (sticky) được nhận, và nó chỉ khớp liền nhau từ đầu file.

## Phương án cho (1)

| | Phương án | Xanh giả | Đỏ oan |
|---|---|---|---|
| A | Một bộ gỡ chung, thêm mọi dấu chú thích của mọi ngôn ngữ | ít | **nhiều**: `'` của VB gỡ mọi chuỗi nháy đơn của JS; `--` gỡ biến CSS |
| B | Tra cú pháp theo đuôi file; đuôi lạ gỡ theo tập chung và in NHẮC | không với đuôi đã biết; đuôi lạ thì **nói ra** | chỉ trong ngôn ngữ đó |
| C | Giữ nguyên, ghi vào giới hạn | còn - im lặng | - |

## Quyết định

- **(1) → B.** Bảng cú pháp theo đuôi file trong chính `stripComments` (để bài kiểm sinh ra chèn được
  nguyên hàm). Khối đếm độ sâu **chỉ ở ngôn ngữ lồng chú thích** (Rust, Kotlin, Swift, Scala, Dart, Haskell,
  Elm); khối chưa đóng thì gỡ tới hết file. Bản đầu đếm độ sâu cho mọi ngôn ngữ và chính luật thật
  của repo này đỏ oan: một chú thích JS chứa glob có `/*` mở một tầng giả, code thật phía sau bị gỡ. Dấu chú thích dòng gỡ từ chỗ
  xuất hiện tới hết dòng. Đuôi lạ: tập chung `/* */`, `<!-- -->`, `//`, `#`, `--`, và `rule-lint` in
  `NHẮC … không biết cú pháp chú thích của .xyz` (kể cả `--quiet`); bài kiểm sinh ra in cảnh báo tương tự.
  Docstring Python là chuỗi, không gỡ (ghi ở `docs/known-issues.md`).
- **(2)** Chỉ bỏ qua thứ không bao giờ là mã của dự án: kho quản lý phiên bản, thư mục phụ thuộc, bộ
  nhớ đệm của công cụ. Hai công cụ dùng **một** danh sách (`SKIP_DIRS` của `rule-lint`, chèn vào bài
  kiểm sinh ra).
- **(3)** `decodeSource` đọc BOM UTF-16 LE / BE; cả hai công cụ dùng nó.
- **(4)** Cờ `y` là lỗi cấu hình ở `rules.json` và lỗi đối số ở `new-rule-test`.
- Mẫu viết tay chép **đúng** `stripComments` và `decodeSource`; có bài kiểm canh hai bản không lệch.
  Trang tham khảo thôi chép một bản rút gọn, chỉ mô tả và trỏ về bản thật.

## Lý do, theo thứ tự tiêu chí

1. **Không xanh giả:** B đóng các ca đã dựng được cho các đuôi trong bảng; đuôi lạ thì không im lặng.
   B **không khép kín** - xem "Bổ sung sau lượt kiểm lần 2". C giữ xanh giả im lặng - loại bỏ. Bỏ bớt
   thư mục bỏ qua chỉ có thể sinh đỏ oan (khai `exclude`).
2. **Có số đo:** mỗi ca của người kiểm thành một bài kiểm (13 file chú thích, 8 thư mục, một file
   UTF-16, cờ `y`, đuôi lạ có NHẮC); mã trong code thật vẫn được tính là có.
3. **Giá trị / công sức:** khoảng 60 dòng, không phụ thuộc mới.
4. **Đơn giản hơn thắng:** A đơn giản hơn B nhưng đổi xanh giả lấy đỏ oan hàng loạt ở JS - không ngang
   giá trị.
5. **Rút lại được:** bảng cú pháp chỉ thêm, không đổi khoá nào của `rules.json v1`.

## Bất đồng còn lại

Không họp hội đồng cho đợt này: cả bốn lỗi đều là xanh giả đã dựng lại được, hướng sửa đi thẳng từ
0002 (`require` gỡ thừa) và từ luật "không có đường nào ra xanh giả" của repo. Người kiểm độc lập kế
tiếp soát lại phần này.

## Bổ sung sau lượt kiểm lần 2 (cùng ngày)

Một người kiểm độc lập khác phá được bản đầu của quyết định này - và hai lỗ là **do chính bản đầu sinh
ra**:

- `.json`, `.txt` bị xếp là "không có chú thích", nên `// "strict": true` trong `tsconfig.json` được
  tính là đã bật - bản cha còn báo đỏ đúng. Nay JSON gỡ như JSONC; `.txt` là đuôi lạ (gỡ tập chung + NHẮC).
- Đếm độ sâu khối cho MỌI ngôn ngữ: một chú thích JS chứa glob có `/*` mở tầng giả và nuốt code thật -
  chính luật thật của repo này đỏ oan. Nay chỉ ngôn ngữ lồng chú thích mới đếm.
- Thêm cú pháp còn thiếu: `{{! }}`, `{% comment %}`, `@REM` / `& REM` / `: REM`, `###` của CoffeeScript,
  `#[[ ]]` của CMake, Lua `--[==[`, SQL lồng, `#| |#` của Lisp, POD của Perl, `!` của Fortran, `@* *@`
  của Razor, `__END__` của Ruby / Perl; Markdown chỉ gỡ `<!-- -->` (gỡ `/* */` ở Markdown làm 44/168 file
  của ba repo mất 1364 dòng).
- `rule-lint` đi theo thư mục liên kết (chặn vòng bằng tổ tiên, không bằng mọi thư mục đã gặp - bản đầu
  của chính cách sửa này bỏ sót tên thứ hai của cùng một thư mục), và file không đọc được là ĐỎ.

**Giới hạn còn lại, nói thẳng:** đoán chú thích không có bộ phân tích cú pháp thì không khép kín - ba
vòng kiểm liên tiếp, vòng nào cũng tìm thêm một kiểu. Còn biết: `#if 0` của C, `(comment …)` của
Clojure (code bị vô hiệu bằng ngữ nghĩa, không phải cú pháp chú thích), docstring. Đóng hẳn cần bộ phân
tích cú pháp cho từng ngôn ngữ, tức thêm phụ thuộc - điều repo này không làm khi chưa có quyết định của
chủ dự án.

## Cách kiểm quyết định này

`node --test tests/rule-lint.test.mjs`: các bài "require: chú thích của MỌI ngôn ngữ đã biết…",
"require: cú pháp chú thích lần 2…", "require trên .md…", "đuôi .txt là đuôi LẠ…", "thư mục LIÊN KẾT…",
"file KHÔNG ĐỌC ĐƯỢC…",
"require: đuôi file lạ… NHẮC", "forbid: thư mục bin / out / build…", "forbid: file UTF-16…", "cờ y…",
"mẫu viết tay chứa ĐÚNG hàm…".
