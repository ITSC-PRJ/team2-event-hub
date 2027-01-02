import Link from "next/link";
import { CalendarDays, CircleCheck, ListChecks } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { createClient } from "@/lib/supabase/server";
import { deadline } from "@/lib/event-view";
import { getTaskStatusLabel, type Event, type Task } from "@/types/database";

export const dynamic = "force-dynamic";

type AssignedTask = Task & {
  events: Pick<Event, "id" | "title" | "event_date"> | null;
};

function MyTasksFrame({ children, email }: { children: React.ReactNode; email?: string }) {
  return (
    <Navbar
      active="my-tasks"
      profile={
        email ? (
          <div className="navuser flex">
            <span className="avatar" aria-hidden="true">
              {email.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <b className="block truncate">{email}</b>
              <div className="soft small">Đang đăng nhập</div>
            </div>
          </div>
        ) : undefined
      }
    >
      {children}
    </Navbar>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section role="status" className="mx-auto my-10 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
      <div className="mt-3 text-sm leading-6 text-slate-600">{children}</div>
    </section>
  );
}

export default async function MyTasksPage() {
  if (!isSupabaseConfigured()) {
    return (
      <MyTasksFrame>
        <Message title="Chưa kết nối Supabase">
          Cấu hình NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY để tải các thẻ được giao cho bạn.
        </Message>
      </MyTasksFrame>
    );
  }

  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) {
      return (
        <MyTasksFrame>
          <Message title="Không xác minh được phiên đăng nhập">Hãy tải lại trang hoặc đăng nhập lại.</Message>
        </MyTasksFrame>
      );
    }
    if (!authData.user) {
      return (
        <MyTasksFrame>
          <Message title="Đăng nhập để xem My Tasks">
            <p>Các thẻ ở trang này được lọc theo tài khoản đang đăng nhập.</p>
            <Link className="mt-4 inline-flex rounded-lg bg-violet-700 px-4 py-2 font-semibold text-white" href="/login">
              Đăng nhập
            </Link>
          </Message>
        </MyTasksFrame>
      );
    }

    const { data, error } = await supabase
      .from("tasks")
      .select("*,events(id,title,event_date)")
      .eq("assignee_id", authData.user.id)
      .order("due_at")
      .returns<AssignedTask[]>();
    if (error) {
      return (
        <MyTasksFrame email={authData.user.email ?? undefined}>
          <Message title="Không tải được công việc">Kiểm tra kết nối Supabase rồi thử lại.</Message>
        </MyTasksFrame>
      );
    }

    const tasks = data ?? [];
    return (
      <MyTasksFrame email={authData.user.email ?? undefined}>
        <div className="space-y-5">
          <header>
            <p className="text-sm font-medium text-violet-700">Công việc được giao cho tài khoản của bạn</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">My Tasks</h1>
            <p className="mt-2 text-sm text-slate-600">{tasks.length} thẻ từ các sự kiện</p>
          </header>
          {tasks.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tasks.map((task) => (
                <li key={task.id}>
                  <Link
                    href={`/events/${task.event_id}?task=${encodeURIComponent(task.id)}`}
                    className="block h-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-violet-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                  >
                    <p className="text-xs font-medium text-violet-700">{task.events?.title ?? "Sự kiện"}</p>
                    <h2 className="mt-2 font-semibold text-slate-900">{task.title}</h2>
                    <p className="mt-2 text-sm text-slate-600">
                      {getTaskStatusLabel({ status: task.status, requires_approval: task.requires_approval })}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5" /> Hạn {deadline(task.due_at)}
                      </span>
                      {task.status === "approved" && !task.needs_review && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CircleCheck className="h-3.5 w-3.5" /> Hoàn thành
                        </span>
                      )}
                      {task.needs_review && (
                        <span className="rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-800">Cần rà soát</span>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <ListChecks className="mx-auto mb-3 text-slate-400" />
              <h2 className="font-semibold text-slate-800">Chưa có thẻ nào được giao cho bạn</h2>
              <p className="mt-1 text-sm text-slate-600">Khi được giao việc, thẻ sẽ xuất hiện tại đây.</p>
            </div>
          )}
        </div>
      </MyTasksFrame>
    );
  } catch {
    return (
      <MyTasksFrame>
        <Message title="Không kết nối được Supabase">Thử tải lại sau khi kiểm tra cấu hình kết nối.</Message>
      </MyTasksFrame>
    );
  }
}
