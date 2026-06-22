"use client";

import { useActionState, useEffect, useState } from "react";

type SaveState = { ok: boolean };
type Action = (prev: SaveState, formData: FormData) => Promise<SaveState>;

type MatchItem = { id: number; label: string; group: string };

function ResultRow({
  match,
  result,
  action,
}: {
  match: MatchItem;
  result?: { home_score: number; away_score: number };
  action: Action;
}) {
  const [state, formAction, pending] = useActionState(action, { ok: false });
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (state.ok) {
      setShowSuccess(true);
      const timer = setTimeout(() => setShowSuccess(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [state]);

  return (
    <form
      action={formAction}
      className="flex items-center gap-2 rounded-xl border border-border p-2"
    >
      <input type="hidden" name="matchId" value={match.id} />
      <span className="flex-1 text-sm">{match.label}</span>
      <input
        name="home"
        type="number"
        min={0}
        defaultValue={result?.home_score ?? ""}
        className="w-12 rounded border border-border bg-card p-1 text-center"
      />
      <span>-</span>
      <input
        name="away"
        type="number"
        min={0}
        defaultValue={result?.away_score ?? ""}
        className="w-12 rounded border border-border bg-card p-1 text-center"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-[40px] cursor-pointer rounded bg-primary px-3 py-1 text-sm text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Guardando…" : "Guardar"}
      </button>
      {showSuccess && (
        <span role="status" className="text-sm text-green-600">
          ✓ Guardado
        </span>
      )}
    </form>
  );
}

export function AdminResultsForm({
  matches,
  results,
  action,
}: {
  matches: MatchItem[];
  results: Record<number, { home_score: number; away_score: number }>;
  action: Action;
}) {
  const groups = [...new Set(matches.map((m) => m.group))];
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section key={group} className="flex flex-col gap-2">
          <h2 className="text-sm uppercase tracking-wide text-muted-foreground">
            {group}
          </h2>
          {matches
            .filter((m) => m.group === group)
            .map((m) => (
              <ResultRow
                key={m.id}
                match={m}
                result={results[m.id]}
                action={action}
              />
            ))}
        </section>
      ))}
    </div>
  );
}
