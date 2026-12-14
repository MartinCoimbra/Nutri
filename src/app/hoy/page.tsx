import { TodayScreen } from "@/components/today-screen";
import { Splash } from "@/components/ui";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <TodayScreen />
    </Suspense>
  );
}
