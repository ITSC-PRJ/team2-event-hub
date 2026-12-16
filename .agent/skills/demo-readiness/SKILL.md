---
name: demo-readiness
description: Checklist kiểm thử toàn diện, fresh-clone test trên Windows, kiểm tra deploy Vercel + Supabase và chuẩn bị Slide/Video cho WS3 và ngày Demo.
---

# Skill: Demo Readiness (Next.js + Supabase + Vercel)

Dùng skill này ở tuần cuối / WS3 trước khi nộp sản phẩm cho BTC.

## 1. Kiểm tra chạy lại từ bản clone mới (Fresh Clone Test)
Nhờ một thành viên làm đúng theo `README.md` trong một thư mục mới hoàn toàn:
1. `git clone` repo đội về máy.
2. `npm install`, copy `.env.example` thành `.env.local` và điền key Supabase.
3. Chạy `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` và `npm run dev`.
4. Chạy thử toàn bộ **luồng chính** và **1 trường hợp lỗi/trống** bằng dữ liệu mẫu an toàn.

## 2. Kiểm tra bản deploy Vercel & Supabase
- [ ] Vercel đã cấu hình đủ `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- [ ] Bản deploy trên link Vercel chạy mượt luồng chính (không lỗi 500, không lỗi CORS/RLS Supabase).
- [ ] Mở link Vercel ở cửa sổ ẩn danh để chắc chắn người chấm/BTC truy cập được bình thường.

## 3. Kiểm tra điều kiện hợp lệ & Hồ sơ bàn giao
- [ ] Nhánh `main` chạy ổn định, mọi PR đã merge qua review chéo.
- [ ] `docs/team-progress.md` và tab Pull Requests: **mỗi thành viên (4/4) có ≥ 2 PR hợp lệ đã merge vào `main`**.
- [ ] `README.md` cập nhật đủ tên sản phẩm, link Vercel, bảng 4 thành viên + GitHub cá nhân.
- [ ] **Slide (tối đa 10 trang)** + phân vai 4 người trình bày trong **10 phút**.
- [ ] **Video demo dự phòng (tối đa 2 phút)** quay đủ luồng chính, rõ hình/tiếng, có bản tải local dự phòng.
