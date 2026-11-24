import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { PostView } from "@/views/post";

export const metadata: Metadata = { title: "Post" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <PostView />
    </Suspense>
  );
}
