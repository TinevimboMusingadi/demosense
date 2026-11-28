"use client";

/* Purpose-built views over the feed: opposition archive, how-to library, and search. */

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { BookOpen, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { HBar } from "@/components/charts";
import { FeedView, PostCard } from "@/components/posts";
import { Rail, RailCard } from "@/components/rail";
import { EmptyState, PageHeader, PostSkeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { prettyEnum } from "@/lib/format";
import { useFeed, useMe } from "@/lib/hooks";

const MEDIA = ["mail", "tv", "digital", "radio", "text", "in_person", "signage", "other"];

