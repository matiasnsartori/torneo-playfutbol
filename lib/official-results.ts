import type { Match, TeamCode } from "@/data/types";

/** Clave de par de equipos sin orden (alfabética). Único por partido en fase de grupos. */
export function pairKey(a: string, b: string): string {
  return [a, b].sort().join("-");
}

/** Mapa "par de tlas" → nuestro match_id, derivado del fixture. */
export function buildPairToMatchId(matches: Match[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const m of matches) map[pairKey(m.home, m.away)] = m.id;
  return map;
}

/** Forma mínima de un partido de football-data.org que nos interesa. */
export interface ApiMatch {
  stage: string;
  status: string;
  homeTeam: { tla: string | null };
  awayTeam: { tla: string | null };
  score: { fullTime: { home: number | null; away: number | null } };
}

export interface OfficialResult {
  match_id: number;
  home_score: number;
  away_score: number;
}

/**
 * Traduce un partido de la API a un resultado nuestro, o null si no aplica
 * (no es de grupos, no terminó, faltan equipos/goles, o el par no está en el fixture).
 * Orienta el marcador a NUESTRO home/away.
 */
export function mapApiMatchToResult(
  api: ApiMatch,
  matches: Match[],
  pairToMatchId: Record<string, number>,
): OfficialResult | null {
  if (api.stage !== "GROUP_STAGE" || api.status !== "FINISHED") return null;
  const home = api.homeTeam.tla;
  const away = api.awayTeam.tla;
  const gh = api.score.fullTime.home;
  const ga = api.score.fullTime.away;
  if (!home || !away || gh === null || ga === null) return null;

  const match_id = pairToMatchId[pairKey(home, away)];
  if (match_id === undefined) return null;

  const ours = matches.find((m) => m.id === match_id);
  if (!ours) return null;

  return ours.home === (home as TeamCode)
    ? { match_id, home_score: gh, away_score: ga }
    : { match_id, home_score: ga, away_score: gh };
}
