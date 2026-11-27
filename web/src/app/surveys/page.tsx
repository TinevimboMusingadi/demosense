import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { SurveysView } from "@/views/surveys";

export const metadata: Metadata = { title: "Surveys" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <SurveysView />
    </Suspense>
  );
}
