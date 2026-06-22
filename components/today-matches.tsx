"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { GROUP_STAGE_MATCHES } from "@/data/fixtures";
import { createClient } from "@/lib/supabase/client";
import type { KnockoutStage, Match } from "@/data/types";
import {
  getKnockoutStageForDay,
  getMatchesForLocalDay,
  getNextMatch,
  getTournamentPhase,
  type TournamentPhase,
} from "@/lib/matches";
import { MatchCard } from "./match-card";

interface DaySnapshot {
  now: Date;
  timeZone: string;
  phase: TournamentPhase;
  matches: Match[];
  knockoutStage: KnockoutStage | null;
  nextMatch: Match | null;
}

export function TodayMatches() {
  const t = useTranslations("home");
  const tStages = useTranslations("stages");
  const format = useFormatter();
  const [day, setDay] = useState<DaySnapshot | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [official, setOfficial] = useState<Map<number, { home_score: number; away_score: number }>>(new Map());
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) =>
      setUserId(s?.user?.id ?? null),
    );
    supabase
      .from("official_results")
      .select("match_id, home_score, away_score")
      .then(({ data }) => {
        const m = new Map<number, { home_score: number; away_score: number }>();
        for (const r of data ?? []) m.set(r.match_id, { home_score: r.home_score, away_score: r.away_score });
        setOfficial(m);
      });
    return () => sub.subscription.unsubscribe();
  }, []);

  // "Hoy" se calcula recién al apretar el botón, con la zona horaria del visitante:
  // así el HTML estático sigue siendo válido para cualquier persona en cualquier lugar.
  function toggle() {
    if (day) {
      setDay(null);
      return;
    }
    const now = new Date();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setDay({
      now,
      timeZone,
      phase: getTournamentPhase(now, timeZone),
      matches: getMatchesForLocalDay(GROUP_STAGE_MATCHES, now, timeZone),
      knockoutStage: getKnockoutStageForDay(now, timeZone),
      nextMatch: getNextMatch(GROUP_STAGE_MATCHES, now),
    });
  }

  return (
    <section className="w-full space-y-8">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={day !== null}
        className="font-display w-full touch-manipulation rounded-2xl bg-primary px-6 py-5 text-2xl uppercase tracking-wide text-primary-foreground shadow-[0_8px_30px_-6px_var(--primary)] transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background active:scale-[0.97] sm:text-3xl"
      >
        {day ? t("hideButton") : t("button")}
      </button>

      <div aria-live="polite">
        {day !== null && (
          <div className="space-y-6">
            {day.phase === "before" && (
              <p className="animate-rise text-balance text-lg text-muted-foreground">
                {t("beforeTournament", {
                  date: format.dateTime(new Date(GROUP_STAGE_MATCHES[0].kickoffUtc), {
                    day: "numeric",
                    month: "long",
                    timeZone: day.timeZone,
                  }),
                })}
              </p>
            )}

            {day.phase === "after" && (
              <p className="animate-rise text-balance text-lg text-muted-foreground">
                {t("afterTournament")}
              </p>
            )}

            {day.phase === "during" && (
              <>
                <header className="animate-rise space-y-1">
                  <h2 className="font-display text-2xl uppercase tracking-wide">
                    {format.dateTime(day.now, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      timeZone: day.timeZone,
                    })}
                  </h2>
                  <p className="text-sm font-semibold text-accent">
                    {t("matchCount", { count: day.matches.length })}
                  </p>
                </header>

                {day.matches.length > 0 && (
                  <>
                    <ul className="space-y-3">
                      {day.matches.map((match, index) => (
                        <MatchCard
                          key={match.id}
                          match={match}
                          timeZone={day.timeZone}
                          index={index}
                          userId={userId}
                          officialResult={official.get(match.id) ?? null}
                        />
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">
                      {t("timezoneNote", { timezone: day.timeZone })}
                    </p>
                  </>
                )}

                {day.matches.length === 0 && day.knockoutStage !== null && (
                  <p className="animate-rise text-balance text-lg text-muted-foreground">
                    {t("knockoutToday", { stage: tStages(day.knockoutStage) })}
                  </p>
                )}

                {day.matches.length === 0 && day.knockoutStage === null && (
                  <div className="space-y-4">
                    <p className="animate-rise text-balance text-lg text-muted-foreground">
                      {t("noMatchesToday")}
                    </p>
                    {day.nextMatch && (
                      <div className="space-y-2 text-start">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                          {t("nextMatchLabel")}
                        </h3>
                        <ul>
                          <MatchCard match={day.nextMatch} timeZone={day.timeZone} index={0} showDate userId={userId} officialResult={official.get(day.nextMatch.id) ?? null} />
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
