import type { MatchScore, TeamCode, ZonaId } from "@/data/types";
import { matchesByZona, zonaById } from "@/data/zonas";

export interface StandingRow {
  team: TeamCode;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
}

function emptyRow(team: TeamCode): StandingRow {
  return { team, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0 };
}

export function computeStandings(zona: ZonaId, results: Map<number, MatchScore>): StandingRow[] {
  const rows = new Map<TeamCode, StandingRow>();
  for (const team of zonaById(zona).equipos) rows.set(team, emptyRow(team));

  for (const m of matchesByZona(zona)) {
    const r = results.get(m.id);
    if (!r) continue;
    const home = rows.get(m.home)!;
    const away = rows.get(m.away)!;
    home.pj++; away.pj++;
    home.gf += r.home_score; home.gc += r.away_score;
    away.gf += r.away_score; away.gc += r.home_score;
    if (r.home_score > r.away_score) { home.pg++; home.pts += 3; away.pp++; }
    else if (r.home_score < r.away_score) { away.pg++; away.pts += 3; home.pp++; }
    else { home.pe++; away.pe++; home.pts++; away.pts++; }
  }

  for (const row of rows.values()) row.dg = row.gf - row.gc;

  return [...rows.values()].sort(
    (a, b) =>
      b.pts - a.pts ||
      b.dg - a.dg ||
      b.gf - a.gf ||
      a.team.localeCompare(b.team),
  );
}

/** Equipo que va 1ro en la zona (para las eliminatorias). */
export function zonaWinner(zona: ZonaId, results: Map<number, MatchScore>): TeamCode {
  return computeStandings(zona, results)[0].team;
}

/**
 * Retorna el 1ro de la zona SOLO cuando todos los partidos de la zona
 * tienen resultado cargado. Si el grupo no está completo, retorna null.
 */
export function decidedZonaWinner(zona: ZonaId, results: Map<number, MatchScore>): TeamCode | null {
  const matches = matchesByZona(zona);
  const allPlayed = matches.every((m) => results.has(m.id));
  if (!allPlayed) return null;
  return zonaWinner(zona, results);
}
