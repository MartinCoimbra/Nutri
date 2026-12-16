"use client";

import { api } from "@/lib/api-client";
import { addDays, formatNum, isoDate, weekdayShort } from "@/lib/format";
import type { HistoryDay } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Gate } from "./gate";
import { PatientFrame } from "./shells";

export function HistoryScreen() {
  return (
    <Gate role="PATIENT">
      <PatientFrame>
        <HistoryBody />
      </PatientFrame>
    </Gate>
  );
}

function HistoryBody() {
  const today = isoDate(new Date());
  const [selected, setSelected] = useState(today);
  const [days, setDays] = useState<HistoryDay[] | null>(null);
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const fortnight = Array.from({ length: 14 }, (_, index) => addDays(today, index - 13));

  useEffect(() => {
    api<{ days: HistoryDay[] }>(`/api/patient/history?today=${today}`).then((data) => setDays(data.days));
  }, [today]);

  const map = new Map((days ?? []).map((day) => [day.date, day]));
  const current = map.get(selected);
  const logged = fortnight.filter((date) => (map.get(date)?.count ?? 0) > 0);
  const inside = logged.filter((date) => map.get(date)?.over === false);
  const streak = countStreak(today, map);

  return (
    <div className="stack">
      <div className="hello">
        <p className="kicker">Actividad</p>
        <h1>Tus días</h1>
        <p>Un registro de lo que fuiste cargando. No es una nota.</p>
      </div>
      <div className="achievements">
        <article className="stat">
          <b>{streak}</b>
          <span>{streak === 1 ? "día seguido" : "días seguidos"}</span>
        </article>
        <article className="stat">
          <b>{logged.length}</b>
          <span>días con registro</span>
        </article>
        <article className="stat">
          <b>{inside.length}</b>
          <span>dentro del plan</span>
        </article>
      </div>
      <section className="card" style={{ padding: 16 }}>
        <p className="kicker">Esta semana</p>
        <div className="week" aria-label="Porciones de los últimos 7 días">
          {week.map((date) => {
            const info = map.get(date);
            const ratio = info && info.allowed > 0 ? info.consumed / info.allowed : info && info.count > 0 ? 1 : 0;
            const height = info && info.count > 0 ? `${Math.max(8, Math.min(ratio, 1.15) * 100)}%` : "8px";
            return (
              <button key={date} className={date === selected ? "on" : ""} type="button" onClick={() => setSelected(date)}>
                <i className={info?.over ? "hot" : info && info.count > 0 ? "" : "empty"} style={{ height }} />
                <span>{date === today ? "hoy" : weekdayShort(date)}</span>
                <b>{date.slice(-2).replace(/^0/, "")}</b>
              </button>
            );
          })}
        </div>
      </section>
      <article className="card" style={{ padding: 18 }}>
        {!current || current.count === 0 ? (
          <p className="hint">Ese día no tiene comidas registradas.</p>
        ) : (
          <>
            <p className="kicker">{current.over ? "Con un grupo por encima" : "Dentro del plan"}</p>
            <h2 style={{ fontSize: 48 }}>{formatNum(current.consumed)}</h2>
            <p className="hint">porciones registradas{current.allowed ? ` · referencia ${formatNum(current.allowed)}` : ""}</p>
          </>
        )}
        <Link className="btn btn-primary" style={{ marginTop: 14 }} href={selected === today ? "/hoy" : `/hoy?date=${selected}`}>
          Ver y editar el día
        </Link>
      </article>
    </div>
  );
}

function countStreak(today: string, map: Map<string, HistoryDay>) {
  let cursor = (map.get(today)?.count ?? 0) > 0 ? today : addDays(today, -1);
  let streak = 0;
  while ((map.get(cursor)?.count ?? 0) > 0) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
