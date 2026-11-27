import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { DashboardView } from "@/views/dashboard";

export const metadata: Metadata = { title: "Leadership dashboard" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <DashboardView />
    </Suspense>
  );
}
