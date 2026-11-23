"use client";

import { useQueryClient } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { api, type Comment } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useComments, useMe } from "@/lib/hooks";
import { VoteButtons } from "./posts";
import { Avatar, ErrorBox, Skeleton } from "./ui";

type Node = Comment & { children: Node[] };

