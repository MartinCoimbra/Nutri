"use client";

import { api } from "@/lib/api-client";
import type { PlanResponse } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Gate } from "./gate";
import { PatientFrame } from "./shells";
import { Empty } from "./ui";

export function FreeScreen() {
  return (
    <Gate role="PATIENT">
      <PatientFrame>
        <FreeBody />
      </PatientFrame>
    </Gate>
  );
}

function FreeBody() {
  const [data, setData] = useState<PlanResponse | null>(null);
  useEffect(() => {
    api<PlanResponse>("/api/patient/plan").then(setData);
  }, []);
  if (!data) return <div className="skel" />;
  const foods = data.plan?.freeFoods ?? [];
  return (
    <div className="stack">
      <Link className="linkish" href="/plan">
        ← Volver al plan
      </Link>
      <div className="hello">
        <p className="kicker">Sin porciones</p>
        <h1>Consumo libre</h1>
        <p>Solo lo que definió tu nutricionista. No se descuenta de ningún grupo.</p>
      </div>
      {foods.length === 0 && <Empty title="Nada en esta lista" text="Si tu plan incluye alimentos libres, van a aparecer acá. No se asignan solos." />}
      <div className="groups">
      {foods.map((food) => (
        <article className="card" key={food.id} style={{ padding: 18 }}>
          <h2 style={{ fontSize: 28 }}>{food.name}</h2>
          {food.description && <p className="hint" style={{ marginTop: 6 }}>{food.description}</p>}
          {food.notes && <p style={{ marginTop: 8 }}>{food.notes}</p>}
        </article>
      ))}
      </div>
    </div>
  );
}
