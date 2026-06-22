import { KNOCKOUT_WINDOWS, TOURNAMENT_END, TOURNAMENT_START } from "@/data/fixtures";
import type { KnockoutStage, Match, TeamCode } from "@/data/types";

/** Día calendario (yyyy-mm-dd) de un instante visto desde una zona horaria. */
export function toLocalDayKey(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function getMatchesForLocalDay(matches: Match[], now: Date, timeZone: string): Match[] {
  const today = toLocalDayKey(now, timeZone);
  return matches
    .filter((m) => toLocalDayKey(new Date(m.kickoffUtc), timeZone) === today)
    .sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc));
}

export function getNextMatch(matches: Match[], now: Date): Match | null {
  return (
    [...matches]
      .sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc))
      .find((m) => new Date(m.kickoffUtc).getTime() > now.getTime()) ?? null
  );
}

function teamPlays(match: Match, team: TeamCode): boolean {
  return match.home === team || match.away === team;
}

export function getMatchesForTeamOnDay(
  matches: Match[],
  now: Date,
  timeZone: string,
  team: TeamCode,
): Match[] {
  return getMatchesForLocalDay(matches, now, timeZone).filter((m) => teamPlays(m, team));
}

export function getNextMatchForTeam(
  matches: Match[],
  now: Date,
  team: TeamCode,
): Match | null {
  return getNextMatch(matches.filter((m) => teamPlays(m, team)), now);
}

export function getKnockoutStageForDay(now: Date, timeZone: string): KnockoutStage | null {
  const today = toLocalDayKey(now, timeZone);
  const window = KNOCKOUT_WINDOWS.find((w) => today >= w.from && today <= w.to);
  return window?.stage ?? null;
}

export type TournamentPhase = "before" | "during" | "after";

export function getTournamentPhase(now: Date, timeZone: string): TournamentPhase {
  const today = toLocalDayKey(now, timeZone);
  if (today < TOURNAMENT_START) return "before";
  if (today > TOURNAMENT_END) return "after";
  return "during";
}

/** Partidos que todavía no arrancaron (kickoff > now), ordenados cronológicamente. */
export function getUpcomingMatches(matches: Match[], now: Date): Match[] {
  return [...matches]
    .filter((m) => new Date(m.kickoffUtc).getTime() > now.getTime())
    .sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc));
}

/** Partidos ya jugados o en curso (kickoff <= now), ordenados cronológicamente. */
export function getPastMatches(matches: Match[], now: Date): Match[] {
  return [...matches]
    .filter((m) => new Date(m.kickoffUtc).getTime() <= now.getTime())
    .sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc));
}

export interface DayBuckets {
  past: Match[];
  today: Match[];
  future: Match[];
}

/** Reparte los partidos en pasados/hoy/futuros según el día calendario local del visitante. */
export function bucketMatchesByLocalDay(matches: Match[], now: Date, timeZone: string): DayBuckets {
  const todayKey = toLocalDayKey(now, timeZone);
  const sorted = [...matches].sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc));
  const buckets: DayBuckets = { past: [], today: [], future: [] };
  for (const m of sorted) {
    const key = toLocalDayKey(new Date(m.kickoffUtc), timeZone);
    if (key < todayKey) buckets.past.push(m);
    else if (key > todayKey) buckets.future.push(m);
    else buckets.today.push(m);
  }
  return buckets;
}
