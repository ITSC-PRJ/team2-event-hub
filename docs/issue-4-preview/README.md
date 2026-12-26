# EventFlow · Bản mẫu giao diện cho [Issue #4](https://github.com/ITSC-PRJ/team2-event-hub/issues/4)

> **Thanh dọc màu tím bên trái chỉ là giả định để minh họa cách điều hướng.** Mọi người có thể đổi màu, vị trí, cách nhóm mục hoặc thay hẳn bằng menu khác. Nhóm chưa chốt phần này.

## Cách mở

Mở [index.html](./index.html) trên GitHub, chọn **Download raw file** rồi mở tệp vừa tải bằng trình duyệt. Nếu đã có nhánh này trên máy, mở thẳng `docs/issue-4-preview/index.html`. Bản mẫu chạy ngoại tuyến, không cần cài thư viện hay cấu hình Supabase.

12 sự kiện và 196 công việc đều là dữ liệu mẫu. Trình duyệt giữ thay đổi riêng cho từng sự kiện trong phiên hiện tại. Tải lại trang sẽ đặt lại dữ liệu. Nút **Bản mẫu** ở góc trên bên phải có hướng dẫn ngắn.

## Các luồng nên thử

| Mở sự kiện | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| Workshop GitHub & PR Workflow | Mở dòng **Đăng bài mở đơn**, chọn **Xem để duyệt** ở dòng poster rồi duyệt bản nộp | Điều kiện chuyển từ 2/3 lên 3/3. Việc đăng bài vẫn chờ người phụ trách thực hiện. |
| CodeSprint 48H | Chọn **Đi đến mục** → **Chấm 8 đội thi** rồi mở **Chốt bảng xếp hạng** ở mục cha | Xem điểm đã duyệt và các đội còn chờ chấm. Chuyển giữa Thực hiện, Bảng & bộ lọc và Kanban để đối chiếu. |
| Tuyển thành viên ITSC Gen 8 | Mở **Vẽ sơ đồ vòng tuyển** → **Xem góp ý** rồi nộp bản sửa | Lịch sử giữ góp ý và phiên bản mới chờ duyệt. |
| Fintech in Web3 | Lọc **Cần rà soát**, bấm bút chì cạnh tên sự kiện rồi xem trước giờ mới | Xem việc và người bị ảnh hưởng. Bản mẫu không gửi email hoặc thông báo thật. |

Để thử trạng thái trống, tìm một tên sự kiện không tồn tại rồi chọn **Xóa bộ lọc**. Trên điện thoại, dùng **Đổi** để chuyển sự kiện và **Lọc & công cụ** để mở thêm thao tác.

## Khi ghép vào dự án

- **#4** tập trung vào thanh điều hướng, danh sách sự kiện và bảng ba ban Sự kiện, Truyền thông, Tech. Phần Next.js còn cần đọc dữ liệu thật từ Supabase và xử lý tải, trống, lỗi ở cả hai màn hình.
- **#5 và #6** cần vị trí gắn form tạo thẻ, chuông thông báo và thao tác đổi giờ. Các bước duyệt và tiến độ trong bản mẫu giúp nhóm đối chiếu với #7 và #8.
- Cây mục con, giao Lead theo nhánh, bộ lọc lưu trong phiên và cập nhật hàng loạt là đề xuất để thảo luận. Bản mẫu không thay đổi API, schema hay quyền truy cập.
- Đối chiếu [thiết kế của nhóm](../design.md) khi triển khai. Ví dụ Workshop trong bản mẫu đánh dấu cả caption và poster có dùng giờ. Kịch bản thử thông báo của nhóm trong tài liệu áp dụng cho MC và Đón khách. Khi tích hợp, xác định việc bị ảnh hưởng theo `used_fields` của dữ liệu thật.

## Xem nhanh

![Danh sách sự kiện](events.png)

![Mastersheet chia theo ban](mastersheet.png)

<details>
<summary>Giao diện trên điện thoại ở chiều rộng 375 px</summary>

![Các dòng công việc và checklist trên điện thoại](mobile.png)

</details>
