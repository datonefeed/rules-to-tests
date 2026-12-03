# 0002 - `forbid` không gỡ chú thích; `require` gỡ thừa

- **Ngày:** 2026-12-03
- **Trạng thái:** đã quyết, đã làm (v0.3.0)
- **Thay cho:** cách gỡ chú thích "biết chuỗi" thêm ở v0.3.0 (lượt dùng thử 5), và hai regex của v0.2.0.
- **Bổ sung bởi:** [0003](0003-cu-phap-chu-thich-theo-duoi-file.md) - danh sách cú pháp chú thích của `require` ở
  đây chưa đủ; một người kiểm độc lập dựng được 12 đường xanh giả.

## Bối cảnh

`rule-lint` và bài kiểm do `new-rule-test` sinh ra gỡ chú thích trước khi dò, để một câu giải thích
nhắc tên thứ bị cấm không làm luật đỏ. Cả hai lần cài đặt đều sinh **xanh giả** - lỗi nặng theo định
nghĩa của bộ:

- v0.2.0: hai regex. Chuỗi `"image/*"` mở một "chú thích" kéo tới khối `/** … */` kế tiếp; vi phạm
  nằm giữa không ai dò. Một người dùng thử dựng lại được.
- Bản sửa ở v0.3.0: một bộ đọc tuần tự biết chuỗi, template, regex. QA đối kháng phá được bằng `/` sau
  `return` (bị đọc là phép chia), template lồng `${…}`, `//` trong Python, `http://` trong CSS / JSX.
  Chú thích của chính hàm đó còn khẳng định "đọc nhầm chỉ có thể làm bớt thứ bị gỡ - không bao giờ
  xanh giả", và điều đó sai.

Gỡ chú thích cho đúng cần một bộ phân tích cú pháp cho từng ngôn ngữ, mà luật của bộ không thêm phụ
thuộc.

## Phương án

Đo trên cùng một sân: 69 ca phá gộp từ bốn vai (54 ca `forbid` có vi phạm thật, 30 ca sạch chỉ có
chú thích; 30 ca `require` mà mẫu chỉ nằm trong chú thích), cộng 43 file `.js` / `.mjs` thật và 8 luật
thật của hai dự án.

| Phương án | `forbid` xanh giả | `forbid` đỏ oan | `require` xanh giả | Dòng code |
|---|---|---|---|---|
| Bản v0.3.0 (bộ đọc biết chuỗi) | 23/54 | 1/30 | 1/30 | 65 |
| Bộ đọc kỹ hơn + "không chắc thì không gỡ" | 11/54 | 5/30 | 5/30 | 78 |
| Chỉ gỡ chú thích đầu dòng + lưới đỏ | 3/54 | 11/30 | 1/30 | 59 |
| Thêm chốt cho chú thích nhiều dòng | 1/54 | 11/30 | 0/30 | 57 |
| Không gỡ, miễn theo dòng | 6/54 | 5/30 | 5/30 | 42 |
| Gỡ + liệt kê chỗ khớp bị che (chỉ NHẮC) | 23/54 theo mã thoát | 1/30 | 1/30 | ~68 |
| **`forbid` không gỡ + `require` gỡ thừa** | **0/54** | 30/30 | **0/30** | **1** |

Trên 8 luật thật, phương án cuối không làm đỏ thêm chỗ nào so với bản cũ.

## Quyết định

- **`forbid` dò toàn văn**, kể cả chú thích - ở `rule-lint`, ở bài kiểm sinh ra, ở mẫu viết tay, và ở
  phép canh hook trong bộ kiểm dùng chung của chính ba repo.
- **`require` dò bản đã gỡ chú thích theo hướng gỡ thừa**: `/* … */` và `<!-- … -->` kể cả khối chưa
  đóng (tới hết file), `// …` tới hết dòng kể cả khi nằm trong chuỗi, `# …` khi `#` đứng đầu dòng hoặc
  sau khoảng trắng. Gỡ thừa chỉ có thể làm luật bắt buộc đỏ oan. Hai dòng `<!--` và `#` thêm so với
  bản được đo, cùng hướng gỡ thừa, để `require` trên HTML / Python không xanh vì chú thích; bộ đo cho
  cùng số (0/54, 0/30) với chúng.
- `keepComments: true` nay chỉ tác động `require` (chữ trong chú thích được tính là "có").
- Hợp đồng vẫn là `rules.json v1`: không khoá nào đổi nghĩa theo hướng có thể xanh giả.

## Lý do, theo thứ tự tiêu chí

1. **Không xanh giả:** chỉ phương án này ra 0 ở cả hai kiểu luật, kể cả với ba ca phá dựng riêng để
   phá các bản còn lại. Mọi bản còn gỡ chú thích ở `forbid` đều còn đường lọt - bất kỳ bộ đọc theo dòng
   nào cũng phá được bằng một chuỗi JS hợp lệ.
2. **Có số đo:** bảng trên. Giá phải trả là 30/30 ca "tên bị cấm chỉ nằm trong chú thích" thành đỏ, và
   0 chỗ đỏ thêm trên 8 luật thật. Trong ba repo, đúng một câu chú thích phải viết lại (một hook chép
   nguyên văn lời gọi bị cấm vào chú thích).
3. **Giá trị / công sức:** một dòng thay cho 57-78 dòng.
4. **Đơn giản hơn thắng:** đơn giản nhất bảng.
5. **Rút lại được:** có. Người nâng từ v0.2.0 có thể thấy luật cấm đỏ ở một câu chú thích - đỏ oan,
   thấy được, sửa được; không có chiều nào làm luật đang đỏ thành xanh.

## Bất đồng còn lại

- Phương án dự phòng của người phản biện (thêm chốt cho chú thích nhiều dòng) còn đúng 1 ca xanh giả
  đã biết; không chọn vì tiêu chí 1 là bắt buộc.
- Ba vai còn lại đề xuất ba bản dò khác ở vòng 2; cả ba đều được đo ở vòng 3 và đều còn xanh giả. Không
  vai nào giữ phản đối sau khi thấy số đo.
- Chưa đo trên `.vue` / `.svelte` / `.html` (ghi ở `docs/known-issues.md`).

## Cách kiểm quyết định này

- `node --test tests/rule-lint.test.mjs tests/new-rule-test.test.mjs`: các bài "forbid: MỌI cách giấu
  code…", "require: mẫu CHỈ nằm trong chú thích…", "bài kiểm sinh ra: mẫu CẤM dò toàn văn…".
- Kiểm ngược đã làm: cho `forbid` dò bản đã gỡ, bỏ gỡ khối chưa đóng, bỏ gỡ `#`, bỏ gỡ `<!--`, cho
  `require` dò toàn văn, và hai biến thể tương ứng trong bài kiểm sinh ra - cả bảy đều làm bài kiểm đỏ.

## Cách ra quyết định

Hội đồng soát bốn vai, ba vòng (xem `0001`). Vòng 3 là một thí nghiệm, không phải tranh luận: người
phản biện - vai duy nhất không là tác giả của bản dẫn đầu ở vòng 2 - chạy mọi bản mẫu trên hợp mọi bộ
ca phá của bốn vai.
