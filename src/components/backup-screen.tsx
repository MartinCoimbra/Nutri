"use client";

import { api } from "@/lib/api-client";
import { useState } from "react";
import { Gate } from "./gate";
import { PanelFrame } from "./shells";

export function BackupScreen() {
  return (
    <Gate role="NUTRITIONIST">
      <PanelFrame>
        <Body />
      </PanelFrame>
    </Gate>
  );
}

function Body() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"users" | "plans" | "all" | null>(null);

  async function restore(kind: "users" | "plans" | "all", files: File[]) {
    if (files.length === 0) return;
    const label = kind === "all" ? "usuarios y planes" : kind === "users" ? "usuarios y registros" : "planes";
    if (!window.confirm(`Esto va a restaurar los ${label}. ¿Seguimos?`)) return;
    setPending(kind);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      for (const file of files) body.append("file", file);
      const result = await api<{ patients?: number; plans?: number; meals?: number; logs?: number }>(
        kind === "all" ? "/api/nutritionist/backup" : `/api/nutritionist/backup/${kind}`,
        { method: "POST", body },
      );
      const parts = [];
      if (result.patients != null) parts.push(`${result.patients} pacientes`);
      if (result.meals != null) parts.push(`${result.meals} comidas`);
      if (result.logs != null) parts.push(`${result.logs} registros`);
      if (result.plans != null) parts.push(`${result.plans} planes`);
      setMessage(parts.length ? `Listo: ${parts.join(", ")}.` : "Listo.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo restaurar");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="desk stack">
      <div className="hello">
        <p className="kicker">Copia de seguridad</p>
        <h1>Bajar y restaurar</h1>
        <p>Bajá dos Excel fáciles de leer: uno con los planes y otro con los pacientes y lo que registraron. Los códigos internos van ocultos a la derecha, para poder volver a subirlos.</p>
      </div>

      <section className="card" style={{ padding: 18, display: "grid", gap: 12 }}>
        <p className="kicker">Planes alimentarios</p>
        <p className="hint">Incluye borrador, plan publicado, grupos, equivalencias y versiones.</p>
        <a className="btn btn-primary" href="/api/nutritionist/backup/plans">
          Descargar planes
        </a>
        <label className="btn btn-ghost">
          {pending === "plans" ? "Restaurando…" : "Subir Excel de planes"}
          <input
            type="file"
            accept=".xlsx"
            disabled={pending !== null}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void restore("plans", file ? [file] : []);
            }}
          />
        </label>
      </section>

      <section className="card" style={{ padding: 18, display: "grid", gap: 12 }}>
        <p className="kicker">Usuarios y datos</p>
        <p className="hint">Incluye pacientes, comidas y registros. Las claves de acceso van ocultas: no compartas el archivo.</p>
        <a className="btn btn-primary" href="/api/nutritionist/backup/users">
          Descargar usuarios
        </a>
        <label className="btn btn-ghost">
          {pending === "users" ? "Restaurando…" : "Subir Excel de usuarios"}
          <input
            type="file"
            accept=".xlsx"
            disabled={pending !== null}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void restore("users", file ? [file] : []);
            }}
          />
        </label>
      </section>

      <section className="card" style={{ padding: 18, display: "grid", gap: 12 }}>
        <p className="kicker">Restaurar todo</p>
        <p className="hint">Elegí los dos Excel juntos. Primero carga usuarios y después planes.</p>
        <label className="btn btn-primary">
          {pending === "all" ? "Restaurando…" : "Subir todo"}
          <input
            type="file"
            accept=".xlsx"
            multiple
            disabled={pending !== null}
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              void restore("all", files);
            }}
          />
        </label>
      </section>
      {message && <p className="hint">{message}</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
