import { Suspense } from "react";
import { HomeView } from "@/views/home";
import { PostSkeleton } from "@/components/ui";

export default function HomePage() {
  return (
    <Suspense fallback={<PostSkeleton />}>
      <HomeView />
    </Suspense>
  );
}
