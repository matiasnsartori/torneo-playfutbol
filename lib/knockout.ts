import type { KnockoutMatch, MatchScore, SlotRef, TeamCode } from "@/data/types";
import { decidedZonaWinner } from "./standings";

export const THIRD_PLACE_ENABLED = false;

export const KNOCKOUT: KnockoutMatch[] = [
  { id: "QF1", stage: "QF", matchId: 101, home: { kind: "zona", zona: "D" }, away: { kind: "zona", zona: "E" }, label: "Cuartos · 1ro D vs 1ro E" },
  { id: "QF2", stage: "QF", matchId: 102, home: { kind: "zona", zona: "B" }, away: { kind: "zona", zona: "H" }, label: "Cuartos · 1ro B vs 1ro H" },
  { id: "SF1", stage: "SF", matchId: 103, home: { kind: "zona", zona: "A" }, away: { kind: "winner", ref: "QF2" }, label: "Semifinal 1" },
  { id: "SF2", stage: "SF", matchId: 104, home: { kind: "zona", zona: "C" }, away: { kind: "winner", ref: "QF1" }, label: "Semifinal 2" },
  { id: "F", stage: "F", matchId: 105, home: { kind: "winner", ref: "SF1" }, away: { kind: "winner", ref: "SF2" }, label: "Final" },
];

export interface ResolvedSide {
  team: TeamCode | null;
  pending: boolean;
}
export interface ResolvedMatch {
  match: KnockoutMatch;
  home: ResolvedSide;
  away: ResolvedSide;
  score: MatchScore | null;
}

const byId = (id: string) => KNOCKOUT.find((k) => k.id === id)!;

function winnerOf(matchId: string, zonaResults: Map<number, MatchScore>, ko: Map<number, MatchScore>): TeamCode | null {
  const m = byId(matchId);
  const score = ko.get(m.matchId);
  const home = resolveSlot(m.home, zonaResults, ko);
  const away = resolveSlot(m.away, zonaResults, ko);
  if (!score || home.team === null || away.team === null) return null;
  if (score.home_score === score.away_score) return null; // sin desempate automático
  return score.home_score > score.away_score ? home.team : away.team;
}

function loserOf(matchId: string, zonaResults: Map<number, MatchScore>, ko: Map<number, MatchScore>): TeamCode | null {
  const m = byId(matchId);
  const score = ko.get(m.matchId);
  const home = resolveSlot(m.home, zonaResults, ko);
  const away = resolveSlot(m.away, zonaResults, ko);
  if (!score || home.team === null || away.team === null) return null;
  if (score.home_score === score.away_score) return null;
  return score.home_score > score.away_score ? away.team : home.team;
}

function resolveSlot(ref: SlotRef, zonaResults: Map<number, MatchScore>, ko: Map<number, MatchScore>): ResolvedSide {
  if (ref.kind === "zona") {
    const team = decidedZonaWinner(ref.zona, zonaResults);
    return { team, pending: team === null };
  }
  const team = ref.kind === "winner" ? winnerOf(ref.ref, zonaResults, ko) : loserOf(ref.ref, zonaResults, ko);
  return { team, pending: team === null };
}

export function resolveKnockout(
  zonaResults: Map<number, MatchScore>,
  knockoutResults: Map<number, MatchScore>,
): ResolvedMatch[] {
  return KNOCKOUT.map((match) => ({
    match,
    home: resolveSlot(match.home, zonaResults, knockoutResults),
    away: resolveSlot(match.away, zonaResults, knockoutResults),
    score: knockoutResults.get(match.matchId) ?? null,
  }));
}
