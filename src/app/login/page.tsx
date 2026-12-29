"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const demoAccounts = ["lead.demo@itsc.local", "mc.demo@itsc.local", "reception.demo@itsc.local"];

export default function LoginPage() {
  const configured = isSupabaseConfigured();
  const supabase = useMemo(() => (configured ? createClient() : null), [configured]);
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setUser(data.user);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!supabase) {
      setError(
        "Cấu hình Supabase đang thiếu hoặc vẫn là giá trị mẫu. Hãy điền Project URL và anon/public key thật vào .env.local rồi khởi động lại dev server.",
      );
      return;
    }
    if (!email.trim() || !password) {
      setError("Nhập email và mật khẩu để tiếp tục.");
      return;
    }
    setBusy(true);
    try {
      if (registering) {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        if (data.user && !data.session) {
          setMessage(
            "Tài khoản đã được tạo nhưng chưa đăng nhập được vì Supabase đang chờ xác nhận email. Với địa chỉ @itsc.local, hãy xác nhận người dùng trong Supabase Dashboard hoặc tắt Confirm Email cho môi trường demo.",
          );
        } else {
          setMessage("Đăng ký thành công.");
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        setMessage("Đăng nhập thành công.");
      }
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "Không thể xác thực tài khoản.";
      setError(/invalid login credentials/i.test(text) ? "Email hoặc mật khẩu không đúng." : text);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!supabase) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.signOut();
      if (authError) throw authError;
      setMessage("Đã đăng xuất.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể đăng xuất.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <section className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link href="/" className="text-sm font-semibold text-violet-700 hover:underline">
          ← Về danh sách sự kiện
        </Link>
        <h1 className="mt-6 text-2xl font-bold">Đăng nhập EventFlow</h1>
        <p className="mt-2 text-sm text-slate-600">Dùng tài khoản Supabase để tạo và cập nhật thẻ công việc.</p>

        {!configured && (
          <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Cấu hình Supabase đang thiếu hoặc vẫn là giá trị mẫu. Hãy điền Project URL và anon/public key thật vào .env.local rồi khởi động lại dev server.
          </p>
        )}
        {user ? (
          <div className="mt-6 space-y-4">
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
              Đang đăng nhập: <strong>{user.email ?? user.id}</strong>
            </p>
            <button
              className="w-full rounded-lg bg-violet-700 px-4 py-2.5 font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
              disabled={busy}
              onClick={logout}
              type="button"
            >
              {busy ? "Đang xử lý…" : "Đăng xuất"}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-2 sm:grid-cols-3">
              {demoAccounts.map((account) => (
                <button
                  key={account}
                  className="min-h-10 rounded-lg border border-slate-200 px-2 text-xs font-medium text-slate-700 hover:border-violet-400 hover:bg-violet-50"
                  type="button"
                  onClick={() => {
                    setEmail(account);
                    setError("");
                  }}
                >
                  {account.split("@")[0]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">Chọn tài khoản mẫu để điền email, sau đó nhập mật khẩu đã cấu hình trong Supabase.</p>
            <form className="mt-5 space-y-4" onSubmit={submit}>
              <label className="block text-sm font-medium">
                Email
                <input
                  autoComplete="email"
                  className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  value={email}
                />
              </label>
              <label className="block text-sm font-medium">
                Mật khẩu
                <input
                  autoComplete={registering ? "new-password" : "current-password"}
                  className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 font-normal outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  value={password}
                />
              </label>
              <button
                className="w-full rounded-lg bg-violet-700 px-4 py-2.5 font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
                disabled={busy || !configured}
                type="submit"
              >
                {busy ? "Đang xử lý…" : registering ? "Đăng ký" : "Đăng nhập"}
              </button>
              <button
                className="w-full text-sm font-medium text-violet-700 hover:underline"
                disabled={busy}
                onClick={() => {
                  setRegistering((value) => !value);
                  setError("");
                  setMessage("");
                }}
                type="button"
              >
                {registering ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Đăng ký"}
              </button>
            </form>
          </>
        )}
        {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        {message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      </section>
    </main>
  );
}
