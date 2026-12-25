# Lỗi đã biết - rules-to-tests

Những chỗ đã biết là chưa đúng, tìm ra bằng các lượt dùng thử độc lập và hội đồng soát.
Không chỗ nào thuộc loại **nặng** - báo xanh trên thứ hỏng, mất hoặc ghi đè dữ liệu người dùng, hay
lệnh chính không chạy được. Lỗi nặng thì được sửa trước khi phát hành, không ghi vào đây.

## Phạm vi chống - đọc trước mọi mục dưới

`rule-lint` và bài kiểm do `new-rule-test` sinh ra **chống vi phạm vô tình, không chống cố tình lách**.
Một ca lách CỐ Ý - chèn chú thích vào giữa tên bị cấm, ghép tên từ nhiều chuỗi, gọi gián tiếp, dựng tên
lúc chạy - mà lọt là **giới hạn đã khai, không phải lỗi nặng**. Vài cách lách tình cờ vẫn bị bắt (ví dụ
chú thích chèn giữa tên, nhờ luật cấm dò cả bản đã gỡ chú thích), nhưng đó không phải lời hứa.

"Xanh giả" - lỗi nặng của bộ này - là báo đạt trên vi phạm **vô tình**: đoạn code bình thường, viết bình
thường, mà công cụ không thấy. Từ v0.3.1, bài kiểm `tests/forbid-regression.test.mjs` là điều kiện phát
hành: luật cấm của bản mới không được xanh hơn bản đã phát hành gần nhất trên bộ ca lưu trong repo.

## Còn mở

- **K1 (nhẹ).** `/rules-to-tests:new` dặn "thiếu `id` thì hỏi người dùng, đừng tự điền", nhưng dưới
  `claude -p` không hỏi được, nên model tự đặt mã (có nói ra). Skill cần một nhánh cho chế độ không
  tương tác. *Cách tránh:* truyền mã luật ngay trong lời gọi.
- **K2 (nhẹ).** Mẫu dò model sinh ra có thể rất khó đọc bằng mắt (một lượt thử ra một regex hơn 200
  ký tự với lookbehind lồng nhau). Kiểm ngược vẫn chạy thật và `RULES.md` có giải thích, nhưng người
  sau muốn sửa luật thì gần như phải viết lại. *Cách tránh:* tách thành nhiều mục `forbid` đơn giản.

- **K7 (vừa, bộ kiểm của người đóng góp).** Bài "mốc là thẻ mới nhất" lấy thẻ GẦN nhất (`git describe`),
  không lấy số bản cao nhất, và bỏ qua thẻ không đúng `vX.Y.Z`: thẻ `-rc` gắn sau, thẻ rc cùng commit với thẻ
  thật, hay thẻ `v1.1` có thể che thẻ mới hơn mốc → xanh. Dự án chỉ gắn thẻ `vX.Y.Z`. *Cách tránh:* không gắn
  thẻ `v*` khác khuôn đó. **Cũng thuộc bộ kiểm:**
  bộ kiểm dùng chung "không link artifact có id" không bắt: file UTF-16, host viết hoa (`Claude.ai`), link
  trong JSON có `/` thoát, link mã hoá phần trăm (`%2F`). Chỉ là lưới an toàn cho dán nhầm thông thường.
- **K5 (nhẹ, bộ kiểm của người đóng góp).** Bài kiểm hồi quy luật cấm để lại trong thư mục tạm của hệ
  điều hành bản sao `rule-lint.mjs` của thẻ và hơn 2000 file ca mỗi lần chạy, không dọn. *Cách tránh:*
  dọn thư mục tạm định kỳ.

- **K8 (nhẹ).** `rule-history` đếm một file bị xoá ở commit này rồi thêm lại ở commit sau là một lần phá
  mới, vì git không thấy đó là đổi tên. Vi phạm chỉ sinh ra trong lúc gộp nhánh thì không được đếm.
  *Cách tránh:* đọc từng commit nó in ra.
- **K9 (nhẹ).** Bài kiểm do `new-rule-test` sinh ra chưa có phần viết lại tự động của `rule-proof` - vẫn phải
  kiểm ngược bằng tay.
- **K10 (vừa).** `new-rule-test --out` nhận đường dẫn TUYỆT ĐỐI thì gốc dự án suy ra sai: độ sâu được đếm trên cả
  đường dẫn (ổ đĩa, thư mục hệ thống), nên `ROOT` của bài kiểm sinh ra thành gốc ổ đĩa và bài kiểm quét cả ổ.
  *Cách tránh:* truyền `--out` tương đối (`tests/x.test.mjs`), hoặc truyền `--root` rõ ràng.
- **K12 (nhẹ).** Gỡ chú thích cho `require` không nhận `.gitignore`, `.env`, `.editorconfig`, `.dockerignore` dù bảng cú
  pháp có khai (tên file bắt đầu bằng dấu chấm bị coi là không có đuôi): in NHẮC "không biết cú pháp" sai và gỡ theo tập
  chung. *Cách tránh:* khai `"keepComments": true` cho luật quét các file đó.

K10, K12 tìm ra trong bài thi bug nội bộ (2026-12-24); các lỗi nặng cùng đợt đã sửa - xem CHANGELOG.

- **K13 (nhẹ).** `new-rule-test --help` nói đặt bài kiểm ở `tests/unit/` thì phải truyền `--root ../..`; thực tế công cụ
  tự suy gốc từ độ sâu của `--out` (như `skills/new/SKILL.md` nói). Lời giúp đã cũ.
- **K14 (nhẹ).** Lệnh mẫu trong README (`--title "…" --why "…" --forbid "…"`) chạy nguyên văn vẫn "thành công": nhận dấu
  `…` làm tiêu đề, lý do, mẫu dò, và in cả bài kiểm ra màn hình vì lệnh mẫu không có `--out`.
- **K15 (nhẹ).** Ví dụ `loyalty-service`: luật A cấm cả câu ghi thô nhắc tên bảng, nhưng mẫu dò ví dụ trong skill `new`
  chỉ bắt `.table(...).insert/update/delete` - làm theo ví dụ thì nửa luật không được canh (skill `lint` có nói điều
  này; `rule-proof` không có cách viết lại sang SQL thô nên vẫn ĐẠT).
- **K16 (nhẹ).** README.md còn khối "Demo GIF - not recorded yet", và nói phạm vi quét rỗng là "red at config load";
  thật ra nó được báo ĐỎ ở kết quả của luật, không ở bước đọc cấu hình.

K13-K16 tìm ra trong vòng "người ngoài" trước v0.4.0 (2026-12-25).

- **K17 (nhẹ).** Glob gộp `{a,b}` chỉ cần **một** nhánh còn khớp là được coi còn sống: `{src,lib-cu}/**` không báo khi
  `lib-cu` đã đổi tên. Bắt từng nhánh thì `*.{ts,tsx}` đỏ oan ở mọi dự án chưa có file `.tsx`. *Cách tránh:* thư mục thì
  viết thành từng glob riêng, chỉ gộp đuôi file.
- **K18 (nhẹ).** Hook tìm `rules.json` từ thư mục làm việc ngược lên gốc kho git, không tìm xuống. Mở phiên ở gốc monorepo
  mà `rules.json` nằm trong `packages/a/` thì hook im. *Cách tránh:* đặt `rules.json` ở gốc, hoặc mở phiên trong gói đó.
K17, K18 biết từ lúc vá xanh giả của glob (2026-12-25).

K3 (mẫu viết tay bỏ `dist/`, `build/`…), K4 (UTF-16 không BOM) và K6 (mốc không bị đòi là thẻ mới nhất) đã sửa - xem CHANGELOG.

## Giới hạn có chủ ý

- **Mẫu cấm (`forbid`) dò cả chú thích** (và dò thêm bản đã gỡ chú thích, để chú thích chèn giữa tên
  bị cấm không lọt). Một câu chú thích chép nguyên văn thứ bị cấm làm luật đỏ. Đó là giá có chủ ý: mọi
  cách gỡ chú thích đã thử đều có lúc nuốt nhầm code, và vi phạm nằm trong phần bị nuốt thì luật xanh -
  nên toàn văn luôn được dò. Viết lại câu chú thích, hoặc làm mẫu hẹp hơn. Xem
  [decisions/0002](decisions/0002-chu-thich-forbid-require.md).
- **Mẫu bắt buộc (`require`) gỡ chú thích THỪA.** `//` trong chuỗi (`"http://…"`), `#` trong chuỗi
  (`"#fff"`), `--` trong code SQL… cũng bị gỡ tới hết dòng, nên luật bắt buộc có thể đỏ oan ở đó -
  không bao giờ xanh giả. Mẫu bắt buộc nằm đúng trên dòng như vậy thì đổi mẫu, hoặc khai
  `keepComments: true` nếu luật nói về chính chú thích.
- **Gỡ thừa ở `require` có thể đi xa.** Một chuỗi chứa dấu mở chú thích khối (`accept="image/*"` trong
  JSX, `"files": ["dist/*"]` trong `package.json`) mở một "khối" tới dấu đóng kế tiếp - hoặc tới hết
  file - và mọi mẫu bắt buộc phía sau thành "thiếu". Đỏ oan, không xanh giả. Gặp thì tách luật bắt buộc
  ra khỏi file đó, hoặc khai `keepComments: true` nếu file không có chú thích nào đáng kể.
- **Đuôi dùng chung cho nhiều ngôn ngữ gỡ theo hợp của chúng**: `.m` (MATLAB và Objective-C) gỡ cả `%`,
  `#`, `//` - nên `#import` của Objective-C bị gỡ; `.pl` (Perl và Prolog) gỡ cả `%`. Ở PHP 8, `#[Route]`
  bị gỡ như chú thích. Đỏ oan theo dòng; mẫu bắt buộc trên các dòng đó nên viết khác.
- **Cú pháp chú thích tra theo đuôi file.** Đuôi `rule-lint` không biết thì gỡ theo tập chung
  (`/* */`, `<!-- -->`, `//`, `#`, `--`) và in `NHẮC … không biết cú pháp chú thích của .xyz`: ở đuôi đó,
  một mẫu bắt buộc nằm trong một kiểu chú thích lạ có thể bị tính là "có". Bài kiểm do `new-rule-test`
  sinh ra in cùng cảnh báo đó.
- **Chuỗi nhiều dòng là chuỗi.** Docstring Python (`"""…"""`) không bị gỡ: mẫu bắt buộc chỉ nằm trong
  docstring được tính là "có". Gỡ nó thì SQL viết trong chuỗi của code thật thành "thiếu".
- **`require` CÓ THỂ xanh giả với "chú thích" ngoài bảng cú pháp.** Đoán chú thích không có bộ phân tích
  cú pháp của từng ngôn ngữ thì không khép kín - ba vòng kiểm độc lập liên tiếp, vòng nào cũng tìm thêm
  một kiểu, và mỗi kiểu tìm được đã được thêm vào bảng. Còn biết: code bị vô hiệu bằng ngữ nghĩa ngôn
  ngữ - `#if 0 … #endif` của C, `(comment …)` của Clojure. Đuôi lạ thì có NHẮC; đuôi đã biết mà dùng
  một cú pháp hiếm thì không. *Cách tránh:* viết mẫu bắt buộc là cú pháp code (`created_by\s*:`,
  `table\.integer\(\s*['"]created_by`) thay vì một tên trần - chú thích hiếm khi chép đúng cú pháp đó.
  Đóng hẳn cần bộ phân tích cú pháp, tức thêm phụ thuộc - xem `docs/decisions/0003`.
  **Nhãn: `help wanted`.** Chủ dự án chấp nhận giới hạn này cho v0.3.0 và mời cộng đồng - việc cụ thể ở
  `docs/issues-draft.md`, mục "help wanted". Cũng thuộc lớp này: chú thích kiểu link của Markdown
  (`[//]: # (…)`), chú thích cột 1 của Fortran dạng cố định (`C` / `*` trong `.f`, `.for`), văn xuôi
  của Haskell dạng literate (`.lhs`).
- **Giá của "dò cả chú thích" tuỳ kho mã.** Trên 8 luật thật của hai dự án: 0 chỗ đỏ thêm. Nhưng trên
  một kho TypeScript thật khoảng 1400 file, một mẫu là tên trần làm đỏ 3-4 file chỉ vì chú thích nhắc
  tên đó; và trên 43 file `.mjs` của chính bộ này, 18/66 chỗ khớp `process.exit(` nằm ở dòng chú thích.
  Kho nào hay giải thích thứ bị cấm bằng chú thích thì sẽ phải viết lại các câu đó khi bật luật.
