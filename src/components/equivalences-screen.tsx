"use client";

import { api } from "@/lib/api-client";
import { formatNum, isoDate, suggestedMeal } from "@/lib/format";
import type { DayResponse, PlanResponse } from "@/lib/types";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LogSheet, type LogSave } from "./log-sheet";
import { Empty, Toast } from "./ui";

export function EquivalencesScreen() {
  const params = useSearchParams();
  return <Body groupId={params.get("grupo")} />;
}

function Body({ groupId }: { groupId: string | null }) {
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(groupId || "todos");
  const [foodId, setFoodId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const today = isoDate(new Date());

  useEffect(() => {
    api<PlanResponse>("/api/patient/plan").then(setPlan).catch(() => setPlan(null));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(id);
  }, [toast]);

  if (!plan) return <div className="skel" />;
  if (!plan.plan) return <Empty title="Sin equivalencias" text="Van a aparecer cuando tu nutricionista publique el plan." />;

  const groups = plan.plan.groups;
  const q = query.trim().toLowerCase();
  const active = q || group === "todos" ? groups : groups.filter((item) => item.id === group);

  async function save(input: LogSave) {
    setPending(true);
    try {
      await api<DayResponse>("/api/patient/consumption", {
        method: "POST",
        body: JSON.stringify({ ...input, date: today, today }),
      });
      setToast("Quedó registrado en hoy");
    } finally {
      setPending(false);
    }
  }

  const selected = foodId
    ? groups.flatMap((item) => item.equivalences.map((food) => ({ food, groupId: item.id }))).find((item) => item.food.id === foodId)
    : null;

  return (
    <div className="stack">
      <div className="hello">
        <p className="kicker">Equivalencias</p>
        <h1>¿Qué comiste?</h1>
        <p>Elegí un alimento y registralo en el día de hoy.</p>
      </div>
      <div className="finder">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar alimento" aria-label="Buscar alimento" />
      </div>
      {q && <p className="hint">La búsqueda mira todos los grupos.</p>}
      <div className="chips">
        <button className={group === "todos" ? "chip on" : "chip"} type="button" onClick={() => setGroup("todos")}>
          Todos
        </button>
        {groups.map((item) => (
          <button key={item.id} className={group === item.id ? "chip on" : "chip"} type="button" onClick={() => setGroup(item.id)}>
            {item.name}
          </button>
        ))}
      </div>
      <div className="groups">
      {active.every((item) => item.equivalences.every((food) => !food.foodName.toLowerCase().includes(q))) && (
        <p className="hint">No hay alimentos con ese nombre.</p>
      )}
      {active.map((item) => {
        const foods = item.equivalences.filter((food) => food.foodName.toLowerCase().includes(q));
        if (foods.length === 0) return null;
        return (
          <section key={item.id} className="card" style={{ padding: 16 }}>
            <h2 style={{ fontSize: 26 }}>
              <i className="dot" style={{ background: item.color }} />
              {item.name}
            </h2>
            {foods.map((food) => (
              <button key={food.id} className="choice" style={{ marginTop: 8 }} type="button" onClick={() => setFoodId(food.id)}>
                <span>
                  <b>{food.foodName}</b>
                  {food.notes && <small style={{ display: "block" }}>{food.notes}</small>}
                </span>
                <span style={{ textAlign: "right" }}>
                  <b>{formatNum(food.quantity)} {food.unit}</b>
                  <small style={{ display: "block" }}>{formatNum(food.portions)} porciones</small>
                </span>
              </button>
            ))}
          </section>
        );
      })}
      </div>
      <Toast text={toast} />
      {selected && (
        <LogSheet
          catalog={plan.plan}
          mealType={suggestedMeal()}
          groupId={selected.groupId}
          equivalenceId={selected.food.id}
          pending={pending}
          onClose={() => setFoodId(null)}
          onSave={save}
        />
      )}
    </div>
  );
}
