import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { SettingsView } from "@/views/people";

export const metadata: Metadata = { title: "Your profile" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <SettingsView />
    </Suspense>
  );
}
