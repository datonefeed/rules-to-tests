---
name: lint
description: Chạy các luật khai báo trong rules.json trên mã nguồn của dự án và giải thích từng vi phạm - vi phạm ở đâu, luật đó tồn tại vì sao, sửa thế nào, và khi nào thì chỗ đó đáng được khai ngoại lệ thay vì sửa. Cũng chỉ ra kiểu hỏng nguy hiểm nhất: luật xanh vì phạm vi quét không còn khớp file nào.
when_to_use: Khi người dùng muốn chạy hoặc soát các luật kiến trúc của dự án, hỏi vì sao một luật đang đỏ, hỏi bộ luật hiện tại có còn canh được gì không, hoặc vừa đổi cấu trúc thư mục và muốn biết luật có trượt không.
context: fork
agent: Explore
effort: high
paths: rules.json, **/rules.json
argument-hint: "[mã luật, ví dụ ARCH-01 - bỏ trống thì chạy hết]"
arguments: ruleId
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-lint.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-proof.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/read-doc.mjs" *)
---

# Chạy bộ luật của dự án

> Skill này chạy trong **ngữ cảnh tách riêng** (`context: fork`): nó không mang theo lịch sử phiên
> của bạn, nên nó không bị dẫn dắt bởi đoạn code bạn vừa viết. Nó chỉ đọc và báo cáo; việc sửa là
> của bạn, ở phiên chính.

Kết quả của **mọi** luật:

!`node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-lint.mjs" --exit-zero`

Mã luật người dùng gõ: `$0` - trống nghĩa là xem hết. Có mã thì chỉ báo cáo luật đó trong kết quả
trên. **Không thấy mã đó trong kết quả thì nói thẳng là không có luật nào mang mã đó** - đừng báo
"đạt" cho một luật không tồn tại. Cần chạy riêng một luật thì
`node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-lint.mjs" --only <mã>`.

> Vì sao dòng chèn không lọc theo `$0`: đối số này là **tuỳ chọn**. Bỏ trống thì `$0` còn nguyên là
> một biến shell, và Claude Code từ chối chạy lệnh chèn có biến chưa xét được - skill dừng ngay ở
> dòng đầu với câu *"A variable in this command can't be checked before it runs"*. Cách gọi mặc
> định - không đối số - từng là cách duy nhất hỏng. Một người dùng thử độc lập chỉ ra.

---

## Đọc kết quả

| Dòng | Nghĩa |
|---|---|
| `ĐẠT  <mã> … (N file)` | luật chạy, quét được N file, không thấy vi phạm |
| `ĐỎ   <mã>` | có vi phạm; ngay dưới là **vì sao luật này tồn tại**, rồi từng chỗ |
| `bỏ qua <file>: <lý do>` | file nằm trong danh sách ngoại lệ |
| `CẤU HÌNH …` | `rules.json` hỏng - không luật nào chạy cả |
| `--only <mã>: không có luật nào mang mã này` | gõ nhầm mã - **thoát 2**, không phải "đạt" |

**Nhìn con số `(N file, bỏ qua M)` trước khi mừng vì màu xanh.** Hai cách một luật xanh mà không
canh gì:

- `N = 0` - luật **không còn quét được gì**, thường do đổi cấu trúc thư mục làm glob trượt hết.
  Công cụ coi phạm vi rỗng là một vi phạm, nhưng con số vẫn đáng nhìn mỗi lần.
- `M` lớn - luật có quét, nhưng **đã bỏ qua** đúng những file đáng quét. Khai hết vào `allow` thì
  luật vô hiệu 100% mà màu vẫn xanh.

---

## Với mỗi chỗ đỏ, trả lời ba câu

**1. Đây là vi phạm thật hay bắt nhầm?**

Đọc dòng `vì sao luật này tồn tại`. Nếu đoạn code bị bắt **không** gây ra hậu quả mà luật đang
phòng, thì mẫu dò đang quá rộng - đó là lỗi của luật, không phải của code.

**2. Sửa code, hay khai ngoại lệ?**

| Sửa code | Khai ngoại lệ |
|---|---|
| đoạn này thật sự đang làm điều luật cấm | đoạn này chính đáng phải phá lệ (script dùng một lần, mã cũ đang chờ gỡ) |

**Tuyệt đối không nới mẫu dò để nó lọt.** Nới một lần là lỏng với **mọi** file, kể cả những file
chưa ai viết - và không ai nhớ ra để siết lại. Thêm đúng file đó vào `allow`, kèm **lý do VÀ ngày**:
ngoại lệ không ngày thì không ai rà lại bao giờ. Công cụ đỏ khi thiếu ngày.

Chi tiết + cách rà định kỳ: [allow-list.md](../../references/allow-list.md).

**3. Mẫu dò này có bắt hụt chỗ nào không?**

Đây là câu hay bị bỏ. Công cụ dò **mẫu chuỗi**, không phân tích cú pháp - nó không bắt được tên dựng
lúc chạy, gọi gián tiếp qua nhiều lớp, hay luật phụ thuộc kiểu dữ liệu.

Chạy bằng chứng của bộ luật trước khi nói nó chắc tới đâu:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-proof.mjs"
```

`LỌT` là vi phạm viết kiểu khác thì xanh; `ĐỎ OAN` là code đúng viết kiểu khác thì đỏ; `THIẾU` là luật
chưa ai chứng minh, nên màu xanh của nó chưa nói lên gì. Cách đọc và cách bổ sung:
[proof-and-history.md](../../references/proof-and-history.md).

**Trước khi nói luật bỏ lọt một cách viết cụ thể, trích đúng mẫu dò từ `rules.json` ra và đối chiếu
từng mục.** Skill này chỉ đọc, không tự chạy thử được, nên điều gì chưa đối chiếu thì ghi là *nghi ngờ,
chưa kiểm*, không ghi như sự thật. Một người dùng thử thấy skill này khẳng định luật bỏ lọt
`console["log"](…)`, trong khi `rules.json` có hẳn một mục cho đúng cách viết đó - một câu báo đoán ra
về chính luật nó vừa đọc.

Muốn biết thật thì đừng đoán, hãy **tấn công nó**: giao cho agent `rules-to-tests:rule-breaker` một
luật, nó đi tìm những cách vi phạm mà mẫu dò **bỏ lọt**. Nó chỉ đọc, không sửa gì. Nhiều luật thì mở
song song, mỗi luật một agent - các luật độc lập nhau.

**Gọi agent ở TIỀN CẢNH** - chờ nó trả lời ngay trong lượt này, đừng cho chạy nền. Quyền miễn hỏi của
skill chỉ có hiệu lực trong lượt đã gọi skill; agent chạy nền trả kết quả ở lượt SAU, và lúc đó
lệnh script ở bước cuối bị từ chối khi không ai duyệt (`claude -p`, CI). Một người dùng thử gặp
đúng chuyện đó: bước `check-parity` cuối Pha 3 và lần `rule-lint` chạy lại đều không chạy được.

Khi nào nên nâng lên phân tích cú pháp thật: [beyond-grep.md](../../references/beyond-grep.md).

---

## Nếu chưa có rules.json

Dựng luật đầu tiên:

```
/rules-to-tests:new "<câu luật của bạn>"
```

Còn phân vân luật nào đáng dựng:

```
/rules-to-tests:choose
```

---

## Đưa vào CI

Tách **công việc riêng**, không gộp với bài kiểm chức năng - luật kiến trúc không cần cơ sở dữ liệu
và chạy trong vài giây:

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

**Trong CI đừng dùng `--exit-zero`** - ở đó bạn CẦN nó đỏ. Cờ đó chỉ dành cho lúc kết quả được chèn
vào một skill như ở trên.

Mẫu đầy đủ: [ci.template.yml](../../templates/ci.template.yml) ·
[ci-without-db.md](../../references/ci-without-db.md).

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
