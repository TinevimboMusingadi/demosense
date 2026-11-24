import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { CommunityView } from "@/views/community";

export const metadata: Metadata = { title: "Community" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <CommunityView />
    </Suspense>
  );
}
