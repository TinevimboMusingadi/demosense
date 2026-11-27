import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { SurveyDetailView } from "@/views/surveys";

export const metadata: Metadata = { title: "Survey" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <SurveyDetailView />
    </Suspense>
  );
}
