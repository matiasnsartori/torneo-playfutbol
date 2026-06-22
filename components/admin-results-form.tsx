"use client";

type MatchItem = { id: number; label: string; group: string };

export function AdminResultsForm({
  matches,
  results,
  action,
}: {
  matches: MatchItem[];
  results: Record<number, { home_score: number; away_score: number }>;
  action: (formData: FormData) => void;
}) {
  const groups = [...new Set(matches.map((m) => m.group))];
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section key={group} className="flex flex-col gap-2">
          <h2 className="text-sm uppercase tracking-wide text-muted-foreground">{group}</h2>
          {matches.filter((m) => m.group === group).map((m) => (
            <form key={m.id} action={action} className="flex items-center gap-2 rounded-xl border border-border p-2">
              <input type="hidden" name="matchId" value={m.id} />
              <span className="flex-1 text-sm">{m.label}</span>
              <input name="home" type="number" min={0} defaultValue={results[m.id]?.home_score ?? ""} className="w-12 rounded border border-border bg-card p-1 text-center" />
              <span>-</span>
              <input name="away" type="number" min={0} defaultValue={results[m.id]?.away_score ?? ""} className="w-12 rounded border border-border bg-card p-1 text-center" />
              <button type="submit" className="rounded bg-primary px-3 py-1 text-sm text-primary-foreground">Guardar</button>
            </form>
          ))}
        </section>
      ))}
    </div>
  );
}
