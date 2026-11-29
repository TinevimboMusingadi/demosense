import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { ProfileView } from "@/views/people";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <ProfileView />
    </Suspense>
  );
}
