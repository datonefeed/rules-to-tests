# 0001 - Khôi phục `docs/interop.md` và canh việc đồng bộ file dùng chung

- **Ngày:** 2026-12-03
- **Trạng thái:** đã quyết, đã làm (v0.3.0)
- **Phạm vi:** cả ba repo của bộ - file này giống hệt nhau ở cả ba và được canh bằng mã băm như các
  file dùng chung khác.

## Bối cảnh

Ba repo giữ chung một số file (danh sách ở `AGENTS.md`, mục "Một chỗ chưa canh được"). Một lần đồng
bộ trong lúc làm v0.3.0 dùng `String.replace` với nội dung file làm chuỗi thay thế. Nội dung đó có
chuỗi `` `$` `` - và trong chuỗi thay thế, `` $` `` nghĩa là "toàn bộ phần đứng trước chỗ khớp".
Kết quả, ở cả ba bản `docs/interop.md`:

- 7909 ký tự đầu file bị chèn vào giữa bảng khoá của `rules.json v1`: file từ 262 dòng thành 448
  dòng, ba mục ("Nguyên tắc chung", "1. parity-table", "2. rules.json") hiện hai lần;
- dòng bảng "khoá bắt đầu bằng `$` là ghi chú, công cụ bỏ qua" biến mất, trong khi `rule-lint` vẫn
  nhận khoá đó;
- cả ba bộ kiểm vẫn xanh, vì mã băm của file dùng chung được khai lại theo đúng bản hỏng.

Phép canh mã băm bắt được "sửa mà quên khai lại", không bắt được "khai lại một bản đã hỏng".

## Phương án

| | Phương án | Bắt được V2? | Báo nhầm trên 157 file `.md` |
|---|---|---|---|
| A | Một tiêu đề cấp 1 mỗi file | **không** - bản hỏng vẫn chỉ có một dòng bắt đầu bằng `# ` | - |
| B | Khối 8 dòng không lặp | có | có (bảng, danh sách giống nhau là chuyện thường) |
| C | 120 ký tự đầu / cuối file không xuất hiện lần thứ hai | có (đúng dấu vết của `` $` `` / `$'`) | 0 |
| D | Mọi dòng bảng ngoài khối code đủ ô như hàng tiêu đề, đóng bằng `\|` | có (dòng 183 gãy) | 0 |
| E | Mọi khoá `rule-lint` nhận phải có dòng trong bảng hợp đồng | có (mất dòng `$`) | - (chỉ một file) |
| F | Luật viết: đồng bộ bằng chép nguyên file | phòng từ gốc | - |

## Quyết định

1. **Khôi phục bằng máy, không gõ lại:** cắt đúng đoạn chèn (đã kiểm đoạn đó trùng khít 7909 ký tự
   đầu file), đặt lại `` `$` ``. Bốn lần khôi phục độc lập cho cùng một mã băm. So với bản trước lần
   hỏng: thêm đúng phần lần sửa đó định thêm, không mất gì.
2. **C + D** thành hàm `markdownIntegrity` trong `tests/lib/skill-suite.mjs` (dùng chung), chạy trên
   mọi `.md` của repo.
3. **E** thành bài kiểm trong `rules-to-tests/tests/rule-lint.test.mjs` (chỉ repo đó có `rule-lint`).
4. **F** thành luật trong `AGENTS.md` của cả ba repo.
5. Bỏ A (không bắt được chính lỗi này) và B (báo nhầm).

## Lý do, theo thứ tự tiêu chí

1. **Không xanh giả, không mất dữ liệu:** V2 là một tài liệu hợp đồng nói sai mà mọi bài kiểm vẫn
   xanh - đúng lớp lỗi bộ này sinh ra để chặn. C, D, E đều đỏ trên bản hỏng thật.
2. **Có số đo:** C và D chạy trên 157 file `.md` đang theo dõi của ba repo: chỉ ba bản `interop.md`
   hỏng bị báo. Mỗi phép đo có kiểm ngược (tắt từng phép, bài mẫu thử đỏ).
3. **Giá trị / công sức:** C + D khoảng 40 dòng; E khoảng 20 dòng.
4. **Đơn giản hơn thắng:** bỏ B dù nó cũng bắt được, vì nó báo nhầm.
5. **Rút lại được:** gỡ hai bài kiểm là xong, không đổi hợp đồng file nào.

## Bất đồng còn lại

Không có. Bốn vai đồng thuận cả cách khôi phục lẫn tập phép canh sau vòng 2.

## Cách kiểm quyết định này

- `node --test "tests/*.test.mjs"` ở mỗi repo: bài "mọi tài liệu .md: không lặp đầu / đuôi file,
  bảng đủ ô" và "markdownIntegrity bắt đúng dấu vết…" phải xanh.
- Đặt lại bản hỏng (`git show <commit trước bản sửa>:docs/interop.md`) vào `docs/` rồi chạy lại: hai
  bài trên và bài nội dung của `rules-to-tests` phải đỏ.

## Cách ra quyết định

Một hội đồng soát gồm bốn vai độc lập (kỹ sư phát hành, QA đối kháng, người bảo trì mã nguồn mở,
người phản biện), mỗi vai là một agent riêng không biết quá trình trước đó, làm việc qua ba vòng:
độc lập, phản biện chéo, thí nghiệm. Người chủ trì không bỏ phiếu, quyết theo năm tiêu chí trên.
Các agent chạy nền (công cụ giao việc của Claude Code chạy agent con ở nền); không vai nào cần quyền
được cấp sẵn của một skill - chỉ đọc file và chạy thí nghiệm trong thư mục tạm - nên điều đó không
đổi kết quả.
