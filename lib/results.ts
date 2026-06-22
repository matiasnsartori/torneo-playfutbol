import type { MatchScore } from "@/data/types";
import { createClient } from "@/lib/supabase/server";

export interface OfficialResultRow {
  match_id: number;
  home_score: number;
  away_score: number;
  status: string;
}

export async function getResultsMap(): Promise<Map<number, MatchScore>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pf_official_results")
    .select("match_id, home_score, away_score");
  const map = new Map<number, MatchScore>();
  if (error || !data) return map;
  for (const row of data as OfficialResultRow[]) {
    map.set(row.match_id, { home_score: row.home_score, away_score: row.away_score });
  }
  return map;
}

export async function upsertResult(
  matchId: number,
  home: number,
  away: number,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("pf_official_results")
    .upsert(
      { match_id: matchId, home_score: home, away_score: away, status: "finished", updated_at: new Date().toISOString() },
      { onConflict: "match_id" },
    );
  return { error: error?.message ?? null };
}
