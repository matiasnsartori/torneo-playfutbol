"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { GROUP_STAGE_MATCHES } from "@/data/fixtures";
import { TEAM_FLAGS } from "@/data/teams";
import type { Match } from "@/data/types";
import { getMatchesForTeamOnDay, getNextMatchForTeam } from "@/lib/matches";
import { useFavoriteTeam } from "@/hooks/use-favorite-team";
import { FavoriteTeamPicker } from "./favorite-team-picker";

interface Status {
  playsToday: boolean;
  next: Match | null;
  timeZone: string;
}

export function FavoriteTeamBanner() {
  const t = useTranslations("favorite");
  const tTeams = useTranslations("teams");
  const tMatch = useTranslations("match");
  const format = useFormatter();
  const { team, setTeam } = useFavoriteTeam();
  const [status, setStatus] = useState<Status | null>(null);

  // Recalcula el estado cada vez que cambia el favorito (incluida la carga inicial
  // desde localStorage/DB). Se calcula con la zona horaria real del visitante.
  useEffect(() => {
    if (!team) {
      setStatus(null);
      return;
    }
    const now = new Date();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setStatus({
      playsToday: getMatchesForTeamOnDay(GROUP_STAGE_MATCHES, now, timeZone, team).length > 0,
      next: getNextMatchForTeam(GROUP_STAGE_MATCHES, now, team),
      timeZone,
    });
  }, [team]);

  const rival =
    status?.next && team
      ? status.next.home === team
        ? status.next.away
        : status.next.home
      : null;

  return (
    <section className="w-full space-y-3">
      <FavoriteTeamPicker team={team} onChange={(next) => setTeam(next)} />

      {team && status && (
        <div
          aria-live="polite"
          className="animate-rise w-full rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm"
        >
          {status.playsToday ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <span aria-hidden="true" className="text-6xl leading-none">
                {TEAM_FLAGS[team]}
              </span>
              <span className="font-display text-2xl uppercase tracking-wide">{tTeams(team)}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-bold uppercase tracking-wide text-accent-foreground">
                <span aria-hidden="true">🔥</span>
                {t("playsTodayBadge")}
              </span>
            </div>
          ) : status.next && rival ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span aria-hidden="true" className="text-4xl leading-none">
                  {TEAM_FLAGS[team]}
                </span>
                <span className="font-display text-xl uppercase tracking-wide">{tTeams(team)}</span>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("nextBadge")}
                </span>
              </div>
              <div className="flex items-center justify-center gap-2 text-base font-medium">
                <span className="text-muted-foreground">{tMatch("versus")}</span>
                <span aria-hidden="true" className="text-2xl leading-none">
                  {TEAM_FLAGS[rival]}
                </span>
                <span>{tTeams(rival)}</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {format.dateTime(new Date(status.next.kickoffUtc), {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                  timeZone: status.timeZone,
                })}
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <span aria-hidden="true" className="text-4xl leading-none">
                {TEAM_FLAGS[team]}
              </span>
              <span className="font-display text-xl uppercase tracking-wide">{tTeams(team)}</span>
              <span className="text-sm text-muted-foreground">
                {t("noMoreMatches", { team: tTeams(team) })}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
