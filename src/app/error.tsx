"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="app login">
      <section className="card" style={{ padding: 24 }}>
        <h1>Algo se trabó</h1>
        <p className="hint" style={{ margin: "8px 0 16px" }}>
          Podés reintentar. Si sigue pasando, volvé a entrar.
        </p>
        <button className="btn btn-primary" type="button" onClick={reset}>
          Reintentar
        </button>
      </section>
    </main>
  );
}
