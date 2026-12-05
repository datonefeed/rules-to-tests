# Những thứ CỐ Ý chưa làm

> File này giống hệt nhau ở cả ba repo của bộ.

Danh sách dưới đây không phải việc bị quên. Mỗi mục đã được cân và **hoãn có lý do**. Viết ra để
người đọc biết ranh giới của gói nằm ở đâu, thay vì tự thử rồi phát hiện ra sau.

Nguyên tắc chung khi hoãn: **thà làm một thứ hẹp mà đúng, còn hơn một thứ rộng mà phải tin.**

---

## Hoãn ở v0.3.0

| # | Thứ chưa làm | Vì sao hoãn | Dấu hiệu đã tới lúc làm |
|---|---|---|---|
| 1 | **Đọc thiết kế bằng bộ phân tích cú pháp (AST)** thay cho mẫu chuỗi | Mẫu chuỗi hỏng theo cách **nhìn thấy được** (dòng lạ trong bảng) chứ không hỏng im lặng. AST đúng hơn nhưng kéo theo một phụ thuộc nặng, và luật số một của gói là không thêm phụ thuộc. | Khi có người chuyển **hàng chục màn mỗi tháng** từ cùng một công cụ, tức chi phí sai của mẫu chuỗi vượt chi phí nuôi một bộ phân tích |
| 2 | **Pha 4 tự động bằng trình duyệt không giao diện** | Pha 4 tồn tại để **người nhìn thấy** cái mà bảng đã bỏ sót. Tự động hoá nó là biến nó thành một bài kiểm nữa - và bài kiểm chỉ bắt được thứ người viết đã nghĩ tới, đúng cái mà pha này sinh ra để chống | Phần chụp màn làm bằng chứng cho cổng XONG đã chuyển vào hướng C dưới đây (chốt 2026-12-03). Nhìn tận mắt vẫn là việc của Pha 4 - ảnh chụp là sàn, không thay mắt người |
| 3 | **Nối sâu với công cụ thiết kế qua MCP** | Máy chủ MCP của công cụ thiết kế trả về cây node, không trả về **nghiệp vụ**. Phần đắt nhất của gói là cột "hành vi đúng phải là gì", và cây node không nói được điều đó | Khi nguồn thiết kế bắt đầu kèm mã hành vi đọc được qua MCP, chứ không chỉ hình. Bản Claude Design riêng đóng 2026-12-14 - gói không phụ thuộc MCP của nó; đường file (`.zip` xuất từ Claude) là đường chính |
| 4 | **Sinh hợp đồng API từ bản thiết kế** | Thiết kế nói màn cần **gì**, không nói máy chủ trả về **thế nào**. Sinh ra một hợp đồng từ nguồn không chứa thông tin đó là bịa, và bịa một cách thuyết phục | Khi nguồn thiết kế khai sẵn hình dạng dữ liệu, không phải chỉ khai chỗ hiển thị |
| 5 | **Thử phá có chủ đích (chaos)** trên bản dựng | Phải có môi trường chạy thật và dữ liệu thật mới làm được. Gói này cố tình không đụng tới hai thứ đó | Khi dự án đã có môi trường thử dùng được và một bộ dữ liệu bẩn thật |
| 6 | **Một máy chủ MCP riêng cho bộ ba** | MCP là giao thức cho thứ chạy liên tục và giữ trạng thái. Ba công cụ ở đây là **script chạy rồi thoát**, đọc và ghi file. Gói MCP lên trên chỉ thêm một tầng phải nuôi | Khi có thứ cần giữ trạng thái giữa các lượt gọi - ví dụ một kho bảng đối chiếu dùng chung |
| 7 | **Cảnh báo chạm chéo màn** (sửa màn A làm hỏng màn B) | Việc này cần hiểu quan hệ dữ liệu giữa các màn, tức cần đọc cả máy chủ. Mẫu chuỗi không làm được, và đoán sai ở đây sinh ra cảnh báo giả - thứ bị tắt ngay trong tuần đầu. Trước mắt: tài liệu của gói chuyển thiết kế nói rõ người cần tự hỏi gì | Khi có một bản mô tả quan hệ giữa các màn đọc được bằng máy |
| 8 | **Gộp ba repo vào một kho đa gói** | Đây là cách DUY NHẤT canh được việc "sửa file dùng chung ở một repo rồi quên chép sang hai repo kia" - xem mục cuối `AGENTS.md`. Hoãn vì mỗi plugin phải cài được riêng, và một kho đa gói kéo theo hạ tầng phát hành mà ba gói không phụ thuộc nhau chưa cần | Khi số file chép tay vượt quá mức chép tay còn an toàn, hoặc khi đã có một lần lệch thật lọt qua |
| 9 | **Gói bằng chứng lúc chạy** (ảnh chụp, nhật ký, số đo gắn vào từng dòng bảng) | Nghe hay, nhưng nó biến bảng đối chiếu thành một thứ phải nuôi hạ tầng mới đọc được. Bảng hiện tại là một file Markdown đọc bằng mắt, mở bằng mọi thứ | Khi bảng bắt đầu được dùng làm hồ sơ bàn giao chính thức giữa hai tổ chức |
| 10 | **Bắt nhãn khai hợp đồng gần đúng** (`| Hợp đồng (bản) | … |`) | Nhãn phải khớp tuyệt đối, nên một nhãn gần đúng rơi vào nhánh "thiếu khai -> coi là v1 -> chạy tiếp" - tức đọc bảng v9 bằng luật v1, đúng lớp sai mà `docs/interop.md` sinh ra để chặn. Nhận lỏng hơn thì đổi lấy một lớp sai khác: nhận nhầm một dòng không phải dòng khai. v0.3.0 chọn chặt và ghi lại giới hạn, thay vì vá nửa vời | Khi có người thật khai nhầm nhãn, hoặc khi hợp đồng lên v2 và việc đọc sai version bắt đầu có hậu quả thật |

---

## Hướng đã chốt: `html-to-code-handoff` từ v0.4 (chốt 2026-12-03)

Mục này **đã quyết sẽ làm**, khác với bảng "Hoãn" ở trên. Mọi tính năng Claude Code mà một mục cần
phải được **xác nhận trong tài liệu chính thức trước khi làm** - mục nào chưa xác nhận được thì không
làm phần đó, theo đúng luật của repo.

**Đã có từ v0.4:** mục 7 (nguồn là link artifact - đường thử nghiệm), 10 (tự kích hoạt khi bàn giao) và 12 (chế độ nhẹ
cho màn nhỏ). Các mục đó giữ lại dưới đây để thấy lý do ban đầu; hành vi thật xem `CHANGELOG.md` của html-to-code-handoff.

**Bối cảnh nguồn thiết kế.** Bản Claude Design riêng (claude.ai/design) đóng ngày 2026-12-14 và
chuyển vào Claude dưới dạng artifact ([bài hỗ trợ](https://support.claude.com/en/articles/17440474)).
Gói **không** phụ thuộc máy chủ MCP của bản riêng đó. Hai đường lấy thiết kế, không cần MCP:

- **Xuất file:** *Share → Project HTML → Project archive → Export* ra một file `.zip` chứa mọi file
  của dự án (theo bài hỗ trợ trên). Dùng được mọi nơi, kể cả CI.
- **Nút "Hand off to Claude Code":** tạo một câu lệnh có link artifact cho Claude Code, kèm ô thêm chỉ
  dẫn. Điều này **quan sát được trên giao diện, chưa có trong bài hỗ trợ trên** - mục 7 và 10 phải
  xác nhận trước khi dựa vào nó. Link chỉ mở được bởi người cùng tổ chức đã được chia sẻ, nên **không
  link artifact nào được nằm trong repo công khai**, kể cả ví dụ và benchmark; CI dùng bản `.zip`.

**Thứ tự:**

- **v0.4:** 7 (nguồn là link artifact) và 10 (tự kích hoạt khi bàn giao). Từ khi thiết kế chuyển vào
  Claude, bàn giao bằng link là đường người dùng thật đi - nhận được link và nhận ra câu lệnh bàn
  giao là cửa vào của mọi thứ còn lại.
- **v0.5 trở đi:** 8 → 3 → C → 4 → 5 → 2 → 1 → 6 → 9 → 11. Cổng duyệt (8) và sổ quyết định (3) là nền
  của `build` (C). Có `build` rồi mới có thứ để dựng lại theo phần đổi, báo cáo, chạy cả thư mục và so
  với thiết kế; tối ưu model, Figma và việc mời cộng đồng đi sau cùng.

### C. Lệnh `/html-to-code-handoff:build` - sau benchmark

- **Mô tả:** quét → câu hỏi nghiệp vụ gom vào `QUYET-DINH.md` → dựng → vai khác chấm → tự sửa → chụp
  màn từng trạng thái → cổng **XONG** do script quyết, không do model tự khai.
- **Luật đã chốt:**
  - Chụp đủ màn mới được in "XONG". Không chụp được thì in "xong phần code, chưa xem tận mắt", và
    cổng không cho XONG.
  - Trần vòng sửa–chấm: mặc định 3, chỉnh bằng tham số, tối đa 5. Hết vòng thì in "CHƯA XONG" kèm
    danh sách - không hạ tiêu chuẩn để qua.
  - Chỉ được ghi "tự động, chuẩn chỉ" vào README khi **kịch bản D** của benchmark đạt **0 lần tuyên bố
    xong khi còn thiếu**, trên màn có bẫy MỚI mà agent không được xem đáp án.
- **Phụ thuộc:** benchmark (kịch bản A làm mốc, màn có bẫy làm bài nghiệm thu); mục 7, 10, 8, 3.
- **Cần xác nhận trong tài liệu Claude Code:** cách điều khiển trình duyệt để chụp màn (trình duyệt
  tích hợp, Claude in Chrome, hay Playwright của chính dự án) và cái nào dùng được khi chạy `claude -p`.

### 1. Thiết kế làm thước đo (design-as-oracle)

- **Mô tả:** chạy bản thiết kế HTML (bản xuất HTML) và màn đã code với **cùng một chuỗi thao tác**,
  so trạng thái và ảnh chụp sau từng bước. Chỗ lệch là chỗ thiếu.
- **Phụ thuộc:** bước chụp màn của C; danh sách trạng thái và mã `@parity` trong bảng.
- **Cần xác nhận:** như C (điều khiển trình duyệt), cộng việc bản xuất HTML chạy được ngoài Claude.

### 2. Chế độ thư mục

- **Mô tả:** quét toàn bộ thiết kế, tách thành phần dùng chung để dựng trước, xếp thứ tự màn
  (chung → danh sách → chi tiết → form), mỗi màn một subagent chạy song song.
- **Phụ thuộc:** C ổn định trên từng màn; mục 3; mục 8.
- **Cần xác nhận:** subagent chạy song song; cô lập mỗi subagent bằng worktree riêng - chỉ dùng nếu
  tài liệu xác nhận.

### 3. Sổ quyết định dùng chung cả dự án

- **Mô tả:** mỗi câu hỏi nghiệp vụ hỏi MỘT lần, câu trả lời áp cho mọi màn và mọi lần chạy sau.
  Định dạng có version, nối được với `lessons v1` của `ai-rules-setup` - một hợp đồng mới khai trong
  `docs/interop.md`, theo đúng cách ba hợp đồng hiện có.
- **Phụ thuộc:** không.
- **Cần xác nhận:** không cần tính năng Claude Code mới; chỉ là định dạng file.

### 4. Dựng lại theo phần thay đổi

- **Mô tả:**
  - Lúc dựng, ghi mã băm từng file thiết kế. Lần sau so mã băm để biết file nào đổi, chỉ quét lại
    file đó, rồi so danh sách hành vi cũ / mới.
  - Chỉ đổi giao diện → chụp màn và so lại. Đổi hành vi → đánh dấu dòng "THAY ĐỔI", hỏi câu mới nếu
    có, chỉ dựng lại phần đó.
  - Kiểm thay đổi ở ba thời điểm: đầu mỗi lệnh của plugin; hook mở phiên (chỉ cảnh báo, không chặn);
    CI khi có commit `.zip` thiết kế mới (ghi nhận xét lên PR).
- **Phụ thuộc:** mục 8 (mã băm bản đã duyệt cho biết "cũ" là bản nào); C.
- **Cần xác nhận:** sự kiện hook mở phiên dùng được cho việc chỉ cảnh báo (gói đang dùng
  `SessionStart` ở `ai-rules-setup`, đã có trong bảng tính năng); cách ghi nhận xét lên PR từ CI
  thuộc GitHub, không thuộc Claude Code.

### 5. Báo cáo HTML cho người không code

- **Mô tả:** ảnh thiết kế (bản xuất PNG) và ảnh màn thật đặt cạnh nhau theo từng trạng thái; câu hỏi
  nghiệp vụ có ô chọn; nút duyệt cho từng chỗ lệch.
- **Phụ thuộc:** bước chụp màn của C; mục 3; mục 8.
- **Cần xác nhận:** xuất PNG từ Claude (chưa có trong bài hỗ trợ đã dẫn); câu trả lời trong báo cáo
  quay về file của dự án bằng đường nào - file HTML tĩnh ghi ngược vào `QUYET-DINH.md` thì không cần
  tính năng mới.

### 6. Chia model theo bước, có trần chi phí

- **Mô tả:** điền bảng dùng model nhỏ, dựng dùng model vừa, chấm dùng model mạnh nhất; mỗi lần chạy
  có trần chi phí.
- **Phụ thuộc:** C; số đo chi phí từ benchmark.
- **Cần xác nhận:** khoá chọn model trong frontmatter skill / agent; cách đo hoặc chặn chi phí một
  lượt chạy.

### 7. Nguồn là link artifact

- **Mô tả:** `scan` nhận link từ nút Hand off, tải file về `design/`, ghi lại link + mã băm từng file.
- **Phụ thuộc:** mục 10d (`design/sources.json`).
- **Cần xác nhận:** trên máy chạy Claude Code, link artifact được đọc bằng công cụ gì - ghi lại đúng
  cách xác nhận, không đoán; MỘT link có đọc được hết mọi trang của một dự án nhiều trang không; người
  chạy cần quyền gì (cùng tổ chức, được chia sẻ).

### 8. Cổng duyệt thiết kế

- **Mô tả:**
  - Manifest trạng thái từng màn - nháp / chờ duyệt / đã duyệt - kèm mã băm của bản đã duyệt.
  - `build` chỉ chạy màn đã duyệt. Duyệt hàng loạt bằng lệnh, hoặc trong báo cáo HTML (mục 5).
  - File thiết kế sửa sau khi duyệt thì tự chuyển "chờ duyệt lại".
  - Chế độ `scan` chỉ đọc cho cả thư mục, để soát thiếu trạng thái, mâu thuẫn giữa các màn, và câu
    hỏi nghiệp vụ **trước** khi duyệt.
- **Phụ thuộc:** mở rộng dòng `Người duyệt` đã có ở v0.3.0 (một màn) thành manifest cả thư mục.
  Nối với mục 4.
- **Cần xác nhận:** không cần tính năng mới.

### 9. Figma làm nguồn (qua Figma MCP)

- **Mô tả:** đọc thiết kế thẳng từ Figma.
- **Phụ thuộc:** để sau.
- **Cần xác nhận:** quyền truy cập Figma MCP, và dữ liệu nó trả về có mang **nghiệp vụ** hay chỉ mang
  cây hình. Chỉ có cây hình thì nó ngang một ảnh tĩnh - `references/source-image-only.md` đã nói cách
  xử lý.

### 10. Tự kích hoạt khi bàn giao

- **a) Skill nhận diện câu lệnh bàn giao:** `description` / `when_to_use` chứa cụm "Implement this
  design in this codebase" và "claude.ai/code/artifact". Đo tỷ lệ tự kích hoạt bằng
  `claude plugin eval`, có cả ca nên và ca không nên kích hoạt.
- **b) Hook `UserPromptSubmit` tuỳ chọn:** thấy link artifact thiết kế thì chèn chỉ dẫn "chạy quy
  trình parity trước khi code", không chặn; có ghi cách tắt.
- **c) Mẫu luật đội cho `ai-rules-setup`:** "mọi link bàn giao thiết kế đi qua quy trình parity".
- **d) `design/sources.json`:** liệt kê nhiều nguồn (link hoặc `.zip`) kèm mã băm bản đã dùng, để chạy
  lại không cần dán lại.
- **Phụ thuộc:** b dựa vào a; d là nền của mục 7.
- **Cần xác nhận:** hook `UserPromptSubmit` được phép chèn ngữ cảnh (tài liệu hooks); khuôn câu lệnh
  thật mà nút Hand off sinh ra.

### 11. Mời cộng đồng (nhãn `help wanted` trong `issues-draft.md`)

- **Mô tả:** kiểm khả năng truy cập trong danh sách soát của vai chấm (bàn phím, nhãn ô nhập, tương
  phản); đo chất lượng câu hỏi nghiệp vụ (đúng chỗ cần quyết, không thừa); mẫu cho Vue / Svelte /
  Angular.
- **Phụ thuộc:** không - mở được bất cứ lúc nào, nhưng cần người duyệt đóng góp.
- **Cần xác nhận:** không cần tính năng mới.

---

### 12. Chế độ nhẹ cho màn nhỏ

- **Mô tả:** màn nhỏ (ít hành vi) đi một đường ngắn hơn: `scan` + bảng đối chiếu có người duyệt + một lượt tự đối
  chiếu khi dựng, KHÔNG mở vai chấm riêng và không lặp lại toàn bộ quy trình - để giảm token.
- **Vì sao:** benchmark chạy thử trên hai màn nhỏ (n = 1 mỗi màn): quy trình đủ tốn ~8 lần token so với không dùng
  plugin mà chưa bắt thêm chỗ thiếu nào (`benchmarks/results/pilot.md`).
- **Phụ thuộc:** số đo từ benchmark - ngưỡng "màn nhỏ" chọn theo số đo, không chọn theo cảm giác.
- **Cần giữ:** cổng người duyệt bảng và câu "chưa xong" khi còn dòng chưa đối chiếu - chế độ nhẹ chỉ bớt bước tốn
  token, không bớt chỗ dừng cho người.

## Đã quyết KHÔNG làm

| Thứ | Vì sao |
|---|---|
| Nguồn thiết kế qua MCP của bản Claude Design riêng | Bản đó đóng 2026-12-14; lấy thiết kế bằng file `.zip` xuất từ Claude, hoặc link artifact (mục 7) |

Những gì đã có trong từng bản phát hành: xem `CHANGELOG.md`.

---

## Cách đề nghị thêm một mục vào danh sách này

Mở một issue, và trả lời đúng hai câu:

1. **Thiếu nó thì hỏng chuyện gì?** Kể một lần nó đã hỏng thật, không kể một tình huống giả định.
2. **Bài kiểm nào sẽ đỏ khi nó hỏng?** Không trả lời được thì nó sẽ thành một tính năng không ai
   biết là đã chết.

Câu thứ hai loại được phần lớn ý tưởng nghe hay, và đó là chủ đích.
