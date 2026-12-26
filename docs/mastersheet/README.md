# EventFlow · Mastersheet cho issue #4

Chạy `npm ci` và `npm run dev` bằng Node 22. Mở các đường dẫn dưới đây trên máy đang chạy ứng dụng.

| Đường dẫn | Dữ liệu và cách thử |
| --- | --- |
| `/` | Danh sách từ Supabase. Cấu hình URL và anon key theo README của repo trong `.env.local`. Bấm một sự kiện để mở `/events/[id]`. |
| `/demo` | 12 sự kiện mẫu, 196 việc. Dùng được khi chưa cấu hình Supabase. |
| `/demo?event=workshop` | Mở cây Truyền thông → Trước sự kiện → Ấn phẩm mở đơn. Kiểm tra đầu vào, bản nộp và việc cần rà soát. |
| `/demo?event=workshop&view=grid` | Lọc ngay tại tiêu đề cột, chuyển dạng bảng và danh sách, chọn nhiều việc hoặc xuất CSV. |
| `/demo?event=workshop&view=kanban` | Các cột Chưa làm, Đang làm, Chờ duyệt và Đã xong lần lượt có nền tím, xanh dương, vàng và xanh mint. |

**Thanh dọc màu tím là phương án giao diện tạm để thử điều hướng.** Nhóm có thể đổi màu, bố cục hoặc thay thanh này khi chốt giao diện chung.

## Phạm vi và cách tích hợp

- `src/lib/events.ts` đọc sự kiện, thành viên và việc từ Supabase ở phía server. Hai nguồn thật và mẫu dùng chung `EventList` và `EventBoard`. Trang thật báo lỗi nếu thiếu cấu hình hoặc truy vấn thất bại, không tự chuyển sang dữ liệu mẫu.
- `src/lib/event-view.ts` tính tiến độ. Chỉ việc đã duyệt và không còn cờ rà soát mới tính là xong. `src/lib/mastersheet.ts` suy ra giai đoạn ban đầu từ ngày hết hạn theo giờ Việt Nam so với ngày sự kiện. Việc có caption hoặc poster được nhóm vào mục ấn phẩm. Các nhóm này chưa được lưu trong schema.
- `use-sheet.ts` quản lý bộ lọc, lựa chọn và bản nháp. Bộ lọc đã đặt tên được lưu theo sự kiện trong trình duyệt, trừ từ khóa tìm kiếm. Thay đổi công việc, đổi giờ, giao Lead, chọn góc nhìn và duyệt chỉ mô phỏng trên trang. Tải lại để trở về dữ liệu gốc. Không ghi Supabase, đổi quyền truy cập hoặc gửi email.
- `EventBoard` có các prop `createTask`, `notificationBell` và `editEvent`. Đông có thể gắn form tạo thẻ ở #5. Đức có thể gắn chuông thông báo ở #6 qua `Navbar`. Mặc định các nút dùng luồng thử tại máy.

## Các bước kiểm tra

1. Mở trang thật. So sánh số việc hoàn tất ở trang chủ và bảng ba ban. Mở sự kiện trống và đường dẫn `/events/invalid` để xem thông báo.
2. Trong Workshop mẫu, lọc cột Trạng thái theo Chờ duyệt. Cây giữ các mục cha và hiện một việc. Lưu bộ lọc, xóa lọc rồi chọn lại bộ lọc vừa lưu.
3. Chọn hai việc, đổi người phụ trách, xem trước và xác nhận. Bật cột yêu cầu và kiểm tra cột cảnh báo vẫn nằm trong khung.
4. Trong Thực hiện, duyệt bản nộp đang chờ và xem lại việc phụ thuộc. Thử đổi giờ, xem danh sách bị ảnh hưởng và xác nhận để lọc các việc cần rà soát.
5. Thu màn hình về 375 px, mở bộ lọc và xem công việc. Trên trang thật, tạo thử một thẻ rồi bỏ bản nháp để kiểm tra dữ liệu gốc.
6. Cuộn trong danh sách bằng chuột hoặc đặt tiêu điểm vào khung và nhấn Page Down. Kiểm tra ô tìm kiếm, bộ lọc và tiêu đề ban khi cuộn. Chọn **Đi đến mục** để chuyển nhóm.
7. Mở `/demo?event=sprint` để thử **Mở rộng** và **Thu ngắn** với mục có nhiều việc. Thanh cuộn dọc chỉ xuất hiện khi nội dung dài hơn khung.

Chạy thêm `node --experimental-strip-types --test tests/event-view.mjs` trên Node 22.6+ để kiểm tra tiến độ, tìm kiếm, múi giờ, nhóm việc và vòng phụ thuộc.

## Ảnh từ dữ liệu mẫu

![Thực hiện](./workshop.png)

![Bảng và bộ lọc](./grid.png)

![Kanban](./kanban.png)

![Bảng trên màn hình 375 px](./mobile.png)
