import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { CalendarView } from "@/views/ops";

export const metadata: Metadata = { title: "Calendar" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <CalendarView />
    </Suspense>
  );
}
