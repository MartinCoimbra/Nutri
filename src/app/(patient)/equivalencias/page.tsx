import { EquivalencesScreen } from "@/components/equivalences-screen";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={<div className="skel" />}>
      <EquivalencesScreen />
    </Suspense>
  );
}
