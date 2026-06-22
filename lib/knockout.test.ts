import { describe, it, expect } from "vitest";
import { KNOCKOUT, resolveKnockout } from "./knockout";
import { matchesByZona } from "@/data/zonas";
import type { MatchScore, ZonaId } from "@/data/types";

/** Hace ganar al 1er equipo de cada zona ganando todos sus partidos 1-0. */
function zonaResultsAllHomeWins(): Map<number, MatchScore> {
  const r = new Map<number, MatchScore>();
  for (const z of ["A", "B", "C", "D", "E", "H"] as ZonaId[]) {
    for (const m of matchesByZona(z)) r.set(m.id, { home_score: 1, away_score: 0 });
  }
  return r;
}

describe("KNOCKOUT", () => {
  it("define QF1, QF2, SF1, SF2 y F", () => {
    expect(KNOCKOUT.map((k) => k.id)).toEqual(["QF1", "QF2", "SF1", "SF2", "F"]);
    expect(new Set(KNOCKOUT.map((k) => k.matchId)).size).toBe(5);
    expect(KNOCKOUT.every((k) => k.matchId >= 101)).toBe(true);
  });
});

describe("resolveKnockout", () => {
  it("los ganadores de zona aparecen en cuartos/semis; lo no jugado queda pending", () => {
    const zonaResults = zonaResultsAllHomeWins();
    const resolved = resolveKnockout(zonaResults, new Map());
    const sf1 = resolved.find((r) => r.match.id === "SF1")!;
    // SF1 = ganador A vs ganador(QF2); ganador A ya está resuelto
    expect(sf1.home.team).not.toBeNull();
    // el lado que depende de QF2 (sin resultado) queda pending
    expect(sf1.away.pending).toBe(true);
  });

  it("con resultado de QF2 cargado, SF1.away se resuelve", () => {
    const zonaResults = zonaResultsAllHomeWins();
    const qf2 = KNOCKOUT.find((k) => k.id === "QF2")!;
    const ko = new Map<number, MatchScore>([[qf2.matchId, { home_score: 2, away_score: 1 }]]);
    const resolved = resolveKnockout(zonaResults, ko);
    const sf1 = resolved.find((r) => r.match.id === "SF1")!;
    expect(sf1.away.pending).toBe(false);
    expect(sf1.away.team).not.toBeNull();
  });

  it("con mapa de resultados VACÍO, todos los slots de zona quedan pending", () => {
    const resolved = resolveKnockout(new Map(), new Map());
    for (const r of resolved) {
      if (r.match.home.kind === "zona") {
        expect(r.home.pending).toBe(true);
        expect(r.home.team).toBeNull();
      }
      if (r.match.away.kind === "zona") {
        expect(r.away.pending).toBe(true);
        expect(r.away.team).toBeNull();
      }
    }
  });

  it("con todas las zonas completas, los slots de zona se resuelven (no pending)", () => {
    const zonaResults = zonaResultsAllHomeWins();
    const resolved = resolveKnockout(zonaResults, new Map());
    for (const r of resolved) {
      if (r.match.home.kind === "zona") {
        expect(r.home.pending).toBe(false);
        expect(r.home.team).not.toBeNull();
      }
      if (r.match.away.kind === "zona") {
        expect(r.away.pending).toBe(false);
        expect(r.away.team).not.toBeNull();
      }
    }
  });
});
