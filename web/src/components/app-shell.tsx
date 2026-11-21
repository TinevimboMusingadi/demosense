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

