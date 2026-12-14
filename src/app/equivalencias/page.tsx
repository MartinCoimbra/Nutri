import { EquivalencesScreen } from "@/components/equivalences-screen";
import { Splash } from "@/components/ui";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <EquivalencesScreen />
    </Suspense>
  );
}
