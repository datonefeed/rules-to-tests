# Hợp đồng file giữa ba plugin

> **File này giống hệt nhau ở cả ba repo** `html-to-code-handoff`, `ai-rules-setup`,
> `rules-to-tests`. Sửa ở đây thì chép sang hai repo kia **trong cùng một lượt**. Từ v0.3.0 file
> này nằm trong `sharedSha` nên sửa mà quên khai lại mã băm là ĐỎ ngay tại repo đó - nhưng **không**
> có gì canh việc quên chép sang hai repo kia (xem mục cuối `AGENTS.md`).

Ba plugin **không gọi nhau**. Chúng chỉ đọc và ghi file theo ba hợp đồng dưới đây. Hệ quả:

- Cài một plugin, không cài hai cái kia: chạy đủ, không lỗi, không cảnh báo.
- Cài cả ba: mỗi cái gợi ý bước tiếp theo bằng **một lời gợi ý hai dòng** (việc nên làm; lệnh cài và cách tắt), người dùng tự gõ lệnh.
- Không plugin nào tự chạy plugin khác, không plugin nào yêu cầu plugin khác phải có mặt.

Lý do không nối chặt: một chuỗi tự gọi nhau thì hỏng một mắt là hỏng cả chuỗi, và người dùng
không thấy chỗ nào để dừng lại mà nghĩ. Ba bước ở đây đều là bước **cần người quyết**.

---

## Nguyên tắc chung về version

Mỗi hợp đồng có một **dấu version** ghi trong chính file. Bên đọc phải xử lý ba trường hợp, và
không được đoán:

| Tình huống | Phải làm |
|---|---|
| Đúng version đang hỗ trợ | đọc bình thường |
| **Thiếu** dấu version | coi là `v1` và **chạy tiếp**. File sinh trước v0.3.0 không có dấu này; làm đỏ chúng là phạt người dùng vì thứ họ không gây ra. Có nói ra hay không thì tuỳ số lượng - xem bảng ngay dưới |
| **Khác** version đang hỗ trợ | **DỪNG**, in version đọc được, version hỗ trợ được, và nói rõ cần nâng cái nào. Không đọc tiếp, không đoán |

**Thiếu dấu version thì bên nào nói, bên nào im** - khác nhau, và khác nhau có lý do:

| Bên đọc | Khi thiếu khai | Vì sao |
|---|---|---|
| `check-parity.mjs` | in **một** dòng NHẮC | một lượt chạy đọc một hoặc vài bảng, một dòng nhắc là vừa |
| `rule-lint.mjs` | in **một** dòng NHẮC | một dự án có đúng một `rules.json` |
| `check-memory-links.mjs` | **im lặng** | một kho ghi nhớ có hàng chục file; nhắc từng file một biến cả kho thành một trang cảnh báo, và một công cụ ồn thì bị tắt |
| `hooks/parity-reminder.mjs` | **im lặng** | hook chạy ở cuối MỖI lượt trả lời; một dòng nhắc lặp lại cả buổi là một dòng bị học cách phớt lờ |
| `hooks/rule-lint-warning.mjs` | **im lặng** | như trên |

Khác version thì **cả năm đều dừng đọc**, không có ngoại lệ nào. Ba script thoát khác 0
(`check-parity` và `rule-lint` thoát 2 vì đó là lỗi định dạng; `check-memory-links` thoát 1 và chỉ bỏ
qua đúng file đó, vì một kho có hàng chục file độc lập); hai hook thì **nói ra rồi bỏ qua file đó** - hook không bao giờ được chặn, nhưng im ở đây nghĩa là
người dùng tưởng mọi file đều sạch.

Trường hợp thứ ba là điều quan trọng nhất của cả trang này. Một công cụ đọc nhầm định dạng mới
bằng luật cũ sẽ ra kết quả **trông hợp lý mà sai** - và đó là loại sai không ai kiểm.

---

## 1. `parity-table v1`

**Ai sinh:** `html-to-code-handoff` (`scripts/scan-design.mjs`, hoặc người viết tay từ
`templates/parity-table.md`).
**Ai đọc:** `html-to-code-handoff` (`scripts/check-parity.mjs`, `hooks/parity-reminder.mjs`).

Một file Markdown. Tên quy ước: `parity-<tên-màn>.md`.

### Dấu version

Dòng trong bảng thông tin ở đầu file:

```markdown
| Hợp đồng | parity-table v1 |
```

Nhãn phải là đúng chữ **`Hợp đồng`** (không phân biệt hoa thường, bỏ qua `*`, `_`, `` ` ``, dấu
cách thừa và thụt lề). Nhãn gần giống thì **không** được nhận - `| Hợp đồng ngoài | … |` là một
dòng khác, không phải dòng khai.

> **Một lớp sai còn mở, nói thẳng.** Vì nhãn phải khớp tuyệt đối, một bảng khai
> `| Hợp đồng (bản) | parity-table v9 |` sẽ rơi vào nhánh *thiếu khai → coi là v1 → chạy tiếp*,
> tức đọc một bảng v9 bằng luật v1 - đúng lớp sai nguy hiểm nhất mà cả trang này sinh ra để chặn.
> Nhận nhãn lỏng hơn thì đổi lấy một lớp sai khác (nhận nhầm một dòng không phải dòng khai), nên
> v0.3.0 chọn chặt và **ghi lại giới hạn** thay vì vá nửa vời. Hai bên đọc (script và hook) cùng
> sai một kiểu ở đây, nên ít nhất chúng không mâu thuẫn nhau. Hướng đóng hẳn: `docs/roadmap.md`.

### Tuỳ chọn, nhưng là điều kiện vào Pha 2

`| Người duyệt | <tên> - <YYYY-MM-DD> |` trong bảng thông tin. `scan` sinh sẵn `(chưa duyệt)`; giá trị
trống, `-`, `TODO` hoặc bắt đầu bằng "chưa" đều nghĩa là chưa duyệt. `check-parity --require-review`
ĐỎ khi chưa có người duyệt, và skill `convert` dùng đúng phép kiểm đó làm điều kiện vào việc. Không
có cờ thì `check-parity` chỉ in ra, không chặn - nên thêm trường này không đổi version hợp đồng: một
bảng v1 không có dòng này vẫn đọc được y như trước.

Vì sao có: `convert` từng đòi bảng "đã được người duyệt" mà không chỗ nào định nghĩa cách ghi việc
duyệt. Một người dùng thử độc lập bị chặn ở đó và phải tự đặt ra một dòng cho nó đi qua.

### Bắt buộc

1. Một **bảng thông tin** ở đầu, hai cột, chứa ít nhất `Nguồn thiết kế` và `Hợp đồng`.
2. Một dòng khai **bộ trạng thái** (xem dưới).
3. Một hoặc nhiều **bảng dòng**, mỗi bảng có hàng tiêu đề chứa đúng cột `Trạng thái`. Chỉ bảng có
   cột đó mới được đọc là bảng dòng - đây là cách phân biệt với bảng phụ.
4. Mục `## Danh sách lệch`.

### Cột của bảng dòng

| Cột | Nghĩa |
|---|---|
| `#` | mã dòng, duy nhất trong file, dạng `M<số>` |
| `Mục` | tên thứ được kiểm kê |
| `Chi tiết` | thông tin bộ dò đọc được (số nhánh, giá trị…) |
| `Dòng` | số dòng trong file thiết kế |
| `Hành vi đúng phải là gì` | **người điền** - đây là phần đắt nhất của cả bảng |
| `Trạng thái` | một trong năm giá trị dưới |

### Bộ trạng thái

| Giá trị | Nghĩa | Ràng buộc |
|---|---|---|
| `DONE` | xong và đã đối chiếu | cột hành vi phải có chữ thật, không phải một dấu gạch |
| `MISSING` | code thiếu hoặc làm khác, **không cố ý** | là việc phải sửa, không phải việc chờ quyết |
| `DIFF` | lệch **có chủ ý** | phải có mặt ở `## Danh sách lệch` |
| `BLOCKED` | chờ phía khác | phải có mặt ở `## Danh sách lệch` |
| `TODO` | chưa làm | |

Thêm giá trị thứ sáu là **đổi version**, không phải sửa nhỏ: mọi công cụ đọc bảng đều phân nhánh
theo đúng năm giá trị này.

### Mã truy vết (v0.3.0 thêm)

Dòng bảng có thể được nối với đoạn code tương ứng bằng một mã trong chú thích code:

```js
// @parity: BEH-12
```

Mã này **tuỳ chọn**. Có thì `check-parity.mjs --trace <thư mục code>` đối chiếu được hai chiều:
dòng bảng không còn mã nào trong code, và mã trong code không có dòng bảng nào.

---

## 2. `rules.json v1`

**Ai sinh:** người dùng, hoặc `rules-to-tests` (`/rules-to-tests:new`).
**Ai đọc:** `rules-to-tests` (`scripts/rule-lint.mjs`, `hooks/rule-lint-warning.mjs`).

Một file JSON ở gốc kho mã của người dùng. Tên quy ước: `rules.json`.

### Dấu version

Khoá ở cấp cao nhất:

```json
{ "contract": "rules.json v1", "rules": [] }
```

### Khuôn

```json
{
  "contract": "rules.json v1",
  "rules": [
    {
      "id": "ARCH-01",
      "title": "chỉ một nơi được ghi vào bảng dùng chung",
      "why": "hai nơi cùng ghi thì số tổng lệch mà không truy được ai ghi - 2026-03-18",
      "files": ["src/**/*.js"],
      "exclude": ["src/ledger.js"],
      "forbid": [{ "pattern": "\\.table\\('ledger'\\)", "flags": "i", "message": "ghi thẳng" }],
      "require": [{ "pattern": "created_by", "message": "thiếu cột người tạo" }],
      "identical": [["packages/x/cfg.js", "packages/y/cfg.js"]],
      "maxLines": 10,
      "allowEmpty": false,
      "allow": { "src/cu.js": "viết trước khi có luật - 2026-01-15" }
    }
  ]
}
```

| Khoá | Bắt buộc | Kiểu |
|---|---|---|
| `id` | có | chuỗi, duy nhất |
| `title` | có | chuỗi |
| `why` | **có** | chuỗi. Luật không nói vì sao sẽ bị nới ở lần phiền đầu tiên |
| `files`, `exclude` | không | **mảng** glob. Chuỗi là lỗi cấu hình, không phải tiện tay |
| `forbid`, `require` | ít nhất một trong `forbid` / `require` / `identical` / `maxLines` | mảng `{ pattern, flags?, message? }`; `pattern` bắt buộc và khác rỗng |
| `identical` | | mảng các **cặp** `[a, b]` |
| `maxLines` | | số nguyên dương |
| `allow` | không | đối tượng `{ "đường/dẫn": "lý do - ngày" }` |
| `allowEmpty` | không | `true` khi phạm vi quét rỗng là cố ý |
| `keepComments` | không | `true` thì dò cả trong chú thích. Mặc định chú thích bị gỡ trước khi dò - luật về chính chú thích (như mã `@parity`) PHẢI bật khoá này, thiếu nó luật mù |
| khoá bắt đầu bằng `# Hợp đồng file giữa ba plugin

> **File này giống hệt nhau ở cả ba repo** `html-to-code-handoff`, `ai-rules-setup`,
> `rules-to-tests`. Sửa ở đây thì chép sang hai repo kia **trong cùng một lượt**. Từ v0.3.0 file
> này nằm trong `sharedSha` nên sửa mà quên khai lại mã băm là ĐỎ ngay tại repo đó - nhưng **không**
> có gì canh việc quên chép sang hai repo kia (xem mục cuối `AGENTS.md`).

Ba plugin **không gọi nhau**. Chúng chỉ đọc và ghi file theo ba hợp đồng dưới đây. Hệ quả:

- Cài một plugin, không cài hai cái kia: chạy đủ, không lỗi, không cảnh báo.
- Cài cả ba: mỗi cái gợi ý bước tiếp theo bằng **một lời gợi ý hai dòng** (việc nên làm; lệnh cài và cách tắt), người dùng tự gõ lệnh.
- Không plugin nào tự chạy plugin khác, không plugin nào yêu cầu plugin khác phải có mặt.

Lý do không nối chặt: một chuỗi tự gọi nhau thì hỏng một mắt là hỏng cả chuỗi, và người dùng
không thấy chỗ nào để dừng lại mà nghĩ. Ba bước ở đây đều là bước **cần người quyết**.

---

## Nguyên tắc chung về version

Mỗi hợp đồng có một **dấu version** ghi trong chính file. Bên đọc phải xử lý ba trường hợp, và
không được đoán:

| Tình huống | Phải làm |
|---|---|
| Đúng version đang hỗ trợ | đọc bình thường |
| **Thiếu** dấu version | coi là `v1` và **chạy tiếp**. File sinh trước v0.3.0 không có dấu này; làm đỏ chúng là phạt người dùng vì thứ họ không gây ra. Có nói ra hay không thì tuỳ số lượng - xem bảng ngay dưới |
| **Khác** version đang hỗ trợ | **DỪNG**, in version đọc được, version hỗ trợ được, và nói rõ cần nâng cái nào. Không đọc tiếp, không đoán |

**Thiếu dấu version thì bên nào nói, bên nào im** - khác nhau, và khác nhau có lý do:

| Bên đọc | Khi thiếu khai | Vì sao |
|---|---|---|
| `check-parity.mjs` | in **một** dòng NHẮC | một lượt chạy đọc một hoặc vài bảng, một dòng nhắc là vừa |
| `rule-lint.mjs` | in **một** dòng NHẮC | một dự án có đúng một `rules.json` |
| `check-memory-links.mjs` | **im lặng** | một kho ghi nhớ có hàng chục file; nhắc từng file một biến cả kho thành một trang cảnh báo, và một công cụ ồn thì bị tắt |
| `hooks/parity-reminder.mjs` | **im lặng** | hook chạy ở cuối MỖI lượt trả lời; một dòng nhắc lặp lại cả buổi là một dòng bị học cách phớt lờ |
| `hooks/rule-lint-warning.mjs` | **im lặng** | như trên |

Khác version thì **cả năm đều dừng đọc**, không có ngoại lệ nào. Ba script thoát khác 0
(`check-parity` và `rule-lint` thoát 2 vì đó là lỗi định dạng; `check-memory-links` thoát 1 và chỉ bỏ
qua đúng file đó, vì một kho có hàng chục file độc lập); hai hook thì **nói ra rồi bỏ qua file đó** - hook không bao giờ được chặn, nhưng im ở đây nghĩa là
người dùng tưởng mọi file đều sạch.

Trường hợp thứ ba là điều quan trọng nhất của cả trang này. Một công cụ đọc nhầm định dạng mới
bằng luật cũ sẽ ra kết quả **trông hợp lý mà sai** - và đó là loại sai không ai kiểm.

---

## 1. `parity-table v1`

**Ai sinh:** `html-to-code-handoff` (`scripts/scan-design.mjs`, hoặc người viết tay từ
`templates/parity-table.md`).
**Ai đọc:** `html-to-code-handoff` (`scripts/check-parity.mjs`, `hooks/parity-reminder.mjs`).

Một file Markdown. Tên quy ước: `parity-<tên-màn>.md`.

### Dấu version

Dòng trong bảng thông tin ở đầu file:

```markdown
| Hợp đồng | parity-table v1 |
```

Nhãn phải là đúng chữ **`Hợp đồng`** (không phân biệt hoa thường, bỏ qua `*`, `_`, `` ` ``, dấu
cách thừa và thụt lề). Nhãn gần giống thì **không** được nhận - `| Hợp đồng ngoài | … |` là một
dòng khác, không phải dòng khai.

> **Một lớp sai còn mở, nói thẳng.** Vì nhãn phải khớp tuyệt đối, một bảng khai
> `| Hợp đồng (bản) | parity-table v9 |` sẽ rơi vào nhánh *thiếu khai → coi là v1 → chạy tiếp*,
> tức đọc một bảng v9 bằng luật v1 - đúng lớp sai nguy hiểm nhất mà cả trang này sinh ra để chặn.
> Nhận nhãn lỏng hơn thì đổi lấy một lớp sai khác (nhận nhầm một dòng không phải dòng khai), nên
> v0.3.0 chọn chặt và **ghi lại giới hạn** thay vì vá nửa vời. Hai bên đọc (script và hook) cùng
> sai một kiểu ở đây, nên ít nhất chúng không mâu thuẫn nhau. Hướng đóng hẳn: `docs/roadmap.md`.

### Tuỳ chọn, nhưng là điều kiện vào Pha 2

`| Người duyệt | <tên> - <YYYY-MM-DD> |` trong bảng thông tin. `scan` sinh sẵn `(chưa duyệt)`; giá trị
trống, `-`, `TODO` hoặc bắt đầu bằng "chưa" đều nghĩa là chưa duyệt. `check-parity --require-review`
ĐỎ khi chưa có người duyệt, và skill `convert` dùng đúng phép kiểm đó làm điều kiện vào việc. Không
có cờ thì `check-parity` chỉ in ra, không chặn - nên thêm trường này không đổi version hợp đồng: một
bảng v1 không có dòng này vẫn đọc được y như trước.

Vì sao có: `convert` từng đòi bảng "đã được người duyệt" mà không chỗ nào định nghĩa cách ghi việc
duyệt. Một người dùng thử độc lập bị chặn ở đó và phải tự đặt ra một dòng cho nó đi qua.

### Bắt buộc

1. Một **bảng thông tin** ở đầu, hai cột, chứa ít nhất `Nguồn thiết kế` và `Hợp đồng`.
2. Một dòng khai **bộ trạng thái** (xem dưới).
3. Một hoặc nhiều **bảng dòng**, mỗi bảng có hàng tiêu đề chứa đúng cột `Trạng thái`. Chỉ bảng có
   cột đó mới được đọc là bảng dòng - đây là cách phân biệt với bảng phụ.
4. Mục `## Danh sách lệch`.

### Cột của bảng dòng

| Cột | Nghĩa |
|---|---|
| `#` | mã dòng, duy nhất trong file, dạng `M<số>` |
| `Mục` | tên thứ được kiểm kê |
| `Chi tiết` | thông tin bộ dò đọc được (số nhánh, giá trị…) |
| `Dòng` | số dòng trong file thiết kế |
| `Hành vi đúng phải là gì` | **người điền** - đây là phần đắt nhất của cả bảng |
| `Trạng thái` | một trong năm giá trị dưới |

### Bộ trạng thái

| Giá trị | Nghĩa | Ràng buộc |
|---|---|---|
| `DONE` | xong và đã đối chiếu | cột hành vi phải có chữ thật, không phải một dấu gạch |
| `MISSING` | code thiếu hoặc làm khác, **không cố ý** | là việc phải sửa, không phải việc chờ quyết |
| `DIFF` | lệch **có chủ ý** | phải có mặt ở `## Danh sách lệch` |
| `BLOCKED` | chờ phía khác | phải có mặt ở `## Danh sách lệch` |
| `TODO` | chưa làm | |

Thêm giá trị thứ sáu là **đổi version**, không phải sửa nhỏ: mọi công cụ đọc bảng đều phân nhánh
theo đúng năm giá trị này.

### Mã truy vết (v0.3.0 thêm)

Dòng bảng có thể được nối với đoạn code tương ứng bằng một mã trong chú thích code:

```js
// @parity: BEH-12
```

Mã này **tuỳ chọn**. Có thì `check-parity.mjs --trace <thư mục code>` đối chiếu được hai chiều:
dòng bảng không còn mã nào trong code, và mã trong code không có dòng bảng nào.

---

## 2. `rules.json v1`

**Ai sinh:** người dùng, hoặc `rules-to-tests` (`/rules-to-tests:new`).
**Ai đọc:** `rules-to-tests` (`scripts/rule-lint.mjs`, `hooks/rule-lint-warning.mjs`).

Một file JSON ở gốc kho mã của người dùng. Tên quy ước: `rules.json`.

### Dấu version

Khoá ở cấp cao nhất:

```json
{ "contract": "rules.json v1", "rules": [] }
```

### Khuôn

```json
{
  "contract": "rules.json v1",
  "rules": [
    {
      "id": "ARCH-01",
      "title": "chỉ một nơi được ghi vào bảng dùng chung",
      "why": "hai nơi cùng ghi thì số tổng lệch mà không truy được ai ghi - 2026-03-18",
      "files": ["src/**/*.js"],
      "exclude": ["src/ledger.js"],
      "forbid": [{ "pattern": "\\.table\\('ledger'\\)", "flags": "i", "message": "ghi thẳng" }],
      "require": [{ "pattern": "created_by", "message": "thiếu cột người tạo" }],
      "identical": [["packages/x/cfg.js", "packages/y/cfg.js"]],
      "maxLines": 10,
      "allowEmpty": false,
      "allow": { "src/cu.js": "viết trước khi có luật - 2026-01-15" }
    }
  ]
}
```

| Khoá | Bắt buộc | Kiểu |
|---|---|---|
| `id` | có | chuỗi, duy nhất |
| `title` | có | chuỗi |
| `why` | **có** | chuỗi. Luật không nói vì sao sẽ bị nới ở lần phiền đầu tiên |
| `files`, `exclude` | không | **mảng** glob. Chuỗi là lỗi cấu hình, không phải tiện tay |
| `forbid`, `require` | ít nhất một trong `forbid` / `require` / `identical` / `maxLines` | mảng `{ pattern, flags?, message? }`; `pattern` bắt buộc và khác rỗng |
| `identical` | | mảng các **cặp** `[a, b]` |
| `maxLines` | | số nguyên dương |
| `allow` | không | đối tượng `{ "đường/dẫn": "lý do - ngày" }` |
 | không | ghi chú, công cụ bỏ qua - ở mọi cấp |

Kiểu sai phải **ĐỎ ở bước đọc cấu hình**, không được thành xanh giả. **Khoá không có trong bảng trên
cũng là lỗi**, ở cả ba cấp (gốc, luật, mục trong `forbid` / `require` - mục chỉ nhận `pattern`,
`flags`, `message`): gõ `keepComment` thiếu chữ s thì luật thôi đọc chú thích, và trước v0.3.0 một
vi phạm cài sẵn vẫn cho ra "ĐẠT" - một người dùng thử độc lập tìm ra. `maxLines: "mười"` làm phép
so sánh luôn sai; `forbid: [{ regex: "..." }]` (gõ nhầm khoá) thành `new RegExp(undefined)` khớp
mọi vị trí.

---

## 3. `lessons v1`

**Ai sinh:** bất kỳ ai - đây là định dạng để chuyển **một bài học** vào kho ghi nhớ.
**Ai đọc:** `ai-rules-setup` (`/ai-rules-setup:memory`, `scripts/check-memory-links.mjs`).

Một file Markdown trong thư mục ghi nhớ. Tên file = `name` trong frontmatter + `.md`.

### Dấu version

Trong frontmatter:

```yaml
metadata:
  contract: lessons v1
```

### Khuôn

```markdown
---
name: ten-file-khong-duoi-md
description: một câu - thứ quyết định ghi nhớ này có được nạp đúng lúc hay không
metadata:
  type: feedback
  contract: lessons v1
  source: parity-table | rules.json | người dùng
---

Ai chốt, ngày nào, nói gì.

**Why:** chỗ nó đã hỏng thật - chuyện gì xảy ra, hậu quả, mất bao lâu mới phát hiện.

**How to apply:**
- cụ thể tới mức làm theo được mà không phải hỏi lại
- chỗ nào trong code hoặc tài liệu phải sửa theo

Liên quan [[mot-ghi-nho-khac]].
```

| Phần | Bắt buộc | Ghi chú |
|---|---|---|
| `name` | có | phải **trùng tên file**, nếu không mọi liên kết `[[name]]` tới nó sẽ hỏng |
| `description` | có | |
| `metadata.type` | có | `user` · `feedback` · `project` · `reference` |
| `metadata.contract` | nên có | thiếu thì **im lặng** coi là `lessons v1` - xem bảng "bên nào nói, bên nào im" ở đầu trang |
| `metadata.source` | không | nơi bài học đến từ - để truy ngược |
| `**Why:**` | với `feedback` / `project` | chấp nhận cả `**Vì sao:**` |
| `**How to apply:**` | với `feedback` / `project` | chấp nhận cả `**Áp dụng:**` |
| Ngày | có | tuyệt đối. "Tuần trước" vô nghĩa khi đọc lại sau ba tháng |

---

## Vòng năm bước

```
   bản thiết kế
        │
        ▼
  ① /html-to-code-handoff:scan      sinh parity-table v1
        │
        ▼
  ② /html-to-code-handoff:convert   dựng code theo bảng, gắn mã @parity
        │
        ▼
  ③ /html-to-code-handoff:review    một vai KHÁC chấm; xuất DIFF.md
        │
        ▼                           ↘ thấy một lỗi LẶP LẠI?
  ④ /rules-to-tests:new             biến nó thành bài kiểm trong rules.json v1
        │
        ▼                           ↘ bài học đáng nhớ giữa các phiên?
  ⑤ /ai-rules-setup:memory          ghi vào kho ghi nhớ theo lessons v1
```

Mỗi mũi tên chéo là **một lời gợi ý hai dòng** (việc nên làm; lệnh cài và cách tắt), không phải một lệnh tự chạy. Tắt gợi ý:
đặt biến môi trường `PLUGIN_TRIO_HINTS=0`.
