# Báo lỗ hổng bảo mật

## Báo ở đâu

Dùng **GitHub Security Advisory**, đừng mở issue công khai:

https://github.com/datonefeed/rules-to-tests/security/advisories/new

Nếu không mở được trang đó, mở một issue chỉ ghi *"cần kênh riêng để báo một vấn đề bảo mật"* -
đừng viết chi tiết vào issue.

## Gói này chạm vào những gì

Đọc trước khi cài, để biết bạn đang cho phép chuyện gì:

| Phần | Quyền nó có |
|---|---|
| `scripts/` | Node thuần, **không phụ thuộc ngoài**. Đọc file bạn trỏ tới; ghi file chỉ khi bạn truyền `--out`. `rule-history.mjs` gọi lệnh `git` để đọc lịch sử, không ghi, không gọi mạng. |
| `hooks/` | **Chạy cuối mỗi lượt và sau mỗi lần Claude ghi file, bằng quyền của bạn, trên sự kiện bạn không gọi.** Chỉ ĐỌC thư mục làm việc. Mỗi hook ghi đúng một file nhỏ **ngoài** dự án (thư mục dữ liệu của plugin; không có thì thư mục tạm của hệ thống). Hook sau khi ghi file đưa nội dung `rules.json` (mã, lý do, câu báo) vào ngữ cảnh của Claude. Không gọi mạng. Luôn thoát 0 - không bao giờ chặn. |
| `agents/` | Vai soát khai `tools: Read, Grep, Glob` - không `Write`, `Edit`, `Bash`, `Task`. |
| `plugin.json` | `network.hosts: []` - gói không khai một host nào. |

Ba điều trên **có bài kiểm canh**, không phải chỉ là lời hứa: xem
`tests/lib/skill-suite.mjs`, mục *"hook CHẠY THẬT với đầu vào xấu"* và *"agent soát chỉ có đúng
ba công cụ chỉ-đọc"*.

## Điều đáng lo nhất, nói trước

Hook của **bất kỳ** plugin Claude Code nào cũng chạy bằng quyền của bạn. Đừng tin lời hứa trong
README của ai - kể cả README này. Mở `hooks/` ra đọc; hai file, mỗi file khoảng 100 dòng.

`claude plugin eval` cũng nạp plugin và chạy hook trên máy bạn. CLI hỏi xác nhận trước lần đầu;
đừng gõ `--trust-plugin` cho một gói bạn chưa đọc.

## Phạm vi

Nhận: lỗ hổng trong mã của repo này (script, hook, agent, mẫu sinh mã).
Không nhận: lỗ hổng của Claude Code, Node.js, hay GitHub Actions - báo thẳng cho họ.

## Thời gian trả lời

Dự án được duy trì theo khả năng. Cố gắng trả lời trong **7 ngày**. Không có SLA.
