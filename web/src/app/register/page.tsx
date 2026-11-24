import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { RegisterView } from "@/views/auth";

export const metadata: Metadata = { title: "Join" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <RegisterView />
    </Suspense>
  );
}
