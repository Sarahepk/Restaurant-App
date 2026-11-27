"use client";

export default function ErrorPanel({ reset }: { reset: () => void }) {
  return (
    <main className="shell workspace">
      <section className="panel">
        <h1>Reservierungen</h1>
        <p className="muted">Die Reservierungen konnten gerade nicht geladen werden.</p>
        <button className="secondary mt-4" type="button" onClick={reset}>Erneut laden</button>
      </section>
    </main>
  );
}
