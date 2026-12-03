## Thay đổi gì

<Một câu.>

## Vì sao

<Chỗ nó đã hỏng thật, nếu có. Luật của repo: mỗi luật kèm **vì sao**.>

## Bài kiểm

- [ ] `node --test "tests/*.test.mjs"` xanh
- [ ] `claude plugin validate . --profile directory` đạt
- [ ] `node tests/lib/feature-usage.mjs` khớp (nếu có đụng frontmatter / hook / agent)

**Thêm hành vi thì thêm bài kiểm** - và bài kiểm phải **thất bại được**:

- [ ] Tôi đã tạm làm sai chỗ nó canh và xem nó **đỏ** thật.
- Dán kết quả lần đỏ đó:

```
```

## Nếu có đụng `tests/lib/`

Hai file trong đó giống hệt nhau ở cả ba repo của bộ.

- [ ] Đã khai lại `suiteSha` trong `tests/skill-meta.test.mjs`
- [ ] Đã chép sang hai repo kia (xem mục cuối `AGENTS.md`)

## Nếu có đụng `hooks/`

Hook chạy trên máy người dùng, mỗi lượt, bằng quyền của họ.

- [ ] Hook vẫn **luôn thoát 0**, kể cả nhánh lỗi
- [ ] Hook vẫn **không ghi gì vào dự án của người dùng**, không gọi mạng
- [ ] Đã thêm một tình huống đầu vào XẤU vào `hookFixtures` của `tests/skill-meta.test.mjs`

## Nếu có đụng tài liệu

- [ ] Ví dụ tự đứng được: người đọc không cần biết gì ngoài chính ví dụ
- [ ] Lệnh trong `skills/` và `hooks/` đi qua `${CLAUDE_PLUGIN_ROOT}`; lệnh trong khối CI mẫu thì
      không, và chỗ đó nói rõ script phải nằm trong kho mã của người dùng
