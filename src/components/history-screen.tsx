"use client";

import { api } from "@/lib/api-client";
import { addDays, formatNum, isoDate, MEAL_LABEL, weekdayShort } from "@/lib/format";
import type { HistoryDay } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";

export function HistoryScreen() {
  return <HistoryBody />;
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
  const best = bestStreak(days ?? []);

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
        <div className="streak-row" aria-label="Racha de los últimos 14 días">
          {fortnight.map((date) => {
            const info = map.get(date);
            const on = (info?.count ?? 0) > 0;
            return (
              <button
                key={date}
                className={date === selected ? "on" : on ? "lit" : ""}
                type="button"
                aria-label={date}
                onClick={() => setSelected(date)}
              >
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
            <p className="hint">
              porciones registradas{current.allowed ? ` · referencia ${formatNum(current.allowed)}` : ""}
              {` · ${current.meals.length} ${current.meals.length === 1 ? "comida" : "comidas"}`}
            </p>
            <div className="compose">
              <p className="kicker">Composición del día</p>
              {current.groups.map((group) => {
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
              {current.meals.map((meal) => (
                <div className="meal-break" key={meal.mealType}>
                  <div className="ghead">
                    <b>{MEAL_LABEL[meal.mealType]}</b>
                    <span>{formatNum(meal.portions)} porc.</span>
                  </div>
                  {meal.groups.length > 0 && (
                    <p className="hint">
                      {meal.groups.map((group) => `${group.name} ${formatNum(group.consumed)}`).join(" · ")}
                    </p>
                  )}
                  {meal.foods.length > 0 && <p>{meal.foods.join(", ")}</p>}
                </div>
              ))}
            </div>
            {current.free.length > 0 && (
              <p className="hint" style={{ marginTop: 12 }}>
                Consumo libre: {current.free.join(", ")}
              </p>
            )}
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
