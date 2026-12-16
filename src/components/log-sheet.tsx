"use client";

import { formatNum, MEAL_LABEL, parseAmount, suggestedMeal } from "@/lib/format";
import { portionsForQuantity, scaleQuantity } from "@/lib/portions";
import type { DayItem, MealType, PlanContent } from "@/lib/types";
import { MEAL_TYPES } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

const presets = [0.5, 1, 1.5, 2];

export function LogSheet({
  catalog,
  mealType,
  groupId,
  equivalenceId,
  editing,
  pending,
  onClose,
  onDelete,
  onSave,
}: {
  catalog: PlanContent;
  mealType: MealType;
  groupId?: string;
  equivalenceId?: string;
  editing?: DayItem | null;
  pending: boolean;
  onClose: () => void;
  onDelete?: () => Promise<void>;
  onSave: (input: { mealType: MealType; equivalenceId: string; quantity: number }) => Promise<void>;
}) {
  const initialFood = equivalenceId || editing?.equivalenceId || "";
  const [meal, setMeal] = useState<MealType>(editing?.mealType || mealType);
  const [group, setGroup] = useState(groupId || "");
  const [foodId, setFoodId] = useState(initialFood);
  const [step, setStep] = useState<"group" | "food" | "amount">(initialFood ? "amount" : groupId ? "food" : "group");
  const [query, setQuery] = useState("");
  const [custom, setCustom] = useState(editing ? String(editing.quantity).replace(".", ",") : "");
  const [chosen, setChosen] = useState<number | null>(editing ? null : 1);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const selectedGroup = catalog.groups.find((item) => item.id === (group || editing?.groupId));
  const food = useMemo(() => {
    for (const item of catalog.groups) {
      const found = item.equivalences.find((equivalence) => equivalence.id === foodId);
      if (found) return { group: item, equivalence: found };
    }
    return null;
  }, [catalog.groups, foodId]);

  const quantity = food
    ? chosen !== null
      ? scaleQuantity(food.equivalence.quantity, chosen)
      : parseAmount(custom)
    : parseAmount(custom);

  const portions =
    food && quantity && quantity > 0
      ? portionsForQuantity(food.equivalence, quantity)
      : editing && quantity && quantity > 0 && editing.quantity > 0
        ? portionsForQuantity({ quantity: editing.quantity, portions: editing.portions }, quantity)
        : null;

  useEffect(() => {
    if (!editing) setMeal(suggestedMeal());
  }, [editing]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const foods = (selectedGroup?.equivalences ?? []).filter((item) => item.foodName.toLowerCase().includes(query.trim().toLowerCase()));

  async function confirm() {
    if (!foodId || !quantity || quantity <= 0 || portions === null) {
      setError("Elegí una cantidad mayor a cero");
      return;
    }
    setError("");
    try {
      await onSave({ mealType: meal, equivalenceId: foodId, quantity });
      if (editing) {
        onClose();
        return;
      }
      setSaved(`Sumamos ${formatNum(portions)} porciones. Podés cargar otro.`);
      setFoodId("");
      setQuery("");
      setChosen(1);
      setCustom("");
      setStep(group ? "food" : "group");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo guardar");
    }
  }

  return (
    <>
      <button className="scrim" aria-label="Cerrar" onClick={onClose} type="button" />
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="log-title">
        <div className="handle" />
        <header className="sheet-head">
          <div>
            <p className="kicker">{editing ? "Editar registro" : "Registrar"}</p>
            <h2 id="log-title">Comida</h2>
          </div>
          <button className="icon-btn" onClick={onClose} type="button" aria-label="Cerrar">
            ×
          </button>
        </header>
        <>
            {saved && <p className="notice">{saved}</p>}
            <div className="chips" aria-label="Horario">
              {MEAL_TYPES.map((type) => (
                <button key={type} className={meal === type ? "chip on" : "chip"} type="button" onClick={() => setMeal(type)}>
                  {MEAL_LABEL[type]}
                </button>
              ))}
            </div>
            <div className="sheet-body">
              {step === "group" && (
                <div className="step" key="group">
                  {catalog.groups.map((item) => (
                    <button
                      key={item.id}
                      className="choice"
                      type="button"
                      onClick={() => {
                        setGroup(item.id);
                        setStep("food");
                      }}
                    >
                      <span>
                        <i className="dot" style={{ background: item.color }} />
                        <b>{item.name}</b>
                      </span>
                      <small>{formatNum(item.dailyPortionLimit)} por día</small>
                    </button>
                  ))}
                </div>
              )}
              {step === "food" && (
                <div className="step" key="food">
                  <button className="linkish" type="button" onClick={() => setStep("group")}>
                    ← Grupos
                  </button>
                  <div className="search">
                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar alimento" autoFocus />
                  </div>
                  {foods.map((item) => (
                    <button
                      key={item.id}
                      className="choice"
                      type="button"
                      onClick={() => {
                        setFoodId(item.id);
                        setChosen(1);
                        setCustom("");
                        setStep("amount");
                      }}
                    >
                      <span>
                        <b>{item.foodName}</b>
                        <small style={{ display: "block" }}>
                          {formatNum(item.quantity)} {item.unit}
                        </small>
                      </span>
                      <b>{formatNum(item.portions)} porc.</b>
                    </button>
                  ))}
                  {foods.length === 0 && <p className="hint">No hay alimentos con ese nombre en este grupo.</p>}
                </div>
              )}
              {step === "amount" && (
                <div className="step" key="amount">
                  <button
                    className="linkish"
                    type="button"
                    onClick={() => {
                      setStep(selectedGroup ? "food" : "group");
                    }}
                  >
                    ← Alimentos
                  </button>
                  <div>
                    <h3 className="serif" style={{ fontSize: 28 }}>{food?.equivalence.foodName || editing?.foodName}</h3>
                    <p className="hint">
                      {food
                        ? `${formatNum(food.equivalence.quantity)} ${food.equivalence.unit} = ${formatNum(food.equivalence.portions)} porción`
                        : "Este alimento ya no está en el plan. La porción se recalcula sobre lo que habías registrado."}
                    </p>
                  </div>
                  {food && (
                    <>
                    <p className="hint">Estas opciones son porciones, no la cantidad del alimento.</p>
                    <div className="seg" aria-label="Porciones">
                      {presets.map((preset) => (
                        <button
                          key={preset}
                          className={chosen === preset ? "on" : ""}
                          type="button"
                          onClick={() => {
                            setChosen(preset);
                            setCustom("");
                          }}
                        >
                          {formatNum(preset)}
                        </button>
                      ))}
                    </div>
                    </>
                  )}
                  <label className="field">
                    <span>Cantidad exacta {food ? `(${food.equivalence.unit})` : editing ? `(${editing.quantityUnit})` : ""}</span>
                    <input
                      inputMode="decimal"
                      value={chosen !== null && food ? formatNum(scaleQuantity(food.equivalence.quantity, chosen)) : custom}
                      onChange={(event) => {
                        setChosen(null);
                        setCustom(event.target.value);
                      }}
                    />
                  </label>
                  <div className="preview">
                    <strong key={portions ?? 0}>{portions ? formatNum(portions) : "0"}</strong>
                    <span>porciones de {food?.group.name || editing?.groupName}</span>
                  </div>
                  {error && <p className="error">{error}</p>}
                </div>
              )}
            </div>
            {step === "amount" && (
              <div className="step" style={{ gap: 8 }}>
                <button className="btn btn-primary btn-block" type="button" disabled={pending} onClick={() => void confirm()}>
                  {pending ? "Guardando…" : editing ? "Guardar cambios" : `Sumar a ${MEAL_LABEL[meal].toLowerCase()}`}
                </button>
                {editing && onDelete && (
                  <button className="btn btn-danger btn-block" type="button" disabled={pending} onClick={() => void onDelete()}>
                    Eliminar registro
                  </button>
                )}
              </div>
            )}
            {!editing && (
              <button className="btn btn-block" type="button" onClick={onClose}>
                Listo
              </button>
            )}
        </>
      </section>
    </>
  );
}
