# Năm việc đầu tiên cho người mới - bản nháp

> **Chưa tạo trên GitHub.** File này là nội dung soạn sẵn; tạo issue thì chép từng mục sang, gắn
> đúng nhãn ghi ở dòng "Nhãn" của mục đó (bảng nhãn ở docs/labels.md).

Mỗi mục nói rõ **sửa file nào** và **đạt khi nào**. Không mục nào đòi hiểu cả gói mới làm được.

Luật chung cho mọi đóng góp ở đây: **thêm hành vi là thêm bài kiểm, và bài kiểm phải đỏ được.**
Trước khi gửi, tạm làm sai chỗ bài kiểm mới canh rồi chạy lại - nó phải đỏ. Dán kết quả lần đỏ đó
vào mô tả thay đổi. `node --check` xanh **không** được tính là bằng chứng.

---

## 1. `rule-lint` chưa nói rõ khi `exclude` loại hết mọi file

**Mức:** nhỏ · **File:** `scripts/rule-lint.mjs`, `tests/rule-lint.test.mjs`

**Nhãn:** `good first issue`

`files` khớp 10 file mà `exclude` loại cả 10 thì luật in "ĐẠT (0 file)". Có `allowEmpty` cho
trường hợp cố ý, nhưng **không phân biệt** hai nguyên nhân: glob `files` không khớp gì, hay
`exclude` nuốt hết. Hai nguyên nhân, hai cách sửa.

**Đạt khi:**
- câu báo nói rõ nguyên nhân nào trong hai;
- vẫn ĐỎ như cũ khi không có `allowEmpty`;
- có bài kiểm cho cả hai nguyên nhân.

---

## 2. `new-rule-test.mjs` chưa từ chối mã luật trùng

**Mức:** nhỏ · **File:** `scripts/new-rule-test.mjs`, `tests/new-rule-test.test.mjs`

**Nhãn:** `good first issue`

Sinh hai luật cùng `--id ARCH-01` thì ra hai file, cả hai cùng mã. `rule-lint` bắt được mã trùng
trong `rules.json`, nhưng bài kiểm sinh ra thì không ai canh.

**Đạt khi:**
- `--out` trỏ vào file đã có mà `--force` không có → thoát khác 0 (đã có);
- **thêm**: mã đã xuất hiện trong một file bài kiểm khác ở cùng thư mục → cảnh báo kèm tên file đó;
- có bài kiểm, và nó đỏ khi bỏ phần mới đi.

---

## 3. Chưa có mẫu luật cho "file này phải tồn tại"

**Mức:** vừa · **File:** `scripts/rule-lint.mjs`, `templates/rules.template.json`,
`tests/rule-lint.test.mjs` (đề xuất đổi `docs/interop.md` - người bảo trì làm)

**Nhãn:** `discussion`

Bốn kiểu kiểm hiện có đều nói về **nội dung** file. Một lớp luật hay bị quên lại nói về **sự tồn
tại**: "mỗi thư mục module phải có README", "mỗi migration phải có file lùi tương ứng".

**Đạt khi:**
- có kiểu `exists` khai được trong `rules.json`;
- phần đổi hợp đồng ghi rõ trong mô tả PR; người bảo trì đồng bộ `docs/interop.md` sang cả ba repo (file dùng
  chung, khoá bằng mã băm - người đóng góp KHÔNG tự sửa nó);
- kiểu mới có cùng mức kiểm kiểu dữ liệu như bốn kiểu kia - sai kiểu phải ĐỎ ở bước đọc cấu hình;
- có bài kiểm cho cả trường hợp đạt lẫn sai kiểu.

---

## 4. Hook chưa nói nó đang đọc `rules.json` nào

**Mức:** nhỏ · **File:** `hooks/rule-lint-warning.mjs`, `tests/` (thêm bài kiểm)

**Nhãn:** `good first issue`

Hook tìm `rules.json` ở thư mục đang làm việc. Kho đa gói có nhiều file như vậy, và lời nhắc
không nói nó đọc file nào - người dùng đi sửa nhầm file.

**Đạt khi:**
- lời nhắc kèm đường dẫn tương đối của file đã đọc;
- hook **vẫn luôn thoát 0** (luật cứng, không có ngoại lệ);
- bài kiểm hành vi của hook vẫn xanh, và có thêm một bài kiểm cho đường dẫn trong lời nhắc.

---

## 5. Thiếu một trang tham khảo về luật "chỉ đúng trong một giai đoạn"

**Mức:** vừa · **File:** `references/` (thêm một trang), `skills/choose/SKILL.md`

**Nhãn:** `good first issue`

Một số luật chỉ đúng tới một mốc: "chưa chuyển xong thì không ai được import từ thư mục cũ". Dựng
nó thành luật vĩnh viễn thì sáu tháng sau nó cản người ta, và người ta gỡ cả bộ luật.

**Đạt khi:**
- có `references/temporary-rules.md`: khi nào nên đặt hạn, ghi hạn ở đâu, hết hạn thì xử lý sao;
- `skills/choose/SKILL.md` hỏi thêm câu "luật này có hạn không" trong phần quyết định;
- bài kiểm "mọi file trong references/ đều được trỏ tới" vẫn xanh.

---

## 6. Bài kiểm hồi quy để lại file tạm không dọn

**Mức:** nhỏ · **File:** `tests/forbid-regression.test.mjs`, `tests/regression/make-baseline.mjs`

**Nhãn:** `good first issue`

Mỗi lần chạy, bài hồi quy để lại trong thư mục tạm của hệ điều hành bản sao `rule-lint.mjs` của thẻ và hơn 2000 file
ca (known-issues K5).

**Đạt khi:**
- thư mục tạm được xoá sau khi bài kiểm chạy xong, kể cả khi bài kiểm đỏ;
- có cách kiểm (vd đếm thư mục tạm trước / sau) trong bài kiểm;
- dòng K5 trong `docs/known-issues.md` được gỡ.

---

## Việc cần cộng đồng - nhãn `help wanted`

> Không phải việc "người mới": cần hiểu cách `rule-lint` đọc mã nguồn. Tạo issue thì gắn nhãn
> `help wanted`.

### `require` nhận code bị vô hiệu bằng ngữ nghĩa ngôn ngữ

**Mức:** vừa · **File:** `scripts/rule-lint.mjs` (`stripComments`), `tests/rule-lint.test.mjs`

**Nhãn:** `help wanted`

Luật bắt buộc gỡ chú thích trước khi dò, nhưng một số "chú thích" không phải cú pháp chú thích mà là code
bị vô hiệu: `#if 0 … #endif` của C / C++, `(comment …)` của Clojure. Mẫu bắt buộc chỉ nằm trong đó vẫn bị
tính là "có" - xanh giả. Cùng lớp: `[//]: # (…)` của Markdown, chú thích cột 1 (`C`, `*`) của Fortran
dạng cố định (`.f`, `.for`), văn xuôi của `.lhs`. Xem `docs/known-issues.md` và `docs/decisions/0003`.

**Đạt khi:**
- mỗi ca trên có một bài kiểm: mẫu chỉ nằm trong phần bị vô hiệu thì luật bắt buộc ĐỎ;
- KHÔNG thêm phụ thuộc nào (luật số một của gói);
- `stripComments` vẫn tự chứa (bài kiểm sinh ra và mẫu viết tay chép đúng thân hàm - có bài kiểm canh);
- chạy một lượt **so với bản trước** trên một tập ca lớn (như `docs/decisions/0002`, mục bổ sung) và dán
  kết quả: không ca nào bản mới XANH hơn bản trước, ở cả `forbid` lẫn `require`.

---

### Thêm cú pháp chú thích cho ngôn ngữ còn thiếu

**Mức:** vừa · **File:** `scripts/rule-lint.mjs` (bảng cú pháp chú thích), `tests/rule-lint.test.mjs`

**Nhãn:** `help wanted`

Đuôi file `rule-lint` không biết thì gỡ chú thích theo tập chung và in NHẮC. Mỗi ngôn ngữ thêm vào bảng cần người
biết ngôn ngữ đó: chú thích dòng, chú thích khối, chuỗi nhiều dòng, và các ca dễ nuốt nhầm code.

**Đạt khi:**
- ngôn ngữ mới có dòng trong bảng cú pháp, NHẮC "không biết cú pháp" không còn cho đuôi đó;
- ca kiểm cho từng kiểu chú thích, và một ca chuỗi chứa dấu mở chú thích;
- bài hồi quy luật cấm vẫn xanh (không xanh hơn bản đã phát hành).

---

## Việc KHÔNG nhận ở mức "người mới"

Không phải vì khó, mà vì chúng đòi một quyết định về hướng đi của gói - hãy mở một issue bàn trước:

- thêm bất kỳ phụ thuộc nào (luật số một của gói là không thêm);
- cho `rule-lint` phân tích cú pháp thay vì dò mẫu chuỗi - xem `references/beyond-grep.md`;
- đổi bất cứ thứ gì trong `docs/interop.md` - nó là hợp đồng với hai repo khác;
- cấp thêm công cụ cho agent `rule-breaker` (danh sách `tools:` là danh sách trắng, có lý do);
- cho hook thoát với mã khác 0 ở bất kỳ nhánh nào.
