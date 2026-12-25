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

`| Người duyệt | <tên> - <YYYY-MM-DD> |` trong bảng thông tin. `scan` sinh sẵn `(chưa duyệt)`. Chỉ giá trị **đúng
khuôn** `<tên> - <YYYY-MM-DD>` (tên có chữ, ngày có thật, như phần cuối dòng `Chạy kiểm`) mới là đã duyệt - "Chờ duyệt",
"N/A", một cái tên trần đều là chưa (từ v0.4); hai dòng `Người duyệt` thì không biết dòng nào thật, cũng là chưa duyệt.
`check-parity --require-review`
ĐỎ khi chưa có người duyệt, và skill `convert` dùng đúng phép kiểm đó làm điều kiện vào việc. Không
có cờ thì `check-parity` chỉ in ra, không chặn - nên thêm trường này không đổi version hợp đồng: một
bảng v1 không có dòng này vẫn đọc được y như trước.

Vì sao có: `convert` từng đòi bảng "đã được người duyệt" mà không chỗ nào định nghĩa cách ghi việc
duyệt. Một người dùng thử độc lập bị chặn ở đó và phải tự đặt ra một dòng cho nó đi qua.

### Tuỳ chọn, nhưng là điều kiện của cổng "màn xong"

`| Chạy kiểm | <lệnh> · <kết quả> · <tên> - <YYYY-MM-DD> |` trong bảng thông tin. `scan` sinh sẵn
`(chưa chạy)`. Giá trị chỉ được tính khi **đúng khuôn**: đủ ba phần ngăn bằng `·`, phần cuối là
`<tên> - <YYYY-MM-DD>` (tên có chữ, ngày có thật - từ v0.3.1), bảng thông tin chỉ có **một** dòng
`Chạy kiểm` (hai dòng thì không biết dòng nào thật - từ v0.3.1), không còn chỗ giữ chỗ `<…>`, và mọi phần ở giữa (kết quả) **có dấu xanh** - chữ xanh / đạt / pass / ok
/ green / success đứng thành từ riêng, hoặc một số đếm lỗi bằng 0 (`Failures: 0`, `0 failures`) - và
**không có số đếm lỗi nào > 0** (fail, error, lỗi, hỏng, broken, đỏ, trượt, tạch, vỡ, crash, panicked, aborted,
cancelled, timed out; cả `npm ERR!`, `red`, `❌ 3`), **có ít nhất một bài chạy** (`0 passed`, `pass 0`, `0/0` là hỏng),
`exit 1` / `exit code: 1`, lời phủ định ("không pass", "chưa xanh", "xanh: không", "didn't pass", "not run"), và `a/b`,
`a⁄b`, `a of b`, `a trên b`, `a trong b` thì `a = b`. "không chạy", "chưa chạy", "chưa thử", "dự kiến", "sẽ chạy",
"từ chối" ở **bất kỳ** phần nào của dòng (cả phần lệnh, phần tên) là chưa chạy. Chữ bị gạch ngang `~~…~~` là chữ đã rút,
không tính làm dấu xanh. "bỏ qua" không phải dấu xanh. Danh sách chữ vẫn là danh sách: chữ báo hỏng chưa có ở đây thì
lọt - dòng này là lời khai. Có dòng `DONE` mà trường này chưa đúng khuôn thì
`check-parity` in NHẮC (kèm lý do), và với `--require-done` thì ĐỎ. Không có cờ thì không chặn - nên
thêm trường này cũng không đổi version hợp đồng.

### Tuỳ chọn: chọn quy trình đủ hay nhẹ (từ v0.4)

`| Quy trình | đủ |` hoặc `| Quy trình | nhẹ - <lý do> |` trong bảng thông tin. `scan` sinh sẵn `đủ`. Chữ ĐẦU
TIÊN của ô quyết định (`đủ` / `du`, `nhẹ` / `nhe`, không phân biệt hoa thường), phần sau là lý do. `nhẹ` nghĩa là
**người duyệt bảng** chọn bỏ Pha 3 (vai khác chấm code) cho màn này: `check-parity` luôn in NHẮC - kể cả `--quiet` - để
cổng xanh của màn đi đường nhẹ không trông giống hệt cổng xanh của màn đã có người thứ hai soát; dòng nhắc mang tên file.
Không có dòng, hoặc ô chưa điền (trống, `-`, `TODO`, bắt đầu bằng "chưa" - cùng luật với `Người duyệt`), là `đủ`. Chữ
khác, hai dòng `Quy trình`, hoặc một dòng `Quy trình` không đúng hai ô (vd `| Quy trình | nhẹ | lý do |`), là LỖI (mã
thoát 1). Không đổi version hợp đồng: bảng v1 không có dòng này đọc y như trước.

Vì sao nằm trong bảng: bỏ một lớp soát là quyết định của người ký bảng. Để agent tự chọn trong lời nhắn thì đó là người
dựng tự cắt bước chấm bài mình - đúng điều gói sinh ra để chặn.

Các dòng của bảng thông tin (`Người duyệt`, `Chạy kiểm`, `Quy trình`) chỉ được đọc ở **phần đầu file**, trước mục
`##` đầu tiên, và không trong khối code (rào hay thụt lề), `<pre>` hay `<!-- -->` - khối nhận như ở bảng dòng: gỡ `>`
trước, rồi mới nhận khối. Bảng thông tin nằm trong trích dẫn `>` được đọc như bảng thường, `\|` là gạch đứng trong ô, nhãn
so ở dạng NFC và bỏ dấu hai chấm cuối (từ v0.4). **Chỉ dòng mở bằng `|`** (sau khi gỡ `>`) là dòng thông tin, có hay
không có hàng `---` (như v0.3.1). Dòng mang một trong ba nhãn mà không mở bằng `|` - gạch đầu dòng, câu văn, bảng GFM bỏ
`|` đầu dòng - hoặc không đúng hai ô là LỖI (mã thoát 1), câu LỖI chỉ cách sửa: mở dòng bằng `|`. Không đọc lỏng: mỗi
cách đọc lỏng đã thử ở v0.4 đều để một dòng người đọc thấy là ví dụ / gạch đầu dòng thành chữ ký.

Ở **phần đầu file**, nhãn `Người duyệt`, `Chạy kiểm`, `Quy trình`, `Hợp đồng` đứng trước một dấu `|` được đếm trên
**chữ thô** - cả trong chú thích, khối code, HTML; nhãn viết bằng thẻ HTML, thực thể HTML hay có ký tự vô hình vẫn được
đếm. Quá một lần là LỖI kèm số dòng (từ v0.4): `check-parity` không hiển thị Markdown như GitHub, nên không biết một dòng
có bị giấu hay không; nhưng bảng do `scan` hay bảng mẫu sinh luôn có dòng thật, và bản giấu thành lần thứ hai. Dòng cũ để
lại trong chú thích cũng bị đếm - chuyển nó xuống dưới mục `##` đầu tiên.

Đọc như GitHub hiện ra, cho cả bảng dòng, dòng thông tin, dòng khai hợp đồng và hook (từ v0.4): bỏ BOM ở đầu file; nhận
xuống dòng CR đơn; `|` cuối dòng không bắt buộc; mỗi ô được chuẩn hoá về NFC, bỏ ký tự định dạng vô hình (ZWSP, gạch mềm,
word joiner…), đọc dấu thoát `\(` như `(`; ```` ``` ```` nằm trong một khối `<!--` đang mở là chữ thô, không mở khối
code; sau `>` có thể là tab.

**Giới hạn có chủ ý:** chữ ký là lời khai. Ai xoá dòng `Người duyệt` (hay `Chạy kiểm`) mà `scan` và bảng mẫu luôn sinh,
rồi đặt một dòng ở chỗ GitHub giấu đi (khối HTML như `<details>`, chú thích mở giữa dòng, alt của ảnh, định nghĩa liên
kết) hoặc hiện như một ví dụ (khối code trong gạch đầu dòng, thụt lề bằng tab, dòng nối lười của trích dẫn, mục `###` hay
tiêu đề H2 kiểu gạch dưới trước `##` đầu tiên), thì `--require-review` / `--require-done` vẫn thoát 0. Cố ý giấu thì
qua được; người duyệt bảng đọc file mới là người chặn.

Bảng nằm trong trích dẫn `>` (GFM vẫn hiện là bảng) được đọc như bảng thường - cả `check-parity` lẫn
hook (từ v0.3.1; trước đó bị bỏ qua, nên dòng `TODO` trong đó không được đếm). Khối code hay `<!--` mở
TRONG trích dẫn đóng khi trích dẫn hết; khối mở NGOÀI trích dẫn thì dòng `> …` bên trong là nội dung của
khối - như CommonMark. Không đổi version hợp đồng: chỉ thêm dòng được đếm, không bớt.

Một dòng có mã dòng và một ô trạng thái mà **không thuộc bảng nào có cột `Trạng thái`** - thường do
một dòng trống giữa bảng, hoặc cột đặt tên khác - là LỖI: dòng đó không được đếm, nên không được im.

Vì sao có: trước đó bằng chứng duy nhất rằng một dòng đã được chạy kiểm là chữ `DONE`. Một người
dùng thử làm đúng lời `convert` dặn (chạy bộ kiểm, 48/48 xanh, đổi 13 dòng sang `DONE`), rồi
`review` - không chạy lại được - hạ cả 13 dòng về `TODO`. Trường này vẫn là lời khai, nhưng là lời
khai **có lệnh và ngày**, nên người đọc kiểm lại được; `review` không hạ `DONE` chỉ vì không chạy
lại được.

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

`DIFF` là lệch do **người dựng** đánh - một đề xuất, chưa phải quyết định. Vì vậy cổng
`check-parity --require-done` không tính `DIFF` là xong, trừ khi dự án thêm `--allow-diff` (nói rõ
trong cấu hình CI rằng mọi `DIFF` ở Danh sách lệch đã có người quyết).

Một dòng `DONE` không được còn nằm trong Danh sách lệch: còn thì danh sách đã cũ, `check-parity` in
NHẮC.

### Mã truy vết (v0.3.0 thêm)

Dòng bảng có thể được nối với đoạn code tương ứng bằng một mã trong chú thích code:

```js
// @parity: BEH-12
```

Mã này **tuỳ chọn**. Có thì `check-parity.mjs --trace <thư mục code>` đối chiếu được hai chiều:
dòng bảng không còn mã nào trong code, và mã trong code không có dòng bảng nào. Mọi dấu `@parity:` trên một dòng đều được
đọc (từ v0.4).

Nhiều bảng một lượt (`parity-*.md --trace src`): mọi bảng so với cùng thư mục code, nên mã phải **khác nhau giữa các
bảng** - sinh mỗi bảng với tiền tố riêng (`scan-design --id-prefix DON-`). Mã có ở bảng khác thì không phải mã mồ côi;
mã có ở **hai** bảng thì không biết đoạn code mang nó thuộc màn nào, nên không bao giờ được báo "khớp": NHẮC, và với
`--trace-strict` là LỖI (từ v0.4).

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
| `keepComments` | không | chỉ tác động `require`: `true` thì chữ trong chú thích cũng được tính là "có". Mặc định `require` gỡ chú thích trước khi dò (gỡ thừa, để mẫu chỉ nằm trong chú thích không qua được) - luật bắt buộc về chính chú thích (như mã `@parity`) PHẢI bật khoá này. `forbid` **luôn dò cả chú thích** (từ v0.3.0, xem dưới) |
| khoá bắt đầu bằng `$` | không | ghi chú, công cụ bỏ qua - ở mọi cấp |

Kiểu sai phải **ĐỎ ở bước đọc cấu hình**, không được thành xanh giả. **Khoá không có trong bảng trên
cũng là lỗi**, ở cả ba cấp (gốc, luật, mục trong `forbid` / `require` - mục chỉ nhận `pattern`,
`flags`, `message`): gõ `keepComment` thiếu chữ s thì luật thôi đọc chú thích, và trước v0.3.0 một
vi phạm cài sẵn vẫn cho ra "ĐẠT" - một người dùng thử độc lập tìm ra. `maxLines: "mười"` làm phép
so sánh luôn sai; `forbid: [{ regex: "..." }]` (gõ nhầm khoá) thành `new RegExp(undefined)` khớp
mọi vị trí.

### Chú thích: `forbid` không gỡ, `require` gỡ thừa

Gỡ chú thích cho đúng cần một bộ phân tích cú pháp riêng cho từng ngôn ngữ. Đoán bằng regex hay một
bộ đọc tự viết thì có lúc đoán nhầm code thành chú thích - và với `forbid`, phần bị gỡ nhầm là phần
**không ai dò nữa**: vi phạm nằm đó mà luật vẫn xanh. Một bản gỡ "biết chuỗi" ở v0.3.0 vẫn bị phá
bằng `/` sau `return`, template lồng `${…}`, `//` trong Python, `http://` trong CSS / JSX; bốn bản
sửa của hội đồng soát, đo trên 69 ca phá, đều còn đường lọt.

Nên từ v0.3.0:

- `forbid` **đỏ khi mẫu khớp ở BẤT KỲ cách đọc nào** - năm cách: toàn văn (kể cả chú thích); bản thô
  (giữ BOM, byte UTF-16 - cho luật về chính mã hoá); bản đã gỡ chú thích **nối liền** (`eval` + chú thích
  + `(` vẫn bị bắt); bản đã gỡ **nối bằng dấu cách** (`new` + chú thích + `Function(` với mẫu `new\s+`);
  và bộ đọc "biết chuỗi" của bản trước (để luật cấm không bao giờ xanh hơn bản trước). Mỗi cách đọc vá
  lỗ của cách kia, nên hợp của chúng không xanh hơn bất kỳ cách nào. Giá: một câu giải thích viết nguyên văn thứ bị cấm sẽ làm
  luật đỏ - viết lại câu đó (tả thứ bị cấm thay vì chép nó), hoặc làm mẫu hẹp hơn. Trên 8 luật thật
  của hai dự án: 0 chỗ đỏ thêm; nhưng mẫu là một TÊN trần (không kèm `(` hay `.`) thì chú thích nhắc
  tên đó sẽ đỏ thường xuyên. Đỏ oan thì người ta thấy và sửa; xanh giả thì không ai thấy.
- `identical` so **byte**, chỉ bỏ qua hai thứ cố ý: CRLF / LF (Git trên Windows đổi đuôi dòng khi
  checkout) và khoảng trắng cuối file. Một bản có BOM, một bản không, hay hai file Latin-1 khác một
  byte, là khác nhau.
- `require` gỡ chú thích **theo hướng gỡ thừa**, với cú pháp chú thích **tra theo đuôi file** (`-- …`
  của SQL, `{- -}` của Haskell, `<# #>` của PowerShell, `=begin` của Ruby, JSON như JSONC…). Khối được
  đếm độ sâu ở ngôn ngữ lồng chú thích (Rust, Kotlin, Swift, Scala, Dart, SQL, Haskell, Elm, Lisp);
  khối chưa đóng gỡ tới hết file; dấu chú thích dòng gỡ tới hết dòng kể cả khi nằm trong chuỗi.
  Markdown chỉ gỡ `<!-- -->`. **Đuôi file lạ** (gồm `.txt`) thì gỡ theo tập chung (`/* */`, `<!-- -->`,
  `//`, `#`, `--`) và `rule-lint` in NHẮC tên đuôi đó.
- **Giới hạn nói thẳng:** đoán chú thích mà không có bộ phân tích cú pháp của từng ngôn ngữ thì không
  khép kín được. Mẫu bắt buộc nằm trong một kiểu "chú thích" mà bảng không có - code bị vô hiệu bằng
  ngữ nghĩa (`#if 0` của C, `(comment …)` của Clojure), docstring, một cú pháp hiếm của một ngôn ngữ
  đã biết - vẫn được tính là "có". Danh sách ở `docs/known-issues.md` của `rules-to-tests`. Gỡ thừa
  (trong chuỗi, `/*` lạc) thì chỉ làm luật bắt buộc đỏ oan.

`rule-lint` chỉ bỏ qua thư mục không bao giờ là mã của dự án (`.git`, `node_modules`, `.venv`, bộ nhớ
đệm của công cụ…). `bin`, `out`, `build`, `dist`, `target`, `tmp` **được quét** nếu glob phủ chúng -
không muốn thì khai `exclude`. File có BOM UTF-16 được đọc đúng.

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
