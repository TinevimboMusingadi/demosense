import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { SubmitView } from "@/views/submit";

export const metadata: Metadata = { title: "Create a post" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <SubmitView />
    </Suspense>
  );
}
