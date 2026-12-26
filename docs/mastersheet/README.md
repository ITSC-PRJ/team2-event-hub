# EventFlow · Mastersheet #4 và chi tiết thẻ #7

Chạy `npm ci` và `npm run dev` bằng Node 22. Mở các đường dẫn dưới đây trên máy đang chạy ứng dụng.

| Đường dẫn | Dữ liệu và cách thử |
| --- | --- |
| `/` | Danh sách từ Supabase. Cấu hình URL và anon key theo README của repo trong `.env.local`. Bấm một sự kiện để mở `/events/[id]`. |
| `/demo` | 12 sự kiện mẫu, 196 việc. Dùng được khi chưa cấu hình Supabase. |
| `/demo?event=workshop` | Mở cây Truyền thông → Trước sự kiện → Ấn phẩm mở đơn. Kiểm tra đầu vào, bản nộp và việc cần rà soát. |
| `/demo?event=workshop&view=grid` | Lọc ngay tại tiêu đề cột, chuyển dạng bảng và danh sách, chọn nhiều việc hoặc xuất CSV. |
| `/demo?event=workshop&view=kanban` | Các cột Chưa làm, Đang làm, Chờ duyệt và Đã xong lần lượt có nền tím, xanh dương, vàng và xanh mint. |
| `/demo?event=talk&task=talk_1` | Viết caption, chèn biến sự kiện, xem trước và thử một vòng duyệt từ đầu. |
| `/demo?event=talk&task=talk_2` | Nộp poster bằng đường dẫn HTTP hoặc HTTPS. |
| `/demo?event=talk&task=talk_1&pane=discussion` | Thử nhắc tên, liên kết việc, trả lời và chỉnh sửa bình luận. |
| `/demo?event=workshop&task=poster` | Thử vai trò Lead với poster đang chờ duyệt. |
| `/demo?event=workshop&task=post` | Mở việc đăng bài đang chờ thiết kế poster. |
| `/demo?event=sprint&task=sprint_3&pane=submit` | Xem bộ ấn phẩm đã duyệt, gồm caption, poster và ba thẻ nguồn. |
| `/demo?event=fintech&task=fintech_3` | Kiểm tra tình huống bản từng được duyệt cần rà soát sau khi đổi giờ. |

**Thanh dọc màu tím là phương án giao diện tạm để thử điều hướng.** Nhóm có thể đổi màu, bố cục hoặc thay thanh này khi chốt giao diện chung.

## Phạm vi và cách tích hợp

- `src/lib/events.ts` đọc sự kiện, thành viên và việc từ Supabase ở phía server. Hai nguồn thật và mẫu dùng chung `EventList` và `EventBoard`. Trang thật báo lỗi nếu thiếu cấu hình hoặc truy vấn thất bại, không tự chuyển sang dữ liệu mẫu.
- `src/lib/event-view.ts` tính tiến độ. Chỉ việc đã duyệt và không còn cờ rà soát mới tính là xong. `src/lib/mastersheet.ts` suy ra giai đoạn ban đầu từ ngày hết hạn theo giờ Việt Nam so với ngày sự kiện. Việc có caption hoặc poster được nhóm vào mục ấn phẩm. Các nhóm này chưa được lưu trong schema.
- `use-sheet.ts` quản lý bộ lọc, lựa chọn và bản nháp. Bộ lọc đã đặt tên được lưu theo sự kiện trong trình duyệt, trừ từ khóa tìm kiếm. Các chỉnh sửa trên bảng #4 vẫn là bản nháp cục bộ. Đổi góc nhìn trên bảng không cấp quyền duyệt.
- Trang mẫu lưu tiến độ thử nghiệm trong `sessionStorage` của tab. Tải lại trang để kiểm tra trạng thái hoặc dùng **Đặt lại mẫu** để thử từ đầu. Chỉ trang mẫu có bộ chọn **Thử vai trò**.
- Trang thật dùng tài khoản Supabase để xác định quyền trong giao diện chi tiết thẻ. Phần lưu #7 cần API #5 nhận `PATCH /api/tasks/[id]` theo `UpdateTaskPayload`, kiểm tra quyền ở server và trả về `{ data: Task }` hoặc `{ error }`. Khi có bản nháp trên bảng, xử lý bản nháp trước khi lưu. Việc xác nhận lại thông tin thật cần tích hợp #6.
- `EventBoard` có các prop `createTask`, `notificationBell` và `editEvent`. Đông có thể gắn form tạo thẻ ở #5. Đức có thể gắn chuông thông báo ở #6 qua `Navbar`. Mặc định các nút dùng luồng thử tại máy.

## Các bước kiểm tra

### Nộp và duyệt #7

1. Mở thẻ caption Tech Talk ở trên. Bấm **Chèn mẫu**, **Xem trước**, tải lại trang rồi chọn **Gửi duyệt**.
2. Chọn **Lead** rồi **Trả sửa**. Kiểm tra hệ thống yêu cầu góp ý, nhập góp ý và gửi lại.
3. Chọn **Người làm**, sửa nội dung và **Nộp lại**. Chuyển về **Lead**, kiểm tra phần so sánh hai phiên bản rồi chọn **Duyệt bản nộp**. Tải lại trang và mở **Lịch sử**.
4. Mở thẻ đăng bài Workshop và thử hoàn thành khi poster chưa được duyệt. Mở poster từ danh sách đầu vào, duyệt rồi quay lại thẻ đăng bài để kiểm tra **Đủ đầu vào**.
5. Mở lại poster đã duyệt trong cùng tab. Chọn **Người làm** → **Thông tin** → **Gửi bàn giao**. Chuyển sang **Người nhận** và chọn **Xác nhận đã nhận**.
6. Từ một việc đang làm, bấm **Báo vướng**, chọn loại, người hỗ trợ và mô tả vấn đề. Dùng vai trò **Người hỗ trợ** để trả lời rồi chuyển về **Người làm** để gỡ vướng.
7. Trong **Trao đổi**, thử nhắc `@Gia Hội` và chọn việc bằng `#`. Từ bảng, chọn góc nhìn Gia Hội rồi mở chuông để xem thông báo mẫu.
8. Khi #5 đã tích hợp, chạy lại luồng nộp và duyệt bằng hai tài khoản thật với dữ liệu kiểm thử. Kiểm tra trạng thái sau khi tải lại ở cả hai tài khoản và xác nhận API từ chối thao tác duyệt của người không có quyền.

**Ranh giới tích hợp**

- `task-composer.tsx` lưu nháp trong tab theo sự kiện, thẻ, thành viên và phiên bản. Biến được thay bằng giá trị hiện hành khi gửi. Bản đã gửi lưu nội dung tại thời điểm nộp. Lịch sử poster lưu đường dẫn, tệp tại đường dẫn có thể được chủ sở hữu chỉnh sửa.
- `task-handoff.ts` kiểm tra loại kết quả, quyền thao tác và điều kiện đăng bài. Với thẻ đăng bài liên kết, giao diện dùng đúng một caption và một poster từ các đầu vào. Mọi đầu vào phải xong và không cần rà soát. Việc hiển thị **Bài đăng sẵn sàng** không tự đánh dấu thẻ đăng bài hoàn thành.
- `demo-handoff.ts` bổ sung dữ liệu minh hoạ cho 12 sự kiện. Loại kết quả, vai trò thử, mẫu caption, bình luận, hỗ trợ chi tiết, bàn giao và chuông cá nhân dùng dữ liệu cục bộ. Dùng cùng một tab khi thử nhiều bước. Trang thật suy ra loại kết quả nếu dữ liệu chưa có loại, lấy lịch sử khi có `review_history`, gửi các trường theo hợp đồng #5. Cần thống nhất cách lưu các trường mở rộng trước khi đồng bộ giữa các tài khoản.
- Lỗi thiếu nội dung, sai link hoặc không lưu được hiển thị trong drawer. Cần ghép #6 để xử lý thay đổi trên dữ liệu thật. Chuông mẫu không gửi email.

Chạy `npm test` để kiểm tra cả hợp đồng dữ liệu #11, bảng, bàn giao và phản hồi API giả lập. Dùng `node --test tests/board.test.mjs` nếu chỉ kiểm tra bảng và bàn giao.

### Kiểm tra lại năm tình huống của #7

Dùng cùng một tab trình duyệt. **Đặt lại mẫu** sẽ xoá tiến độ, nháp và vai trò thử của sự kiện đã chọn.

| Tình huống | Thao tác và kết quả mong đợi |
| --- | --- |
| Đổi giờ sau khi đăng | Duyệt poster Workshop, hoàn thành thẻ Đăng bài mở đơn rồi đổi giờ. Thẻ đăng bài quay về Đang làm và không được tính vào số việc xong. Nếu chính thẻ dùng giờ, thẻ hiện Cần rà soát. Khi các đầu vào hợp lệ trở lại, người đăng kiểm tra và hoàn thành lại. |
| Thay loại kết quả | Mở thẻ caption đã duyệt, vào Thông tin → Sửa việc, chọn Poster rồi xác nhận. Bản trước nằm trong lịch sử và hết hiệu lực. Cần có link hợp lệ và quyết định mới trước khi bàn giao. |
| Chuyển phân công | Bàn giao theo việc Đăng bài mở đơn rồi đổi người phụ trách việc này. Yêu cầu đang chờ chuyển theo phân công. Khi chưa có người phụ trách thì tạm dừng nhận. Chỉ định người nhận giữ nguyên đích danh. Lượt đã nhận luôn giữ người nhận ban đầu. |
| Nháp bình luận | Gõ nội dung khác nhau khi thử vai Người làm và Lead. Đóng thẻ, mở lại hoặc F5 trong cùng tab. Nháp tách theo sự kiện, thẻ và thành viên. Gửi hoặc hủy chỉ xóa nháp hiện tại. |
| Giữ vai trò | Gửi lần đầu hoặc nộp lại. Vai Người làm vẫn được chọn sau F5. Chọn Lead thủ công để duyệt. Thẻ mẫu chờ duyệt từ trước vẫn mở ở vai Lead nếu chưa chọn vai. |

### Đối chiếu các phần việc liên quan

Nhánh #7 đã đồng bộ `main` tại `ae07a6a`, gồm [PR #11](https://github.com/ITSC-PRJ/team2-event-hub/pull/11).

| Phần việc | Điểm nối | Việc còn cần kiểm tra khi tích hợp |
| --- | --- | --- |
| [#4](https://github.com/ITSC-PRJ/team2-event-hub/issues/4) và [#7](https://github.com/ITSC-PRJ/team2-event-hub/issues/7) | Mở thẻ từ bảng hoặc `?task=`. Các cách đổi người, đổi giờ và thao tác trong drawer cùng cập nhật dữ liệu dùng cho danh sách và Kanban. Trang chủ và trang chi tiết loại việc phụ thuộc chưa đủ đầu vào khỏi số hoàn tất khi đọc được các cột của #11. | Khi đọc Supabase, việc tính lại tiến độ chỉ tác động lên giao diện. Cần lưu việc mở lại ở server nếu muốn giữ trạng thái này sau khi tất cả thẻ nguồn đã được duyệt lại. |
| [#5](https://github.com/ITSC-PRJ/team2-event-hub/issues/5) và #7 | Dùng tài khoản Supabase, `user_id`, `PATCH /api/tasks/[id]` và phản hồi `{ data: Task }`. Kiểm tra lỗi và đúng thẻ, đúng sự kiện trước khi hiển thị thành công. | Chưa có endpoint trên main. Thử hai tài khoản với bản nộp thật, kiểm tra người duyệt, chặn tự duyệt, ghi lịch sử và tải lại. API cần xác thực quyền và kiểm tra dữ liệu tương ứng loại kết quả. |
| [#6](https://github.com/ITSC-PRJ/team2-event-hub/issues/6) và #7 | Đổi giờ theo `used_fields`, nhận `needs_review`, mở đúng thẻ từ đường dẫn và chặn sử dụng đầu vào cũ. Demo có xác nhận vẫn đúng hoặc gửi lại bản sửa. | Chưa có API thông báo, Realtime và Resend trên main. Cần nối ba phản hồi thật `updated`, `not_affected`, `need_help`. Báo vướng thường và phản hồi cần hỗ trợ khi đổi giờ là hai thao tác riêng. |
| #11 và #7 | Bảng và drawer dùng `getTaskReadiness` cho đầu vào, `getPostReadiness` cho nội dung. Khi lấy caption và poster từ các thẻ riêng, kết quả tổng hợp chỉ dùng để hiển thị. `getTaskStatusLabel` giữ nhãn gốc cạnh cờ Cần rà soát. `calculateProgress` đếm sau khi mở lại việc đăng bị ảnh hưởng. | Cần kiểm tra ghi thật qua #5 và #6. Bốn trường bổ sung của #11 chưa định nghĩa lưu loại đầu ra, người nhận, bình luận và xác nhận bàn giao. Cần kiểm tra `change_version` trên server khi tiếp nhận phản hồi. |

### Bảng công việc #4

1. Mở trang thật. So sánh số việc hoàn tất ở trang chủ và bảng ba ban. Mở sự kiện trống và đường dẫn `/events/invalid` để xem thông báo.
2. Trong Workshop mẫu, lọc cột Trạng thái theo Chờ duyệt. Cây giữ các mục cha và hiện một việc. Lưu bộ lọc, xóa lọc rồi chọn lại bộ lọc vừa lưu.
3. Chọn hai việc, đổi người phụ trách, xem trước và xác nhận. Bật cột yêu cầu và kiểm tra cột cảnh báo vẫn nằm trong khung.
4. Trong Thực hiện, duyệt bản nộp đang chờ và xem lại việc phụ thuộc. Thử đổi giờ, xem danh sách bị ảnh hưởng và xác nhận để lọc các việc cần rà soát.
5. Thu màn hình về 375 px, mở bộ lọc và xem công việc. Trên trang thật, tạo thử một thẻ rồi bỏ bản nháp để kiểm tra dữ liệu gốc.
6. Cuộn trong danh sách bằng chuột hoặc đặt tiêu điểm vào khung và nhấn Page Down. Kiểm tra ô tìm kiếm, bộ lọc và tiêu đề ban khi cuộn. Chọn **Đi đến mục** để chuyển nhóm.
7. Mở `/demo?event=sprint` để thử **Mở rộng** và **Thu ngắn** với mục có nhiều việc. Thanh cuộn dọc chỉ xuất hiện khi nội dung dài hơn khung.

Khi thử bộ lọc, chọn riêng một ban không có việc để kiểm tra thông báo trống và nút xóa lọc. Thẻ thiếu hạn hoặc có hạn không hợp lệ phải hiển thị **Chưa có hạn** và cho phép chọn ngày mới.

## Ảnh từ dữ liệu mẫu

![Xem trước caption với thông tin sự kiện](./caption-preview.png)

![Duyệt poster và so sánh phiên bản trên màn hình 375 px](./poster-review-mobile.png)

![Thực hiện](./workshop.png)

![Bảng và bộ lọc](./grid.png)

![Kanban](./kanban.png)

![Bảng trên màn hình 375 px](./mobile.png)
