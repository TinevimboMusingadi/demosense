import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { HelpView } from "@/views/ops";

export const metadata: Metadata = { title: "Help center" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <HelpView />
    </Suspense>
  );
}
