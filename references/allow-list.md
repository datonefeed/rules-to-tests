# Danh sách ngoại lệ - chỗ luật chết nếu làm sai

Luật nào sống đủ lâu cũng gặp một chỗ chính đáng phải phá lệ. Cách xử lý chỗ đó quyết định luật còn
là luật hay chỉ còn là một dòng chữ.

## Hai cách, một đúng một sai

**Sai:** nới mẫu dò cho chỗ đó lọt qua.

Kết quả: luật vẫn "xanh", nhưng nó đã lỏng ra cho **mọi** file, kể cả những file sẽ viết trong tương
lai. Không ai biết luật đã yếu đi, vì không có gì ghi lại.

**Đúng:** giữ nguyên mẫu dò, thêm đúng file đó vào danh sách ngoại lệ, kèm lý do và ngày.

```js
const ALLOW = {
  'src/legacy/importer.js': 'script nhập liệu một lần, gỡ sau đợt chuyển dữ liệu - 2026-03-18',
}
```

Luật vẫn chặt với mọi chỗ khác. Ngoại lệ đếm được, đọc được, và rà lại được.

## Vì sao ngày là bắt buộc

Ngoại lệ không có ngày thì không ai rà lại bao giờ. Sau sáu tháng không còn ai nhớ nó để đó làm gì,
và nó thành vĩnh viễn - lúc đó luật chỉ còn đúng với phần code không ai động tới.

Cả hai công cụ trong skill này **đỏ khi ngoại lệ thiếu ngày**. Đây là lựa chọn có chủ đích, không
phải khó tính: nó biến "sẽ dọn sau" thành một việc có thời điểm.

## Lý do viết thế nào

| Lý do dùng được | Lý do vô dụng |
|---|---|
| `mã cũ của mô-đun nhập liệu, gỡ cùng đợt bỏ nhánh cũ - v0.2.0` | `tạm thời` |
| `thư viện bên ngoài, không sửa được, đã mở phiếu yêu cầu - 2026-05-07` | `không sửa được` |
| `thư viện bên thứ ba, chờ bản vá của họ - 2026-02-24` | `ok` |

Lý do tốt trả lời được: **bỏ ngoại lệ này khi nào?**

## Rà lại định kỳ

Mỗi vài tháng, in danh sách ngoại lệ ra và hỏi từng dòng:

- Việc kia xong chưa? Xong rồi thì gỡ ngoại lệ, chạy lại xem còn đỏ không.
- Ngoại lệ này quá sáu tháng chưa? Quá thì hoặc có kế hoạch gỡ, hoặc thừa nhận luật có vùng không áp
  và viết điều đó vào luật.

Danh sách ngoại lệ dài ra đều đặn là dấu hiệu luật đang sai, không phải dấu hiệu đội ngũ cẩu thả.
Lúc đó xem lại: luật có quá rộng không, hay phạm vi quét có đang trùm lên phần không nên áp.

## Ngoại lệ cho cả một thư mục

Dùng `exclude` (phạm vi quét), không dùng `allow` (ngoại lệ từng file):

```json
"files": ["src/**/*.js"],
"exclude": ["src/legacy/**", "**/*.test.js"]
```

Khác biệt về ý nghĩa: `exclude` nói "luật này **không áp** cho vùng đó"; `allow` nói "luật có áp,
nhưng file này đang vi phạm có lý do". Đừng dùng lẫn - lẫn một lần là mất dấu vết của những chỗ
đang nợ.

Ca hay gặp nhất, để khỏi phải nghĩ: **mô-đun được phép làm việc mà luật cấm người khác làm** (nơi
duy nhất được ghi vào sổ cái) thuộc `exclude`, không thuộc `allow`. Nó không nợ gì cả - luật vốn
không áp cho nó, và nó sẽ không bao giờ "được sửa".
