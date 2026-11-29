import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { OppositionView } from "@/views/collections";

export const metadata: Metadata = { title: "Opposition watch" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <OppositionView />
    </Suspense>
  );
}
