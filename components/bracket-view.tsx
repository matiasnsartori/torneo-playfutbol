import { Flag } from "@/components/flag";
import type { ResolvedMatch, ResolvedSide } from "@/lib/knockout";

function Side({ side }: { side: ResolvedSide }) {
  if (side.pending || side.team === null) return <span className="text-muted-foreground">Por definir</span>;
  return <span><Flag code={side.team} /> {side.team}</span>;
}

export function BracketView({ bracket }: { bracket: ResolvedMatch[] }) {
  const stages = [
    { id: "QF", label: "Cuartos" },
    { id: "SF", label: "Semifinales" },
    { id: "F", label: "Final" },
  ] as const;
  return (
    <div className="flex flex-col gap-6">
      {stages.map((stage) => (
        <section key={stage.id} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide">{stage.label}</h2>
          {bracket.filter((b) => b.match.stage === stage.id).map((b) => (
            <div key={b.match.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-sm">
              <Side side={b.home} />
              <span className="font-mono tabular-nums">{b.score ? `${b.score.home_score} - ${b.score.away_score}` : "vs"}</span>
              <Side side={b.away} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
