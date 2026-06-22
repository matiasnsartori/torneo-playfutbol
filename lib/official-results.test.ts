import { describe, expect, it } from "vitest";
import type { Match } from "@/data/types";
import {
  pairKey,
  buildPairToMatchId,
  mapApiMatchToResult,
  type ApiMatch,
} from "./official-results";

const matches: Match[] = [
  { id: 1, group: "A", home: "MEX", away: "RSA", kickoffUtc: "2026-06-12T01:00:00Z", city: "mexicoCity", country: "MX" },
  { id: 2, group: "A", home: "KOR", away: "CZE", kickoffUtc: "2026-06-12T04:00:00Z", city: "guadalajara", country: "MX" },
];
const pairs = buildPairToMatchId(matches);

function apiMatch(over: Partial<ApiMatch> = {}): ApiMatch {
  return {
    stage: "GROUP_STAGE",
    status: "FINISHED",
    homeTeam: { tla: "MEX" },
    awayTeam: { tla: "RSA" },
    score: { fullTime: { home: 2, away: 0 } },
    ...over,
  };
}

describe("pairKey", () => {
  it("ordena alfabéticamente (sin importar el orden de entrada)", () => {
    expect(pairKey("RSA", "MEX")).toBe("MEX-RSA");
    expect(pairKey("MEX", "RSA")).toBe("MEX-RSA");
  });
});

describe("buildPairToMatchId", () => {
  it("indexa cada partido por su par de equipos", () => {
    expect(pairs).toEqual({ "MEX-RSA": 1, "CZE-KOR": 2 });
  });
});

describe("mapApiMatchToResult", () => {
  it("mapea un partido terminado con la misma orientación", () => {
    expect(mapApiMatchToResult(apiMatch(), matches, pairs)).toEqual({
      match_id: 1,
      home_score: 2,
      away_score: 0,
    });
  });

  it("invierte el marcador si la API tiene los equipos al revés", () => {
    const swapped = apiMatch({
      homeTeam: { tla: "RSA" },
      awayTeam: { tla: "MEX" },
      score: { fullTime: { home: 0, away: 2 } },
    });
    expect(mapApiMatchToResult(swapped, matches, pairs)).toEqual({
      match_id: 1,
      home_score: 2,
      away_score: 0,
    });
  });

  it("ignora partidos no terminados", () => {
    expect(mapApiMatchToResult(apiMatch({ status: "TIMED" }), matches, pairs)).toBeNull();
  });

  it("ignora eliminatorias / equipos nulos", () => {
    const ko = apiMatch({ stage: "LAST_32", homeTeam: { tla: null }, awayTeam: { tla: null } });
    expect(mapApiMatchToResult(ko, matches, pairs)).toBeNull();
  });

  it("ignora un par que no está en nuestro fixture", () => {
    const other = apiMatch({ homeTeam: { tla: "BRA" }, awayTeam: { tla: "MAR" } });
    expect(mapApiMatchToResult(other, matches, pairs)).toBeNull();
  });

  it("ignora si faltan goles", () => {
    expect(
      mapApiMatchToResult(apiMatch({ score: { fullTime: { home: null, away: null } } }), matches, pairs),
    ).toBeNull();
  });
});
