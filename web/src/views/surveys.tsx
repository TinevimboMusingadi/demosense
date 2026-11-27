"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CheckCircle2, ClipboardList, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PostMeta } from "@/components/posts";
import { EmptyState, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { api, type QuestionResult, type Survey, type SurveyQuestion } from "@/lib/api";
import { useMe } from "@/lib/hooks";

