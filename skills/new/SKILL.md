---
name: new
description: Biến một luật mô tả bằng lời thành thứ chạy được - khai vào rules.json, hoặc sinh một file bài kiểm đọc mã nguồn chạy bằng node --test - rồi bắt buộc đi qua bước kiểm ngược: cố ý làm sai, bài kiểm PHẢI đỏ, rồi khôi phục. Bước đó là bước duy nhất chứng minh bạn vừa dựng một cái lưới chứ không phải một tấm bảng trang trí.
when_to_use: Gõ tay khi đã chốt là luật này đáng dựng. Skill này GHI FILE vào dự án nên không tự kích hoạt.
argument-hint: "<câu luật, viết bằng lời của bạn>"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-lint.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-proof.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-history.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/new-rule-test.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/trio-hint.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/read-doc.mjs" *)
effort: high
---

# Dựng một luật chạy được

<!-- Gợi ý bước tiếp theo, tính sẵn lúc nạp skill. Không có lời gợi ý nào = người dùng đã tắt. -->
!`node "${CLAUDE_PLUGIN_ROOT}/scripts/trio-hint.mjs" --next ai-rules-setup --why "một bài học đáng giữ lại" --exit-zero`

Luật cần dựng: **$ARGUMENTS**

Năm bước. Bước 3 là bước hay bị bỏ, và là bước duy nhất có giá trị chứng minh.

---

## 1. Viết cho đủ bốn phần

Chưa có đủ bốn thứ dưới đây thì chưa dựng được - hỏi người dùng, đừng tự điền:

| Phần | Là gì | Vì sao bắt buộc |
|---|---|---|
| `id` | mã ngắn, ví dụ `ARCH-01` | để câu báo lỗi trỏ về đúng một chỗ |
| `title` | một câu mệnh lệnh | người đọc câu báo lỗi phải hiểu ngay |
| **`why`** | **vì sao - tốt nhất là chỗ nó đã hỏng thật, kèm ngày** | luật không nói vì sao sẽ bị **nới** ở lần phiền đầu tiên |
| phạm vi | glob file áp dụng, và nơi được phép phá lệ | luật không có phạm vi là luật đỏ oan |

`why` là **trường bắt buộc** của công cụ, không phải khuyến nghị. Đó là chủ ý: nó biến một lời
khuyên về văn hoá thành một thứ không bỏ qua được.

Còn phân vân luật này có đáng dựng không: `/rules-to-tests:choose`.

---

## 2. Dựng - chọn một trong hai cách

### Cách A: khai báo (bắt đầu từ đây)

Thêm một mục vào `rules.json` ở gốc dự án:

```json
{
  "id": "ARCH-01",
  "title": "chỉ một nơi được ghi vào sổ cái",
  "why": "hai nơi cùng ghi thì số dư lệch mà không truy được ai ghi dòng nào - 2026-03-18",
  "files": ["src/**/*.js"],
  "exclude": ["src/ledger.js"],
  "forbid": [
    {
      "pattern": "\\.table\\(\\s*['\"\\x60]points_ledger['\"\\x60]\\s*\\)[^;]{0,200}?\\.(insert|update|delete)\\(",
      "message": "ghi thẳng vào sổ cái - phải gọi hàm trong src/ledger.js"
    }
  ]
}
```

Hỗ trợ `forbid` · `require` · `identical` · `maxLines` · `allow` (ngoại lệ **bắt buộc có ngày**).
Mẫu đủ năm kiểu: [rules.template.json](../../templates/rules.template.json).

`\x60` là dấu huyền. Viết thẳng nó vào một lệnh shell trong ngoặc kép thì shell hiểu thành chạy lệnh con.

**`exclude` khác `allow`:** `exclude` là *luật không áp cho nhóm file này* (file kiểm thử, mã sinh
tự động). `allow` là *luật có áp, nhưng chỗ này được tha, vì lý do này, từ ngày này*. Chọn nhầm là
mất dấu vết của một món nợ. [allow-list.md](../../references/allow-list.md).

### Cách B: sinh một file bài kiểm

Khi luật phức tạp hơn mức khai báo được:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/new-rule-test.mjs" \
  --id ARCH-01 --title "chỉ một nơi được ghi sổ cái" \
  --why "hai nơi cùng ghi thì số lệch mà không truy được ai ghi - 2026-03-18" \
  --files "src/**/*.js" --exclude "src/ledger.js" \
  --forbid "\.table\(\s*['\"\x60]points_ledger['\"\x60]\s*\)[^;]{0,200}?\.(insert|update|delete)\(" \
  --out tests/unit/arch-01.test.mjs
```

**Mẫu dò ở đây phải GIỐNG mẫu bạn sẽ khai ở Cách A.** Viết `\.table\('points_ledger'\)` cho nhanh
thì nó chỉ khớp đúng dấu nháy đơn, và đổi sang nháy kép là lọt - tức là bạn vừa rơi vào đúng cái
bẫy mà bước 3 ngay dưới đây tồn tại để bắt.

Luật cần phân biệt hoa thường thì thêm `--flags i`. `rules.json` có trường `flags`, và chuyển một
luật từ Cách A sang Cách B mà quên cờ đó thì mẫu âm thầm siết lại, không có gì báo.

File sinh ra chạy bằng `node --test`, không phụ thuộc gì, đã có sẵn: mẫu cấm đỏ khi khớp ở toàn văn
(kể cả chú thích) hoặc ở bản đã gỡ chú thích, mẫu bắt buộc dò sau khi gỡ chú thích, danh sách ngoại
lệ, câu báo lỗi mang theo `why`,
và **hai ca canh chính nó** - ngoại lệ phải có ngày, và phạm vi quét không được rỗng. **Đừng xoá hai
ca đó khi dọn code.**

Mẫu cấm đỏ vì một câu chú thích chép nguyên văn thứ bị cấm: viết lại câu đó (tả thứ bị cấm thay vì
chép nó), đừng thêm bước gỡ chú thích - gỡ đoán bằng regex có lúc nuốt cả code, và vi phạm nằm trong
phần bị nuốt thì luật xanh.

Gốc dự án suy từ độ sâu của `--out`. Đặt chỗ khác thì truyền `--root` (tính từ thư mục chứa file
bài kiểm). Công cụ tự chạy `node --check` trên file vừa ghi; file không biên dịch được thì nó
thoát 2 thay vì báo thành công.

Luật phức tạp hơn nữa thì viết tay từ
[architecture-rules.test.template.mjs](../../templates/architecture-rules.test.template.mjs). Cách
viết cho đúng - chú thích xử lý thế nào, mẫu hẹp, câu báo nói vì sao:
[writing-source-reading-tests.md](../../references/writing-source-reading-tests.md).

---

## 3. KIỂM NGƯỢC - bắt buộc, đừng bỏ

Chạy ba lần, và **dán cả ba kết quả vào báo cáo**:

| Lần | Làm gì | Phải ra |
|---|---|---|
| 1 | chạy trên code hiện tại | **ĐỎ** nếu luật này đang bị vi phạm thật, xanh nếu không |
| 2 | sửa chỗ vi phạm | **XANH** |
| 3 | cố ý làm sai lại, theo **một đường khác** với lần 1 | **ĐỎ** |

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-lint.mjs" --only ARCH-01
```

Lần 3 phải đi **đường khác**: nếu vi phạm gốc là câu lệnh thô thì lần này dùng trình dựng truy vấn,
và ngược lại. Chỉ lặp lại đúng vi phạm cũ thì bạn mới chứng minh mẫu dò khớp đúng một chuỗi, chưa
chứng minh nó là một cái lưới.

### Giữ bằng chứng lại (Cách A)

Ba lần chạy trên chỉ đúng cho hôm nay. Sáu tháng sau có người sửa mẫu dò cho hết đỏ oan, và không ai làm
lại ba lần đó. Nên ghi vi phạm vừa dùng vào `rules.proof.json`, cạnh `rules.json`:

```json
{
  "contract": "rules.proof v1",
  "proofs": {
    "ARCH-01": {
      "red":   [{ "file": "src/returns.js", "code": "await db.table('points_ledger').insert(row)" }],
      "green": [{ "file": "src/reports.js", "code": "await db.table('points_ledger').where('member_code', code).sum('points')" }]
    }
  }
}
```

`red` lấy từ vi phạm **thật** của dự án. `green` là code đúng **giống `red` nhất có thể**. Rồi chạy:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-proof.mjs" --only ARCH-01
```

Nó tự viết lại từng mẫu theo những cách bình thường (đổi nháy, xuống dòng, tách biến…). Với ví dụ ở trên
nó báo một chỗ `LỌT`: tách lệnh ra `const q = db.table('points_ledger');`. Gặp `LỌT` hay `ĐỎ OAN` thì:

1. Sửa mẫu dò rồi chạy lại **cả** `rule-proof` lẫn `rule-lint`.
2. Vá không được mà không sinh ra đỏ oan thì **hỏi người dùng** trước khi khai `accept`, kèm lý do và ngày.
   Không ai trả lời được (`claude -p`, CI) thì để nó đỏ và nói ra - đừng tự tha cho luật mình vừa dựng.

Khuôn đầy đủ: [rules.proof.template.json](../../templates/rules.proof.template.json) ·
[proof-and-history.md](../../references/proof-and-history.md).

Chưa làm bước này thì bạn chưa biết mình vừa dựng cái gì: **một bài kiểm luôn xanh trông giống hệt
một bài kiểm đang bảo vệ bạn.**

**Không chạy được `rule-lint.mjs` thì NÓI THẲNG là chưa kiểm ngược, rồi dừng bước này.** Đừng viết
một script dò thay thế rồi lấy kết quả của nó làm bằng chứng: phép kiểm ngược chứng minh **luật
trong `rules.json` chạy bằng đúng công cụ CI sẽ chạy**, và một script tự chế không chứng minh được
điều đó. Càng đừng đưa người dùng một lệnh trỏ vào thư mục tạm của phiên này - nó biến mất khi máy
dọn dẹp. Báo "chưa kiểm ngược, vì sao, và lệnh nào người dùng tự chạy để kiểm" là một báo cáo đúng;
báo bằng một công cụ khác là một báo cáo trông đúng.

### Tấn công mẫu dò của chính mình

`rule-proof` chỉ đi những đường đã có trong danh sách của nó. Muốn biết luật còn bỏ lọt gì, giao cho agent `rules-to-tests:rule-breaker`: nó đi tìm những
cách vi phạm mà mẫu dò **không bắt được**, và chỉ đọc, không sửa gì. Nhiều luật thì mở song song,
mỗi luật một agent.

**Gọi agent ở TIỀN CẢNH** - chờ nó trả lời ngay trong lượt này, đừng cho chạy nền. Quyền miễn hỏi của
skill chỉ có hiệu lực trong lượt đã gọi skill; agent chạy nền trả kết quả ở lượt SAU, và lúc đó
lệnh script ở bước cuối bị từ chối khi không ai duyệt (`claude -p`, CI). Một người dùng thử gặp
đúng chuyện đó: bước `check-parity` cuối Pha 3 và lần `rule-lint` chạy lại đều không chạy được.

Chỗ nó tìm ra mà bạn không bịt được thì **ghi vào hồ sơ luật** ở bước 5, đừng im.

---

## 4. Cho vào CI

Công việc **riêng**, không gộp với bài kiểm chức năng - luật kiến trúc không cần cơ sở dữ liệu:

> **Script phải nằm trong kho mã của bạn.** Máy chạy CI không có plugin nào - chép thư mục
> `scripts/` của repo gói vào kho của bạn thì khối dưới mới chạy.

```yaml
jobs:
  rules:
    steps:
      - run: node scripts/rule-lint.mjs
      - run: node scripts/rule-proof.mjs
      - run: node --test "tests/unit/*.test.mjs"
```

[ci.template.yml](../../templates/ci.template.yml) · [ci-without-db.md](../../references/ci-without-db.md).

Luật về thứ hỏng **khi bạn không làm gì** (bản vá, chứng chỉ hết hạn, hạn ngạch) cần một lượt chạy
**định kỳ**, không phải một lượt gắn với mỗi lần gửi thay đổi:
[scheduled-checks.md](../../references/scheduled-checks.md) ·
[weekly-patch-check.template.yml](../../templates/weekly-patch-check.template.yml).

---

## 5. Ghi hồ sơ luật

Chép [rule-record.template.md](../../templates/rule-record.template.md) và điền: vì sao, đã hỏng
thế nào, kiểm ngược ra sao, và **không bắt được gì**.

Mục cuối là mục quan trọng nhất và hay bị bỏ trống nhất. Người sau sẽ tin luật này canh nhiều hơn
nó thật sự canh, trừ khi bạn viết ra.

Để hồ sơ cạnh luật - cùng thư mục với `rules.json`, hoặc trong tài liệu kiến trúc của dự án. Đừng
tạo một thư mục mới chỉ để chứa nó.

---

## Nếu luật này đến từ một bài học đáng giữ

Luật vừa dựng xong canh được **code**. Nó không canh được điều người ta cần nhớ khi quyết định lần
sau - vì sao luật này có, nó đã hỏng thế nào. Chỗ đó thuộc về kho ghi nhớ:

Dòng gợi ý đã được tính sẵn ở đầu skill này. In nó ra **khi luật vừa dựng đến từ một bài học
đáng nhớ giữa các phiên**. Phần chèn không có lời gợi ý nào (có khi chỉ còn một dòng hệ thống kiểu `Shell cwd was reset`) thì
người dùng đã tắt gợi ý: đừng in, và cũng **đừng nói** là đã tắt.

---

## Khi chạy không tương tác (`claude -p`, CI)

**Gọi mọi script của plugin bằng công cụ Bash, mỗi lần MỘT lệnh đơn** - không ghép bằng `&&`, `;`,
`|`, không `cd` trước, không gọi qua PowerShell. Quyền miễn hỏi của skill này chỉ khai cho lệnh Bash
đơn dạng `node "${CLAUDE_PLUGIN_ROOT}/scripts/…"`; dạng khác bị từ chối khi không ai duyệt. Một người
dùng thử trên Windows mất trắng bước kiểm ngược vì model gọi đúng script đó qua PowerShell.

Thư mục plugin nằm ngoài thư mục làm việc, nên lệnh đọc các liên kết `references/`, `templates/`,
`docs/` ở trên cũng bị từ chối. Khi đó in file ra bằng:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/read-doc.mjs" references/<tên-file>.md
```

Không bỏ qua hướng dẫn rồi đoán - một bước làm thiếu hướng dẫn trông y hệt một bước làm đúng.
