import { TodayScreen } from "@/components/today-screen";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={<div className="skel" />}>
      <TodayScreen />
    </Suspense>
  );
}
