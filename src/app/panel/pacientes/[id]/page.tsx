import { PlanEditor } from "@/components/plan-editor";
import { Splash } from "@/components/ui";
import { Suspense, use } from "react";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Splash />}>
      <Resolved params={params} />
    </Suspense>
  );
}

function Resolved({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <PlanEditor id={id} />;
}
