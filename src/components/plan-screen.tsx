"use client";

import { api } from "@/lib/api-client";
import { formatNum, formatShort } from "@/lib/format";
import type { PlanResponse } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Gate } from "./gate";
import { PatientFrame } from "./shells";
import { Empty } from "./ui";

export function PlanScreen() {
  return (
    <Gate role="PATIENT">
      <PatientFrame>
        <PlanBody />
      </PatientFrame>
    </Gate>
  );
}

function PlanBody() {
  const [data, setData] = useState<PlanResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<PlanResponse>("/api/patient/plan")
      .then(setData)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "No se pudo cargar el plan"));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <div className="skel" />;
  if (!data.plan) return <Empty title="Sin plan publicado" text="Cuando se publique, vas a ver tus grupos, porciones y equivalencias." />;

  return (
    <div className="stack">
      <div className="hello">
        <p className="kicker">Versión {data.version}</p>
        <h1>{data.plan.name}</h1>
        <p>{data.plan.description}</p>
      </div>
      {data.unseen && (
        <div className="banner good">
          <div>
            <b>Hay una modificación nueva</b>
            <p>{data.changeSummary}</p>
          </div>
          <button className="btn" type="button" onClick={() => void api("/api/patient/ack", { method: "POST" }).then(() => setData({ ...data, unseen: false }))}>
            Entendido
          </button>
        </div>
      )}
      {data.publishedAt && <p className="hint">Publicado {formatShort(data.publishedAt.slice(0, 10))} · {data.changeSummary}</p>}
      <div className="groups">
      {data.plan.groups.map((group) => (
        <article className="card" key={group.id} style={{ padding: 16 }}>
          <div className="ghead">
            <h2 style={{ fontSize: 28 }}>
              <i className="dot" style={{ background: group.color }} />
              {group.name}
            </h2>
            <div className="remain">
              {formatNum(group.dailyPortionLimit)}
              <small>por día</small>
            </div>
          </div>
          {group.description && <p className="hint">{group.description}</p>}
          <div>
            {group.equivalences.slice(0, 3).map((food) => (
              <div className="food-line" key={food.id}>
                <b>{food.foodName}</b>
                <span>
                  {formatNum(food.quantity)} {food.unit} · {formatNum(food.portions)} porc.
                </span>
              </div>
            ))}
          </div>
          <Link className="linkish" href={`/equivalencias?grupo=${group.id}`}>
            Ver las {group.equivalences.length} equivalencias
          </Link>
        </article>
      ))}
      </div>
      {data.plan.indications && (
        <article className="card" style={{ padding: 16 }}>
          <p className="kicker">Indicaciones</p>
          <p style={{ marginTop: 8, lineHeight: 1.5 }}>{data.plan.indications}</p>
        </article>
      )}
      <Link className="btn btn-primary" href="/libre">
        Consumo libre
      </Link>
    </div>
  );
}
