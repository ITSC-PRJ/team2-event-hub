# Design & Kiến Trúc Sản Phẩm — ITSC EventFlow (`docs/design.md`)

> **Mục đích:** "Nguồn sự thật duy nhất" để cả 4 thành viên Team 2 (Đức, Hội, Đông, Tâm) và AI coding assistant thống nhất bài toán, routes Next.js, bảng Supabase, API contract và quy chuẩn UI trước khi code song song.

---

## 1. Thống nhất bài toán & Luồng đầu tiên

| Hạng mục | Đội thống nhất |
|---|---|
| **Người dùng & vấn đề** | Ban chủ nhiệm, Lead ban và Thành viên tổ chức sự kiện CLB ITSC. Thông tin sự kiện và đầu việc đang phân tán giữa Google Sheets và Messenger nên khó theo dõi tiến độ, dễ sót bản nộp/duyệt và dễ sót người khi đổi giờ/địa điểm. |
| **Luồng làm trước (Core Flow)** | Đăng nhập (`/login`) → xem danh sách sự kiện (`/`) → mở bảng phân công theo ban (`/events/[id]`) → tạo thẻ việc mới (`POST /api/tasks`) lưu vào Supabase và tải lại trang vẫn còn dữ liệu. |
| **3 tính năng MVP** | (1) Quản lý sự kiện & phân công theo ban + My Tasks; (2) Cộng tác & bàn giao thẻ (checklist, báo vướng mắc, caption/poster, duyệt & "Bài đăng sẵn sàng"); (3) Thông báo & điều phối (khai báo `used_fields` → đổi giờ gắn cờ `needs_review` + chuông Realtime + Email Resend + phản hồi thành viên). |
| **Tech Challenge** | **Realtime & Notification** (nhánh Notification, Tính năng 3): Đổi giờ *Workshop GitHub* từ `18:00` → `19:00` → chỉ MC & Đón khách (thẻ có `start_time` trong `used_fields`) nhận chuông Realtime + Email Resend mở thẳng đúng thẻ; người làm sơ đồ không nhận. |

---

## 2. Tech Stack & Giới hạn phạm vi

- **Frontend:** Next.js 15 (App Router) + TypeScript (`strict: true`) + Tailwind CSS + `shadcn/ui` + `lucide-react`
- **Database / Auth / Realtime:** Supabase (PostgreSQL + RLS + `@supabase/ssr` + Supabase Realtime)
- **Email (Tech Challenge):** Resend
- **Deploy:** Vercel
- **Giới hạn phạm vi (Out of scope — P1 chỉ làm nếu Tuần 3–4 dư thời gian):** Bình luận `@nhắc`, phụ thuộc 2 chiều nâng cao, upload file ảnh nhị phân (poster chỉ nộp link), xuất báo cáo PDF/Excel, đồng bộ Google Calendar.

---

## 3. Bản đồ Routes (`src/app/`)

| Route | Mục đích | Server / Client | Người phụ trách |
|---|---|---|---|
| `/` | Trang chủ: Danh sách sự kiện từ Supabase + tiến độ tóm tắt | Server + Client | Hội (PR #3) |
| `/login` | Đăng nhập / đăng xuất qua Supabase Auth + nút tài khoản mẫu | Client | Đông (PR #4) |
| `/events/[id]` | Chi tiết sự kiện, bảng phân công theo ban, tạo thẻ, drawer duyệt & đổi giờ | Server + Client | Hội (PR #3, #6) · Đông (PR #4) · Đức (PR #5) |
| `/events/[id]/progress` | Tiến độ theo ban (tự tính từ DB) + bộ lọc Đang vướng / Chờ duyệt / Quá hạn / Chưa nhận | Server + Client | Đông (PR #7) |
| `/my-tasks` | Gom toàn bộ thẻ việc của tài khoản đang đăng nhập | Server + Client | Đông (PR #7) |
| `/api/health` | Kiểm tra server sống | Route Handler | *(Có sẵn)* |
| `/api/tasks` | `GET` lọc danh sách thẻ · `POST` tạo thẻ mới | Route Handler | Đông (PR #4) |
| `/api/tasks/[id]` | `PATCH` cập nhật trạng thái, checklist, caption/poster, duyệt, `impact_response` | Route Handler | Đông (PR #4) · Hội (dùng PR #6) |
| `/api/events/[id]/notify` | `POST` xem trước (`preview_only`) hoặc đổi giờ → gắn cờ `needs_review` + Realtime + Resend | Route Handler | Đức (PR #5) |

---

## 4. Hợp đồng dữ liệu & API (`supabase/schema.sql` & `src/types/database.ts`)

> **Quy tắc chung:** Tên bảng và tên cột DB dùng `snake_case`; JSON trả về từ API giữ nguyên đúng tên cột DB. Mọi kiểu TypeScript import từ `@/types/database`.

### 4.1. Bảng Supabase (4 bảng lõi)

| Bảng | Các cột chuẩn | Quy ước Enum / Ghi chú |
|---|---|---|
| **`events`** | `id`, `title`, `event_date`, `start_time`, `location`, `speaker`, `status`, `shared_notes`, `created_by`, `created_at` | `status`: `'planning' \| 'active' \| 'completed'` · `start_time`: `"18:00"` |
| **`event_members`** | `id`, `event_id`, `user_id`, `display_name`, `email`, `department`, `role` | `department`: `'event' \| 'media' \| 'tech'` · `role`: `'event_lead' \| 'dept_lead' \| 'member'` |
| **`tasks`** | `id`, `event_id`, `title`, `description`, `department`, `assignee_id`, `due_at`, `status`, `blocker_note`, `checklist`, `caption_text`, `poster_url`, `review_note`, `used_fields`, `needs_review`, `impact_response`, `requires_approval`, `depends_on`, `review_history`, `change_version`, `created_at` | `status`: `'todo' \| 'in_progress' \| 'blocked' \| 'in_review' \| 'changes_requested' \| 'approved'`<br>`requires_approval`: phân biệt việc cần duyệt (`Đã duyệt`) vs việc thường (`Hoàn thành`)<br>`depends_on`: mảng UUID các thẻ phụ thuộc (truy vấn ngược bằng `getTaskDependents()`)<br>`review_history`: mảng `ReviewHistoryEntry` (JSONB) lưu góp ý các lần nộp/duyệt<br>`change_version`: số phiên bản thay đổi thông tin sự kiện để chặn phản hồi cũ<br>`used_fields`: `('start_time' \| 'event_date' \| 'location' \| 'speaker')[]`<br>`impact_response`: `'updated' \| 'not_affected' \| 'need_help'`<br>**Helper dùng chung:** `isTaskCompleted()`, `getTaskStatusLabel()`, `calculateProgress()`, `getTaskDependents()`, `getTaskReadiness()`, `getPostReadiness()` & `isPostReady()` |
| **`notifications`** | `id`, `event_id`, `task_id`, `recipient_id`, `type`, `title`, `old_value`, `new_value`, `is_read`, `email_sent`, `created_at` | `type`: `'event_changed' \| 'task_assigned' \| 'review_result'`<br>Link mở thẳng thẻ: `/events/[event_id]?task=[task_id]` |

**Quy ước dùng helper & 4 trường mới trên `tasks` (chốt sau review PR #11):**
- **Phân biệt "Đủ đầu vào" và "Bài đăng sẵn sàng":**
  - `getTaskReadiness(task, allTasks?)`: dùng cho thẻ nhận bàn giao (ví dụ thẻ *Đăng bài* của D chỉ phụ thuộc vào các thẻ *Tạo form*, *Caption*, *Poster* do Lead chọn vào `depends_on`). Nếu thẻ có `depends_on` nhưng chưa truyền `allTasks`, hàm trả `ready: false` kèm lý do `"Chưa đủ dữ liệu để kiểm tra công việc phụ thuộc"`.
  - `getPostReadiness(task, allTasks?)` / `isPostReady(task, allTasks?)`: dùng cho thẻ chứa trực tiếp `caption_text`, `poster_url`, trạng thái duyệt, `needs_review` và tự động gọi kèm `getTaskReadiness()`.
- **Hiển thị trạng thái khi cần rà soát:** `#4`, `#7`, `#8` giữ nhãn từ `getTaskStatusLabel()` và luôn hiện thêm badge `"Cần rà soát"` khi `needs_review === true` để người dùng rõ lý do thẻ chưa được cộng vào tiến độ.
- **Quy ước API tích hợp dần ở `#5`, `#6`, `#7`:**
  - `requires_approval`: API phân biệt việc người phụ trách được tự hoàn thành (`false`) với việc cần Lead duyệt (`true`).
  - `depends_on`: chỉ nhận thẻ cùng `event_id`, loại ID trùng, chặn tự phụ thuộc và vòng phụ thuộc.
  - `review_history`: ghi nối từng lần nộp/duyệt kèm đúng phiên bản, tránh ghi đè góp ý cũ khi trả sửa.
  - `change_version`: tăng phiên bản trên thẻ bị ảnh hưởng khi đổi sự kiện, đặt lại `impact_response` và đối chiếu phiên bản khi thành viên phản hồi.

### 4.2. Hợp đồng API Routes

- `GET /api/health` → `200 { ok: true }`
- `GET /api/tasks?eventId=&department=&status=&assigneeId=` → `200 { data: Task[] }`
- `POST /api/tasks` với `{ event_id, title, department, assignee_id?, due_at, used_fields?, requires_approval?, depends_on? }` → `201 { data: Task }` hoặc `400 { error }`
- `PATCH /api/tasks/[id]` với `{ status?, blocker_note?, checklist?, caption_text?, poster_url?, review_note?, needs_review?, impact_response?, requires_approval?, depends_on?, review_history?, change_version? }` → `200 { data: Task }` hoặc `400 | 403 { error }`
- `POST /api/events/[id]/notify` với `{ field, old_value, new_value, preview_only? }`:
  - `preview_only: true` → `200 { affected_tasks: Task[] }`
  - `preview_only: false` → `200 { affected_count, notified_user_ids, email_status }`

---

## 5. Quy chuẩn UI / UX (`shadcn/ui` + Tailwind)

- **Component dùng chung:** Cài từ `npx shadcn@latest add <component>` vào `src/components/ui/`.
- **Responsive & Accessibility:** Không cuộn ngang ở màn hình điện thoại (~375px); hỗ trợ điều hướng bàn phím cơ bản (`Tab`, `Enter`).
- **3 trạng thái bắt buộc cho mọi màn hình dữ liệu:**
  1. **Empty state:** Thông báo thân thiện + nút hành động khi chưa có bản ghi.
  2. **Error / Validation state:** Báo lỗi rõ cạnh input hoặc alert khi dữ liệu sai/lỗi Supabase; không crash trang.
  3. **Loading / Success state:** Disable nút hoặc hiện trạng thái đang gửi khi gọi Supabase, có phản hồi thành công rõ ràng.
