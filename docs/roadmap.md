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
| 2 | **Pha 4 tự động bằng trình duyệt không giao diện** | Pha 4 tồn tại để **người nhìn thấy** cái mà bảng đã bỏ sót. Tự động hoá nó là biến nó thành một bài kiểm nữa - và bài kiểm chỉ bắt được thứ người viết đã nghĩ tới, đúng cái mà pha này sinh ra để chống | Khi đã có một bộ kịch bản ổn định chạy tay nhiều lần, tức là đã biết chính xác cần nhìn gì |
| 3 | **Nối sâu với công cụ thiết kế qua MCP** | Máy chủ MCP của công cụ thiết kế trả về cây node, không trả về **nghiệp vụ**. Phần đắt nhất của gói là cột "hành vi đúng phải là gì", và cây node không nói được điều đó | Khi nguồn thiết kế bắt đầu kèm mã hành vi đọc được qua MCP, chứ không chỉ hình |
| 4 | **Sinh hợp đồng API từ bản thiết kế** | Thiết kế nói màn cần **gì**, không nói máy chủ trả về **thế nào**. Sinh ra một hợp đồng từ nguồn không chứa thông tin đó là bịa, và bịa một cách thuyết phục | Khi nguồn thiết kế khai sẵn hình dạng dữ liệu, không phải chỉ khai chỗ hiển thị |
| 5 | **Thử phá có chủ đích (chaos)** trên bản dựng | Phải có môi trường chạy thật và dữ liệu thật mới làm được. Gói này cố tình không đụng tới hai thứ đó | Khi dự án đã có môi trường thử dùng được và một bộ dữ liệu bẩn thật |
| 6 | **Một máy chủ MCP riêng cho bộ ba** | MCP là giao thức cho thứ chạy liên tục và giữ trạng thái. Ba công cụ ở đây là **script chạy rồi thoát**, đọc và ghi file. Gói MCP lên trên chỉ thêm một tầng phải nuôi | Khi có thứ cần giữ trạng thái giữa các lượt gọi - ví dụ một kho bảng đối chiếu dùng chung |
| 7 | **Cảnh báo chạm chéo màn** (sửa màn A làm hỏng màn B) | Việc này cần hiểu quan hệ dữ liệu giữa các màn, tức cần đọc cả máy chủ. Mẫu chuỗi không làm được, và đoán sai ở đây sinh ra cảnh báo giả - thứ bị tắt ngay trong tuần đầu. Trước mắt: tài liệu của gói chuyển thiết kế nói rõ người cần tự hỏi gì | Khi có một bản mô tả quan hệ giữa các màn đọc được bằng máy |
| 8 | **Gộp ba repo vào một kho đa gói** | Đây là cách DUY NHẤT canh được việc "sửa file dùng chung ở một repo rồi quên chép sang hai repo kia" - xem mục cuối `AGENTS.md`. Hoãn vì mỗi plugin phải cài được riêng, và một kho đa gói kéo theo hạ tầng phát hành mà ba gói không phụ thuộc nhau chưa cần | Khi số file chép tay vượt quá mức chép tay còn an toàn, hoặc khi đã có một lần lệch thật lọt qua |
| 9 | **Gói bằng chứng lúc chạy** (ảnh chụp, nhật ký, số đo gắn vào từng dòng bảng) | Nghe hay, nhưng nó biến bảng đối chiếu thành một thứ phải nuôi hạ tầng mới đọc được. Bảng hiện tại là một file Markdown đọc bằng mắt, mở bằng mọi thứ | Khi bảng bắt đầu được dùng làm hồ sơ bàn giao chính thức giữa hai tổ chức |
| 10 | **Bắt nhãn khai hợp đồng gần đúng** (`| Hợp đồng (bản) | … |`) | Nhãn phải khớp tuyệt đối, nên một nhãn gần đúng rơi vào nhánh "thiếu khai -> coi là v1 -> chạy tiếp" - tức đọc bảng v9 bằng luật v1, đúng lớp sai mà `docs/interop.md` sinh ra để chặn. Nhận lỏng hơn thì đổi lấy một lớp sai khác: nhận nhầm một dòng không phải dòng khai. v0.3.0 chọn chặt và ghi lại giới hạn, thay vì vá nửa vời | Khi có người thật khai nhầm nhãn, hoặc khi hợp đồng lên v2 và việc đọc sai version bắt đầu có hậu quả thật |

---

## Đã làm ở v0.3.0, ghi lại để khỏi hỏi lại

| Thứ | Trạng thái |
|---|---|
| Hợp đồng file có version giữa ba plugin | xong - `docs/interop.md` |
| Gợi ý chéo giữa ba plugin, **một dòng, tắt được** | xong - không plugin nào tự gọi plugin khác |
| Repo marketplace chung | xong - `claude-plugins`, trỏ tới ba repo riêng |
| Mã truy vết `@parity: BEH-xx` | xong - tuỳ chọn, `check-parity.mjs --trace` |
| README tiếng Anh + bản tiếng Việt | xong |
| Nguồn thiết kế qua MCP | **chưa mở được** - xem mục "Nguồn thiết kế" ở README |

---

## Cách đề nghị thêm một mục vào danh sách này

Mở một issue, và trả lời đúng hai câu:

1. **Thiếu nó thì hỏng chuyện gì?** Kể một lần nó đã hỏng thật, không kể một tình huống giả định.
2. **Bài kiểm nào sẽ đỏ khi nó hỏng?** Không trả lời được thì nó sẽ thành một tính năng không ai
   biết là đã chết.

Câu thứ hai loại được phần lớn ý tưởng nghe hay, và đó là chủ đích.
