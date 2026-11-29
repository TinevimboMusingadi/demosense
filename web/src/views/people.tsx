"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { MapPin, Search } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FeedView } from "@/components/posts";
import { Avatar, EmptyState, ErrorBox, PageHeader, Skeleton } from "@/components/ui";
import { api, type County, type User } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/constants";
import { useMe } from "@/lib/hooks";

const AVAIL: Record<string, string> = { volunteer: "Volunteer", paid: "Paid work", both: "Volunteer or paid", none: "Not available" };

