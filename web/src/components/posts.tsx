"use client";

import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowBigDown, ArrowBigUp, EyeOff, MapPin, MessageSquare, Share2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Post } from "@/lib/api";
import { ISSUE_TAGS, POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { compact, prettyEnum, timeAgo } from "@/lib/format";
import { useFeed, useMe, useVote, type FeedParams } from "@/lib/hooks";
import { CommunityIcon, EmptyState, ErrorBox, PostSkeleton, SeverityBadge, TagChip, TypeBadge } from "./ui";

