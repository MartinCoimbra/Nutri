"use client";

import { api } from "@/lib/api-client";
import { isoDate } from "@/lib/format";
import type { Overview } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Gate } from "./gate";
import { PanelFrame } from "./shells";

export function PatientsScreen() {
  return (
    <Gate role="NUTRITIONIST">
      <PanelFrame>
        <Body />
      </PanelFrame>
    </Gate>
  );
}

function Body() {
  const router = useRouter();
  const [data, setData] = useState<Overview | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function load() {
    api<Overview>(`/api/nutritionist/overview?today=${isoDate(new Date())}`).then(setData);
  }

  useEffect(() => {
    load();
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const created = await api<{ id: string }>("/api/nutritionist/patients", { method: "POST", body: JSON.stringify(form) });
      router.push(`/panel/pacientes/${created.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo crear");
      setPending(false);
    }
  }

  if (!data) return <div className="skel" />;
  const q = query.trim().toLowerCase();
  const patients = data.patients.filter((patient) => `${patient.name} ${patient.email}`.toLowerCase().includes(q));

  return (
    <div className="desk stack">
      <div className="hello">
        <p className="kicker">{data.stats.patients} en tu cartera</p>
        <h1>Pacientes</h1>
      </div>
      <div className="finder">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar paciente" aria-label="Buscar paciente" />
      </div>
      <button className="btn btn-primary" type="button" onClick={() => setOpen((value) => !value)}>
        {open ? "Cerrar" : "Nuevo paciente"}
      </button>
      {open && (
        <form className="card" style={{ padding: 16, display: "grid", gap: 10 }} onSubmit={(event) => void create(event)}>
          <label className="field">
            <span>Nombre</span>
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label className="field">
            <span>Correo</span>
            <input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
          </label>
          <label className="field">
            <span>Contraseña de acceso</span>
            <input value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required minLength={6} />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" disabled={pending} type="submit">
            {pending ? "Creando…" : "Crear y armar el plan"}
          </button>
        </form>
      )}
      <div className="people">
      {patients.length === 0 && <p className="hint">No hay pacientes con ese nombre o correo.</p>}
      {patients.map((patient) => (
        <article className="card patient-row" key={patient.id}>
          <a className="patient-id" href={`/panel/pacientes/${patient.id}`}>
            <div className="avatar">{patient.name.slice(0, 1)}</div>
            <div>
              <h3>{patient.name}</h3>
              <p>{patient.email}</p>
              <WeekMarks week={patient.tracking.week} />
            </div>
          </a>
          <div className="pills">
            <span className={patient.status === "ACTIVE" ? "pill" : "pill off"}>{patient.status === "ACTIVE" ? "Activo" : "Inactivo"}</span>
            {!patient.hasPlan && <span className="pill wait">Sin plan</span>}
            {patient.pending && <span className="pill wait">Sin publicar</span>}
            {patient.hasPlan && <span className="pill">Versión {patient.version}</span>}
            <a className="pill" href={`/panel/pacientes/${patient.id}/seguimiento`}>
              Seguimiento
            </a>
          </div>
        </article>
      ))}
      </div>
    </div>
  );
}

const DAY_LETTER = ["D", "L", "M", "X", "J", "V", "S"];

function WeekMarks({ week }: { week: { date: string; count: number; over: boolean }[] }) {
  const logged = week.filter((day) => day.count > 0).length;
  const caption = logged === 0 ? "Sin registros" : `${logged} de 7 días`;
  return (
    <div className="week-marks" aria-label={`Esta semana, ${caption}`}>
      <div className="week-dots" aria-hidden="true">
        {week.map((day) => {
          const [year, month, date] = day.date.split("-").map(Number);
          const letter = DAY_LETTER[new Date(year, month - 1, date).getDay()];
          return (
            <span key={day.date}>
              {letter}
              <i className={day.over ? "hot" : day.count > 0 ? "on" : ""} />
            </span>
          );
        })}
      </div>
      <em>{caption}</em>
    </div>
  );
}
