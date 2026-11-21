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

