"use client";

import { api } from "@/lib/api-client";
import { formatShort } from "@/lib/format";
import type { ImportResult } from "@/lib/import-types";
import type { Equivalence, FoodGroup, PatientDetail, PlanContent } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Gate } from "./gate";
import { PanelFrame } from "./shells";
import { Toast } from "./ui";

const COLORS = ["#e0a23a", "#3d8b5f", "#e07a5f", "#6aa6d8", "#c46b6b", "#c6a15a", "#7d6bb5", "#d47a9a"];

export function PlanEditor({ id }: { id: string }) {
  return (
    <Gate role="NUTRITIONIST">
      <PanelFrame>
        <Editor id={id} />
      </PanelFrame>
    </Gate>
  );
}

function Editor({ id }: { id: string }) {
  const [detail, setDetail] = useState<PatientDetail | null>(null);
  const [draft, setDraft] = useState<PlanContent | null>(null);
  const [saved, setSaved] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [summary, setSummary] = useState("");
  const [incoming, setIncoming] = useState<ImportResult | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    api<PatientDetail>(`/api/nutritionist/patients/${id}`)
      .then((data) => {
        setDetail(data);
        setDraft(data.plan.draft);
        setSaved(JSON.stringify(data.plan.draft));
        setName(data.patient.name);
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "No se pudo abrir el paciente"));
  }, [id]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(id);
  }, [toast]);

  if (error) return <p className="error">{error}</p>;
  if (!detail || !draft) return <div className="skel" />;

  const dirty = JSON.stringify(draft) !== saved;
  const patient = detail.patient;

  function updateGroup(groupId: string, patch: Partial<FoodGroup>) {
    setDraft((current) => current && { ...current, groups: current.groups.map((group) => (group.id === groupId ? { ...group, ...patch } : group)) });
  }

  function updateFood(groupId: string, foodId: string, patch: Partial<Equivalence>) {
    setDraft((current) =>
      current && {
        ...current,
        groups: current.groups.map((group) =>
          group.id === groupId
            ? { ...group, equivalences: group.equivalences.map((food) => (food.id === foodId ? { ...food, ...patch } : food)) }
            : group,
        ),
      },
    );
  }

  async function saveProfile(status?: "ACTIVE" | "INACTIVE") {
    await api(`/api/nutritionist/patients/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name, status: status ?? patient.status }),
    });
    setDetail({ ...detail!, patient: { ...patient, name, status: status ?? patient.status } });
    setToast("Ficha actualizada");
  }

  async function saveDraft() {
    const problem = validate(draft!);
    if (problem) {
      setError(problem);
      return;
    }
    setPending(true);
    setError("");
    try {
      await api(`/api/nutritionist/patients/${id}/draft`, { method: "PUT", body: JSON.stringify({ draft }) });
      setSaved(JSON.stringify(draft));
      setToast("Borrador guardado");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo guardar");
    } finally {
      setPending(false);
    }
  }

  function applyImport(result: ImportResult) {
    setDraft(result.plan);
    setWarnings(result.warnings);
    setIncoming(null);
    setError("");
    setToast("Quedó en el borrador. Revisalo y guardá cuando esté bien.");
  }

  async function onFile(file: File | undefined) {
    if (!file || !draft) return;
    setPending(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("patientName", patient.name);
      const result = await api<ImportResult>("/api/nutritionist/import", { method: "POST", body });
      const empty = draft.groups.length === 0 && draft.freeFoods.length === 0 && !draft.indications.trim();
      if (empty) applyImport(result);
      else setIncoming(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo leer el archivo");
    } finally {
      setPending(false);
    }
  }

  async function downloadExample() {
    const res = await fetch("/api/nutritionist/import/template");
    if (!res.ok) {
      setError("No se pudo descargar el Excel de ejemplo");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nutritrack-plan-ejemplo.xlsx";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function publish() {
    const problem = validate(draft!);
    if (problem) {
      setError(problem);
      return;
    }
    if (draft!.groups.length === 0) {
      setError("Agregá al menos un grupo antes de publicar");
      return;
    }
    setPending(true);
    setError("");
    try {
      const result = await api<{ version: number }>(`/api/nutritionist/patients/${id}/publish`, {
        method: "POST",
        body: JSON.stringify({ draft, changeSummary: summary }),
      });
      const fresh = await api<PatientDetail>(`/api/nutritionist/patients/${id}`);
      setDetail(fresh);
      setDraft(fresh.plan.draft);
      setSaved(JSON.stringify(fresh.plan.draft));
      setPublishing(false);
      setSummary("");
      setToast(`${patient.name.split(" ")[0]} ya ve la versión ${result.version}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo publicar");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="desk editor">
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Link className="linkish" href="/panel/pacientes">
          ← Pacientes
        </Link>
        <Link className="linkish" href={`/panel/pacientes/${id}/seguimiento`}>
          Ver seguimiento
        </Link>
      </div>
      <div className="hello">
        <p className="kicker">{patient.status === "ACTIVE" ? "Paciente activo" : "Paciente inactivo"}</p>
        <h1>{patient.name}</h1>
        <p>{patient.email}</p>
      </div>
      <div className="card" style={{ padding: 16, display: "grid", gap: 10 }}>
        <label className="field">
          <span>Nombre</span>
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn" type="button" onClick={() => void saveProfile()}>
            Guardar ficha
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => void saveProfile(patient.status === "ACTIVE" ? "INACTIVE" : "ACTIVE")}>
            {patient.status === "ACTIVE" ? "Desactivar" : "Activar"}
          </button>
        </div>
      </div>

      <section className="card" style={{ padding: 16, display: "grid", gap: 10 }}>
        <p className="kicker">Traer un plan</p>
        <p className="hint">Subí el PDF o un Excel .xlsx. Si el Excel no coincide con la estructura, descargá el ejemplo y completalo. Nada se publica hasta que lo revises y publiques.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn" type="button" onClick={() => void downloadExample()}>
            Descargar Excel de ejemplo
          </button>
          <label className="btn btn-ghost">
            Subir Excel
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={pending}
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <label className="btn btn-ghost">
            Subir PDF
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={pending}
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
        </div>
        {incoming && (
          <div className="banner">
            <div>
              <b>
                Se leyeron {incoming.stats.groups} grupos, {incoming.stats.foods} alimentos y {incoming.stats.freeFoods} de consumo libre
              </b>
              <p>{incoming.plan.groups.map((group) => group.name).join(" · ")}</p>
              <p>Esto reemplaza el borrador de esta pantalla. Lo que ya está publicado sigue igual.</p>
            </div>
            <button className="btn btn-primary" type="button" onClick={() => applyImport(incoming)}>
              Reemplazar borrador
            </button>
          </div>
        )}
        {warnings.length > 0 && (
          <ul className="import-notes">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" style={{ padding: 16, display: "grid", gap: 10 }}>
        <p className="kicker">{detail.plan.version > 0 ? `Publicado · versión ${detail.plan.version}` : "Todavía no publicado"}</p>
        <label className="field">
          <span>Nombre del plan</span>
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className="field">
          <span>Descripción</span>
          <textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
        </label>
        <label className="field">
          <span>Indicaciones</span>
          <textarea value={draft.indications} onChange={(event) => setDraft({ ...draft, indications: event.target.value })} />
        </label>
        <label className="field">
          <span>WhatsApp para dudas</span>
          <input
            inputMode="tel"
            placeholder="59899123456"
            value={draft.whatsapp ?? ""}
            onChange={(event) => setDraft({ ...draft, whatsapp: event.target.value })}
          />
          <small className="hint">Código de país, sin espacios. El paciente lo ve como un botón de dudas. Hay que publicar el plan para que aparezca.</small>
        </label>
        {detail.plan.pending && !dirty && <p className="hint">Hay cambios guardados que {patient.name.split(" ")[0]} todavía no ve.</p>}
        {dirty && <p className="hint">Hay cambios sin guardar en este borrador.</p>}
      </section>

      <div className="group-grid">
      {draft.groups.map((group) => (
        <article className="card group-edit" key={group.id}>
          <div className="ghead">
            <h2 style={{ fontSize: 28 }}>Grupo</h2>
            <button className="text-btn" type="button" onClick={() => setDraft({ ...draft, groups: draft.groups.filter((item) => item.id !== group.id) })}>
              Quitar
            </button>
          </div>
          <input value={group.name} placeholder="Nombre del grupo" onChange={(event) => updateGroup(group.id, { name: event.target.value })} />
          <div className="swatches">
            {COLORS.map((color) => (
              <button key={color} className={group.color === color ? "swatch on" : "swatch"} style={{ background: color }} type="button" aria-label={color} onClick={() => updateGroup(group.id, { color })} />
            ))}
          </div>
          <div className="split">
            <label className="field">
              <span>Porciones por día</span>
              <input type="number" min="0" step="0.5" value={group.dailyPortionLimit} onChange={(event) => updateGroup(group.id, { dailyPortionLimit: Number(event.target.value) })} />
            </label>
            <label className="field">
              <span>Unidad</span>
              <input value={group.unit} onChange={(event) => updateGroup(group.id, { unit: event.target.value })} />
            </label>
          </div>
          <textarea placeholder="Descripción opcional" value={group.description} onChange={(event) => updateGroup(group.id, { description: event.target.value })} />
          {group.equivalences.map((food) => (
            <div className="eq" key={food.id}>
              <input placeholder="Alimento" value={food.foodName} onChange={(event) => updateFood(group.id, food.id, { foodName: event.target.value })} />
              <div className="split">
                <input type="number" min="0" step="0.5" aria-label="Cantidad" value={food.quantity} onChange={(event) => updateFood(group.id, food.id, { quantity: Number(event.target.value) })} />
                <input aria-label="Unidad" value={food.unit} onChange={(event) => updateFood(group.id, food.id, { unit: event.target.value })} />
                <input type="number" min="0" step="0.5" aria-label="Porciones" value={food.portions} onChange={(event) => updateFood(group.id, food.id, { portions: Number(event.target.value) })} />
              </div>
              <button className="text-btn" type="button" onClick={() => updateGroup(group.id, { equivalences: group.equivalences.filter((item) => item.id !== food.id) })}>
                Quitar alimento
              </button>
            </div>
          ))}
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() =>
              updateGroup(group.id, {
                equivalences: [...group.equivalences, { id: crypto.randomUUID(), foodName: "", quantity: 1, unit: "unidad", portions: 1, notes: "" }],
              })
            }
          >
            Agregar alimento
          </button>
        </article>
      ))}
      </div>

      <button
        className="btn"
        type="button"
        onClick={() =>
          setDraft({
            ...draft,
            groups: [
              ...draft.groups,
              {
                id: crypto.randomUUID(),
                name: "",
                description: "",
                dailyPortionLimit: 1,
                unit: "porción",
                displayOrder: draft.groups.length,
                color: COLORS[draft.groups.length % COLORS.length],
                equivalences: [],
              },
            ],
          })
        }
      >
        Agregar grupo
      </button>

      <section className="card" style={{ padding: 16, display: "grid", gap: 10 }}>
        <h2 style={{ fontSize: 28 }}>Consumo libre</h2>
        <p className="hint">Solo lo que definas acá. No se completa solo.</p>
        {draft.freeFoods.map((food) => (
          <div className="eq" key={food.id}>
            <input placeholder="Nombre" value={food.name} onChange={(event) => setDraft({ ...draft, freeFoods: draft.freeFoods.map((item) => (item.id === food.id ? { ...item, name: event.target.value } : item)) })} />
            <input placeholder="Descripción" value={food.description} onChange={(event) => setDraft({ ...draft, freeFoods: draft.freeFoods.map((item) => (item.id === food.id ? { ...item, description: event.target.value } : item)) })} />
            <button className="text-btn" type="button" onClick={() => setDraft({ ...draft, freeFoods: draft.freeFoods.filter((item) => item.id !== food.id) })}>
              Quitar
            </button>
          </div>
        ))}
        <button className="btn btn-ghost" type="button" onClick={() => setDraft({ ...draft, freeFoods: [...draft.freeFoods, { id: crypto.randomUUID(), name: "", description: "", notes: "" }] })}>
          Agregar consumo libre
        </button>
      </section>

      {detail.plan.versions.length > 0 && (
        <section className="card" style={{ padding: 16 }}>
          <p className="kicker">Historial</p>
          <div className="timeline" style={{ marginTop: 12 }}>
            {detail.plan.versions.map((version) => (
              <article key={version.id}>
                <i />
                <div>
                  <b>Versión {version.version}</b>
                  <p className="hint">
                    {formatShort(version.publishedAt.slice(0, 10))} · {version.changeSummary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {error && <p className="error">{error}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="btn" type="button" disabled={!dirty || pending} onClick={() => void saveDraft()}>
          Guardar borrador
        </button>
        <button className="btn btn-primary" type="button" disabled={pending} onClick={() => setPublishing(true)}>
          Publicar para {patient.name.split(" ")[0]}
        </button>
      </div>
      <p className="hint">Al publicar, el paciente ve la versión nueva. Lo que ya registró conserva las porciones de ese momento. El día de hoy pasa a medirse con los límites nuevos.</p>
      <Toast text={toast} />
      {publishing && (
        <>
          <button className="scrim" type="button" aria-label="Cerrar" onClick={() => setPublishing(false)} />
          <section className="sheet" role="dialog" aria-modal="true">
            <div className="handle" />
            <h2>Publicar plan</h2>
            <p className="hint" style={{ margin: "8px 0 12px" }}>
              {patient.name.split(" ")[0]} va a ver estos grupos y porciones. Los registros anteriores no se reescriben.
            </p>
            <label className="field">
              <span>Qué cambió</span>
              <textarea value={summary} placeholder="Por ejemplo: ajusté las frutas a 3 porciones." onChange={(event) => setSummary(event.target.value)} />
            </label>
            <button className="btn btn-primary btn-block" style={{ marginTop: 12 }} type="button" disabled={pending} onClick={() => void publish()}>
              {pending ? "Publicando…" : "Publicar ahora"}
            </button>
          </section>
        </>
      )}
    </div>
  );
}

function validate(plan: PlanContent) {
  if (!plan.name.trim()) return "Poné un nombre al plan";
  for (const group of plan.groups) {
    if (!group.name.trim()) return "Cada grupo necesita un nombre";
    if (!Number.isFinite(group.dailyPortionLimit) || group.dailyPortionLimit < 0) return "Revisá las porciones diarias";
    for (const food of group.equivalences) {
      if (!food.foodName.trim()) return "Cada alimento necesita un nombre";
      if (!food.unit.trim()) return "Cada alimento necesita una unidad";
      if (!(food.quantity > 0) || !(food.portions > 0)) return "Las cantidades tienen que ser mayores a cero";
    }
  }
  for (const food of plan.freeFoods) {
    if (!food.name.trim()) return "El consumo libre necesita un nombre";
  }
  return "";
}
