# ITSC Commit · Template Webapp Đội Thi

> **Tech stack chuẩn:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Supabase · Vercel.
> Template này được cấu hình sẵn để đội 4 thành viên clone về là chạy được ngay và vibe code có kỷ luật theo đúng quy chế cuộc thi.

---

## Cấu trúc thư mục (Repository Tree)

```text
repo-doi/
├── README.md                          # Hướng dẫn chạy, deploy Vercel & thông tin đội
├── CONTRIBUTING.md                    # Quy định nhánh, commit, review & >= 2 PR hợp lệ/người
├── AGENTS.md                          # Luật cho AI coding assistant (Next.js + Supabase + Git)
├── components.json                    # Cấu hình shadcn/ui (style new-york, alias @/)
├── package.json                       # Scripts: dev, build, lint, typecheck, test
├── tsconfig.json                      # TypeScript strict mode, path alias @/* -> ./src/*
├── next.config.ts                     # Cấu hình Next.js
├── tailwind.config.ts                 # Cấu hình Tailwind CSS + theme variables
├── .env.example                       # Mẫu biến môi trường Supabase
├── docs/
│   ├── design.md                      # Chốt đề, routes, bảng Supabase, schema & UI tokens
│   └── team-progress.md               # Bảng theo dõi Issue & PR đã merge của 4 thành viên
├── .agent/
│   └── skills/                        # Bộ skill cho AI làm việc đúng quy trình đội
│       ├── issue-to-pr/SKILL.md       # Issue -> code -> typecheck/lint/build -> PR
│       ├── vibe-code-review/SKILL.md  # Review diff, bảo mật Supabase & hiểu code AI
│       └── demo-readiness/SKILL.md    # Fresh clone, deploy Vercel, Slide 10 trang, Video 2 phút
├── .github/
│   ├── workflows/ci.yml               # CI tự động chạy lint, typecheck, test & build trên PR
│   ├── PULL_REQUEST_TEMPLATE.md       # Mẫu PR kèm bảng bằng chứng kiểm tra
│   └── ISSUE_TEMPLATE/                # Mẫu Bug Report, Feature, Task
├── supabase/
│   └── schema.sql                     # Lược đồ SQL & RLS policy (đồng bộ với Supabase Dashboard)
├── src/
│   ├── app/
│   │   ├── globals.css                # Tailwind & CSS variables của shadcn/ui
│   │   ├── layout.tsx                 # Root layout & metadata
│   │   ├── page.tsx                   # Trang chủ khởi đầu (kiểm tra kết nối Supabase an toàn)
│   │   └── api/health/route.ts        # API health check
│   ├── components/
│   │   └── ui/button.tsx              # Component mẫu từ shadcn/ui
│   ├── lib/
│   │   ├── utils.ts                   # Hàm cn() dùng cho Tailwind/shadcn
│   │   └── supabase/
│   │       ├── client.ts              # Supabase client phía Browser (Client Components)
│   │       └── server.ts              # Supabase client phía Server (Server Components / Route Handlers)
│   └── types/
│       └── database.ts                # Kiểu TypeScript cho dữ liệu & bảng Supabase
└── tests/
    └── smoke.test.mjs                 # Kiểm thử smoke mặc định (chạy bằng `npm test`)
```

---

## 1. Khi mới nhận link repo

1. Mở link repo BTC gửi. Nếu không truy cập được, báo người gửi link để được cấp quyền.
2. Clone repo về máy và kiểm tra `git status`. [Hướng dẫn trên Windows](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/windows-setup.md)
3. Bình luận vào Issue **Xác nhận môi trường của từng thành viên** do BTC mở sẵn.
4. Một bạn mở PR đầu tiên để điền bảng thành viên bên dưới.

## 2. Cài đặt và chạy local (Windows / PowerShell)

**Yêu cầu công cụ:** Node.js **22+** (khớp với CI).

```powershell
# 1. Cài đặt thư viện
npm install

# 2. Tạo file biến môi trường (nếu đã tạo project Supabase)
Copy-Item .env.example .env.local
# Mở .env.local và điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY

# 3. Chạy ứng dụng ở chế độ phát triển
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`. *(Nếu chưa điền `.env.local`, app vẫn chạy được ở chế độ khởi đầu để đội test giao diện ngay).*

**Các lệnh kiểm tra trước khi mở PR:**

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

**Thêm component `shadcn/ui` mới:**

```powershell
npx shadcn@latest add card input dialog
```

## 3. Deploy lên Vercel

1. Kết nối repo đội trên [Vercel](https://vercel.com) (Framework Preset: **Next.js**).
2. Thêm 2 biến môi trường `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` trong **Project Settings → Environment Variables** trên Vercel.
3. Mỗi lần merge PR vào `main`, Vercel tự động deploy bản mới nhất.

## 4. Quy tắc làm việc & Vibe Coding

- Đọc [đề chính thức](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/project-brief.md) và điền [docs/design.md](docs/design.md) trước khi chia Issue song song.
- **Không push thẳng lên `main`**. Nhánh dùng `feature/<ten-tinh-nang>` hoặc `fix/<ten-loi>`.
- Mỗi thành viên cần **tối thiểu 2 PR hợp lệ** được merge vào `main` với review chéo của đồng đội.
- Khi dùng AI vibe code: AI tự đọc [AGENTS.md](AGENTS.md) và [docs/design.md](docs/design.md). Tác giả bắt buộc đọc `git diff`, chạy thử luồng chính + lỗi, và giải thích được code trước khi merge.
- Tài liệu chi tiết: [Quy trình GitHub](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/github-workflow.md) · [Playbook 4 thành viên](https://github.com/ITSC-PRJ/itsc-solutions-event/blob/main/docs/team-playbook.md) · [Bảng tiến độ](docs/team-progress.md).

---

## Thông tin sản phẩm và đội (Cập nhật để bàn giao)

| Nội dung | Đội điền khi có thông tin |
|---|---|
| Sản phẩm | Tên, người dùng, vấn đề, mục tiêu và các chức năng đã hoàn thành |
| Hồ sơ bàn giao | Link repo, link Vercel deploy, slide tối đa 10 trang, video demo dự phòng tối đa 2 phút |

| Thành viên | Link GitHub cá nhân | Phần việc phụ trách |
|---|---|---|
| Đức | DucTheDucky | Cập nhật |
| Hội | dothigiahoifw-dev | Cập nhật |
| Đông | donghanvo9988-dot | Cập nhật |
| Tâm | HyphaeHaze | Đặc tả nghiệp vụ, kịch bản demo và dữ liệu mẫu |
