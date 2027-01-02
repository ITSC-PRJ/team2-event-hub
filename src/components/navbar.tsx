"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  Info,
  LayoutGrid,
  LogIn,
  ListChecks,
  PanelLeft,
  PanelLeftClose,
  UserRound,
  X,
} from "lucide-react";
import type { Choice } from "@/lib/mastersheet";
import { cn } from "@/lib/utils";
import "./mastersheet.css";

const Toggle = createContext(() => {});
export function ToggleMenu() {
  const toggle = useContext(Toggle);
  return (
    <button className="extra" onClick={toggle}>
      <PanelLeftClose />
      Ẩn / hiện danh mục
    </button>
  );
}
export function eventLink(id: string, demo: boolean) {
  return demo ? "/demo?event=" + id : "/events/" + id;
}

type Props = {
  children: ReactNode;
  current?: Choice;
  choices?: Choice[];
  demo?: boolean;
  menu?: ReactNode;
  notificationBell?: ReactNode;
  extra?: string;
  profile?: ReactNode;
  count?: number;
  active?: "my-tasks";
};
export function Navbar({
  children,
  current,
  choices = [],
  demo = false,
  menu,
  notificationBell,
  extra,
  profile,
  count,
  active,
}: Props) {
  const [wide, change] = useState(false);
  const router = useRouter();
  const home = demo ? "/demo" : "/";
  const toggle = () => change((v) => !v);
  useEffect(() => {
    const screen = window.matchMedia("(max-width:1200px)");
    function reset() {
      change(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && screen.matches) reset();
    }
    screen.addEventListener("change", reset);
    window.addEventListener("keydown", key);
    return () => {
      screen.removeEventListener("change", reset);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const avatar = demo ? (
    <span className="avatar">GH</span>
  ) : (
    <span className="avatar" title="Khách">
      <UserRound />
    </span>
  );
  return (
    <Toggle.Provider value={toggle}>
      <div className={cn("flow", extra, { wide })}>
        <div id="veil" onClick={() => change(false)} />
        <aside
          onClick={(e) => {
            if (window.innerWidth <= 1200 && (e.target as Element).closest("button,a")) change(false);
          }}
        >
          <div className="logo">
            <Link href={home} className="flex">
              <span className="logo-mark">
                <svg width="25" height="25" viewBox="0 0 32 32" fill="white">
                  <path
                    d="M6 5h22l-5 5H6zM6 14h18l-5 5H6zM6 23h14l-5 5H6z"
                    transform="skewX(-9) translate(2)"
                  />
                </svg>
              </span>
              EventFlow
            </Link>
            <span className="grow" />
            <button className="menu-only" aria-label="Đóng menu">
              <X />
            </button>
          </div>
          <Link href={home} className={cn("side-link", !current && !active && "on")}>
            <LayoutGrid />
            Sự kiện<small>{count ?? (choices.length || "")}</small>
          </Link>
          {!demo && (
            <Link href="/my-tasks" className={cn("side-link", active === "my-tasks" && "on")}>
              <ListChecks />
              My Tasks
            </Link>
          )}
          {menu}
          <span className="grow" />
          {profile ?? (
            <div className="navuser flex">
              {avatar}
              <div>
                <b>{demo ? "Gia Hội" : "Khách"}</b>
                <div className="soft small">{demo ? "Ban chủ nhiệm" : "Xem sự kiện"}</div>
              </div>
            </div>
          )}
        </aside>
        <header>
          <nav className="row">
            <div className="flex">
              <button className="icon plain" aria-label="Ẩn hoặc hiện danh mục" onClick={toggle}>
                <PanelLeft />
              </button>
              <Link href={home} className="eventsBack flex">
                {current ? (
                  <>
                    <LayoutGrid />
                    Sự kiện
                  </>
                ) : (
                  "ITSC"
                )}
              </Link>
              <span className="bread">
                <ChevronRight />
              </span>
              {current ? (
                <label className="quickEvent">
                  <span>{current.title}</span>
                  <span>Đổi</span>
                  <ChevronDown />
                  <select
                    aria-label="Đổi sự kiện"
                    value={current.id}
                    onChange={(e) => router.push(eventLink(e.target.value, demo))}
                  >
                    {choices.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.title}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="muted">Sự kiện</span>
              )}
            </div>
            <div className="flex navact">
              <Link
                href={demo ? "/" : "/demo"}
                className="btn tint"
                title={demo ? "Trở về dữ liệu Supabase" : "Thử 12 sự kiện mẫu"}
              >
                <Info />
                {demo ? "Về app" : "Bản mẫu"}
              </Link>
              {!demo && (
                <Link href="/login" className="icon" title="Đăng nhập hoặc đăng xuất" aria-label="Đăng nhập">
                  <LogIn />
                </Link>
              )}
              {notificationBell}
              {avatar}
            </div>
          </nav>
        </header>
        <main>{children}</main>
      </div>
    </Toggle.Provider>
  );
}
