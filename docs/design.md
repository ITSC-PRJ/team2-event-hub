# Design & Kiến Trúc Sản Phẩm (`docs/design.md`)

> **Mục đích:** "Nguồn sự thật duy nhất" để cả 4 thành viên và AI coding assistant thống nhất đề bài, route Next.js, bảng Supabase và giao diện trước khi chia Issue song song.

---

## 1. Thống nhất bài toán & Luồng đầu tiên

| Hạng mục | Đội thống nhất |
|---|---|
| **Người dùng & vấn đề** | _(Ai đang vướng việc gì trong CLB?)_ |
| **Luồng làm trước (Core Flow)** | _(Người dùng mở route nào, thao tác gì và thấy kết quả gì?)_ |
| **Dữ liệu tối thiểu** | _(Cần bảng nào, cột nào, cột nào bắt buộc?)_ |
| **Điều kiện để demo** | _(Dữ liệu mẫu nào, thao tác nào, kết quả nào chứng minh luồng hoạt động?)_ |

---

## 2. Tech Stack & Giới hạn phạm vi

- **Frontend:** Next.js 15 (App Router) + TypeScript + Tailwind CSS + `shadcn/ui`
- **Database / Backend:** Supabase (PostgreSQL + `@supabase/ssr`)
- **Deploy:** Vercel
- **Giới hạn phạm vi (Out of scope):** _(Những phần KHÔNG làm để kịp 4 tuần, vd: đăng nhập phức tạp, thanh toán, gửi email...)_

---

## 3. Bản đồ Routes (`src/app/`)

| Route | Mục đích | Server / Client | Người phụ trách |
|---|---|---|---|
| `/` | Trang chủ / luồng chính | Server + Client | Thành viên ... |
| `/...` | _(Thêm route tính năng của đội)_ | ... | ... |

---

## 4. Hợp đồng dữ liệu & Bảng Supabase (`supabase/schema.sql` & `src/types/database.ts`)

*(Chốt tên bảng, tên cột và kiểu TypeScript tại đây để 4 người + AI không đặt tên lệch nhau)*

```sql
-- Ví dụ bảng mẫu (đội thay bằng bảng thật của đề bài):
-- create table if not exists public.items (
--   id uuid primary key default gen_random_uuid(),
--   title text not null,
--   status text not null default 'pending',
--   created_at timestamptz not null default now()
-- );
```

---

## 5. Quy chuẩn UI / UX (`shadcn/ui` + Tailwind)

- **Component dùng chung:** Ưu tiên cài từ `npx shadcn@latest add <component>` vào `src/components/ui/`.
- **Responsive & Accessibility:**
  - Giao diện không cuộn ngang ở màn hình điện thoại (~375px).
  - Hỗ trợ điều hướng bàn phím cơ bản (`Tab`, `Enter`).
- **3 trạng thái bắt buộc cho mọi màn hình dữ liệu:**
  1. **Empty state:** Thông báo thân thiện + nút hành động khi chưa có bản ghi.
  2. **Error / Validation state:** Báo lỗi rõ cạnh input hoặc alert khi dữ liệu sai/lỗi Supabase; không crash trang.
  3. **Loading / Success state:** Disable nút hoặc hiện trạng thái đang gửi khi gọi Supabase, có phản hồi thành công rõ ràng.
