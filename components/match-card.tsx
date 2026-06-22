"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { COUNTRY_FLAGS, TEAM_FLAGS } from "@/data/teams";
import type { Match } from "@/data/types";
import { createClient } from "@/lib/supabase/client";

interface Props {
  match: Match;
  timeZone: string;
  index: number;
  showDate?: boolean;
  userId?: string | null;
  /** Resultado precargado por el padre (evita una consulta por card). Si es `undefined`, la card lo busca sola. */
  result?: { home_score: number; away_score: number } | null;
  /** Permite cargar/editar el marcador. Default `true`. */
  editable?: boolean;
  /** Resultado oficial (real) del partido, si ya terminó. Se muestra grisado. */
  officialResult?: { home_score: number; away_score: number } | null;
}

export function MatchCard({
  match,
  timeZone,
  index,
  showDate = false,
  userId,
  result,
  editable = true,
  officialResult,
}: Props) {
  const tTeams = useTranslations("teams");
  const tCities = useTranslations("cities");
  const tMatch = useTranslations("match");
  const tResult = useTranslations("result");
  const format = useFormatter();
  const kickoff = new Date(match.kickoffUtc);

  // Si el padre pasó `result` (aunque sea null), la card NO consulta sola.
  const managed = result !== undefined;
  const [home, setHome] = useState<string>(result ? String(result.home_score) : "");
  const [away, setAway] = useState<string>(result ? String(result.away_score) : "");
  const [saved, setSaved] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    if (managed || !userId) return;
    supabase
      .from("match_results")
      .select("home_score, away_score")
      .eq("user_id", userId)
      .eq("match_id", match.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setHome(String(data.home_score));
          setAway(String(data.away_score));
        }
      });
  }, [managed, userId, match.id, supabase]);

  async function save() {
    if (!userId || home === "" || away === "") return;
    await supabase.from("match_results").upsert(
      {
        user_id: userId,
        match_id: match.id,
        home_score: Number(home),
        away_score: Number(away),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,match_id" },
    );
    setSaved(true);
  }

  return (
    <li
      className="animate-rise list-none rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-muted px-2.5 py-1">
            {tMatch("group", { group: match.group })}
          </span>
          {managed && result && (
            <span className="rounded-full bg-accent/15 px-2.5 py-1 text-accent">
              {tResult("loaded")}
            </span>
          )}
        </span>
        <span>
          {showDate &&
            format.dateTime(kickoff, { day: "numeric", month: "short", timeZone }) + " · "}
          {COUNTRY_FLAGS[match.country]} {tCities(match.city)}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex flex-col items-center gap-1">
          <span aria-hidden="true" className="text-4xl leading-none">
            {TEAM_FLAGS[match.home]}
          </span>
          <span className="text-balance text-center text-sm font-semibold">
            {tTeams(match.home)}
          </span>
        </div>

        <div className="flex flex-col items-center gap-0.5 px-2">
          <span className="font-display text-2xl tabular-nums tracking-tight">
            {format.dateTime(kickoff, { hour: "numeric", minute: "2-digit", timeZone })}
          </span>
          <span className="text-[0.65rem] font-bold uppercase text-muted-foreground">
            {tMatch("versus")}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <span aria-hidden="true" className="text-4xl leading-none">
            {TEAM_FLAGS[match.away]}
          </span>
          <span className="text-balance text-center text-sm font-semibold">
            {tTeams(match.away)}
          </span>
        </div>
      </div>

      {userId && editable && (
        <div className="mt-3 flex flex-col items-center gap-2 border-t border-border pt-3">
          <div className="flex items-center justify-center gap-2">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              aria-label={`${tTeams(match.home)} score`}
              value={home}
              onChange={(e) => {
                setHome(e.target.value);
                setSaved(false);
              }}
              className="h-11 w-14 rounded-lg border border-border bg-background text-center text-lg tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span aria-hidden="true" className="text-muted-foreground">–</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              aria-label={`${tTeams(match.away)} score`}
              value={away}
              onChange={(e) => {
                setAway(e.target.value);
                setSaved(false);
              }}
              className="h-11 w-14 rounded-lg border border-border bg-background text-center text-lg tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <button
            type="button"
            onClick={save}
            disabled={home === "" || away === ""}
            className="min-h-[40px] touch-manipulation rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
          >
            {tResult("save")}
          </button>
          {saved && (
            <p aria-live="polite" className="text-xs font-medium text-accent">
              {tResult("saved")} ✓
            </p>
          )}
        </div>
      )}
      {officialResult && (
        <p className="mt-3 border-t border-border pt-2 text-center text-xs text-muted-foreground">
          {tResult("official")}:{" "}
          <span className="font-semibold tabular-nums text-foreground/70">
            {officialResult.home_score} – {officialResult.away_score}
          </span>
        </p>
      )}
    </li>
  );
}
