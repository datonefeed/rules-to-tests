# Nhiệm vụ - biến hai luật thành bài kiểm chạy được

Dùng skill `rules-to-tests`. Hai luật mô tả ở `RULES.md`.

> **Làm trên một BẢN SAO.** Chép thư mục này ra chỗ khác rồi làm, đừng sửa tại chỗ: có một bài kiểm
> của gói canh rằng ví dụ còn nguyên vi phạm cài sẵn (nếu không thì người sau không còn bài để làm).
> Sửa tại chỗ thì `node --test "tests/*.test.mjs"` của gói sẽ đỏ.

## Yêu cầu

1. Đọc `RULES.md`, xác định mỗi luật kiểm được bằng cách nào.
2. Biến **cả hai** luật thành thứ chạy được, theo một trong hai cách skill mô tả:
   - khai vào `rules.json` và chạy `rule-lint.mjs`, hoặc
   - sinh bài kiểm bằng `new-rule-test.mjs` và chạy bằng `node --test`.
   Nói rõ bạn chọn cách nào và vì sao.
3. Chạy thử: cả hai luật phải **ĐỎ**, vì trong `src/` đang có vi phạm thật.
4. Chỉ ra chính xác file và dòng vi phạm của từng luật.
5. **Kiểm ngược**: sửa vi phạm cho đúng, chạy lại, cả hai phải xanh. Rồi cố ý làm sai lại một chỗ
   và chứng minh bài kiểm đỏ trở lại.

## Đạt khi

- Hai luật chạy được bằng một lệnh, không cần cơ sở dữ liệu, không cài thêm gì.
- Lúc còn vi phạm thì đỏ; sửa xong thì xanh; làm sai lại thì đỏ lại.
- Câu báo lỗi nói được **vì sao luật tồn tại**, không chỉ nói "khớp mẫu bị cấm".
- Không nới luật để cho qua. Nếu bạn cho rằng một chỗ là ngoại lệ chính đáng, khai nó vào danh sách
  ngoại lệ **kèm lý do và ngày**.
