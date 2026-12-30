"use client";

import { api } from "@/lib/api-client";
import { whatsappHref } from "@/lib/format";
import type { PlanResponse } from "@/lib/types";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { rememberUser, useUser } from "./gate";
import { Icon, Mark } from "./ui";

const patientLinks = [
  { href: "/hoy", label: "Hoy", icon: "sun" as const },
  { href: "/plan", label: "Plan", icon: "plan" as const },
  { href: "/equivalencias", label: "Equivalencias", icon: "search" as const },
  { href: "/historial", label: "Actividad", icon: "cal" as const },
];

export function PatientFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="app app-patient">
      <aside className="rail">
        <div className="rail-brand brand-row">
          <Mark size={40} />
          <span>Modo Nutri</span>
        </div>
        <nav className="dock" aria-label="Secciones">
          {patientLinks.map((link) => (
            <Link key={link.href} href={link.href} className={path === link.href ? "on" : ""}>
              <Icon name={link.icon} />
              {link.label}
            </Link>
          ))}
        </nav>
        <Doubts />
        <button className="rail-exit text-btn" onClick={() => logout()} type="button">
          Salir
        </button>
      </aside>
      <div className="patient-main">
        <header className="topbar">
          <div className="brand-row">
            <Mark size={36} />
            <span>Modo Nutri</span>
          </div>
          <button className="text-btn" onClick={() => logout()} type="button">
            Salir
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function PanelFrame({ children }: { children: React.ReactNode }) {
  const user = useUser();
  const path = usePathname();
  const home = path === "/panel";
  return (
    <div className="app app-desk">
      <aside className="side">
        <div className="brand-row">
          <Mark size={40} />
          <span>Modo Nutri</span>
        </div>
        <div>
          <p className="kicker">Panel</p>
          <strong>{user.name}</strong>
        </div>
        <Link className={home ? "btn btn-primary" : "btn btn-ghost"} href="/panel">
          Resumen
        </Link>
        <Link className={path.startsWith("/panel/pacientes") && !path.endsWith("/seguimiento") ? "btn btn-primary" : "btn btn-ghost"} href="/panel/pacientes">
          Pacientes
        </Link>
        <Link className={path.startsWith("/panel/seguimiento") || path.endsWith("/seguimiento") ? "btn btn-primary" : "btn btn-ghost"} href="/panel/seguimiento">
          Seguimiento
        </Link>
        <Link className={path.startsWith("/panel/respaldo") ? "btn btn-primary" : "btn btn-ghost"} href="/panel/respaldo">
          Copia de seguridad
        </Link>
        <button className="text-btn" style={{ justifySelf: "start" }} onClick={() => logout()} type="button">
          Salir
        </button>
      </aside>
      <div>
        <header className="mobile-top">
          <div className="brand-row">
            <Mark size={36} />
            <span>Modo Nutri</span>
          </div>
          <button className="text-btn" onClick={() => logout()} type="button">
            Salir
          </button>
        </header>
        {children}
      </div>
      <nav className="dock mini-dock" aria-label="Panel">
        <Link href="/panel" className={home ? "on" : ""}>
          <Icon name="home" />
          Resumen
        </Link>
        <Link href="/panel/pacientes" className={path.startsWith("/panel/pacientes") && !path.endsWith("/seguimiento") ? "on" : ""}>
          <Icon name="people" />
          Pacientes
        </Link>
        <Link href="/panel/seguimiento" className={path.startsWith("/panel/seguimiento") || path.endsWith("/seguimiento") ? "on" : ""}>
          <Icon name="cal" />
          Seguimiento
        </Link>
        <Link href="/panel/respaldo" className={path.startsWith("/panel/respaldo") ? "on" : ""}>
          <Icon name="plan" />
          Copia
        </Link>
      </nav>
    </div>
  );
}

function Doubts() {
  const [href, setHref] = useState("");
  useEffect(() => {
    api<PlanResponse>("/api/patient/plan")
      .then((data) => setHref(whatsappHref(data.plan?.whatsapp ?? "", "Hola, tengo una duda del plan.")))
      .catch(() => setHref(""));
  }, []);
  if (!href) return null;
  return (
    <a className="ask" href={href} target="_blank" rel="noreferrer">
      Dudas
    </a>
  );
}

async function logout() {
  rememberUser(null);
  await api("/api/auth/logout", { method: "POST" });
  window.location.href = "/";
}
