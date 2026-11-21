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

