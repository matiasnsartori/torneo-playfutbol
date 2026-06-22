"use client";

import { useTranslations } from "next-intl";
import { TEAM_FLAGS } from "@/data/teams";
import type { TeamCode } from "@/data/types";

const TEAM_CODES = Object.keys(TEAM_FLAGS) as TeamCode[];

interface Props {
  team: TeamCode | null;
  onChange: (team: TeamCode | null) => void;
}

export function FavoriteTeamPicker({ team, onChange }: Props) {
  const t = useTranslations("favorite");
  const tTeams = useTranslations("teams");
  const sorted = [...TEAM_CODES].sort((a, b) => tTeams(a).localeCompare(tTeams(b)));

  return (
    <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-card-foreground">
      <span aria-hidden="true">⭐</span>
      <span className="sr-only">{t("pickLabel")}</span>
      <select
        value={team ?? ""}
        onChange={(e) => onChange((e.target.value || null) as TeamCode | null)}
        className="bg-transparent text-base font-medium focus-visible:outline-none"
      >
        <option value="">{t("none")}</option>
        {sorted.map((code) => (
          <option key={code} value={code}>
            {TEAM_FLAGS[code]} {tTeams(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
