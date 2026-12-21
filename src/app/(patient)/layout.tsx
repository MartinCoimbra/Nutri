"use client";

import { Gate } from "@/components/gate";
import { PatientFrame } from "@/components/shells";

export default function PatientLayout({ children }: { children: React.ReactNode }) {
  return (
    <Gate role="PATIENT">
      <PatientFrame>{children}</PatientFrame>
    </Gate>
  );
}
