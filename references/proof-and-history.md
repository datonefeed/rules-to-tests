# Chứng minh một luật, và đếm số lần nó đã bị phá

Hai công cụ trả lời hai câu mà `rule-lint.mjs` không trả lời được.

| Câu hỏi | Công cụ | Dùng khi |
|---|---|---|
| Luật này đã bị phá mấy lần thật? | `rule-history.mjs` | **trước** khi dựng, để biết có đáng không |
| Mẫu dò có bắt được vi phạm không, kể cả khi viết kiểu khác? | `rule-proof.mjs` | **sau** khi dựng, và mỗi lần CI chạy |

Các lệnh dưới đây giả định thư mục `scripts/` đã được chép vào **kho mã của bạn**, như khi chạy trong CI.
Đang ở trong Claude Code thì khỏi chép: `/rules-to-tests:choose` và `/rules-to-tests:new` tự gọi chúng.

## Đếm trên lịch sử git

```bash
node scripts/rule-history.mjs --files "src/**/*.js" --exclude "src/ledger.js" --forbid "points_ledger"
```

Chạy được khi chưa có luật nào. Một lần bị phá là một commit làm số chỗ khớp trong một file **tăng lên**.

**Đọc từng commit nó in ra rồi hãy quyết.** Con số chỉ nói mẫu đã khớp thêm mấy lần. Mẫu `console\.log`
cũng ra số to, ở nơi `console.log` là hợp lệ. Số 0 có hai nghĩa: chưa ai phá, hoặc mẫu không khớp cách
người ta viết thật. Biết chắc đã hỏng một lần mà nó đếm ra 0 thì mẫu sai.

Commit nó chỉ ra cũng là chỗ lấy mẫu vi phạm thật cho bước dưới: `git show <commit>`.

## Bằng chứng nằm cạnh luật

`rules.proof.json`, cùng thư mục với `rules.json`:

```json
{
  "contract": "rules.proof v1",
  "proofs": {
    "ARCH-01": {
      "red":   [{ "file": "src/returns.js", "code": "await db.table('points_ledger').insert(row)" }],
      "green": [{ "file": "src/reports.js", "code": "await db.table('points_ledger').sum('points')" }],
      "accept": { "lot:tach-bien": "chưa ai viết kiểu này ở đây, bắt nó thì đỏ oan câu đọc - 2026-12-24" }
    }
  }
}
```

- **`red`** - code vi phạm, luật phải đỏ. Chép từ lần hỏng thật thì tốt nhất. Mỗi mục `forbid` /
  `require` phải có ít nhất một mẫu đỏ chạm tới.
- **`green`** - code đúng, luật phải yên. Chọn đoạn **giống `red` nhất có thể**: đọc cùng bảng đó, gọi
  đúng hàm được phép. Một đoạn xa lắc thì mẫu dò nào cũng qua.
- **`accept`** - cách viết mà luật cố ý không xử lý. Bắt buộc có lý do và ngày.

`maxLines` và `identical` không cần bằng chứng: chúng là phép so, không có mẫu dò nào để nghi.

## Máy tự viết lại từng mẫu

Mẫu dò được viết từ một lần vi phạm, nên nó khớp đúng cách viết của lần đó. `rule-proof` viết lại mỗi
mẫu theo những cách bình thường, giữ nguyên nghĩa, rồi đòi kết quả không đổi:

```bash
node scripts/rule-variants.mjs --list
```

| Nó báo | Nghĩa là | Làm gì |
|---|---|---|
| `LỌT` | vi phạm viết kiểu khác thì luật xanh | sửa mẫu, chạy lại; hoặc khai `accept` `lot:…` |
| `ĐỎ OAN` | code đúng viết kiểu khác thì luật đỏ | sửa mẫu; hoặc khai `accept` `oan:…` |

Sửa mẫu cho hết `LỌT` thì hay sinh ra `ĐỎ OAN`, và ngược lại. Đó là lý do phải có cả `red` lẫn `green`
trước khi sửa. Vá mãi mà hai bên cứ đổi chỗ cho nhau thì luật này đã tới lúc cần phân tích cú pháp:
[beyond-grep.md](beyond-grep.md).

## Nó KHÔNG chứng minh gì

- **Không chứng minh luật đúng.** Một luật sai vẫn có thể được chứng minh là chạy tốt.
- **Chỉ có cách viết vô tình.** Ghép tên từ nhiều chuỗi, chèn chú thích giữa tên là cố tình lách, ngoài
  phạm vi chống của gói. Agent `rules-to-tests:rule-breaker` vẫn cần cho những đường máy không nghĩ ra.
- **Nhiều cách viết lại nhất là cho JavaScript / TypeScript**; Python, Java, Kotlin, C#, SQL có ít hơn.
  Đuôi khác thì chỉ mẫu gốc được thử, và công cụ in NHẮC.
- **Chỉ cho luật trong `rules.json`.** File do `new-rule-test.mjs` sinh ra vẫn phải kiểm ngược bằng tay.

## Áp dụng cho dự án đã có nhiều luật

Bật dần: `--allow-missing` làm luật chưa có bằng chứng chỉ in NHẮC. Luật đã có bằng chứng thì vẫn đỏ như
thường. Đủ hết rồi thì gỡ cờ đó khỏi CI - giữ mãi thì luật mới thêm không ai buộc chứng minh.
