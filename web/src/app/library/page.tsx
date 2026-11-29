import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { LibraryView } from "@/views/collections";

export const metadata: Metadata = { title: "How-to library" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <LibraryView />
    </Suspense>
  );
}
