# Kiểm định kỳ - luật về thứ đổi khi bạn không làm gì

Luật kiến trúc canh **mã nguồn của bạn**. Có một lớp luật khác canh **thế giới bên ngoài**: bản vá
bảo mật, phiên bản hết hỗ trợ, chứng chỉ hết hạn, hạn ngạch sắp cạn.

Đặc điểm chung: chúng hỏng **khi bạn không làm gì cả**. Vì vậy mọi lượt kiểm gắn với việc gửi thay
đổi đều không bắt được - không gửi gì thì không kiểm gì.

## Cái bẫy của "đã kiểm lúc triển khai"

Rất nhiều đội có kiểm bản vá - nhưng kiểm **lúc triển khai**. Nghe thì đủ, cho tới tuần đầu tiên
không ai triển khai gì: bản vá ra, phiên bản đang chạy thiếu nó, và không có lượt kiểm nào chạy để
biết điều đó.

Lớp kiểm gắn với việc gửi thay đổi không bắt được loại hỏng này, vì **không gửi gì thì không kiểm
gì** - trong khi thứ đang hỏng lại không cần ai gửi gì cả.

Cách chữa là một việc chạy **theo lịch**, không theo thay đổi: sáng đầu tuần, so phiên bản đang
chạy với nguồn chính chủ, đỏ khi thiếu bản vá bảo mật.

## Nguyên tắc

**1. So với nguồn chính chủ, đừng qua trung gian.**
Trang phát hành của chính sản phẩm, thẻ chính thức trên kho ảnh nền. Công cụ quét trung gian thêm độ
trễ và thêm một thứ nữa có thể sai.

**2. Phiên bản đang chạy phải lấy từ nguồn xác định.**
Thẻ của lần triển khai thành công gần nhất, hoặc một file ghi phiên bản trong kho mã. Đừng đoán theo
nhánh - nhánh và thứ đang chạy lệch nhau là chuyện thường.

**3. Phân biệt rõ ĐỎ và VÀNG.**

| Mức | Khi nào |
|---|---|
| **ĐỎ** (thoát khác 0, có thư báo) | thiếu bản vá bảo mật · phiên bản hết hỗ trợ trong vòng một tháng |
| **VÀNG** (chỉ ghi ra) | có bản dựng lại mới hơn của cùng phiên bản · hết hỗ trợ trong vòng bốn tháng |

Để mọi thứ đều đỏ thì sau ba tuần không ai mở thư ra nữa.

**4. Nói rõ cách xử lý ngay trong thông báo.**
"Triển khai lại - quy trình dựng sẽ lấy nền mới nhất" hữu ích hơn một danh sách mã lỗ hổng.

**5. Ghi cả giới hạn của chính nó.**
Ví dụ: nếu đang chạy một bản cũ do lùi phiên bản thủ công, việc kiểm này vẫn so với bản mới nhất và
sẽ báo sai. Biết trước thì không hoảng.

## Những thứ khác đáng kiểm định kỳ

| Kiểm gì | Vì sao |
|---|---|
| Chứng chỉ sắp hết hạn | hết hạn vào cuối tuần là mất dịch vụ, không ai kịp xử lý |
| Dung lượng đĩa, dung lượng sao lưu | đầy thì hỏng âm thầm |
| **Bản sao lưu phục hồi được** | sao lưu chạy đều mà không ai thử phục hồi là sao lưu chưa chắc có |
| Hạn ngạch của dịch vụ dùng chung | cạn giữa tháng thì mọi thứ dừng |
| Phụ thuộc quá cũ | dùng cơ chế cảnh báo sẵn có của nền tảng, đừng làm lại |

Mục "bản sao lưu phục hồi được" là mục hay bị bỏ nhất và đắt nhất khi cần tới.

## Mẫu

[templates/weekly-patch-check.template.yml](../templates/weekly-patch-check.template.yml) - chạy
hằng tuần, có chỗ cho ba bước: lấy phiên bản đang chạy, so với nguồn chính chủ, tóm tắt.

## Một cảnh báo

Việc chạy định kỳ mà đỏ liên tục vài tuần sẽ bị tắt thông báo, rồi bị quên. Nếu nó đỏ mà bạn chưa
định xử lý, hãy **hạ xuống mức vàng kèm ngày sẽ xem lại**, đừng để đỏ mãi. Một cái chuông kêu suốt
ngày là một cái chuông đã hỏng.
