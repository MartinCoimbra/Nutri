"use client";

import { api } from "@/lib/api-client";
import { combineItems } from "@/lib/day";
import { addDays, firstName, formatLong, formatNum, greeting, isoDate, isIsoDate, MEAL_LABEL } from "@/lib/format";
import { FREE_GROUP_ID, type DayItem, type DayResponse, type GroupSummary, type MealType } from "@/lib/types";
import type { LogSave } from "./log-sheet";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LogSheet } from "./log-sheet";
import { Bar, Empty, Toast } from "./ui";

export function TodayScreen() {
  const params = useSearchParams();
  return <TodayBody dateParam={params.get("date")} />;
}

function TodayBody({ dateParam }: { dateParam: string | null }) {
  const router = useRouter();
  const today = isoDate(new Date());
  const date = dateParam && isIsoDate(dateParam) && dateParam <= today ? dateParam : today;
  const [day, setDay] = useState<DayResponse | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<"ok" | "bad">("ok");
  const [pending, setPending] = useState(false);
  const [log, setLog] = useState<null | { groupId?: string; equivalenceId?: string; editing?: (DayItem & { ids: string[] }) | null }>(null);
  const [focusGroup, setFocusGroup] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setDay(null);
    setError("");
    api<DayResponse>(`/api/patient/day?date=${date}&today=${today}`)
      .then((data) => {
        if (live) setDay(data);
      })
      .catch((caught) => {
        if (live) setError(caught instanceof Error ? caught.message : "No se pudo cargar el día");
      });
    return () => {
      live = false;
    };
  }, [date, today]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  function go(next: string) {
    router.replace(next === today ? "/hoy" : `/hoy?date=${next}`);
  }

  async function save(input: LogSave) {
    if (!log) return;
    setPending(true);
    try {
      const next = log.editing
        ? await api<DayResponse>(`/api/patient/consumption/${log.editing.id}`, {
            method: "PATCH",
            body: JSON.stringify({ mealType: input.mealType, quantity: input.quantity, today }),
          })
        : await api<DayResponse>("/api/patient/consumption", {
            method: "POST",
            body: JSON.stringify({ ...input, date, today }),
          });
      if (log.editing && log.editing.ids.length > 1) {
        const [, ...extra] = log.editing.ids;
        let latest = next;
        for (const id of extra) {
          latest = await api<DayResponse>(`/api/patient/consumption/${id}?today=${today}`, { method: "DELETE" });
        }
        setDay(latest);
      } else {
        setDay(next);
      }
      setToastTone("ok");
      setToast(log.editing ? "Actualizamos el registro" : "Comida registrada");
      if (log.editing) setLog(null);
    } finally {
      setPending(false);
    }
  }

  async function remove(item: DayItem & { ids?: string[] }) {
    setPending(true);
    try {
      const ids = item.ids?.length ? item.ids : [item.id];
      let latest: DayResponse | null = null;
      for (const id of ids) {
        latest = await api<DayResponse>(`/api/patient/consumption/${id}?today=${today}`, { method: "DELETE" });
      }
      if (latest) setDay(latest);
      setLog(null);
      setToastTone("ok");
      setToast("Eliminamos el registro");
    } catch (caught) {
      setToastTone("bad");
      setToast(caught instanceof Error ? caught.message : "No se pudo eliminar");
    } finally {
      setPending(false);
    }
  }

  if (error) return <p className="error">{error}</p>;
  if (!day) {
    return (
      <div className="stack">
        <div className="skel" />
        <div className="skel" />
        <div className="skel" />
      </div>
    );
  }

  const ratio = day.totals.allowed > 0 ? day.totals.consumed / day.totals.allowed : 0;
  const complete = day.totals.allowed > 0 && day.totals.remaining === 0 && day.totals.overGroups.length === 0;
  const hot = day.totals.consumed > day.totals.allowed + 0.001;
  const shownMeals = day.meals
    .map((meal) => ({
      mealType: meal.mealType,
      items: combineItems(meal.items).filter((item) => !focusGroup || item.groupId === focusGroup),
    }))
    .filter((meal) => meal.items.length > 0);

  return (
    <>
      <div className="stack day">
        <div className="day-head">
          <div className="hello">
            <p className="kicker">{greeting()}</p>
            <h1>{firstName(day.patientName)}</h1>
            <p>{day.nutritionistName}</p>
          </div>
          <div className="day-tools">
            <div className="datebar">
              <button className="icon-btn" type="button" aria-label="Día anterior" onClick={() => go(addDays(date, -1))}>
                ‹
              </button>
              <div style={{ textAlign: "center" }}>
                <strong>{date === today ? "Hoy" : formatLong(date)}</strong>
                {date === today && <div className="hint">{formatLong(date)}</div>}
              </div>
              <button className="icon-btn" type="button" aria-label="Día siguiente" disabled={date >= today} onClick={() => go(addDays(date, 1))}>
                ›
              </button>
            </div>
            {day.catalog && (
              <button className="btn btn-primary desk-add" type="button" onClick={() => setLog({})}>
                Registrar comida
              </button>
            )}
            {day.catalog && day.catalog.freeFoods.length > 0 && (
              <Link className="btn btn-ghost" href="/libre">
                Consumo libre
              </Link>
            )}
          </div>
        </div>

        {day.unseen && day.version > 0 && (
          <div className="banner good">
            <div>
              <b>{day.version === 1 ? "Tu nutricionista publicó tu plan." : `Tu plan se actualizó · versión ${day.version}`}</b>
              <p>{day.changeSummary || "Hay una versión nueva para consultar."}</p>
            </div>
            <button
              className="btn"
              type="button"
              onClick={() => {
                void api("/api/patient/ack", { method: "POST" }).then(() => setDay({ ...day, unseen: false }));
              }}
            >
              Entendido
            </button>
          </div>
        )}

        {!day.catalog && (
          <Empty title="Tu plan está en camino" text="Cuando tu nutricionista publique el plan, vas a ver las porciones de cada grupo y vas a poder registrar comidas." />
        )}

        <div className="day-board">
          <div className="day-main">
        {day.catalog && (
          <section className="hero">
            <Ring ratio={ratio} hot={hot} label={`${formatNum(day.totals.consumed)} de ${formatNum(day.totals.allowed)} porciones`} />
            <div className="hero-copy">
              <span className="kicker">{complete ? "Día completo" : hot ? "Por encima del plan" : "Disponibles hoy"}</span>
              <div className="hero-num">
                <span className="num" key={day.totals.remaining}>
                  {formatNum(day.totals.remaining)}
                </span>
              </div>
              <small>
                {formatNum(day.totals.consumed)} de {formatNum(day.totals.allowed)} porciones
              </small>
            </div>
          </section>
        )}

        {day.totals.overGroups.length > 0 && (
          <div className="banner">
            <div>
              <b>Pasaste la porción en {day.totals.overGroups.join(", ")}</b>
              <p>Es un aviso para tu registro, no una evaluación. Podés seguir cargando comidas.</p>
            </div>
          </div>
        )}

        {day.groups.length > 0 && (
          <div className="groups">
            {day.groups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                onAdd={() => setLog({ groupId: group.id })}
                onSee={() => setFocusGroup(group.id)}
              />
            ))}
          </div>
        )}
          </div>
        <section className="day-side" id="comiste">
          <div className="ghead">
            <h2 style={{ fontSize: 32 }}>{day.live ? "Hoy comiste" : "Ese día"}</h2>
            {focusGroup && (
              <button className="linkish" type="button" onClick={() => setFocusGroup(null)}>
                Ver todo
              </button>
            )}
          </div>
          {focusGroup && <p className="hint">{day.groups.find((group) => group.id === focusGroup)?.name}</p>}
          {shownMeals.length === 0 && <p className="hint">{focusGroup ? "Todavía no registraste este grupo." : "Todavía no hay comidas en este día."}</p>}
          {shownMeals.map((meal) => (
            <div className="meal" key={meal.mealType}>
              <h3>{MEAL_LABEL[meal.mealType]}</h3>
              {meal.items.map((item) => (
                <article className="food" key={item.ids.join("-")}>
                  <div>
                    <b>{item.foodName}</b>
                    <span style={{ display: "block" }}>
                      {formatNum(item.quantity)} {item.quantityUnit} · {item.groupName}
                    </span>
                  </div>
                  <div className="food-actions">
                    <b>{item.groupId === FREE_GROUP_ID ? "libre" : formatNum(item.portions)}</b>
                    <button className="text-btn" type="button" onClick={() => setLog({ editing: item, equivalenceId: item.equivalenceId, groupId: item.groupId })}>
                      Editar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ))}
        </section>
        </div>
      </div>

      {day.catalog && (
        <button className="fab" type="button" aria-label="Registrar comida" onClick={() => setLog({})}>
          +
        </button>
      )}
      <Toast text={toast} tone={toastTone} />
      {focusGroup && (
        <GroupEaten
          name={day.groups.find((group) => group.id === focusGroup)?.name || "Este grupo"}
          meals={shownMeals}
          onClose={() => setFocusGroup(null)}
          onEdit={(item) => {
            setFocusGroup(null);
            setLog({ editing: item, equivalenceId: item.equivalenceId, groupId: item.groupId });
          }}
          onAdd={() => {
            const id = focusGroup;
            setFocusGroup(null);
            setLog({ groupId: id });
          }}
        />
      )}
      {log && day.catalog && (
        <LogSheet
          catalog={day.catalog}
          mealType={log.editing?.mealType || "LUNCH"}
          groupId={log.groupId}
          equivalenceId={log.equivalenceId}
          editing={log.editing}
          pending={pending}
          onClose={() => setLog(null)}
          onDelete={log.editing ? () => remove(log.editing as DayItem) : undefined}
          onSave={save}
        />
      )}
    </>
  );
}

function GroupEaten({
  name,
  meals,
  onClose,
  onEdit,
  onAdd,
}: {
  name: string;
  meals: { mealType: MealType; items: Array<DayItem & { ids: string[] }> }[];
  onClose: () => void;
  onEdit: (item: DayItem & { ids: string[] }) => void;
  onAdd: () => void;
}) {
  return (
    <>
      <button className="scrim" aria-label="Cerrar" onClick={onClose} type="button" />
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="eaten-title">
        <div className="handle" />
        <header className="sheet-head">
          <div>
            <p className="kicker">Lo que comiste</p>
            <h2 id="eaten-title">{name}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} type="button" aria-label="Cerrar">
            ×
          </button>
        </header>
        <div className="sheet-body">
          {meals.length === 0 && <p className="hint">Todavía no registraste este grupo.</p>}
          {meals.map((meal) => (
            <div className="meal" key={meal.mealType}>
              <h3>{MEAL_LABEL[meal.mealType]}</h3>
              {meal.items.map((item) => (
                <article className="food" key={item.ids.join("-")}>
                  <div>
                    <b>{item.foodName}</b>
                    <span style={{ display: "block" }}>
                      {formatNum(item.quantity)} {item.quantityUnit}
                    </span>
                  </div>
                  <div className="food-actions">
                    <b>{formatNum(item.portions)}</b>
                    <button className="text-btn" type="button" onClick={() => onEdit(item)}>
                      Editar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ))}
        </div>
        <div className="sheet-actions">
          <button className="btn btn-primary btn-block" type="button" onClick={onAdd}>
            Registrar en este grupo
          </button>
        </div>
      </section>
    </>
  );
}

function GroupCard({ group, onAdd, onSee }: { group: GroupSummary; onAdd: () => void; onSee: () => void }) {
  const ratio = group.limit > 0 ? group.consumed / group.limit : group.consumed > 0 ? 1 : 0;
  const amount = group.status === "met" ? formatNum(group.limit) : formatNum(Math.abs(group.remaining));
  const caption = group.archived ? "del registro anterior" : group.status === "over" ? "de más" : group.status === "met" ? "completas" : "disponibles";
  return (
    <article className="gcard" data-status={group.status}>
      <div className="ghead">
        <h2>
          <i className="dot" style={{ background: group.color }} />
          {group.name}
        </h2>
        <div className="remain">
          {amount}
          <small>{caption}</small>
        </div>
      </div>
      <Bar value={ratio} />
      <div className="meta">
        <span>
          {formatNum(group.consumed)} de {formatNum(group.limit)} porciones
        </span>
        {!group.archived && (
          <button className="linkish" type="button" onClick={onAdd}>
            Registrar
          </button>
        )}
      </div>
      {group.status === "over" && <p className="warn">Pasaste la porción de este grupo. Podés seguir registrando.</p>}
      <button className="linkish" type="button" onClick={onSee}>
        Lo que comiste
      </button>
    </article>
  );
}

function Ring({ ratio, hot, label }: { ratio: number; hot: boolean; label: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const radius = 52;
  const circ = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(ratio, 1));
  return (
    <svg className="ring" viewBox="0 0 140 140" role="img" aria-label={label}>
      <circle className="ring-track" cx="70" cy="70" r={radius} />
      <circle className={hot ? "ring-fg hot" : "ring-fg"} cx="70" cy="70" r={radius} strokeDasharray={circ} strokeDashoffset={on ? circ * (1 - pct) : circ} />
    </svg>
  );
}
