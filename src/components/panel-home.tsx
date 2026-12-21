"use client";

import { api } from "@/lib/api-client";
import { firstName, formatShort, isoDate } from "@/lib/format";
import type { Overview } from "@/lib/types";
import Link from "next/link";
import { ClinicCharts, MiniWeek } from "./progress-screen";
import { useEffect, useState } from "react";
import { Gate } from "./gate";
import { PanelFrame } from "./shells";

export function PanelHome() {
  return (
    <Gate role="NUTRITIONIST">
      <PanelFrame>
        <HomeBody />
      </PanelFrame>
    </Gate>
  );
}

function HomeBody() {
  const [data, setData] = useState<Overview | null>(null);
  useEffect(() => {
    api<Overview>(`/api/nutritionist/overview?today=${isoDate(new Date())}`).then(setData);
  }, []);
  if (!data) return <div className="skel" />;
  const stats = [
    ["Pacientes", data.stats.patients],
    ["Activos", data.stats.active],
    ["Sin plan", data.stats.withoutPlan],
    ["Por publicar", data.stats.pending],
  ] as const;
  return (
    <div className="desk stack">
      <div className="hello">
        <p className="kicker">Hola, {firstName(data.nutritionistName)}</p>
        <h1>Tu consultorio</h1>
        <p>Estos números son para organizarte. No evalúan a tus pacientes.</p>
      </div>
      <div className="stats">
        {stats.map(([label, value]) => (
          <article className="stat" key={label}>
            <b className="num">{value}</b>
            <span>{label}</span>
          </article>
        ))}
      </div>
      <ClinicCharts patients={data.patients} today={isoDate(new Date())} />
      <section className="card" style={{ padding: 18 }}>
        <div className="ghead">
          <p className="kicker">Cómo vienen</p>
          <Link className="linkish" href="/panel/seguimiento">
            Ver seguimiento
          </Link>
        </div>
        <div className="people" style={{ marginTop: 12 }}>
          {data.patients.length === 0 && <p className="hint">Todavía no hay pacientes.</p>}
          {data.patients.slice(0, 4).map((patient) => (
            <Link className="card person" key={patient.id} href={`/panel/pacientes/${patient.id}/seguimiento`}>
              <div>
                <b>{patient.name}</b>
                <p className="hint">
                  {patient.tracking.weekLogged} {patient.tracking.weekLogged === 1 ? "día" : "días"} esta semana · racha {patient.tracking.streak}
                </p>
              </div>
              <MiniWeek week={patient.tracking.week} />
            </Link>
          ))}
        </div>
      </section>
      <section className="card" style={{ padding: 18 }}>
        <p className="kicker">Últimas publicaciones</p>
        <div className="timeline" style={{ marginTop: 12 }}>
          {data.recent.length === 0 && <p className="hint">Todavía no publicaste un plan.</p>}
          {data.recent.map((item) => (
            <article key={item.id}>
              <i />
              <div>
                <Link href={`/panel/pacientes/${item.patientId}`}>
                  <b>{item.patientName}</b>
                </Link>
                <p className="hint">
                  Versión {item.version}
                  {item.publishedAt ? ` · ${formatShort(item.publishedAt.slice(0, 10))}` : ""} · {item.changeSummary}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <Link className="btn btn-primary" href="/panel/pacientes">
        Ver pacientes
      </Link>
    </div>
  );
}
