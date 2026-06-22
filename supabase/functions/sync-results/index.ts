// Edge Function (Deno): trae resultados del Mundial de football-data.org y los
// upsertea en official_results. La lógica de mapeo replica lib/official-results.ts (testeada).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { GROUP_MATCHES } from "./group-matches.ts";

interface ApiMatch {
  stage: string;
  status: string;
  homeTeam: { tla: string | null };
  awayTeam: { tla: string | null };
  score: { fullTime: { home: number | null; away: number | null } };
}

function pairKey(a: string, b: string): string {
  return [a, b].sort().join("-");
}

const PAIR_TO_MATCH_ID: Record<string, number> = {};
const HOME_BY_ID: Record<number, string> = {};
for (const m of GROUP_MATCHES) {
  PAIR_TO_MATCH_ID[pairKey(m.home, m.away)] = m.id;
  HOME_BY_ID[m.id] = m.home;
}

function mapResult(api: ApiMatch) {
  if (api.stage !== "GROUP_STAGE" || api.status !== "FINISHED") return null;
  const home = api.homeTeam.tla;
  const away = api.awayTeam.tla;
  const gh = api.score.fullTime.home;
  const ga = api.score.fullTime.away;
  if (!home || !away || gh === null || ga === null) return null;
  const match_id = PAIR_TO_MATCH_ID[pairKey(home, away)];
  if (match_id === undefined) return null;
  return HOME_BY_ID[match_id] === home
    ? { match_id, home_score: gh, away_score: ga }
    : { match_id, home_score: ga, away_score: gh };
}

Deno.serve(async () => {
  const token = Deno.env.get("FOOTBALL_DATA_TOKEN");
  if (!token) return new Response("missing FOOTBALL_DATA_TOKEN", { status: 500 });

  const res = await fetch(
    "https://api.football-data.org/v4/competitions/WC/matches?season=2026",
    { headers: { "X-Auth-Token": token } },
  );
  if (!res.ok) return new Response(`api error ${res.status}`, { status: 502 });

  const data = await res.json();
  const now = new Date().toISOString();
  const rows = (data.matches ?? [])
    .map(mapResult)
    .filter((r: unknown): r is { match_id: number; home_score: number; away_score: number } => r !== null)
    .map((r) => ({ ...r, status: "finished", updated_at: now }));

  if (rows.length > 0) {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { error } = await supabase
      .from("official_results")
      .upsert(rows, { onConflict: "match_id" });
    if (error) return new Response(error.message, { status: 500 });
  }

  return new Response(JSON.stringify({ upserted: rows.length }), {
    headers: { "Content-Type": "application/json" },
  });
});
