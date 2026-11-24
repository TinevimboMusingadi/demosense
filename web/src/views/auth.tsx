"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Logo, ShapeCluster } from "@/components/shapes";
import { ErrorBox } from "@/components/ui";
import { api, type County, type User } from "@/lib/api";

const DEMO = [
  { email: "demo@demosense.org", label: "State leader" },
  { email: "county@demosense.org", label: "County chair (Fresno)" },
  { email: "officer@demosense.org", label: "Club officer (Oakland)" },
  { email: "member@demosense.org", label: "Member (Redding)" },
];

