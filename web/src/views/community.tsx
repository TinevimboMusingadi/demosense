"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, HeartPulse, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ShapeCluster } from "@/components/shapes";
import { FeedView } from "@/components/posts";
import { Rail, RailCard } from "@/components/rail";
import { CommunityIcon, ErrorBox, Skeleton } from "@/components/ui";
import { api, type ClubHealthRow, type CommunityDetail, type EventItem } from "@/lib/api";
import { useMe } from "@/lib/hooks";

const KIND_LABEL: Record<string, string> = {
  CLUB: "Democratic club",
  COUNTY: "County committee",
  STATE: "State party",
  CAUCUS: "Caucus",
  TOPIC: "Topic",
};

