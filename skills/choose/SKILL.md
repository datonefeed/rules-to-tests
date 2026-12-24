---
name: choose
description: Quyết định một luật có đáng biến thành bài kiểm tự động hay không, và nếu đáng thì thuộc kiểu nào trong bốn kiểu kiểm được (cấm một mẫu, bắt buộc một mẫu, hai nơi phải giống hệt, ngưỡng). Chặn cả hai hướng sai - đóng đinh một luật chưa ai vi phạm, và cố kiểm một luật phải hiểu ý định mới phán được.
when_to_use: Khi người dùng nói một luật lại bị phá, hỏi có nên viết test cho một quy ước, hỏi luật kiến trúc nên canh thế nào, hoặc đang cân nhắc thêm một phép kiểm vào CI. Cũng dùng khi người dùng định viết lại một luật vào tài liệu lần thứ ba.
effort: medium
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/read-doc.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-history.mjs" *)
---

# Luật này có đáng thành bài kiểm không

Thang đo, theo số lần bị phá:

| Lần | Làm gì |
|---|---|
| 1 | nhắc trong phiên |
| 2 | viết thành luật, **kèm vì sao** |
| **3** | **thành bài kiểm** - nếu máy kiểm được |

Luật không ai nhớ thì viết lần thứ tư cũng không ai nhớ, vì **không có gì đỏ khi vi phạm**. Một bài
kiểm đỏ ngay trên máy thì không cần ai nhớ.

### Đếm, đừng đoán

Luật có mẫu nhận dạng được và dự án là kho git thì đếm trên lịch sử trước khi trả lời, kể cả khi người
dùng đã nói con số:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/rule-history.mjs" --files "src/**/*.js" --exclude "src/ledger.js" --forbid "points_ledger"
```

Nó in từng commit đã phá luật. **Đọc các chỗ đó, loại chỗ khớp nhầm, rồi mới nói con số.** Ra 0 mà người
dùng nhớ là đã hỏng thì mẫu dò sai, không phải người dùng nhớ sai. Nó in NHẮC thì chuyển cả câu nhắc:
lịch sử bị cắt thì số lần thật có thể nhiều hơn.

---

## Bốn dấu hiệu ĐÁNG

- **Vi phạm không gây lỗi ngay** - bản dựng vẫn xanh, chỉ hỏng về sau hoặc hỏng chỗ khác.
- **Phải nhớ mới làm đúng** - không có gì trong code dẫn bạn đi đúng đường.
- **Hậu quả đắt hoặc khó sửa** - dữ liệu lệch, phải vá tay, phải lùi bản.
- **Có mẫu nhận dạng được trong mã nguồn** - một chuỗi, một tên hàm, một cấu trúc thư mục.

Đủ cả bốn là chắc chắn đáng. Thiếu dấu cuối thì xem mục dưới.

## Bốn dấu hiệu KHÔNG nên

- **Công cụ sẵn có đã bắt** - bộ lọc mã, trình kiểm kiểu, trình định dạng. Đừng làm bản thứ hai.
- **Cần hiểu ý định mới phán được đúng sai** - "đặt tên cho dễ hiểu", "đừng viết hàm quá phức tạp".
- **Chỉ đúng một lần** - việc chuyển dữ liệu, một đợt dọn code.
- **Bạn chưa chắc luật này đúng.** Đóng đinh sớm rồi đỏ oan vài lần là người ta bắt đầu nới, và một
  luật đã bị nới một lần thì lần sau nới dễ hơn.

---

## Bốn kiểu kiểm được, và chọn kiểu nào

| Kiểu | Khi nào | Khai thế nào |
|---|---|---|
| **cấm một mẫu** | "không chỗ nào được làm X, trừ một nơi" | `forbid` + `exclude` cho nơi được phép |
| **bắt buộc một mẫu** | "mọi file loại này phải có Y" | `require` |
| **hai nơi phải giống hệt** | "khung hạ tầng hai nhánh không được lệch" | `identical` |
| **ngưỡng** | "file con trỏ không được dài quá N dòng" | `maxLines` |

Chi tiết từng kiểu, và cách chọn **mức chặn** hay **mức cảnh báo**:
[choosing-rules.md](../../references/choosing-rules.md).

---

## Ba câu trả lời hợp lệ

**1. Đáng, kiểm được** → dựng ngay:

```
/rules-to-tests:new "<câu luật>"
```

**2. Đáng, nhưng máy không kiểm được** (phải hiểu ý định). Nói thẳng ra, đừng dựng một bài kiểm gần
đúng - một bài kiểm bắt nhầm còn tệ hơn không có, vì nó dạy người ta rằng công cụ hay sai. Thay vào
đó: viết luật kèm lý do, và thêm nó vào danh sách soát của người.

**3. Chưa đáng** (mới chốt, chưa ai vi phạm). Chờ lần vi phạm thứ ba thật. Ghi lại ngày chốt để biết
lúc nào thì tới lần thứ ba.

---

## Một kiểu hỏng cần biết trước khi dựng

**Bài kiểm xanh vì không còn quét được file nào.** Đổi cấu trúc thư mục làm phạm vi trượt hết, và
một luật quét 0 file thì không bao giờ đỏ - trông y hệt một luật đang bảo vệ bạn.

Cả hai công cụ của gói này đều coi phạm vi rỗng là **một vi phạm**, nhưng chuyện này đáng nhớ kể cả
khi bạn tự viết bài kiểm tay. Thêm: [limitations - khi nào đừng tin màu xanh](../../references/beyond-grep.md).

---

## Không dùng khi

- Bạn đang muốn viết một bài kiểm **chức năng** (tính đúng số, gọi đúng API). Đây là luật về **hình
  dạng của mã nguồn**, không phải về hành vi lúc chạy.
- Việc này đã có công cụ chuyên dụng làm tốt hơn.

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
