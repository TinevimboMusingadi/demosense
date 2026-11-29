import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { DirectoryView } from "@/views/people";

export const metadata: Metadata = { title: "Expertise directory" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <DirectoryView />
    </Suspense>
  );
}
