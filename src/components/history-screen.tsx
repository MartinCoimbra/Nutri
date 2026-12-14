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
  const strip = Array.from({ length: 14 }, (_, index) => addDays(today, index - 13));

  useEffect(() => {
    api<{ days: HistoryDay[] }>(`/api/patient/history?today=${today}`).then((data) => setDays(data.days));
  }, [today]);

  const map = new Map((days ?? []).map((day) => [day.date, day]));
  const current = map.get(selected);

  return (
    <div className="stack">
      <div className="hello">
        <p className="kicker">Historial</p>
        <h1>Tus días</h1>
        <p>Lo que ya registraste se conserva, aunque el plan cambie.</p>
      </div>
      <div className="days">
        {strip.map((date) => {
          const info = map.get(date);
          return (
            <button key={date} className={date === selected ? "daychip on" : "daychip"} type="button" onClick={() => setSelected(date)}>
              <span>{date === today ? "hoy" : weekdayShort(date)}</span>
              <b>{date.slice(-2).replace(/^0/, "")}</b>
              <i className={info && info.count > 0 ? "pip" : "pip hidden"} />
            </button>
          );
        })}
      </div>
      <article className="card" style={{ padding: 18 }}>
        {!current || current.count === 0 ? (
          <p className="hint">Ese día no tiene comidas registradas.</p>
        ) : (
          <>
            <p className="kicker">{current.over ? "Con un grupo por encima" : "Resumen"}</p>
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
