# Nhật ký đánh giá skill

Mỗi vòng là một agent **độc lập**: chỉ được đọc thư mục gói, và không biết ai viết nó. Mục
đích là tìm chỗ gói dẫn người dùng đi sai, không phải chứng minh nó tốt.

---

## Vòng 1 - bản v0.1.0 (một file SKILL.md ở gốc)

Ba lỗi "rất nặng": tài liệu khẳng định cả hai công cụ chặn phạm vi rỗng trong khi `rule-lint`
không có · công cụ sinh ra file **không biên dịch được** rồi báo thành công (một câu luật tiếng Anh
có `don't` là đủ vỡ) · và bài kiểm "chứng minh thoát chuỗi" chọn đúng những ký tự **không thể
vỡ**. Sau vòng này: 43/43 xanh.

---

## Vòng 2 - bản v0.2.0 (đã thành plugin)

Người duyệt chấm **4.0/5** - cao nhất trong ba repo - và đề nghị đưa lên trang đầu, vì đây là repo
duy nhất mà *sản phẩm tự nó làm việc*: công cụ sinh mã tự `node --check` thứ nó vừa ghi, bộ kiểm
**chạy thật** mã sinh ra, ví dụ không có đáp án, và gói dựng hẳn một agent chỉ để đi tìm chỗ công
cụ của mình bỏ lọt.

Nhưng cùng lúc, đây là repo bị tìm ra **nhiều đường "xanh giả" nhất**.

### Kết quả làm bài

| | |
|---|---|
| Làm xong mà không phải hỏi | **Có** - nhưng phải tự quyết 7 chỗ gói không nói |
| Ba lần chạy đỏ / xanh / đỏ | **Đạt cả ba**, và lần 3 đi **đường khác** lần 1 cho cả hai luật |
| Nhét chuỗi độc vào công cụ sinh mã | **52/52 ca sạch** - phần thoát chuỗi đứng vững |
| Bài kiểm của gói | 54/54 xanh trước vòng thử |

### Lỗi tìm được và đã sửa

| # | Lỗi | Mức | Ai tìm |
|---|---|---|---|
| 1 | `--only <mã gõ nhầm>` → "Tất cả đạt", thoát 0 - **và có một bài kiểm đóng đinh hành vi đó**. `--only` chính là lệnh nghi thức kiểm ngược dạy dùng, nên một ký tự sai biến đỏ-xanh-đỏ thành ba lần xanh | **rất nặng** | người dùng thử |
| 2 | `validateConfig` không bắt buộc `forbid[].pattern` → `new RegExp(undefined)` khớp mọi vị trí; đo trên chính repo này: **hơn 200.000 vi phạm giả** | **rất nặng** | người duyệt |
| 3 | `new-rule-test.mjs` sinh bài kiểm NỔ lúc chạy rồi báo "Đã ghi" + thoát 0 (chỉ kiểm cú pháp, không kiểm mẫu dò là regex hợp lệ) | **rất nặng** | người dùng thử |
| 4 | `"maxLines": "muoi"` → so sánh với NaN luôn sai → luật **xanh vĩnh viễn** | **rất nặng** | người dùng thử |
| 5 | Bài kiểm vai soát là danh sách ĐEN; bài kiểm hook chỉ dò chuỗi | **rất nặng** | người duyệt |
| 6 | Không một dòng nào trong gói bảo **chép `scripts/` vào kho mã của bạn** - lời hứa "chạy được trong CI" dừng ở một đoạn YAML không chạy | nặng | người dùng thử |
| 7 | `skills/lint` khai `argument-hint` + `arguments` mà không dùng `$0` ở đâu | nặng | cả hai |
| 8 | Ghi đè im lặng file `--out`, xoá trắng khối `ALLOW` mà chính file đó bảo sửa tay | nặng | người dùng thử |
| 9 | `(N file)` đếm cả file đã `allow` bỏ qua - con số skill bảo tin lại che đúng thứ cần thấy | nặng | người dùng thử |
| 10 | Hook nhắc lại **nguyên văn mỗi lượt**; với `rules.json` hỏng thì in hàng trăm nghìn "chỗ vi phạm" mọi lượt | nặng | người duyệt |
| 11 | Thiếu `--flags`: chuyển luật giữa hai cách dựng làm mất cờ regex, không có gì báo | vừa | người dùng thử |
| 12 | `files`/`identical` sai kiểu → TypeError thô, và hook **nuốt** nó rồi im vĩnh viễn | vừa | người duyệt |
| 13 | Luật không khai `files` bắt chính `rules.json`; `SKIP_DIRS` thiếu `target/`, `.venv/`… | vừa | cả hai |
| 14 | Hai cách dựng trong cùng một skill cho hai mẫu dò mạnh yếu khác nhau cho cùng một luật | vừa | người dùng thử |
| 15 | README nói `lint` gọi được `rule-breaker`, nhưng `lint` đã fork sang `Explore` - mà việc đó gói tự khai là **chưa xác nhận** | vừa | người dùng thử |

Bài kiểm sau khi sửa: **69/69 xanh**.

### Kiểm ngược chính các hàng rào mới

| Phá cái gì | Kết quả |
|---|---|
| Bỏ phép kiểm `pattern` trong `validateConfig` | **đỏ** |
| `--only <mã lạ>` quay lại ra "đạt" | **đỏ** |
| Bỏ hàng rào ghi đè của `new-rule-test` | **đỏ** |

---

## Vòng 3 - người duyệt chấm LẠI bản đã sửa

Cùng một vai người duyệt, trên bản đã sửa theo vòng 2. Lần này nó **tự tay kiểm chứng từng lời
sửa** bằng đột biến mã nguồn rồi chạy lại bộ kiểm, thay vì đọc CHANGELOG rồi tin.

Điểm: **html-to-code-handoff 4.0 · rules-to-tests 3.6 · ai-rules-setup 3.4**.

### Kết quả kiểm chứng 8 lời sửa

| Mục | Kết luận của người duyệt |
|---|---|
| Vai soát chỉ-đọc | **đã sửa thật** - 30 đột biến trên 3 repo, cả 30 đều đỏ |
| Hook | **sửa nửa vời** - 4 ca cũ đều đỏ, nhưng còn 4 đường lách mới |
| `rule-lint.mjs` | **đã sửa thật** - 8 ca đầu vào xấu đều đỏ đúng chỗ |
| `new-rule-test.mjs` | **đã sửa thật** - `--flags` được chứng minh là đổi hành vi LÚC CHẠY |
| `scan-design.mjs` ghi đè | **đã sửa thật** |
| Bảng tính năng | **sửa nửa vời** - 15/15 đột biến đỏ, nhưng một ô vẫn nói dối |
| Đường dẫn tương đối | **đã sửa trong phạm vi được quét - nhưng phạm vi hẹp** |
| Allow-list + liên kết tiến | **sửa nửa vời** |

### Hai lỗi do CHÍNH đợt sửa vòng 2 đẻ ra

Đây là phần đáng ghi nhất của vòng này, và là lý do vòng duyệt thứ hai tồn tại:

1. **Hook của `ai-rules-setup` thoát 2.** Vòng 2 nối `loadAllowList` vào hook để hook tôn trọng
   `.rules-allow.json`. Nhưng hàm đó gọi `process.exit(2)` khi JSON hỏng, và `process.exit`
   **không bắt được bằng try/catch** - nên một dấu phẩy thừa trong file của người dùng biến hook
   thành hook CHẶN, đúng điều mà chú thích đầu file và bài kiểm đều khẳng định là không bao giờ.
2. **CI của `rules-to-tests` đỏ ngay commit đầu.** Hàng rào `--root` thêm ở vòng 2 làm chính
   bước CI mà vòng 2 viết ra thoát 2.

Cả hai cùng một dạng: **một hàng rào mới phá một đường chạy cũ mà không ai chạy lại đường đó.**

### Đã sửa ở vòng 3

| # | Lỗi | Mức |
|---|---|---|
| 1 | Hook thoát 2 vì `.rules-allow.json` hỏng | **rất nặng** |
| 2 | CI của `rules-to-tests` đỏ vì chính hàng rào mới | **rất nặng** |
| 3 | Ô F56 của bảng tính năng suy từ "có hooks.json" nên **nói dối ở một repo** | nặng |
| 4 | Ba `AGENTS.md` khẳng định "quên chép sang một repo là repo đó đỏ ngay" - **sai**, bác bỏ được trong 30 giây | nặng |
| 5 | README của `rules-to-tests` nói "không ghi gì, ở đâu cũng vậy" trong khi hook có ghi; và in mẫu output đã lỗi thời | nặng |
| 6 | Phép kiểm "không ghi vào dự án" chỉ bắt lệnh ghi **cùng dòng** có chữ `cwd` | nặng |
| 7 | Phép kiểm đường dẫn chỉ quét `skills/` + `hooks/`, bỏ `agents/`, `references/`, `templates/` (4 chỗ còn sót) | nặng |
| 8 | `--exit-zero` **không** được tôn trọng ở 5 nhánh lỗi đối số, trong khi CHANGELOG viết "LUÔN thoát 0" | vừa |
| 9 | `scan-design.mjs` và `check-parity.mjs` bỏ qua cờ gõ sai **trong im lặng** | vừa |
| 10 | `tools:` viết dạng danh sách YAML hợp lệ bị báo đỏ OAN | vừa |
| 11 | `--only --json` nuốt cờ kế tiếp trong im lặng | vừa |
| 12 | Câu báo "THIẾU pattern (khoá có: pattern)" khi `pattern` là chuỗi rỗng | nhẹ |

### Thay đổi lớn nhất của vòng 3: đổi cách CHỨNG MINH

Phép kiểm hook được viết lại từ **dò mã nguồn** sang **chạy thật**:

```
hook CHẠY THẬT với đầu vào xấu: luôn thoát 0, và không ghi gì vào dự án
```

Mỗi repo khai 5 tình huống - thư mục trống, đầu vào hợp lệ, và **ba kiểu đầu vào hỏng** mà người
dùng sẽ vô tình tạo ra (JSON sai cú pháp, JSON là mảng, cấu hình thiếu trường bắt buộc). Bài kiểm
chạy hook trong một thư mục tạm, đòi **thoát 0** và đòi danh sách file trong thư mục đó **không
đổi**.

Dò mã nguồn không làm được việc này: một script vừa-là-thư-viện-vừa-là-CLI **có quyền** thoát 2 ở
đường CLI, nên mọi phép dò chữ đều hoặc bỏ lọt (như bản trước) hoặc đỏ oan (như bản siết đầu tiên
của vòng 3). Chạy thật thì không có chỗ cho tranh cãi.

Kiểm ngược chính nó: trả hook về bản cũ (`strict: true`) → bài kiểm đỏ ngay, kèm đúng câu
*"[.rules-allow.json HỎNG cú pháp] hook thoát 2"*.

### Và gói bắt đầu tự ăn món mình nấu

Người duyệt gọi hai trong ba hook là **"chết lâm sàng ở nhà mình"** - chúng chưa bao giờ chạy trên
chính repo của chúng. Nay:

- `rules-to-tests` có `rules.json` ở gốc kho khai **bốn luật về chính nó** (hook không được
  thoát khác 0 · hook không gọi mạng · con trỏ luật phải ngắn · mọi script phải có `--exit-zero`),
  và CI chạy `node scripts/rule-lint.mjs` lên repo mỗi lần đẩy. Kiểm ngược: cho hook thoát 2 →
  luật `HOOK-01` đỏ, chỉ đúng dòng.
- CI của cả ba repo nay **chạy hook thật** - ở kho của chính nó và trên thư mục ví dụ.
- CI của `rules-to-tests` sinh một bài kiểm rồi **chạy nó** và đòi nó ĐỎ, thay vì chỉ
  `node --check`. `CONTRIBUTING` cấm lấy "biên dịch được" làm bằng chứng; nay CI không phạm
  luật đó nữa.

---

## Cách chạy lại vòng đánh giá

1. Chép repo sang một thư mục tạm.
2. Giao cho một agent **mới** đúng ba thứ: đường dẫn thư mục, "đọc SKILL.md và làm theo", và nhiệm
   vụ trong `examples/`. Cấm nó đọc ra ngoài thư mục đó.
3. Hỏi đúng bốn câu: làm xong mà không phải hỏi ai không · dán nguyên văn kết quả chạy · chỗ nào
   trong gói dẫn đi sai · ba điều sẽ sửa.
4. Thêm một agent đóng vai **người duyệt** cho thư mục plugin của cộng đồng: cho nó chạy `node`,
   và bảo nó **thử phá** từng lời hứa (sửa frontmatter, sửa hook) rồi xem bài kiểm có đỏ không.

**Bài học lớn nhất của vòng v0.2:** mọi lỗi nặng nhất đều là *công cụ báo thành công trên thứ đang
hỏng*, và chúng sống sót được vì bài kiểm canh chúng được viết sao cho không bao giờ bắt được. Khi
viết một bài kiểm mới, hỏi thẳng: **"nếu tôi cố tình phá thứ này, bài kiểm có đỏ không?"** - rồi
phá thật mà xem.

---

## v0.3.0 - đi hết một vòng trên dự án mẫu

Ngày 2026-12-03. Một màn **chưa từng có trong repo** (đăng ký nghỉ phép), hai file: bản thiết kế
có mã hành vi nhúng, và một bản đã chuyển cố ý thiếu hành vi. Ba plugin nạp bằng `--plugin-dir`,
mỗi bước một phiên `claude -p` riêng.

| Bước | Chạy được | Ghi chú |
|---|---|---|
| 1. `scan` | có | sinh bảng 33 dòng |
| 2. điền cột "hành vi đúng phải là gì" | có | 33/33 dòng |
| 3. `review` | có | agent soát chỉ-đọc chạy; xuất `DIFF-leave-request.md` 4 mục; bảng thành 37 dòng (7 DONE · 20 MISSING · 7 BLOCKED · 3 TODO) |
| 4. `new` | có | `rules.json` + hồ sơ luật + workflow CI; kiểm ngược 3 lần, lần 3 thử 7 biến thể lách luật |
| 5. `memory` | có | dựng kho ghi nhớ + mục lục; script kiểm Đạt |

### Ba thứ chỉ lộ ra khi CHẠY THẬT

1. **Bộ sinh không khai hợp đồng, bộ đọc lại đòi nó.** Mọi bảng vừa sinh ra đã bị chính
   `check-parity` nhắc "thiếu khai hợp đồng" - công cụ tự mắng sản phẩm của mình. Đọc code không
   thấy, vì hai bên nằm ở hai file và mỗi bên tự nó đều đúng. **Đã sửa**, kèm hai bài kiểm hồi quy
   và một lần đột biến chứng minh chúng đỏ được.
2. **Gợi ý chéo không bao giờ hiện.** Bản đầu để nó là một lệnh Bash do mô hình tự gọi ở CUỐI
   skill, và lớp quyền chặn chạy script nằm ngoài thư mục làm việc - nên nó im lặng không chạy.
   **Đã đổi sang lệnh chèn ở đầu skill** (cách mà `scan` đang dùng và vẫn chạy được). Lần chạy sau
   đó gợi ý hiện đúng nguyên văn ở cuối bước 4.
3. **Chốt chống ghi đè bảng đã điền tay đã nổ thật.** Một lượt chạy lại `scan` vô tình trúng bảng
   đã điền 33/33 dòng; script dừng và đòi `--force`. Đây là ca thật, không phải ca dựng.

### Công cụ bắt được lỗi trong chính kết quả của mô hình

`check-parity` báo `M37` đánh `BLOCKED` nhưng không có mặt ở Danh sách lệch - tức là một chỗ bị
cắt mà không ai biết. Mô hình vừa tự tạo ra dòng đó ở bước 3.

### Đã kiểm riêng

- **Mỗi plugin cài một mình**: nạp riêng `rules-to-tests`, rồi riêng `ai-rules-setup` (chạy trọn
  một skill). Không lỗi, **không cảnh báo nào** về việc thiếu plugin khác.
- **Công tắc tắt gợi ý**: `PLUGIN_TRIO_HINTS` nhận `0` / `false` / `no` / `off`, chạy trên đúng
  lệnh mà skill chèn - im hoàn toàn, vẫn thoát 0.
- **Hợp đồng sai version**: bảng khai `parity-table v7` → công cụ **DỪNG**, in cả version đọc được
  lẫn version hỗ trợ được, không đọc tiếp. Khai đúng → im.

### Chưa làm được, nói thẳng

- **Pha 4 chưa chạy trong vòng thử.** Phiên `claude -p` không xin được quyền chạy `node` trên
  đường dẫn ngoài thư mục làm việc. Pha 4 là pha duy nhất bắt được lớp lỗi "trạng thái mồ côi"
  bằng cách nhìn thấy, nên vòng thử này thiếu đúng phần đặc trưng nhất.
- **CI thật chưa chạy** cho v0.3: máy không có `act` cũng không có `docker`, và nhánh v0.3 chưa
  đẩy. Đã chạy tay toàn bộ 13 bước của ba workflow trên Windows - xanh hết - và file workflow khác
  bản đã chạy xanh trên `main` đúng một chỗ (đặt `CLAUDE_PLUGIN_DATA` cho bước hook).
- **`claude plugin eval` vẫn chưa chạy lần nào.**
