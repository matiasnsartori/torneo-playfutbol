"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { GROUP_STAGE_MATCHES, KNOCKOUT_WINDOWS } from "@/data/fixtures";
import { createClient } from "@/lib/supabase/client";
import type { Match, StageWindow } from "@/data/types";
import { bucketMatchesByLocalDay, toLocalDayKey } from "@/lib/matches";
import { MatchCard } from "./match-card";

type ScoreMap = Map<number, { home_score: number; away_score: number }>;
type TabKey = "past" | "today" | "future";

interface FixtureState {
  userId: string | null;
  timeZone: string;
  nowMs: number;
  matches: { past: Match[]; today: Match[]; future: Match[] };
  knockout: { past: StageWindow[]; today: StageWindow[]; future: StageWindow[] };
  results: ScoreMap;
  official: Map<number, { home_score: number; away_score: number }>;
}

const TAB_ORDER: TabKey[] = ["past", "today", "future"];

export function FixtureView() {
  const t = useTranslations("fixture");
  const tStages = useTranslations("stages");
  const format = useFormatter();
  const [state, setState] = useState<FixtureState | null>(null);
  const [active, setActive] = useState<TabKey>("today");

  // Una sola consulta de resultados para todo el fixture (evita N+1 con 72 partidos).
  useEffect(() => {
    const supabase = createClient();
    const now = new Date();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const todayKey = toLocalDayKey(now, timeZone);
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id ?? null;
      const results: ScoreMap = new Map();
      if (userId) {
        const { data } = await supabase
          .from("match_results")
          .select("match_id, home_score, away_score")
          .eq("user_id", userId);
        for (const r of data ?? []) {
          results.set(r.match_id, { home_score: r.home_score, away_score: r.away_score });
        }
      }
      const knockout = {
        past: [] as StageWindow[],
        today: [] as StageWindow[],
        future: [] as StageWindow[],
      };
      for (const w of KNOCKOUT_WINDOWS) {
        if (w.to < todayKey) knockout.past.push(w);
        else if (w.from > todayKey) knockout.future.push(w);
        else knockout.today.push(w);
      }
      const official = new Map<number, { home_score: number; away_score: number }>();
      const { data: off } = await supabase
        .from("official_results")
        .select("match_id, home_score, away_score");
      for (const r of off ?? []) {
        official.set(r.match_id, { home_score: r.home_score, away_score: r.away_score });
      }
      setState({
        userId,
        timeZone,
        nowMs: now.getTime(),
        matches: bucketMatchesByLocalDay(GROUP_STAGE_MATCHES, now, timeZone),
        knockout,
        results,
        official,
      });
    })();
  }, []);

  if (!state) {
    return <p className="text-center text-muted-foreground">{t("loading")}</p>;
  }

  const tabLabels: Record<TabKey, string> = {
    past: t("tabPast"),
    today: t("tabToday"),
    future: t("tabFuture"),
  };
  const emptyLabels: Record<TabKey, string> = {
    past: t("emptyPlayed"),
    today: t("emptyToday"),
    future: t("emptyUpcoming"),
  };

  function onTabKeyDown(e: React.KeyboardEvent) {
    const i = TAB_ORDER.indexOf(active);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActive(TAB_ORDER[(i + 1) % TAB_ORDER.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActive(TAB_ORDER[(i - 1 + TAB_ORDER.length) % TAB_ORDER.length]);
    }
  }

  const matches = state.matches[active];
  const knockout = state.knockout[active];
  const isEmpty = matches.length === 0 && knockout.length === 0;

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label={t("title")}
        className="flex gap-1 rounded-2xl border border-border bg-card p-1"
      >
        {TAB_ORDER.map((key) => {
          const count = state.matches[key].length;
          const selected = active === key;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              id={`fixture-tab-${key}`}
              aria-selected={selected}
              aria-controls={`fixture-panel-${key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(key)}
              onKeyDown={onTabKeyDown}
              className={`flex-1 touch-manipulation rounded-xl px-2 py-2.5 text-sm font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                selected
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tabLabels[key]}
              {count > 0 && <span className="ms-1.5 text-xs opacity-80">{count}</span>}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`fixture-panel-${active}`}
        aria-labelledby={`fixture-tab-${active}`}
        className="space-y-3"
      >
        {isEmpty ? (
          <p className="text-center text-muted-foreground">{emptyLabels[active]}</p>
        ) : (
          <ul className="space-y-3">
            {matches.map((match, index) => (
              <MatchCard
                key={match.id}
                match={match}
                timeZone={state.timeZone}
                index={index}
                showDate
                userId={state.userId}
                result={state.results.get(match.id) ?? null}
                officialResult={state.official.get(match.id) ?? null}
                editable={new Date(match.kickoffUtc).getTime() <= state.nowMs}
              />
            ))}
            {knockout.map((w) => (
              <li
                key={w.stage}
                className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-border bg-card/50 p-4 text-card-foreground"
              >
                <span className="font-semibold">{tStages(w.stage)}</span>
                <span className="text-end text-sm text-muted-foreground">
                  {format.dateTime(new Date(`${w.from}T12:00:00Z`), {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                  {" – "}
                  {format.dateTime(new Date(`${w.to}T12:00:00Z`), {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                  {" · "}
                  {t("knockoutHint")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
