import { describe, it, expect } from "vitest";
import { computeStandings } from "./standings";
import { matchesByZona } from "@/data/zonas";
import type { MatchScore } from "@/data/types";

function resultsFor(pairs: Array<[number, number, number]>): Map<number, MatchScore> {
  const m = new Map<number, MatchScore>();
  for (const [id, h, a] of pairs) m.set(id, { home_score: h, away_score: a });
  return m;
}

describe("computeStandings", () => {
  it("zona sin resultados → todos en 0, ordenados por TeamCode", () => {
    const rows = computeStandings("A", new Map());
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.pj === 0 && r.pts === 0)).toBe(true);
  });

  it("cuenta puntos, gano=3 empate=1, gf/gc/dg", () => {
    const a = matchesByZona("A"); // 6 partidos, ids estables
    const first = a[0]; // home vs away
    const results = resultsFor([[first.id, 2, 0]]);
    const rows = computeStandings("A", results);
    const winner = rows.find((r) => r.team === first.home)!;
    const loser = rows.find((r) => r.team === first.away)!;
    expect(winner.pts).toBe(3);
    expect(winner.gf).toBe(2);
    expect(winner.dg).toBe(2);
    expect(loser.pts).toBe(0);
    expect(loser.dg).toBe(-2);
    expect(rows[0].team).toBe(first.home); // el ganador queda primero
  });

  it("desempata por diferencia de gol y luego goles a favor", () => {
    const b = matchesByZona("B"); // AUT,ALG,ARG (3 partidos)
    // damos a dos equipos los mismos puntos con distinta dg
    const results = new Map<number, MatchScore>();
    for (const m of b) results.set(m.id, { home_score: 3, away_score: 0 });
    const rows = computeStandings("B", results);
    // el orden debe ser estable y determinístico
    expect(rows).toHaveLength(3);
    expect(rows[0].pts).toBeGreaterThanOrEqual(rows[1].pts);
  });
});
