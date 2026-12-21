"use client";

import { api } from "@/lib/api-client";
import { addDays, formatNum, formatShort, isoDate, MEAL_LABEL, weekdayShort } from "@/lib/format";
import type { HistoryDay, Overview, PatientProgress } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Gate } from "./gate";
import { PanelFrame } from "./shells";

export function ProgressListScreen() {
  return (
    <Gate role="NUTRITIONIST">
      <PanelFrame>
        <ListBody />
      </PanelFrame>
    </Gate>
  );
}

export function ProgressScreen({ id }: { id: string }) {
  return (
    <Gate role="NUTRITIONIST">
      <PanelFrame>
        <DetailBody id={id} />
      </PanelFrame>
    </Gate>
  );
}

function ListBody() {
  const [data, setData] = useState<Overview | null>(null);
  useEffect(() => {
    api<Overview>(`/api/nutritionist/overview?today=${isoDate(new Date())}`).then(setData);
  }, []);
  if (!data) return <div className="skel" />;
  return (
    <div className="desk stack">
      <div className="hello">
        <p className="kicker">Seguimiento</p>
        <h1>Cómo vienen</h1>
        <p>Registro de los últimos días. No es una evaluación.</p>
      </div>
      <div className="people">
        {data.patients.map((patient) => (
          <Link className="card track-card" key={patient.id} href={`/panel/pacientes/${patient.id}/seguimiento`}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div className="avatar">{patient.name.slice(0, 1)}</div>
              <div>
                <h3>{patient.name}</h3>
                <p>
                  {patient.tracking.lastLog ? `Último registro ${formatShort(patient.tracking.lastLog)}` : "Todavía no registró comidas"}
                </p>
              </div>
            </div>
            <MiniWeek week={patient.tracking.week} />
            <div className="pills">
              <span className="pill">{patient.tracking.streak} de racha</span>
              <span className="pill">{patient.tracking.weekLogged} días esta semana</span>
              <span className="pill">{patient.tracking.weekInside} dentro del plan</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function DetailBody({ id }: { id: string }) {
  const today = isoDate(new Date());
  const [data, setData] = useState<PatientProgress | null>(null);
  const [selected, setSelected] = useState(today);
  const [error, setError] = useState("");
  const week = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const fortnight = Array.from({ length: 14 }, (_, index) => addDays(today, index - 13));

  useEffect(() => {
    api<PatientProgress>(`/api/nutritionist/patients/${id}/progress?today=${today}`)
      .then(setData)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "No se pudo cargar el seguimiento"));
  }, [id, today]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <div className="skel" />;

  const map = new Map(data.days.map((day) => [day.date, day]));
  const current = map.get(selected);
  const logged = fortnight.filter((date) => (map.get(date)?.count ?? 0) > 0);
  const inside = logged.filter((date) => map.get(date)?.over === false);
  const streak = countStreak(today, map);
  const best = bestStreak(data.days);

  return (
    <div className="desk stack">
      <Link className="linkish" href={`/panel/pacientes/${id}`}>
        ← Plan de {data.patient.name.split(" ")[0]}
      </Link>
      <div className="hello">
        <p className="kicker">Seguimiento</p>
        <h1>{data.patient.name}</h1>
        <p>Lo que fue registrando. Sirve para conversar, no para poner una nota.</p>
      </div>
      <div className="achievements">
        <article className="stat">
          <b>{streak}</b>
          <span>{streak === 1 ? "día de racha" : "días de racha"}</span>
        </article>
        <article className="stat">
          <b>{best}</b>
          <span>mejor racha</span>
        </article>
        <article className="stat">
          <b>{inside.length}</b>
          <span>dentro del plan</span>
        </article>
      </div>
      <section className="card" style={{ padding: 16 }}>
        <p className="kicker">Últimos 14 días</p>
        <div className="streak-row" aria-label="Días con registro">
          {fortnight.map((date) => {
            const info = map.get(date);
            const on = (info?.count ?? 0) > 0;
            return (
              <button key={date} className={date === selected ? "on" : on ? "lit" : ""} type="button" aria-label={date} onClick={() => setSelected(date)}>
                <i />
                <span>{date.slice(-2).replace(/^0/, "")}</span>
              </button>
            );
          })}
        </div>
        <p className="hint" style={{ marginTop: 10 }}>
          {logged.length} {logged.length === 1 ? "día con registro" : "días con registro"} en estas dos semanas.
        </p>
      </section>
      <section className="card" style={{ padding: 16 }}>
        <p className="kicker">Porciones de la semana</p>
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
      <DayDetail day={current} />
    </div>
  );
}

function DayDetail({ day }: { day: HistoryDay | undefined }) {
  if (!day || day.count === 0) {
    return (
      <article className="card" style={{ padding: 18 }}>
        <p className="hint">Ese día no tiene comidas registradas.</p>
      </article>
    );
  }
  return (
    <article className="card" style={{ padding: 18 }}>
      <p className="kicker">{day.over ? "Con un grupo por encima" : "Dentro del plan"}</p>
      <h2 style={{ fontSize: 48 }}>{formatNum(day.consumed)}</h2>
      <p className="hint">
        porciones registradas{day.allowed ? ` · referencia ${formatNum(day.allowed)}` : ""}
        {` · ${day.meals.length} ${day.meals.length === 1 ? "comida" : "comidas"}`}
      </p>
      <div className="compose">
        <p className="kicker">Composición del día</p>
        {day.groups.map((group) => {
          const ratio = group.limit > 0 ? group.consumed / group.limit : 0;
          return (
            <div className="compose-row" key={group.id}>
              <div className="ghead">
                <span>
                  <i className="dot" style={{ background: group.color }} />
                  {group.name}
                </span>
                <b>
                  {formatNum(group.consumed)} / {formatNum(group.limit)}
                </b>
              </div>
              <div className="gbar">
                <span style={{ width: `${Math.max(0, Math.min(ratio, 1)) * 100}%`, background: group.color }} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="compose">
        <p className="kicker">Por comida</p>
        {day.meals.map((meal) => (
          <div className="meal-break" key={meal.mealType}>
            <div className="ghead">
              <b>{MEAL_LABEL[meal.mealType]}</b>
              <span>{formatNum(meal.portions)} porc.</span>
            </div>
            {meal.groups.length > 0 && <p className="hint">{meal.groups.map((group) => `${group.name} ${formatNum(group.consumed)}`).join(" · ")}</p>}
            {meal.foods.length > 0 && <p>{meal.foods.join(", ")}</p>}
          </div>
        ))}
      </div>
      {day.free.length > 0 && <p className="hint" style={{ marginTop: 12 }}>Consumo libre: {day.free.join(", ")}</p>}
    </article>
  );
}

export function MiniWeek({ week }: { week: { date: string; consumed: number; allowed: number; count: number; over: boolean }[] }) {
  return (
    <div className="mini-week" aria-hidden="true">
      {week.map((day) => {
        const ratio = day.allowed > 0 ? day.consumed / day.allowed : day.count > 0 ? 1 : 0;
        const height = day.count > 0 ? `${Math.max(12, Math.min(ratio, 1) * 100)}%` : "8%";
        return <i key={day.date} className={day.over ? "hot" : day.count > 0 ? "" : "empty"} style={{ height }} />;
      })}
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

function bestStreak(days: HistoryDay[]) {
  const logged = days.filter((day) => day.count > 0).map((day) => day.date).sort();
  let best = 0;
  let run = 0;
  let previous = "";
  for (const date of logged) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}
