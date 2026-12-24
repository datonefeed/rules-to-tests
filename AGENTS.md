# AGENTS.md - rules-to-tests

> **Đây là file luật THẬT của repo này.** Mọi file luật khác (`CLAUDE.md`, và file của công cụ
> agent bạn dùng) chỉ là con trỏ ngắn về đây. Đừng chép nội dung sang - hai bản sẽ lệch, và sẽ
> không có gì hỏng lúc nó lệch.

Repo này là một plugin Claude Code giúp biến luật hay bị quên thành bài kiểm tự động chạy được.

## Trước khi gửi thay đổi

```bash
node --test "tests/*.test.mjs"
claude plugin validate . --profile directory
node tests/lib/feature-usage.mjs          # bảng tính năng phải khớp repo
node scripts/rule-proof.mjs               # từng luật trong rules.json phải đỏ được
```

Phải xanh hết. Bài kiểm chạy bằng Node có sẵn, không cài gì.

## Ba luật của gói này

1. **Không thêm phụ thuộc.** Script phải chạy được trên một máy chỉ có Node 18.

2. **Thêm hành vi là thêm bài kiểm** - và bài kiểm phải **thất bại được**. Trước khi tin một bài
   kiểm mới, tạm làm sai chỗ nó canh và xem nó có đỏ không. Một bài kiểm luôn xanh trông giống hệt
   một bài kiểm đang bảo vệ bạn.

3. **Công cụ không được báo thành công trên thứ đang hỏng.** Thà đỏ oan còn hơn xanh giả: người ta
   sửa cái đỏ oan, nhưng không ai sửa cái họ không biết là hỏng.

## Ba luật của phần plugin

1. **Thêm hoặc đổi khoá frontmatter thì tra tài liệu trước.** Claude Code **bỏ qua im lặng** khoá
   nó không biết - một khoá gõ sai tên trông y hệt một tính năng đang chạy. Mọi khoá đang dùng có
   mặt trong [docs/claude-code-features.md](docs/claude-code-features.md) kèm nguồn; khoá nào không
   xác nhận được thì **không dùng**, và vẫn ghi vào bảng ở trạng thái *chưa xác nhận*.

2. **Agent `rule-breaker` không bao giờ được cấp `Bash`** - cũng không `Task`, `Agent`,
   `WebFetch`, hay công cụ MCP. Danh sách `tools:` của nó là một **danh sách trắng**:
   `Read, Grep, Glob`, không hơn. Lý do không phải shell nguy hiểm, mà là shell **ghi được file**,
   và uỷ quyền cũng ghi được file. `allowed-tools` ở skill **không** hạn chế công cụ.

3. **Hook không bao giờ được chặn, và không bao giờ ghi vào dự án của người dùng.** Không
   `process.exit` với số khác 0, ở bất kỳ đâu, kể cả nhánh lỗi. Hook chạy bằng quyền của người
   dùng, trên sự kiện họ không gọi. Sự kiện đang dùng: `Stop` (nói với người dùng) và
   `PostToolUse` (nói với Claude, sau khi file đã ghi xong).

## Luật riêng của repo này

- **Hai công cụ phải cùng một chuẩn.** `rule-lint.mjs` và `new-rule-test.mjs` nói về cùng một
  khái niệm (mẫu dò, cờ regex, phạm vi, ngoại lệ). Thêm một phép kiểm ở bên này thì bên kia
  cũng phải có, nếu không người dùng chuyển luật qua lại sẽ mất phép kiểm mà không có gì báo.
- **Không có đường nào ra "xanh giả".** Phạm vi quét rỗng, `--only` không khớp mã nào, mẫu dò
  hỏng, `maxLines` sai kiểu - tất cả phải ĐỎ. Một công cụ luôn xanh trông giống hệt một công
  cụ đang bảo vệ bạn.
- **Thêm hoặc sửa một luật trong `rules.json` là thêm hoặc sửa bằng chứng trong `rules.proof.json`.** Vì
  sao: `HOOK-02` xanh với `import … from 'child_process'` suốt từ v0.2.0 tới v0.3.1 mà không ai biết.
- **Cách viết lại trong `rule-variants.mjs` phải là cách VÔ TÌNH và phải ra code chạy được.** Thêm một cách
  cố tình lách thì mọi luật đều "lọt", và người ta học cách khai `accept` cho xong.
- **Ví dụ trong `examples/loyalty-service/` phải còn nguyên hai vi phạm cài sẵn.** CI có một
  bước `grep` đòi chúng còn đó.
- **Luật cấm không được xanh hơn bản đã phát hành gần nhất - điều kiện phát hành từ v0.3.1.**
  `tests/forbid-regression.test.mjs` chạy cả hai bản trên hơn 2000 ca lưu ở `tests/regression/`. Ca
  cố ý xanh hơn thì khai vào `forbid-exceptions.json` kèm lý do và ngày. Sau mỗi lần gắn thẻ phát hành,
  sinh lại mốc từ thẻ vừa phát hành: `node tests/regression/make-baseline.mjs . <thẻ>` - không sửa tay
  (bài kiểm so mốc với thẻ thật, trên CI thiếu thẻ là đỏ, và từ commit kế sau thẻ mới mà chưa sinh lại mốc cũng đỏ). Vì sao: trong đợt v0.3.0, ba lần liền một bản sửa "chặt hơn" lại làm luật
  cấm xanh ở ca mà bản trước đỏ đúng - chỉ phép so hai bản trên tập ca lớn mới thấy.
- **Phạm vi chống: vi phạm vô tình, không phải cố tình lách** (chèn chú thích, ghép chuỗi…). Ca lách
  cố ý là giới hạn đã khai (`docs/known-issues.md`), không phải lỗi nặng.

## Viết tài liệu

- Viết cho người sắp làm việc đó, không viết cho người đang đánh giá.
- Mỗi luật kèm **vì sao** - tốt nhất là kèm chỗ nó đã hỏng thật.
- **Ví dụ phải tự đứng được.** Người đọc không cần biết gì ngoài chính ví dụ mới hiểu được nó.
  Ví dụ ở đây để minh hoạ PHƯƠNG PHÁP; mọi chữ không phục vụ phương pháp đều là chữ làm loãng.
- **Lệnh trong `skills/` và `hooks/` phải đi qua `${CLAUDE_PLUGIN_ROOT}`**; lệnh trong khối
  CI mẫu thì KHÔNG, vì CI của người dùng không có plugin - chỗ đó phải nói rõ là script đã được
  chép vào kho mã của họ. Có bài kiểm canh.

## Một ngoại lệ đã biết của `claude plugin validate --strict`

```
root: CLAUDE.md at the plugin root is not loaded as project context.
```

**Chấp nhận, có lý do, gắn mốc: bản v0.2.0.**

Cảnh báo này đúng - với **người cài plugin**. Người cài không mở repo này như một dự án, nên
`CLAUDE.md` ở đây không tới được họ; muốn gửi ngữ cảnh cho họ thì phải dùng một skill.

Nhưng `CLAUDE.md` ở đây không nhắm vào người cài. Nó nhắm vào **người đóng góp** - người clone
repo này và mở nó như một dự án, lúc đó Claude Code đọc nó thật. Giữ nó là cách repo này tự áp
luật một-nguồn-luật cho chính mình, và đó là thứ không nên bỏ để làm vừa lòng một dòng cảnh báo.

Vì vậy lệnh kiểm chuẩn của repo là **không có `--strict`**:

```bash
claude plugin validate . --profile directory
```

Phần mà `--strict` thêm vào và repo này cần - **khoá lạ trong manifest bị loại bỏ im lặng** -
đã có một bài kiểm riêng canh (`manifest không có khoá lạ`), nên bỏ cờ đó không mất phép kiểm nào.

Rà lại ngoại lệ này khi nâng Claude Code: nếu có thêm cảnh báo **mới** thì phải xem lại, đừng gộp
chung vào ngoại lệ này.

## Một chỗ chưa canh được, nói thẳng

**TÁM file giống hệt nhau** ở cả ba repo của bộ (`html-to-code-handoff`, `ai-rules-setup`,
`rules-to-tests`):

```
tests/lib/skill-suite.mjs     tests/lib/feature-usage.mjs     tests/trio-hint.test.mjs
docs/interop.md               docs/roadmap.md                 scripts/trio-hint.mjs
scripts/read-doc.mjs          docs/decisions/0001-dong-bo-file-dung-chung.md
```

Sửa một trong tám file đó thì **chép sang hai repo kia trong cùng một lượt**, rồi khai lại
`sharedSha` (và `suiteVersion` nếu đụng `skill-suite.mjs`) trong `tests/skill-meta.test.mjs`
của **từng** repo.

**Chép bằng chép nguyên file** (`cp`, `copyFileSync`) - **không bao giờ** đồng bộ bằng
`String.replace` với nội dung file làm chuỗi thay thế. Trong chuỗi thay thế, `` $` `` nghĩa là "phần
trước chỗ khớp", `$'` là "phần sau", `$&` là "chỗ khớp" - và tài liệu ở đây có viết những ký tự
đó. Đó là cách `docs/interop.md` bị chèn 7909 ký tự đầu file vào giữa bảng khoá ở v0.3.0, mất luật
"khoá `$` là ghi chú", trong khi cả ba bộ kiểm vẫn xanh vì mã băm được khai lại theo bản hỏng. Từ
đó có hai phép canh: `markdownIntegrity` trong `skill-suite.mjs` (đầu / đuôi file không lặp, bảng
đủ ô - chạy trên mọi `.md`) và bài kiểm nội dung của `rules-to-tests` (mọi khoá `rule-lint` nhận
phải có dòng trong bảng hợp đồng). Chúng **không** canh file `.mjs` - chép nguyên file vẫn là luật.

**Nói chính xác phép kiểm đó bắt được gì** - vì bản trước của chính đoạn này nói sai hai lần, và
cả hai lần đều bị một người duyệt độc lập bác trong vài phút:

| Tình huống | Có đỏ không |
|---|---|
| Sửa một file dùng chung trong một repo mà quên khai lại `sharedSha` | **có**, ngay repo đó |
| Thêm một script mới vào `scripts/` mà quên khai vào `scripts:` | **có** (từ v0.3.0) |
| Sửa ở một repo, khai lại sha ở đó, **quên chép sang hai repo kia** | **KHÔNG** |
| Thay chuỗi chèn nhầm **≥ 120 ký tự đầu / cuối file** vào một `.md`, hoặc làm gãy một dòng bảng | **có** (từ v0.3.0 - xem trên) |
| Thay chuỗi chèn nhầm `$&` / `$$`, hay chèn đoạn ngắn hơn thế vào giữa một đoạn văn | **KHÔNG** |

Ba repo nằm rời nhau, không có vùng quét chung, nên vế thứ ba **không canh được** - chép tay là
chép tay.

Hai lỗi đã xảy ra thật ở bản trước, ghi lại để không lặp:

1. Đoạn này từng liệt kê **hai** file trong khi có **năm**, nên ba file chép tay không ai canh mà
   tài liệu vẫn đọc như thể mọi thứ đều được canh.
2. Đoạn này từng khai `feature-usage.mjs` được `suiteSha` canh. Không hề - `suiteSha` chỉ băm
   chính `skill-suite.mjs`. Nối một dòng vào `feature-usage.mjs` và cả bộ vẫn xanh.

Mục này là chỗ repo tự nói thật về giới hạn của mình. Nó mất sạch giá trị ngay khi liệt kê thiếu -
nên **sửa nó cùng lúc với việc thêm một file dùng chung**, không để sau.

Cách chặn thật là gộp ba repo vào một kho đa gói. v0.3.0 **không** làm điều đó: `claude-plugins`
chỉ là một file khai marketplace trỏ sang ba repo riêng, nó không tạo ra vùng quét chung nào. Việc
gộp vẫn còn ở phía trước - xem `docs/roadmap.md`.
