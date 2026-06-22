import { setRequestLocale } from "next-intl/server";
import { getResultsMap } from "@/lib/results";
import { ZONAS, matchesByZona } from "@/data/zonas";
import { computeStandings } from "@/lib/standings";
import { resolveKnockout } from "@/lib/knockout";
import { TournamentTabs } from "@/components/tournament-tabs";
import { StandingsTables } from "@/components/standings-table";
import { ZonaFixture } from "@/components/zona-fixture";
import { BracketView } from "@/components/bracket-view";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const results = await getResultsMap();

  const zonas = ZONAS.map((z) => ({
    zona: z,
    matches: matchesByZona(z.id),
    standings: computeStandings(z.id, results),
  }));

  const bracket = resolveKnockout(results, results);

  return (
    <TournamentTabs
      posiciones={<StandingsTables zonas={zonas} />}
      fixture={<ZonaFixture zonas={zonas} results={Object.fromEntries(results)} />}
      eliminatorias={<BracketView bracket={bracket} />}
    />
  );
}
