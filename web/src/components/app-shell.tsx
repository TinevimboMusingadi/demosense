"use client";

import clsx from "clsx";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Home,
  LifeBuoy,
  LogIn,
  LogOut,
  Megaphone,
  Moon,
  Plus,
  Search,
  Sun,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ROLE_LABELS } from "@/lib/constants";
import { useCommunities, useLogout, useMe, useMyCommunities } from "@/lib/hooks";
import { Logo } from "./shapes";
import { Avatar, CommunityIcon } from "./ui";

const NAV = [
  { href: "/", label: "Home feed", icon: Home },
  { href: "/dashboard", label: "Leadership dashboard", icon: BarChart3 },
  { href: "/surveys", label: "Surveys", icon: ClipboardList },
  { href: "/opposition", label: "Opposition watch", icon: Megaphone },
  { href: "/library", label: "How-to library", icon: BookOpen },
  { href: "/directory", label: "Expertise directory", icon: Users },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/help", label: "Help center", icon: LifeBuoy },
];

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/submit", label: "Post", icon: Plus },
  { href: "/surveys", label: "Surveys", icon: ClipboardList },
  { href: "/directory", label: "People", icon: Users },
];

function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("ds-theme");
    } catch {}
    const initial =
      saved === "light" || saved === "dark"
        ? saved
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    document.documentElement.dataset.theme = initial;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser preference on mount
    setTheme(initial);
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ds-theme", next);
    } catch {}
    setTheme(next);
  };
  return (
    <button className="btn btn-ghost !px-2.5" onClick={toggle} aria-label="Toggle dark mode">
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function SearchBox() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <form onSubmit={submit} className="relative hidden w-full max-w-md md:block" role="search">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
      <input
        className="input !rounded-full !py-2 !pl-10"
        placeholder="Search reports, stories, clubs…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search DemoSense"
      />
    </form>
  );
}

function UserMenu() {
  const { data: me, isPending: isLoading } = useMe();
  const logout = useLogout();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (isLoading) return <div className="h-9 w-24 animate-pulse rounded-full bg-surface-2" />;
  if (!me)
    return (
      <Link href="/login" className="btn btn-primary">
        <LogIn size={16} /> Sign in
      </Link>
    );
  return (
    <div className="relative">
      <button
        className="flex items-center gap-2 rounded-full border-2 border-transparent py-0.5 pr-2 pl-0.5 hover:border-ink"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Avatar name={me.name} color={me.avatar_color} size={34} />
        <span className="hidden text-left leading-tight lg:block">
          <span className="block text-sm font-semibold">{me.name}</span>
          <span className="block text-xs text-muted">{ROLE_LABELS[me.role]}</span>
        </span>
      </button>
      {open && (
        <div
          className="card absolute right-0 z-50 mt-2 w-56 overflow-hidden p-1.5"
          role="menu"
          onMouseLeave={() => setOpen(false)}
        >
          <Link href={`/u/${me.id}`} className="block rounded-xl px-3 py-2 text-sm hover:bg-surface-2" onClick={() => setOpen(false)}>
            My profile
          </Link>
          <Link href="/settings" className="block rounded-xl px-3 py-2 text-sm hover:bg-surface-2" onClick={() => setOpen(false)}>
            Edit profile & expertise
          </Link>
          <button
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-2"
            onClick={() => logout.mutate(undefined, { onSuccess: () => router.push("/") })}
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function NavSection({ title, items, pathname }: {
  title: string; items?: { slug: string; name: string; color: string }[]; pathname: string;
}) {
  if (!items || items.length === 0) return null;
  return (
    <div className="mt-5">
      <div className="mb-1.5 px-3 text-xs font-bold tracking-wider text-muted uppercase">{title}</div>
      {items.map((c) => (
        <Link
          key={c.slug}
          href={`/d/${c.slug}`}
          className={clsx(
            "flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm hover:bg-surface-2",
            pathname === `/d/${c.slug}` && "bg-surface-2 font-semibold",
          )}
        >
          <CommunityIcon name={c.name} color={c.color} size={22} />
          <span className="truncate">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}

function CommunityList() {
  const { data: me } = useMe();
  const mine = useMyCommunities(!!me);
  const counties = useCommunities("COUNTY");
  const caucuses = useCommunities("CAUCUS");
  const pathname = usePathname();
  return (
    <>
      <NavSection pathname={pathname} title="Your communities" items={mine.data} />
      <NavSection pathname={pathname} title="State" items={[{ slug: "california", name: "California Democrats", color: "#0015BC" }]} />
      <NavSection pathname={pathname} title="Caucuses" items={caucuses.data} />
      <NavSection pathname={pathname} title="Counties" items={counties.data} />
    </>
  );
}

function LeftNav() {
  const pathname = usePathname();
  return (
    <nav className="sticky top-[72px] hidden h-[calc(100vh-80px)] w-64 shrink-0 overflow-y-auto pr-2 pb-8 lg:block" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={clsx(
              "flex items-center gap-3 rounded-full px-3 py-2 text-[0.95rem] font-medium",
              active ? "border-2 border-ink bg-blue text-on-blue shadow-hard-sm" : "border-2 border-transparent hover:bg-surface-2",
            )}
          >
            <Icon size={18} /> {label}
          </Link>
        );
      })}
      <Suspense>
        <CommunityList />
      </Suspense>
    </nav>
  );
}

function BottomTabs() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Tabs"
    >
      <div className="mx-auto flex max-w-lg justify-around">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          const isPost = href === "/submit";
          return (
            <Link key={href} href={href} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold">
              <span
                className={clsx(
                  "flex h-8 w-12 items-center justify-center rounded-full",
                  isPost ? "border-2 border-ink bg-flag text-white" : active ? "bg-pale text-blue" : "text-muted",
                )}
              >
                <Icon size={19} strokeWidth={2.4} />
              </span>
              <span className={active ? "text-blue" : "text-muted"}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-40 border-b-2 border-ink bg-surface">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4">
          <Link href="/" aria-label="DemoSense home" className="shrink-0">
            <Logo />
          </Link>
          <div className="flex flex-1 justify-center">
            <Suspense>
              <SearchBox />
            </Suspense>
          </div>
          <Link href="/search" className="btn btn-ghost !px-2.5 md:hidden" aria-label="Search">
            <Search size={18} />
          </Link>
          <Link href="/submit" className="btn btn-red hidden sm:inline-flex">
            <Plus size={16} strokeWidth={3} /> Create
          </Link>
          <ThemeToggle />
          <Suspense>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1400px] gap-6 px-4 pt-5 pb-28 lg:pb-12">
        <Suspense fallback={<div className="hidden w-64 shrink-0 lg:block" />}>
          <LeftNav />
        </Suspense>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <Suspense>
        <BottomTabs />
      </Suspense>
    </>
  );
}
