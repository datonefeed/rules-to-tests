# Nhật ký thay đổi

Theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), đánh số theo [SemVer](https://semver.org/lang/vi/).

## [0.4.1] - 2026-12-25

### Sửa

- **Xanh giả khi một glob chết nấp sau glob còn sống.** `eval(` nằm trong `src/bad.ts`, luật khai
  `["src/**/*.js", "src/**/*.{ts,tsx}"]`, và `rule-lint` in "ĐẠT (1 file)". Nay glob hiểu `{a,b}` và bỏ `./` ở đầu, còn
  **từng** glob không khớp file nào là ĐỎ. Bài kiểm do `new-rule-test` sinh ra dùng chung đúng hàm đó. Một đánh giá
  ngoài tìm ra (2026-12-25).
  **Có thể làm đỏ bộ luật đang xanh:** khai cả `*.js` lẫn `*.ts` ở dự án chỉ có một loại thì gộp thành `*.{js,ts}`.
- **Hook im khi đáng ra phải nói:** `rules.json` hỏng hay gõ nhầm khoá (nay nói một lần mỗi phiên); mở phiên ở thư mục con
  (nay tìm ngược lên tới gốc kho git); vi phạm đã sửa rồi quay lại y nguyên (K11).
- **Mẫu dò kiểu `(a+)+` làm treo CI và làm hook chết im.** Nay có hạn giờ; luật chưa kiểm xong là ĐỎ.
- `rules.json` là `null` hay một mảng thì báo lỗi cấu hình thay vì văng ngoại lệ.

## [0.4.0] - 2026-12-25

Luật xanh giờ phải kèm bằng chứng. Lý do và các phương án đã bỏ:
[docs/decisions/0004](docs/decisions/0004-bang-chung-canh-luat.md).

### Thêm

- **`scripts/rule-proof.mjs` + `rules.proof.json`** - giữ mẫu vi phạm cạnh luật và đòi từng luật đỏ được ở
  mỗi lần chạy. Sửa hỏng mẫu dò là đỏ ngay, không chờ ai nhớ kiểm ngược lại.
- **`scripts/rule-variants.mjs`** - tự viết lại mẫu theo những cách bình thường (đổi nháy, xuống dòng, tách
  biến, `node:fs` ↔ `fs`…) và báo `LỌT` hoặc `ĐỎ OAN`.
- **`scripts/rule-history.mjs`** - đếm trên lịch sử git xem luật đã bị phá mấy lần, chạy được trước khi có
  luật. `/rules-to-tests:choose` dùng nó thay cho trí nhớ.
- **Hook `PostToolUse`** - file Claude vừa ghi vi phạm luật thì chính Claude được báo, kèm lý do của luật.
  Hook cuối lượt chỉ nói được với người dùng. Vẫn không bao giờ chặn.

### Sửa

- **`HOOK-02` của chính repo này xanh giả** với `child_process`, `https`… khi thiếu tiền tố `node:`, và
  thiếu hẳn `http2`, `tls`. `HOOK-01` lọt `const { exit } = process` và đỏ oan `process.exit( 0 )`.
- **Mẫu ví dụ trong `/rules-to-tests:new`** lọt chuỗi viết bằng dấu huyền.
- **Sổ nhớ của hook loại nhầm mục vừa dùng** khi đầy, nên dự án đang làm bị nhắc lại y nguyên. Một phiên Claude
  đi tìm bug trong bài thi nội bộ chỉ ra (2026-12-24).
- **Ba đường ra xanh giả** cùng bài thi tìm ra: luật chỉ có mảng rỗng (`"forbid": []`…) qua bước cấu hình rồi ĐẠT mãi;
  luật không khai `files` mà `exclude` nuốt hết thì "ĐẠT (0 file)"; `new-rule-test` nhận mẫu rỗng (`--require ""`
  sinh bài kiểm không bao giờ đỏ). Nay cả ba đều ĐỎ / bị từ chối. Lỗi vừa và nhẹ cùng đợt: `docs/known-issues.md`
  K10-K12.
- Vòng "người ngoài" trước phát hành: câu báo "luật không kiểm gì cả" nói khoá nào phải có và kèm ví dụ thêm mẫu; câu
  `LỌT` / `ĐỎ OAN` của `rule-proof` nói khai `accept` ở đúng chỗ nào trong `rules.proof.json`; mẫu CI không bỏ qua PR chỉ
  sửa `.md` nữa (luật DOC-01 trong chính mẫu luật canh `CLAUDE.md`) và có bước chặn "0 bài kiểm đơn vị" trước khi chạy
  `node --test`; huy hiệu số bản trong README.vi. Lỗi nhỏ cùng vòng: `docs/known-issues.md` K13-K16.

### Bên trong

- `checkContent` và `inScope` tách khỏi `checkRule`, để lượt quét, bằng chứng, lịch sử và hook dùng chung
  đúng một phép kiểm. Kết quả của `rule-lint` không đổi.

### Đổi

- README: thêm mục "Benchmark" nói thẳng gói này chưa có benchmark (README không đưa con số nào về mức giúp được); dòng
  html-to-code-handoff trong bảng "bộ ba" mô tả theo định vị mới.

### Cho người đóng góp

- `CONTRIBUTING.md` mở đầu bằng "Bắt đầu trong 5 phút": `npm test` (dưới 1 phút, đã đo), `claude --plugin-dir .`, hình
  cấu trúc, cách thêm ví dụ / luật / mẫu, quy ước commit, quy trình review.
- Issue form dạng YAML (`.github/ISSUE_TEMPLATE/*.yml`) thay mẫu `.md`; `.github/CODEOWNERS`; `docs/labels.md`;
  `docs/issues-draft.md` 8-10 việc có nhãn; `docs/discussions-draft.md` ba bài mở đầu. Bộ kiểm dùng chung (từ v18; bản phát hành dùng v20) canh
  nhãn trong form / việc nháp phải có trong `docs/labels.md`.

### Bài kiểm hồi quy luật cấm

- **Mốc phải là thẻ phát hành mới nhất** (K6): bài kiểm hồi quy đỏ từ commit kế sau một thẻ mới mà
  mốc chưa sinh lại; ở chính commit gắn thẻ thì không đỏ (mốc chỉ sinh được sau khi có thẻ).

### Bộ kiểm dùng chung (người đóng góp)

- Bộ kiểm dùng chung (v17, v20): hook `UserPromptSubmit` không được chặn (không `decision`, không khoá `continue`,
  không `stopReason` - hai khoá sau thêm ở v20 sau kiểm độc lập v0.4) và không nhắn người dùng
  (chỉ chèn ngữ cảnh); hook khác vẫn phải nói qua thông báo hệ thống. Bảng tính năng thêm F59 (stdout của hook
  `UserPromptSubmit` vào ngữ cảnh của Claude - có trong tài liệu hooks).
- Bộ kiểm dùng chung: không file nào trong repo (kể cả file chưa commit) được chứa link artifact có id -
  dạng thường gặp `claude.ai/…/artifact(s)/<id>`. Bài kiểm dựng link lúc chạy. Dạng lạ (host viết hoa, `%2F`, file
  UTF-16) không bắt được - xem `docs/known-issues.md`.
- `docs/claude-code-features.md` (sinh từ file dùng chung `tests/lib/feature-usage.mjs`): thêm F57 (đưa link
  artifact được chia sẻ cho Claude đọc - có trong tài liệu) và F58 (tên công cụ đọc artifact - chưa xác nhận).

## [0.3.1] - 2026-12-04

### Bài kiểm hồi quy luật cấm - mốc đối chiếu được với bản đã phát hành

- **Mốc nâng lên v0.3.0**, sinh từ thẻ bằng `tests/regression/make-baseline.mjs` (không chép tay).
  Bài kiểm so NGUYÊN VĂN cả file mốc với bản sinh lại từ thẻ.
- **Hàm bọc của mốc đối chiếu với chính `runRules` của thẻ** trên mọi ca: hàm bọc là khuôn viết tay,
  nên sửa cả khuôn lẫn file mốc cho khớp nhau thì phép so nguyên văn không thấy - giờ thì đỏ.
- **Trên CI, thiếu thẻ mốc là ĐỎ**, không còn bỏ qua. Bỏ qua ở đó là xanh giả: mốc có thể đã bị sửa
  mà không phép kiểm nào chạy. Trên máy, bản sao nông vẫn bỏ qua và nói ra.

### Sửa

- **File UTF-16 KHÔNG BOM được đọc đúng** ở `rule-lint`, bài kiểm do `new-rule-test` sinh ra, và mẫu
  viết tay. Trước đây nó bị đọc bằng utf8 (`e\0v\0a\0l\0`), mẫu cấm trượt ở mọi cách đọc - luật cấm
  xanh giả. Nhận dạng theo byte rỗng xen kẽ trong 4096 byte đầu; text utf8 không có byte rỗng.
- **Mẫu viết tay `templates/architecture-rules.test.template.mjs` cùng chuẩn với `rule-lint`:** thôi
  bỏ qua `dist/`, `build/`, `coverage/`, `tmp/` (bỏ chúng là bỏ cả `src/build/x.js` mà glob tưởng đang
  phủ), và ARCH-02 so byte như `identical` (giải mã trước thì bản có BOM và bản không BOM thành "giống
  hệt"). Có bài kiểm đòi mẫu khớp `SKIP_DIRS` của `rule-lint`.

### Bộ kiểm dùng chung (người đóng góp)

- Mục đầu CHANGELOG được là `[Unreleased]` trên nhánh phát triển; trên `main`, thẻ, hoặc khi đặt
  `RELEASE_CHECK` thì vẫn phải là số bản trùng `plugin.json`. Commit đã có thẻ cũng tính là nơi phát hành,
  và CI chạy cả khi đẩy thẻ `v*`.

## [0.3.0] - 2026-12-03

Ba plugin thành một bộ: vẫn chạy riêng được, nhưng nối nhau bằng **file có version**, và gợi ý
nhau bằng **một dòng chữ** thay vì gọi nhau.

### Bộ ba nối nhau bằng file, không gọi nhau

- **`docs/interop.md`** - đặc tả ba hợp đồng file, **giống hệt nhau ở cả ba repo**:
  `parity-table v1` · `rules.json v1` · `lessons v1`. Mỗi hợp đồng có dấu version, và mỗi bên
  đọc xử lý đúng ba trường hợp: đúng version thì im · **thiếu** khai thì NHẮC rồi chạy tiếp (file
  viết trước v0.3.0 không có khoá này) · **khác** version thì **DỪNG**, in cả hai số, không đoán.
  Trường hợp thứ ba là lý do cả mục này tồn tại: đọc định dạng mới bằng luật cũ cho ra kết quả
  trông hợp lý mà sai, và đó là loại sai không ai kiểm.
- **`scripts/trio-hint.mjs`** - gợi ý bước tiếp theo: **một lời, hai dòng** - việc nên làm, rồi lệnh cài và cách tắt trong ngoặc.
  Tắt bằng `PLUGIN_TRIO_HINTS=0`. Luôn thoát 0 kể cả khi gõ sai cờ: script này chạy ở cuối một
  việc đã xong, làm hỏng lượt trả lời vì một lời gợi ý là đánh đổi tệ nhất có thể. **Không** dò
  xem plugin kia đã cài chưa - dò sai thì in ra một câu sai, mà một dòng vẫn đủ ngắn để luôn kèm
  lệnh cài.
- **Mỗi plugin vẫn chạy đủ một mình.** Không cài hai cái kia thì không lỗi, không cảnh báo, không
  mất chức năng nào.
- **`docs/roadmap.md`** - mười thứ cố ý chưa làm, mỗi thứ kèm lý do hoãn và dấu hiệu đã tới lúc làm.
- **Repo marketplace chung** `datonefeed/claude-plugins` - liệt kê cả ba, mỗi cái trỏ về repo
  riêng bằng `source: github` có ghim thẻ. Đã cài thử thật từ đó, không chỉ `validate`.
  **Không có lệnh nào cài cả bộ bằng một lệnh** - tài liệu chính thức nói rõ
  `claude plugin install` nhận một plugin mỗi lần, nên README ghi ba dòng thay vì bịa một lệnh.

### Tài liệu và đóng gói

- **README tiếng Anh là bản chính**, `README.vi.md` là bản tiếng Việt, hai bản trỏ qua lại ở dòng đầu.
- **`docs/demo-script.md`** - kịch bản quay ảnh động 15-20 giây, kèm chỗ đặt sẵn ở đầu README.
- **`docs/issues-draft.md`** - năm việc "good first issue" đã soạn sẵn: sửa file nào, đạt khi nào.
  Chưa tạo trên GitHub.
- **Phép kiểm: một số version, khai ở đâu cũng phải khớp.** Bản 0.2.0 khai số version ở **bốn**
  chỗ chép tay - `plugin.json`, `package.json`, frontmatter bản portable, tiêu đề mục đầu
  CHANGELOG - và không có gì canh chúng khớp nhau.
- Gộp 10 dòng chú thích bị lặp trong `tests/skill-meta.test.mjs`.
- **Bước CI chạy hook không còn phụ thuộc trạng thái máy.** Hook cố ý không nhắc lại khi chữ
  ký không đổi, và nó lưu chữ ký NGOÀI kho mã - nên bước `grep -q systemMessage` ngầm dựa vào
  việc runner luôn sạch. Trên GitHub thì đúng, nhưng chạy tay lần thứ hai ở cùng thư mục là đỏ mà
  không ai hiểu vì sao. Nay bước đó trỏ `CLAUDE_PLUGIN_DATA` vào một thư mục mới mỗi lượt.

### Hợp đồng `rules.json v1`

- `rules.json` nhận khoá `"contract"` ở cấp cao nhất. Version lạ thì `rule-lint` **không chạy
  luật nào** - chạy tiếp rồi báo "thiếu title" trên một file định dạng khác sẽ đẩy người đọc đi
  sửa cái sai, trong khi cái sai thật (công cụ đã cũ) vẫn nằm im.
- `rules.json` của chính repo và `templates/rules.template.json` đều đã khai.

### Sửa sau vòng duyệt độc lập (cùng ngày)

Một người duyệt chưa từng thấy bộ này đã chạy thật, cố ý phá code **14 lần** để xem bài kiểm có
đỏ không, và tìm ra **sáu đường cho ra kết quả xanh trên thứ đang hỏng**. Sáu đường đó nay đều đỏ,
và mỗi đường có một bài kiểm riêng.

- **Năm file chép tay giữa ba repo, chỉ MỘT được canh.** `sharedSha` nay băm **cả sáu**
  (`skill-suite.mjs`, `feature-usage.mjs`, `trio-hint.test.mjs`, `interop.md`, `roadmap.md`,
  `trio-hint.mjs`). Trước đó: sửa `interop.md`, `roadmap.md`, `trio-hint.mjs` hay
  `feature-usage.mjs` - cả bộ vẫn xanh.
- **`scripts:` là danh sách chép tay, không ai soát nó phủ hết thư mục.** Thêm một script mới mà
  quên khai = không phép kiểm nào chạm tới nó. Nay có bài kiểm so danh sách với `readdirSync`.
- **`AGENTS.md` khai sai hai lần** ở chính mục "nói thẳng chỗ chưa canh được": nó liệt kê hai
  file trong khi có năm, và khai `feature-usage.mjs` được `suiteSha` canh - không hề. Mục đó là
  tài sản lớn nhất của bộ và mất giá ngay khi liệt kê thiếu, nên nay nó ghi cả hai lỗi cũ.
- **`scripts/trio-hint.mjs` không có một bài kiểm nào**, trong khi chú thích đầu file tự khai
  *"cái 'không in gì' kiểm được bằng bài kiểm"*. Nay có `tests/trio-hint.test.mjs` (9 ca).
- **Khoá `statusMessage` trong `hooks.json` không có trong bảng tính năng đã kiểm chứng** - vi
  phạm chính luật số 1 phần plugin của repo. Đã gỡ, và thêm danh sách trắng khoá hook để không tái.
- **Danh sách khoá hợp lệ của mục `plugins[]` đã lỗi thời** so với `marketplace-reference.md`:
  thiếu `tags`, `relevance`, `dependencies`, `engines`, `defaultEnabled`, `displayName`,
  `metadata`, `headers`, `headersHelper`. `tags` đang được dùng thật, nên bài kiểm sẽ ĐỎ OAN -
  đúng lớp lỗi nó được viết ra để chống.
- **Bài kiểm "con số trong tài liệu khớp số thật" không quét `README.vi.md`**, nên sau khi README
  chuyển sang tiếng Anh thì một nửa tài liệu nằm ngoài tầm. Đã thêm vào danh sách quét.
- **Job CI tên "claude plugin validate" không bao giờ đỏ được** - runner mặc định không có lệnh
  `claude` nên nó luôn rơi vào nhánh bỏ qua. Tên bước nay nói đúng điều đó, và câu in ra nói rõ
  **"KHÔNG kiểm gì cả"**. Bỏ luôn mấy dòng `echo "exit=$?"` là code chết dưới `bash -e`.
- **Số phiên bản tối thiểu cho lệnh cài một bước sai ở bản tiếng Anh**: ghi 2.1.292, tài liệu
  chính thức và bảng tự khai của repo đều ghi **2.1.275**.
- `docs/interop.md` khai *"thiếu dấu version thì NHẮC"* trong khi `check-memory-links` im lặng
  (có lý do: một kho ghi nhớ có hàng chục file). Nay có bảng nói rõ bên nào nói, bên nào im, vì sao.
- `docs/roadmap.md` khai "giống hệt ba repo" nhưng trỏ tới hai file chỉ tồn tại ở 1/3 repo.
- Công tắc `PLUGIN_TRIO_HINTS=0` tắt **dòng gợi ý**, không tắt được phần văn trong skill - README
  nay nói rõ, và nói đặt biến ở đâu. Thêm cảnh báo đừng đăng ký hai marketplace cho một plugin.
- `trio-hint.mjs`: `calledDirectly` so **đường dẫn đầy đủ** thay vì đuôi tên file (một file
  khởi chạy tên `hint.mjs` làm module tự chạy khi chỉ được import).

- **Hook im lặng khi `rules.json` khai version LẠ.** Cấu hình hỏng thì im là đúng (việc của
  `rule-lint` lúc người ta chạy nó), nhưng cấu hình đúng mà công cụ quá cũ thì im là sai - người
  dùng tưởng mọi luật vẫn đang được canh. Nay hook nói.

### Sửa sau lượt dùng thử độc lập (cùng ngày)

Một agent chưa từng thấy gói cài cả ba bằng `--plugin-dir` rồi đi hết vòng quét -> dựng -> chấm ->
luật mới -> ghi nhớ. Lượt đó chạy trên một bản chép cũ, nên một phần lỗi nó báo đã sửa từ trước;
phần dưới đây là những lỗi kiểm lại trên code hiện tại thì **vẫn còn**.

- **`/rules-to-tests:lint` không đối số từng hỏng hẳn** - đúng cách gọi mặc định, trong khi
  `argument-hint` ghi "bỏ trống thì chạy hết". Dòng chèn nay luôn chạy hết; lọc theo mã luật ở
  thân skill. Tái hiện bằng `claude -p` trước khi sửa, chạy lại sau khi sửa.
- Skill `new`: không chạy được `rule-lint.mjs` thì nói thẳng là chưa kiểm ngược - không được
  thay bằng một script dò tự chế, không đưa lệnh trỏ vào thư mục tạm của phiên.
- **Bài kiểm mới cho cả bộ (bộ kiểm dùng chung v9):** mọi lệnh `node "${CLAUDE_PLUGIN_ROOT}/scripts/…"`
  trong THÂN skill phải được `allowed-tools` phủ - không chỉ dòng chèn `!`. Nó tìm ra ba chỗ ngoài
  chỗ người dùng thử gặp. Và: skill có đối số **tuỳ chọn** không được dùng biến đối số trong dòng
  chèn `!` - bỏ trống thì biến còn nguyên và Claude Code từ chối chạy cả dòng.
- Tài liệu khai gợi ý chéo là "một dòng"; thực tế luôn là **một lời, hai dòng** (việc nên làm; lệnh
  cài và cách tắt). Sửa chữ ở `interop.md`, CHANGELOG và README hai thứ tiếng.
- README thêm một đoạn ở mục Giới hạn: chạy `claude -p` thì skill ghi file bị từ chối ghi; dùng
  `--permission-mode acceptEdits`. Gói **cố ý không** khai sẵn `Write`/`Edit` - lý do ghi ở đó.
- **`scripts/read-doc.mjs` - mở được tài liệu của chính plugin khi chạy `claude -p`.** Thư mục plugin
  nằm ngoài thư mục làm việc, nên lệnh đọc các liên kết `references/` trong skill bị từ chối khi không
  ai duyệt - lượt dùng thử lần hai gặp ở bước `scan`. Script chỉ đọc trong `references/`, `templates/`,
  `docs/` của plugin, không ra ngoài được; mọi skill có liên kết tài liệu đều chỉ cách dùng nó. Không
  khai `Read` trần vì đó là cho đọc mọi file trên máy. Thành file chép tay thứ bảy giữa ba repo.

### Sửa sau lượt dùng thử lần 2 (cùng ngày, chạy mù bằng `claude -p`)

- **Hook chống nhắc lặp theo phiên** (`session_id` từ stdin), cùng lý do với hook anh em.
- Câu báo version lạ của `rule-lint` nói phải nâng gì. Gợi ý chéo hết lặp chữ "giữa các phiên".
- **Skill gọi script bằng Bash, MỘT lệnh đơn.** Quyền miễn hỏi chỉ khai được cho luật `Bash(...)`
  (chỗ duy nhất tài liệu chính thức xác nhận `${CLAUDE_PLUGIN_ROOT}` được thay). Trên Windows model
  từng gọi đúng script đó qua PowerShell và mất trắng bước kiểm ngược. Cả 10 skill dặn rõ; bộ kiểm
  dùng chung v11 canh câu dặn đó.
- **README, đoạn "chạy không tương tác"**: viết lại theo điều đã đo - ghi file bị từ chối, lệnh kiểm
  của dự án bị từ chối (cấp bằng `--allowedTools "Bash(npm test *)"`), script của plugin được khai
  sẵn. Câu cũ "mọi bước chỉ đọc chạy trong `-p` như tương tác" là sai.
- `trio-hint.mjs`: chú thích còn ghi "một dòng" - sửa thành một lời hai dòng.

### Sửa sau lượt dùng thử lần 4 (cùng ngày, chạy mù bằng `claude -p`)

- **Khoá gõ sai trong `rules.json` nay là LỖI CẤU HÌNH, ở cả ba cấp.** Lượt thử gõ `keepComment`
  (thiếu s): luật thôi đọc chú thích, một vi phạm cài sẵn cho ra "ĐẠT", thoát 0 - trái với lời hứa
  "kiểu sai phải ĐỎ ở bước đọc cấu hình" trong `docs/interop.md`. `keepComments` và khoá ghi chú
  `$…` nay có trong bảng khoá của hợp đồng.
- `lint` dặn: trích mẫu dò ra đối chiếu trước khi nói luật bỏ lọt gì; chưa đối chiếu thì ghi là
  nghi ngờ. Lượt thử thấy nó khẳng định sai về chính luật nó vừa đọc.
- **Gọi agent ở TIỀN CẢNH.** Quyền miễn hỏi của skill chỉ có hiệu lực trong lượt đã gọi skill;
  agent chạy nền trả kết quả ở lượt sau, và script ở bước cuối bị từ chối khi chạy `claude -p` -
  lượt thử gặp ở `check-parity` cuối Pha 3 và `rule-lint` sau `rule-breaker`. Năm skill giao việc
  cho agent đều dặn; bộ kiểm dùng chung v12 canh.
- Gợi ý chéo: "(nếu chưa cài: …)" thay cho "(chưa cài: …)" - lệnh cài chỉ dành cho ai chưa cài.
  Phần chèn "không có lời gợi ý nào" mới là đã tắt (Claude Code có thể nối thêm dòng hệ thống).

### Sửa lỗi nặng của lượt dùng thử 5 (cùng ngày)

- **Gỡ chú thích bằng một bộ đọc tuần tự, không bằng regex - hết XANH GIẢ.** Hai regex cũ không biết
  chuỗi là gì: `"image/*"` (hay `"**/*.js"`) mở một "chú thích" kéo tới khối `/** … */` gần nhất, và
  mọi code ở giữa bị gỡ khỏi phép dò. Lượt thử dựng lại được: hai file vi phạm y hệt, chỉ một file bị
  báo. Bộ đọc mới biết chuỗi `'…'` / `"…"` / template literal / regex literal, chỉ gỡ thứ chắc chắn là
  chú thích, và giữ nguyên số dòng. *(Khẳng định "đọc nhầm chỉ làm đỏ oan, không xanh giả" của bản
  này hoá ra SAI - xem mục hội đồng soát ngay dưới, bộ đọc này đã bị thay.)*
- **`new-rule-test.mjs` chèn CHÍNH hàm đó** (`stripComments.toString()`) vào file kiểm nó sinh ra, thay
  cho một bản chép tay của hai regex cũ - bản chép đó mắc cùng lỗi, cộng lệch số dòng. Hai công cụ nay
  dùng một bản.

### Sửa sau hội đồng soát trước phát hành (cùng ngày)

- **Bản sửa "biết chuỗi" ở mục trên vẫn XANH GIẢ - thay hẳn cách làm (lỗi NẶNG).** QA đối kháng phá
  được bộ đọc đó bằng `/` sau `return`, template lồng `${…}`, `//` trong Python, `http://` trong CSS /
  JSX. Hội đồng đo bảy cách trên 69 ca phá: mọi cách còn gỡ chú thích ở luật cấm đều còn đường lọt.
  Nay **`forbid` dò toàn văn** (kể cả chú thích) và **`require` gỡ chú thích theo hướng gỡ thừa** - 0/54
  và 0/30 xanh giả; trên 8 luật thật không đỏ thêm chỗ nào. Giá phải trả: câu chú thích chép nguyên văn
  thứ bị cấm làm luật cấm đỏ. Áp cho `rule-lint`, bài kiểm `new-rule-test` sinh ra, mẫu viết tay
  `templates/architecture-rules.test.template.mjs` và `references/writing-source-reading-tests.md`.
  `keepComments` nay chỉ tác động `require`. Xem `docs/decisions/0002-chu-thich-forbid-require.md`.
- **Bài kiểm nội dung hợp đồng:** mọi khoá `rule-lint` nhận phải có dòng trong bảng `rules.json v1` của
  `docs/interop.md` - dòng khoá `$` đã mất mà không bài nào đỏ.
- **`docs/interop.md` được khôi phục (file dùng chung).** Một lần đồng bộ bằng `String.replace` đã chèn
  7909 ký tự đầu file vào giữa bảng khoá `rules.json v1`: 180 dòng lặp, một dòng bảng gãy, mất luật
  "khoá `$` là ghi chú" - trong khi cả ba bộ kiểm vẫn xanh vì mã băm được khai lại theo bản hỏng.
  Khôi phục bằng máy (bốn lần độc lập ra cùng một mã băm). Hai phép canh mới: `markdownIntegrity`
  trong bộ kiểm dùng chung (đầu / đuôi file không lặp, bảng đủ ô - trên mọi `.md`), và luật đồng bộ
  bằng chép nguyên file trong `AGENTS.md`. Xem `docs/decisions/0001-dong-bo-file-dung-chung.md`.
- **Phép canh hook của bộ kiểm dùng chung dò toàn văn**, không gỡ chú thích trước - cùng lý do với
  `rules-to-tests` (gỡ chú thích bằng regex có lúc nuốt nhầm code).
- **`docs/known-issues.md`** (lỗi vừa / nhẹ còn mở, kèm cách tránh) và **`docs/decisions/`** (ADR:
  bối cảnh, phương án, số đo, ý kiến bất đồng). README có mục trỏ tới cả hai.

### Sửa sau lượt kiểm độc lập (cùng ngày)

Một agent mới, không biết quá trình trước, thử phá phần vừa sửa và dựng lại được bốn đường xanh giả -
ba có từ v0.2.0. Xem `docs/decisions/0003-cu-phap-chu-thich-theo-duoi-file.md`.

- **`require`: cú pháp chú thích tra theo đuôi file** (lỗi NẶNG). 12 file, mỗi file chỉ có mẫu trong
  chú thích - SQL `--`, Lua `--[[ ]]`, Haskell `{- -}`, PowerShell `<# #>`, Jinja `{# #}`, Ruby
  `=begin`, VB `'`, LaTeX `%`, batch `REM`, khối lồng nhau của Rust… - trước đều ĐẠT. Khối đếm độ sâu ở ngôn ngữ lồng chú thích (không ở JS / C - nơi một glob `/*` trong
  chú thích sẽ mở tầng giả).
  Đuôi lạ thì gỡ theo tập chung và **in NHẮC**, không im lặng.
- **`forbid` không còn bỏ qua `bin/`, `out/`, `build/`, `tmp/`, `target/`, `obj/`, `dist/`,
  `coverage/`** (lỗi NẶNG, có từ v0.2.0) - chỉ bỏ thứ không bao giờ là mã của dự án. Hai công cụ dùng
  chung một danh sách.
- File UTF-16 (có BOM) được đọc đúng ở cả hai công cụ - trước đó mọi mẫu trượt.
- Cờ `y` (sticky) là lỗi cấu hình / lỗi đối số.
- Mẫu viết tay chép đúng `stripComments` và `decodeSource`, có bài kiểm canh; trang tham khảo thôi chép
  bản rút gọn.
- Bảng ở `AGENTS.md` nói đúng phép canh `.md` bắt được gì: chèn nhầm ≥ 120 ký tự đầu / cuối file hoặc
  làm gãy dòng bảng - **có**; `$&`, `$$`, đoạn ngắn giữa đoạn văn - **không**.

### Sửa sau lượt kiểm độc lập lần 2 (cùng ngày)

Một agent kiểm mới khác phá được phần vừa sửa; hai lỗ do chính lần sửa trước sinh ra. Xem phần bổ sung
của `docs/decisions/0003-cu-phap-chu-thich-theo-duoi-file.md`.

- **JSON gỡ như JSONC, `.txt` là đuôi lạ** (lỗi NẶNG, mới ở lần sửa trước): `// "strict": true` trong
  `tsconfig.json` từng được tính là đã bật.
- **Chỉ ngôn ngữ lồng chú thích mới đếm độ sâu khối**: một glob có `/*` trong chú thích JS từng nuốt
  code thật - chính luật thật của repo này đỏ oan.
- Thêm cú pháp còn thiếu: Handlebars `{{! }}`, Liquid `{% comment %}`, `@REM` / `& REM` / `: REM`,
  CoffeeScript `###`, CMake `#[[ ]]`, Lua `--[==[`, SQL lồng, Lisp `#| |#`, POD của Perl, Fortran `!`,
  Razor `@* *@`, `__END__`; Terraform / HCL / Nix có `//`, `/* */`. Markdown chỉ gỡ `<!-- -->` (gỡ
  `/* */` ở Markdown làm 44/168 file `.md` của ba repo mất 1364 dòng).
- Đi theo thư mục liên kết (symlink, junction) ở cả hai công cụ; file không đọc được là ĐỎ, không bỏ
  qua im lặng.
- **Giới hạn nói thẳng** (`docs/known-issues.md`): đoán chú thích không có bộ phân tích cú pháp thì không
  khép kín; `#if 0` của C, `(comment …)` của Clojure vẫn lọt.

### Sửa sau lượt so sánh với bản cũ (cùng ngày)

Một agent kiểm mới so bản mới với v0.2 trên 3726 ca, chỉ tìm chỗ bản mới XANH hơn. Xem phần bổ sung của
`docs/decisions/0002-chu-thich-forbid-require.md`.

- **`forbid` đỏ khi mẫu khớp ở BẤT KỲ cách đọc nào** - toàn văn, bản thô (BOM, UTF-16), bản đã gỡ chú
  thích nối liền (lỗi NẶNG): "chỉ dò toàn văn" để lọt chú thích chèn giữa tên bị cấm (`eval` + chú thích
  + `(` vẫn gọi eval thật), mẫu có lookahead / neo cuối dòng, và luật cấm BOM / byte rỗng.
- `identical` so byte (một bản có BOM, một bản không, là khác nhau).
- `require`: phần gỡ thay bằng dấu cách - `TOK<!-- x -->EN` không còn dính thành `TOKEN`. `.mdx` có chú
  thích kiểu JS; Prolog, asm, VHDL, SQL `//` được thêm vào bảng cú pháp.
- `.vscode/`, `.idea/` được quét (hai thư mục này thường được commit).
- Chạy lại bộ so sánh: không còn ca `forbid` nào bản mới xanh hơn bản cũ; các ca `require` còn xanh hơn
  đều là bản cũ gỡ nhầm (`//` không phải chú thích trong Python, CSS…) hoặc thay đổi cố ý ở Markdown.

### Sửa sau lượt kiểm cuối trước phát hành (2026-12-04)

Một agent kiểm mới so cả khoảng sửa với bản đầu khoảng (3969 ca). Xem bổ sung 2 của
`docs/decisions/0002-chu-thich-forbid-require.md`.

- **`forbid` không còn xanh hơn bản cũ** (lỗi NẶNG, hồi quy của lần sửa trước): chú thích chèn giữa tên
  bị cấm cùng một `"http://…"` trên dòng làm mọi cách đọc mới trượt - nay giữ thêm bộ đọc biết chuỗi
  của bản cũ làm một cách đọc. Thêm cách đọc nối bằng dấu cách (`new` + chú thích + `Function(`).
- **`identical` so byte thật** (đọc latin1), chỉ bỏ qua CRLF / LF và khoảng trắng cuối file.
- Giới hạn `#if 0` / `(comment …)` được chấp nhận cho v0.3.0, gắn nhãn `help wanted`
  (`docs/issues-draft.md`).

### Kèm đợt phát hành (2026-12-04)

- **Bài kiểm hồi quy cố định: luật cấm không được xanh hơn bản đã phát hành gần nhất**
  (`tests/forbid-regression.test.mjs`). Chạy luật cấm của bản này và của `v0.2.0` (chép nguyên văn ở
  `tests/regression/forbid-baseline.mjs`, đối chiếu với thẻ thật khi kho có thẻ) trên 2052 ca lưu trong
  repo; ca cố ý xanh hơn khai ở `forbid-exceptions.json` kèm lý do và ngày (hiện có 1). Chạy dưới 1 giây,
  nằm trong CI. **Từ v0.3.1, bài này xanh là điều kiện phát hành**; sau mỗi lần gắn thẻ, mốc được nâng
  lên bản vừa phát hành. CI lấy đủ lịch sử (`fetch-depth: 0`) để phép đối chiếu thẻ chạy được.
- `forbidViews` tách ra khỏi `rule-lint` (bài kiểm hồi quy và bài kiểm sinh ra dùng đúng hàm đó).
- **Phạm vi chống** ghi rõ ở README và `docs/known-issues.md`: chống vi phạm vô tình, không chống cố tình
  lách (chèn chú thích, ghép chuỗi…). Ca lách cố ý là giới hạn đã khai, không phải lỗi nặng.

### Đã biết, dự kiến sửa ở 0.3.1

Không lỗi nặng nào còn mở. Hai chỗ nhẹ (`new` dưới `-p` tự đặt mã luật; mẫu dò sinh ra khó đọc) và
các giới hạn có chủ ý của cách xử lý chú thích: `docs/known-issues.md`.

## [0.2.0] - 2026-12-02

Đóng gói lại thành **plugin Claude Code**. Mỗi chức năng thành một lệnh riêng, thay cho một file
SKILL.md ở gốc.

### Thêm

- `.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json` - cài được bằng
  `/plugin install rules-to-tests --marketplace datonefeed/rules-to-tests`, hoặc hai bước qua
  `rules-to-tests@rule-tests-marketplace`.
- `skills/` - `choose` · `lint` · `new`, mỗi thư mục một lệnh `/rules-to-tests:<tên>`.
- `agents/` - `rule-breaker`, khai `tools: Read, Grep, Glob`. Không `Bash`, nên không có đường
  nào ghi file, kể cả đường vòng qua shell.
- `hooks/` - một hook trên sự kiện `Stop`, nhắc khi mã nguồn đang vi phạm một luật trong
  `rules.json`. Chỉ cảnh báo, không bao giờ chặn, không ghi gì vào dự án, không gọi mạng. Tự im
  khi chưa được mời.
- `portable/rules-to-tests/SKILL.md` - bản một file cho claude.ai, Skills API và các công cụ agent khác.
  Chỉ dùng sáu khoá frontmatter mà bản đặc tả chung cho phép; một bài kiểm canh điều đó, vì khoá
  thừa làm **hỏng hẳn** lượt tải lên chứ không bị bỏ qua.
- `evals/` - 5 ca chấm plugin theo khuôn `claude plugin eval`: 4 ca **nên** kích hoạt, 1 ca
  **không nên**.
- `docs/claude-code-features.md` - bảng tính năng Claude Code, mỗi dòng ghi có trong tài liệu chính
  thức hay **chưa xác nhận**, phiên bản tối thiểu, và dùng ở đâu trong repo. Tính năng chưa xác
  nhận thì **không dùng** - có một bài kiểm canh đúng điều đó.
- `.claude-plugin/icon.png` - sinh bằng `zlib` có sẵn của Node, không kéo thư viện ảnh.
- `tests/lib/skill-suite.mjs` - bộ kiểm đóng gói dùng chung, thay ba bản chép tay khác nhau đúng
  hai dòng (chính là lỗi mà `ai-rules-setup` tồn tại để cấm).
- Agent `rule-breaker` đi **sáu hướng** tấn công một luật đã dựng, để biết mẫu dò bỏ lọt gì:
  viết lại cú pháp · tên dựng lúc chạy · gọi gián tiếp · lọt qua phạm vi · ngoại lệ quá rộng ·
  luật không còn quét được file nào. Chỗ nó tìm ra mà không bịt được thì vào hồ sơ luật.

### Sửa

- Cờ `--exit-zero` cho mọi script: luôn thoát 0 và đưa thông báo ra stdout. Dùng khi kết quả được
  chèn vào một skill. Lý do không dùng `|| true`: tài liệu quyền nói rõ lệnh ghép **không** được
  quy tắc `Bash(… *)` phủ, nên `node x.mjs || true` có thể bị chặn và làm hỏng lượt gọi.
- Mọi lệnh chèn dùng `${CLAUDE_PLUGIN_ROOT}`, **không** dùng `${CLAUDE_SKILL_DIR}` - biến thứ
  hai trỏ vào `skills/<tên>/`, không phải gốc plugin. Dùng nhầm thì lệnh sai đường dẫn mà không
  có gì đỏ. Một bài kiểm canh điều này.
- Bỏ `SKILL.md` ở gốc repo: khi có `skills/`, file đó nạp thành một lệnh thừa tên
  `rules-to-tests:rules-to-tests`.

- **`.gitattributes` khoá LF (`* text=auto eol=lf`), và CI chạy thêm trên `windows-latest`.**
  Bài kiểm `suiteSha` băm BYTE THÔ của `tests/lib/skill-suite.mjs`. Không có `.gitattributes`,
  Git for Windows (mặc định `core.autocrlf=true`) trả về file CRLF, sha lệch, và bài kiểm đỏ ngay
  lần chạy đầu sau khi clone - vì một lý do không liên quan gì tới code. Đo được: sha bản LF
  `c9c8513a0635259a`, bản CRLF `f591e63b22e9e44d`. CI cũ chỉ chạy `ubuntu-latest` nên sẽ mãi
  xanh trong khi người dùng Windows thấy đỏ - đúng kiểu "xanh giả" mà gói này viết ra để chống.
- **Bước CI không còn ghi vào `/tmp`** mà ghi vào `tmp-ci/` trong chính kho. Trên Windows, Node
  hiểu `/tmp/x` là `C:\tmp\x`, thư mục không tồn tại.
- **Glob trong CI bỏ ngoặc kép** (`node --test tests/*.test.mjs`) để shell bung thành danh sách
  file trước khi gọi Node - đúng ở mọi bản Node trong ma trận. Dạng thư mục `node --test tests/`
  không dùng được: nó nhận cả `tests/lib/*.mjs`, vốn là thư viện dùng chung chứ không phải bài kiểm.

### Sửa sau vòng thử độc lập (cùng ngày)

Ba agent làm bài tập của gói và một agent đóng vai người duyệt, mỗi agent chỉ được đọc đúng thư mục
gói. Chi tiết từng lỗi, kèm cách tái hiện, ở [tests/EVAL.md](tests/EVAL.md). Nặng nhất:

- **Lệnh trong `skills/` và `hooks/` gọi script bằng đường dẫn TƯƠNG ĐỐI.** Cài plugin rồi thì
  thư mục làm việc là dự án của người dùng - ở đó không có `scripts/`. Lệnh in ra rất tự tin mà
  chạy là `Cannot find module`. Nay mọi lệnh đi qua `${CLAUDE_PLUGIN_ROOT}`, và có một bài kiểm
  quét cả `skills/` lẫn `hooks/` để chặn tái phạm. Khối CI mẫu thì ngược lại - CI không có
  plugin - nên nó giữ đường dẫn tương đối VÀ nói thẳng là script phải được chép vào kho mã của bạn.
- **Cột "Dùng ở đâu" của `docs/claude-code-features.md` mô tả một gói KHÁC với gói đang ship.**
  Nó khai `context: fork` ở một skill không có khoá đó, khai lệnh chèn ở một skill không có lệnh
  chèn nào. Mà đó đúng là trang tự quảng cáo "mọi dòng đều đã đối chiếu". Nay cột đó **đọc ra từ
  repo** (`tests/lib/feature-usage.mjs`), và một bài kiểm sinh lại trong bộ nhớ rồi so với file
  trên đĩa - lệch là đỏ.
- **Bộ kiểm cũ không bắt được đúng thứ nó tuyên bố canh.** Người duyệt chứng minh được bốn đường
  lách, cả bốn đều giữ bài kiểm xanh: thêm `Task`/`WebFetch` cho vai soát (danh sách ĐEN bốn
  tên), hook viết `process.exit(1 + 1)`, hook thêm `fetch(...)`, hook `writeFileSync` vào thư
  mục dự án. Nay: danh sách **TRẮNG** `Read, Grep, Glob` cho vai soát; mọi `process.exit` trong
  hook phải là hằng `0`; cấm `fetch` và các mô-đun mạng; cấm lệnh ghi trên dòng có nhắc `cwd`.
  Cả bốn đường lách nay đều đỏ.
- **Gói tự áp luật một-nguồn-luật cho chính mình**: repo có `AGENTS.md` thật và một `CLAUDE.md`
  8 dòng trỏ về nó. Trước đây không repo nào có file luật, nên bước CI "gói tự soi chính nó" đi qua
  gần như rỗng.

- **`--only <mã không tồn tại>` ra "Tất cả đạt" và thoát 0** - và có một bài kiểm **đóng đinh**
  hành vi đó. Đây là cùng lớp hỏng mà cả gói tồn tại để chống, chỉ ở mức LUẬT thay vì mức FILE, và
  nguy hiểm hơn: `--only` chính là lệnh mà nghi thức kiểm ngược dạy người ta dùng, nên gõ sai một
  ký tự là cả ba lần đều xanh. Nay thoát 2 kèm danh sách mã đang có; bài kiểm đã đảo lại.
- **`validateConfig` chỉ thử biên dịch `pattern`, không kiểm nó có tồn tại.** Gõ nhầm khoá
  (`regex` thay `pattern`) → `new RegExp(undefined)` = mẫu rỗng, khớp mọi vị trí: đo thật trên
  chính repo này là **hơn 200.000 "vi phạm" giả**. Nay kiểm cả kiểu: `files`/`exclude` phải là mảng,
  `maxLines` phải là số nguyên dương (`"muoi"` từng cho **xanh vĩnh viễn**), `identical` phải
  là mảng các cặp.
- **`new-rule-test.mjs` sinh bài kiểm NỔ lúc chạy rồi báo thành công.** Nó chỉ chạy
  `node --check` - tức chỉ kiểm cú pháp - nên một mẫu dò như `(` cho file biên dịch sạch, in
  "Đã ghi", thoát 0, rồi `node --test` ném SyntaxError. Và bài kiểm hỏng đỏ trông **y hệt** bài
  kiểm vừa bắt được vi phạm. Nay kiểm regex trước khi ghi.
- **Ghi đè im lặng** file `--out` đã có - xoá trắng khối `ALLOW` mà chính file đó bảo người dùng
  sửa tay. Nay cần `--force`.
- **Thiếu `--flags`**: `rules.json` có trường đó, nên chuyển một luật từ cách khai báo sang cách
  sinh file làm mẫu âm thầm thành phân biệt hoa thường, không có gì báo.
- **`skills/lint` khai `argument-hint` + `arguments` mà thân skill không dùng `$0` ở đâu** -
  người dùng gõ `/…:lint ARCH-01`, lệnh chạy toàn bộ bộ luật và không nói gì. Nay nối `--only "$0"`
  (chuỗi rỗng = chạy hết), và có bài kiểm cấm khai đối số mà không dùng.
- **`(N file)` đếm cả file đã bị `allow` bỏ qua** - khai hết vào `allow` thì luật vô hiệu 100%
  mà con số skill bảo bạn tin vẫn trông bình thường. Nay in `(N file, bỏ qua M)`.
- Hook nhắc **lại nguyên văn mỗi lượt** khi còn vi phạm; nay chỉ nói khi tập vi phạm đổi.
- Luật không khai `files` quét cả kho và **bắt chính `rules.json`**; nay loại file nhị phân và
  chính file cấu hình, và `SKIP_DIRS` thêm `target/`, `.venv/`, `obj/`, `.gradle/`…

### Sửa sau vòng duyệt thứ hai (cùng ngày)

Người duyệt chấm lại bản đã sửa và **tự tay đột biến từng hàng rào** để kiểm chứng. Nó tìm ra 12
chỗ nữa, trong đó **hai lỗi do chính đợt sửa trước đẻ ra**. Chi tiết ở [tests/EVAL.md](tests/EVAL.md).

- **Phép kiểm hook đổi từ dò mã nguồn sang CHẠY THẬT.** Mỗi repo khai 5 tình huống, ba trong đó là
  đầu vào hỏng; bài kiểm chạy hook trong thư mục tạm và đòi thoát 0 **và** đòi thư mục không đổi.
  Dò chữ không phân biệt được một mô-đun vừa-là-thư-viện-vừa-là-CLI, nên nó hoặc bỏ lọt hoặc đỏ oan.
- **Hook không còn thoát 2** khi file ngoại lệ của người dùng hỏng cú pháp (`loadAllowList` có
  chế độ không-thoát dành riêng cho hook).
- **`--exit-zero` nay được tôn trọng ở MỌI nhánh**, kể cả lỗi đối số - trước đó lời khai "luôn
  thoát 0" sai ở 5 chỗ.
- **Phép kiểm đường dẫn mở rộng** sang `agents/`, `references/`, `templates/`; `examples/`
  cố ý nằm ngoài (ví dụ chạy từ trong repo).
- **Phép kiểm "không ghi vào dự án" siết lại**: đối số thứ nhất của mọi lệnh ghi phải là `store`,
  và `store` phải tính từ thư mục dữ liệu của plugin.
- **Ô F56 của bảng tính năng đọc ra từ mã nguồn hook**, không suy từ "có hooks.json" - nó từng nói
  dối ở một repo.
- **Ba `AGENTS.md` bỏ một câu khẳng định sai** về phạm vi của `suiteSha`, thay bằng bảng nói
  đúng nó bắt được gì và không bắt được gì.
- Hai script của `html-to-code-handoff` nay từ chối cờ gõ sai; `tools:` dạng danh sách YAML
  không còn đỏ oan; `--only --json` không còn nuốt cờ trong im lặng.
- **Gói tự chạy công cụ của chính nó**: `rules-to-tests` có `rules.json` khai bốn luật về chính
  nó và CI chạy chúng; CI cả ba repo chạy hook thật; CI của `rules-to-tests` **chạy** bài kiểm nó
  vừa sinh ra và đòi nó đỏ.

### Biết nhưng chưa làm

- **`claude plugin eval` chưa chạy lần nào.** Bộ 5 ca kiểm đã viết đúng khuôn và
  `claude plugin validate` nhận, nhưng chạy nó sẽ nạp plugin và chạy hook **trên máy bạn, với
  quyền của bạn** - CLI đòi xác nhận `--trust-plugin` trước lần đầu. Hãy đọc `hooks/` rồi tự
  quyết.
- **Hai file trong `tests/lib/` giống hệt nhau ở cả ba repo của bộ** và chép tay. `suiteSha`
  bắt được chuyện sửa mà quên khai lại; nó **không** bắt được chuyện quên chép sang repo khác.
  Xem mục cuối `AGENTS.md`.
- **Bộ dò là mẫu chuỗi, không phân tích cú pháp.** Giới hạn đã ghi rõ ở `references/`, nhưng nó
  là giới hạn thật - đừng tin màu xanh hơn mức nó đáng.

## [0.1.0] - bản đầu, không phát hành công khai

Bản đầu tiên, một file `SKILL.md` ở gốc kèm `scripts/`, `references/`, `templates/`,
`examples/` và 43 bài kiểm. Xem
`tests/EVAL.md` để biết vòng thử độc lập đầu tiên đã tìm ra những gì.
