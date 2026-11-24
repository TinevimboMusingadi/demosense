"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CommentForm, CommentTree } from "@/components/comments";
import { PostMeta, VoteButtons } from "@/components/posts";
import { AlertsCard, Rail, RailCard } from "@/components/rail";
import { CommunityIcon, ErrorBox, PostSkeleton, SeverityBadge, TagChip, TypeBadge } from "@/components/ui";
import { api, type Post } from "@/lib/api";
import { POST_TYPES, type PostTypeKey } from "@/lib/constants";
import { prettyEnum } from "@/lib/format";
import { useMe, usePost } from "@/lib/hooks";

