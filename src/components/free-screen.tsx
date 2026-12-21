"use client";

import { api } from "@/lib/api-client";
import { isoDate } from "@/lib/format";
import type { DayResponse, FreeFood, PlanResponse } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LogSheet, type LogSave } from "./log-sheet";
import { Empty, Toast } from "./ui";

export function FreeScreen() {
  return <FreeBody />;
}

function FreeBody() {
  const [data, setData] = useState<PlanResponse | null>(null);
  const [picked, setPicked] = useState<FreeFood | null>(null);
  const [pending, setPending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const today = isoDate(new Date());

  useEffect(() => {
    api<PlanResponse>("/api/patient/plan").then(setData);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [toast]);

  async function save(input: LogSave) {
    setPending(true);
    try {
      await api<DayResponse>("/api/patient/consumption", {
        method: "POST",
        body: JSON.stringify({ ...input, date: today, today }),
      });
      setToast("Quedó anotado en hoy");
    } finally {
      setPending(false);
    }
  }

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
        <p>Podés anotar lo que comiste de esta lista. No se descuenta de ningún grupo.</p>
      </div>
      {foods.length === 0 && <Empty title="Nada en esta lista" text="Si tu plan incluye alimentos libres, van a aparecer acá. No se asignan solos." />}
      <div className="groups">
        {foods.map((food) => (
          <article className="card" key={food.id} style={{ padding: 18 }}>
            <h2 style={{ fontSize: 28 }}>{food.name}</h2>
            {food.description && <p className="hint" style={{ marginTop: 6 }}>{food.description}</p>}
            {food.notes && <p style={{ marginTop: 8 }}>{food.notes}</p>}
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="button" onClick={() => setPicked(food)}>
              Anotar
            </button>
          </article>
        ))}
      </div>
      <Toast text={toast} />
      {picked && data.plan && (
        <LogSheet
          catalog={data.plan}
          mealType="LUNCH"
          freeFood={picked}
          pending={pending}
          onClose={() => setPicked(null)}
          onSave={save}
        />
      )}
    </div>
  );
}
