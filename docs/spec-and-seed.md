
# EventFlow – Demo Specification & Seed Data

## 1. Mục tiêu

Tài liệu mô tả dữ liệu demo, kịch bản sử dụng và tiêu chí nghiệm thu ba tính năng MVP của ITSC EventFlow.

Đối tượng sử dụng:
- Ban chủ nhiệm CLB.
- Lead sự kiện và trưởng ban.
- Thành viên tham gia tổ chức sự kiện.

Mục tiêu: Quản lý sự kiện, phân công công việc, cộng tác và thông báo thay đổi thông tin trên một nền tảng thống nhất.

## 2. Tài khoản mẫu

Ba persona phục vụ kịch bản demo:

| Tài khoản | Vai trò | Nhiệm vụ |
|---|---|---|
| Lan Anh | Event Lead | Quản lý sự kiện, phân công và duyệt công việc |
| Minh Huy | MC | Nhận nhiệm vụ, cập nhật kịch bản MC |
| Gia Bảo | Thành viên vận hành | Chuẩn bị sơ đồ, hỗ trợ đón khách |

Lưu ý:
- Đây là danh tính mô phỏng phục vụ demo, không phải thông tin đăng nhập thật.
- Quyền thật phải được xác định bằng Supabase Auth và kiểm tra phía server.
- Fixture hiện tại còn có thành viên Khánh Linh phụ trách bàn đón khách; cần thống nhất lại nếu muốn gộp vai trò vận hành thành đúng ba persona.

## 3. Dữ liệu sự kiện mẫu

### Event 1: Workshop GitHub & PR Workflow

| Thuộc tính | Giá trị |
|---|---|
| ID | workshop |
| Ngày | 10/01/2027 |
| Giờ bắt đầu | 18:00 |
| Địa điểm | Phòng 302 |
| Trạng thái | Active |

Công việc tiêu biểu:
- Hoàn thiện kịch bản MC khai mạc.
- Chuẩn bị bàn đón khách.
- Tạo form đăng ký.
- Viết caption thông báo.
- Thiết kế poster.
- Đăng bài mở đơn.
- Vẽ sơ đồ chỗ ngồi và ổ điện.
- Kiểm tra máy chiếu và âm thanh.

### Event 2: Tech Talk AI cho Sinh viên

| Thuộc tính | Giá trị |
|---|---|
| ID | talk |
| Ngày | 24/01/2027 |
| Giờ bắt đầu | 14:00 |
| Địa điểm | Hội trường Gamma |
| Trạng thái | Planning |

Công việc tiêu biểu:
- Xác nhận chủ đề với khách mời.
- Soạn bài mời tham gia.
- Thiết kế ảnh bìa AI.
- Đăng bài mở đăng ký.
- Chuẩn bị dữ liệu demo phân loại ảnh.
- Kiểm tra chia sẻ màn hình.
- Điều khiển phiên demo trực tiếp.

## 4. Kịch bản demo

### Kịch bản A – Quản lý và phân công

1. Lan Anh đăng nhập.
2. Xem danh sách sự kiện.
3. Chọn Workshop GitHub.
4. Mở bảng công việc theo ban.
5. Tạo hoặc phân công nhiệm vụ cho MC và thành viên.
6. Kiểm tra tiến độ tổng thể.
7. Minh Huy mở My Tasks để xem nhiệm vụ được giao.

Kết quả mong đợi: Các nhiệm vụ được phân công đúng người, đúng sự kiện và trạng thái tiến độ được cập nhật.

### Kịch bản B – Cộng tác và bàn giao

1. MC mở nhiệm vụ được giao.
2. Thành viên cập nhật checklist và nội dung công việc.
3. Người phụ trách nộp caption hoặc poster.
4. Lead kiểm tra và có thể yêu cầu chỉnh sửa.
5. Thành viên cập nhật và nộp lại.
6. Lead phê duyệt bản nộp.
7. Người phụ trách đăng bài kiểm tra đầu vào đã được duyệt.

Kết quả mong đợi:
- Lưu được nội dung và lịch sử bản nộp.
- Không cho phép duyệt khi thiếu thông tin cần thiết.
- Không đánh dấu bài đăng hoàn thành khi caption hoặc poster chưa hợp lệ.

### Kịch bản C – Thông báo và điều phối

Tình huống: Workshop GitHub thay đổi giờ bắt đầu từ 18:00 sang 19:00.

1. Lead xem trước các nhiệm vụ bị ảnh hưởng.
2. Lead xác nhận thay đổi giờ.
3. Hệ thống tìm các nhiệm vụ có `start_time` trong `used_fields`.
4. Đánh dấu các nhiệm vụ liên quan là `needs_review`.
5. Gửi thông báo Realtime và email cho người bị ảnh hưởng.
6. Thành viên mở thông báo để truy cập đúng nhiệm vụ.
7. Thành viên chọn một trong ba phản hồi:
   - `updated`: Đã cập nhật theo giờ mới.
   - `not_affected`: Công việc không bị ảnh hưởng.
   - `need_help`: Cần hỗ trợ.

Kết quả mong đợi:
- MC và nhân sự đón khách nhận thông báo nếu công việc của họ phụ thuộc vào giờ bắt đầu.
- Người làm sơ đồ không nhận thông báo nếu không sử dụng trường `start_time`.
- Thông báo mở đúng nhiệm vụ.
- Lỗi gửi email không làm mất thông báo Realtime.

## 5. Tiêu chí nghiệm thu MVP

### Tính năng 1 – Quản lý sự kiện và phân công

| Loại kiểm thử | Tình huống | Kết quả mong đợi |
|---|---|---|
| Đúng luồng | Lead mở sự kiện, tạo và giao nhiệm vụ | Lưu đúng sự kiện, người nhận và hạn hoàn thành |
| Lỗi | Gửi nhiệm vụ thiếu tiêu đề hoặc sai người nhận | Báo lỗi rõ ràng, không lưu dữ liệu không hợp lệ |
| Trống | Sự kiện chưa có nhiệm vụ | Hiển thị Empty State và hướng dẫn tạo nhiệm vụ |

### Tính năng 2 – Cộng tác và bàn giao

| Loại kiểm thử | Tình huống | Kết quả mong đợi |
|---|---|---|
| Đúng luồng | Thành viên nộp caption, Lead duyệt và người đăng nhận đủ đầu vào | Lưu lịch sử, cập nhật trạng thái và cho phép bàn giao |
| Lỗi | Nộp poster với URL không hợp lệ hoặc trả sửa thiếu góp ý | Hiển thị lỗi, không xác nhận thao tác thành công |
| Trống | Thẻ chưa có checklist hoặc bản nộp | Hiển thị trạng thái chưa có dữ liệu và hướng dẫn thao tác |

### Tính năng 3 – Thông báo và điều phối

| Loại kiểm thử | Tình huống | Kết quả mong đợi |
|---|---|---|
| Đúng luồng | Đổi giờ từ 18:00 sang 19:00 | Chỉ thông báo người có nhiệm vụ phụ thuộc giờ bắt đầu |
| Lỗi | Email Resend thất bại hoặc phản hồi sai phiên bản | Không báo thành công giả; giữ thông báo Realtime nếu gửi được |
| Trống | Không có nhiệm vụ sử dụng trường vừa thay đổi | Hiển thị 0 nhiệm vụ bị ảnh hưởng, không gửi thông báo thừa |

## 6. Quy tắc dữ liệu

- Mọi nhiệm vụ phải thuộc một sự kiện hợp lệ.
- Trạng thái nhiệm vụ phải tuân thủ enum trong `docs/design.md`.
- Chỉ nhiệm vụ có `used_fields` chứa trường bị thay đổi mới được đánh dấu cần rà soát.
- Không gửi thông báo cho người không bị ảnh hưởng.
- Không cho phép người không có quyền thực hiện thao tác duyệt.
- Không sử dụng dữ liệu demo như dữ liệu người dùng thật.
- Không đưa mật khẩu, API key hoặc Supabase secret vào tài liệu.

## 7. Đường dẫn và tài liệu liên quan

- Repository: https://github.com/ITSC-PRJ/team2-event-hub
- Demo: https://itsc-eventflow.vercel.app
- Design specification: `docs/design.md`
- Mastersheet guide: `docs/mastersheet/README.md`
- Issue: #3

---

Tài liệu này là cơ sở thống nhất cho việc demo, kiểm thử và nghiệm thu các tính năng MVP của EventFlow.
