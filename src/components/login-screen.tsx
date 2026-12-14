"use client";

import { api } from "@/lib/api-client";
import type { PublicUser } from "@/lib/types";
import { useEffect, useState } from "react";
import { Mark, Splash } from "./ui";

const demos =
  process.env.NODE_ENV === "production"
    ? []
    : [
        { role: "Paciente", name: "Ana López", email: "ana@nutritrack.app", password: "ana123" },
        { role: "Nutricionista", name: "Lucía Fernández", email: "lucia@nutritrack.app", password: "lucia123" },
        { role: "Sin plan", name: "Joaquín Pérez", email: "joaquin@nutritrack.app", password: "joaquin123" },
      ];

export function LoginScreen() {
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<{ user: PublicUser }>("/api/auth/me")
      .then((data) => {
        window.location.href = data.user.role === "NUTRITIONIST" ? "/panel" : "/hoy";
      })
      .catch(() => setReady(true));
  }, []);

  async function submit(nextEmail = email, nextPassword = password) {
    setPending(true);
    setError("");
    try {
      const data = await api<{ user: PublicUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      window.location.href = data.user.role === "NUTRITIONIST" ? "/panel" : "/hoy";
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo entrar");
      setPending(false);
    }
  }

  if (!ready) return <Splash />;

  return (
    <main className="login">
      <section className="login-hero">
        <div className="brand-row" style={{ marginBottom: 22 }}>
          <Mark />
          <span>NutriTrack</span>
        </div>
        <p className="kicker">Seguimiento nutricional</p>
        <h1>
          Tu plan,
          <br />
          <em>en claro.</em>
        </h1>
        <p>Registrá lo que comés y mirá, al toque, cuánto te queda de cada grupo.</p>
      </section>
      <form
        className="login-card"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h2 style={{ fontSize: 36 }}>Entrar</h2>
        <label className="field">
          <span>Correo</span>
          <input autoComplete="username" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@correo.com" />
        </label>
        <label className="field">
          <span>Contraseña</span>
          <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={pending} type="submit">
          {pending ? "Entrando…" : "Entrar"}
        </button>
        {demos.length > 0 && (
        <div className="demos">
          <p className="kicker">Cuentas de demostración</p>
          {demos.map((demo) => (
            <button
              key={demo.email}
              className="demo"
              type="button"
              onClick={() => {
                setEmail(demo.email);
                setPassword(demo.password);
                void submit(demo.email, demo.password);
              }}
            >
              <span>
                <b>{demo.name}</b>
                <small>{demo.role}</small>
              </span>
              <small>
                {demo.email}
                <br />
                {demo.password}
              </small>
            </button>
          ))}
        </div>
        )}
      </form>
    </main>
  );
}
