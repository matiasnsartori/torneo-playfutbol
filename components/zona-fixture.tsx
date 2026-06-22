import { Flag } from "@/components/flag";
import { DIA_LABEL, SEDE_LABEL } from "@/data/zonas";
import type { Zona, ZonaMatch } from "@/data/types";

type Item = { zona: Zona; matches: ZonaMatch[] };

export function ZonaFixture({ zonas, results }: { zonas: Item[]; results: Record<number, { home_score: number; away_score: number }> }) {
  return (
    <div className="flex flex-col gap-6">
      {zonas.map(({ zona, matches }) => (
        <section key={zona.id} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide">
            Zona {zona.id} · {DIA_LABEL[zona.dia]} · {SEDE_LABEL[zona.sede]}
          </h2>
          {matches.map((m) => {
            const r = results[m.id];
            return (
              <div key={m.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-sm">
                <span><Flag code={m.home} /> {m.home}</span>
                <span className="font-mono tabular-nums">{r ? `${r.home_score} - ${r.away_score}` : "vs"}</span>
                <span>{m.away} <Flag code={m.away} /></span>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
