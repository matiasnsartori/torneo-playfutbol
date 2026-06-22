import { Flag } from "@/components/flag";
import type { Zona } from "@/data/types";
import type { StandingRow } from "@/lib/standings";

type Item = { zona: Zona; standings: StandingRow[] };

export function StandingsTables({ zonas }: { zonas: Item[] }) {
  return (
    <div className="flex flex-col gap-8">
      {zonas.map(({ zona, standings }) => (
        <section key={zona.id} className="flex flex-col gap-2">
          <h2 className="text-center text-sm font-semibold uppercase tracking-wide">Zona {zona.id}</h2>
          <table className="w-full text-sm">
            <thead className="text-muted-foreground">
              <tr className="text-right">
                <th scope="col" className="text-left font-normal">#</th>
                <th scope="col" className="text-left font-normal">Equipo</th>
                <th scope="col" className="font-semibold">Pts</th><th scope="col" className="font-normal">PJ</th>
                <th scope="col" className="font-normal">G</th><th scope="col" className="font-normal">E</th>
                <th scope="col" className="font-normal">P</th><th scope="col" className="font-normal">DG</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((row, i) => (
                <tr key={row.team} className={`border-t border-border text-right ${i === 0 ? "font-semibold" : ""}`}>
                  <td className="py-2 text-left">{i + 1}</td>
                  <td className="py-2 text-left">
                    <span className="flex items-center gap-2"><Flag code={row.team} /> {row.team}</span>
                  </td>
                  <td>{row.pts}</td><td>{row.pj}</td><td>{row.pg}</td>
                  <td>{row.pe}</td><td>{row.pp}</td><td>{row.dg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
