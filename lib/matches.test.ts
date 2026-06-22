import { describe, expect, it } from "vitest";
import type { Match } from "@/data/types";
import {
  bucketMatchesByLocalDay,
  getKnockoutStageForDay,
  getMatchesForLocalDay,
  getMatchesForTeamOnDay,
  getNextMatch,
  getNextMatchForTeam,
  getPastMatches,
  getTournamentPhase,
  getUpcomingMatches,
} from "./matches";

const matches: Match[] = [
  // 12 jun 19:00 UTC → 12 jun en Buenos Aires (16:00) y en Tokio es 13 jun (04:00)
  { id: 3, group: "B", home: "CAN", away: "BIH", kickoffUtc: "2026-06-12T19:00:00Z", city: "toronto", country: "CA" },
  // 13 jun 01:00 UTC → todavía 12 jun en Buenos Aires (22:00) y Los Ángeles (18:00)
  { id: 4, group: "D", home: "USA", away: "PAR", kickoffUtc: "2026-06-13T01:00:00Z", city: "losAngeles", country: "US" },
  // 13 jun 19:00 UTC → 13 jun en casi todo el mundo
  { id: 5, group: "B", home: "QAT", away: "SUI", kickoffUtc: "2026-06-13T19:00:00Z", city: "sanFrancisco", country: "US" },
];

const noonUtcJune12 = new Date("2026-06-12T12:00:00Z");

describe("getMatchesForLocalDay", () => {
  it("incluye el partido de la noche que en UTC ya es mañana (Buenos Aires)", () => {
    const result = getMatchesForLocalDay(matches, noonUtcJune12, "America/Argentina/Buenos_Aires");
    expect(result.map((m) => m.id)).toEqual([3, 4]);
  });

  it("en Tokio el partido de las 19:00 UTC cae al día siguiente", () => {
    const result = getMatchesForLocalDay(matches, noonUtcJune12, "Asia/Tokyo");
    expect(result.map((m) => m.id)).toEqual([]);

    const tomorrowInTokyo = new Date("2026-06-12T20:00:00Z"); // ya es 13 jun en Tokio
    const next = getMatchesForLocalDay(matches, tomorrowInTokyo, "Asia/Tokyo");
    expect(next.map((m) => m.id)).toEqual([3, 4]);
  });

  it("en Los Ángeles el partido de la 01:00 UTC del 13 sigue siendo del 12", () => {
    const result = getMatchesForLocalDay(matches, noonUtcJune12, "America/Los_Angeles");
    expect(result.map((m) => m.id)).toEqual([3, 4]);
  });

  it("devuelve los partidos ordenados por hora de inicio", () => {
    const unordered = [...matches].reverse();
    const result = getMatchesForLocalDay(unordered, noonUtcJune12, "America/Argentina/Buenos_Aires");
    expect(result.map((m) => m.id)).toEqual([3, 4]);
  });
});

describe("getNextMatch", () => {
  it("devuelve el primer partido posterior al instante actual", () => {
    const next = getNextMatch(matches, new Date("2026-06-12T20:00:00Z"));
    expect(next?.id).toBe(4);
  });

  it("devuelve null cuando no quedan partidos", () => {
    expect(getNextMatch(matches, new Date("2026-07-20T00:00:00Z"))).toBeNull();
  });
});

describe("getKnockoutStageForDay", () => {
  it("detecta la final del 19 de julio", () => {
    expect(getKnockoutStageForDay(new Date("2026-07-19T15:00:00Z"), "America/Argentina/Buenos_Aires")).toBe("final");
  });

  it("detecta los octavos dentro de su rango", () => {
    expect(getKnockoutStageForDay(new Date("2026-07-05T15:00:00Z"), "Europe/Madrid")).toBe("r16");
  });

  it("devuelve null en un día de descanso (8 de julio)", () => {
    expect(getKnockoutStageForDay(new Date("2026-07-08T15:00:00Z"), "Europe/Madrid")).toBeNull();
  });
});

describe("getTournamentPhase", () => {
  it("antes del torneo", () => {
    expect(getTournamentPhase(new Date("2026-06-01T00:00:00Z"), "Europe/Madrid")).toBe("before");
  });

  it("durante el torneo", () => {
    expect(getTournamentPhase(noonUtcJune12, "Europe/Madrid")).toBe("during");
  });

  it("después de la final", () => {
    expect(getTournamentPhase(new Date("2026-07-21T00:00:00Z"), "Europe/Madrid")).toBe("after");
  });
});

describe("getMatchesForTeamOnDay", () => {
  it("devuelve el partido de mi equipo si juega ese día local", () => {
    // id 3: CAN vs BIH, 12 jun 19:00 UTC
    const result = getMatchesForTeamOnDay(
      matches,
      noonUtcJune12,
      "America/Argentina/Buenos_Aires",
      "CAN",
    );
    expect(result.map((m) => m.id)).toEqual([3]);
  });

  it("matchea tanto si el equipo es local como visitante", () => {
    const result = getMatchesForTeamOnDay(
      matches,
      noonUtcJune12,
      "America/Argentina/Buenos_Aires",
      "BIH",
    );
    expect(result.map((m) => m.id)).toEqual([3]);
  });

  it("devuelve vacío si mi equipo no juega hoy", () => {
    const result = getMatchesForTeamOnDay(
      matches,
      noonUtcJune12,
      "America/Argentina/Buenos_Aires",
      "QAT",
    );
    expect(result).toEqual([]);
  });

  it("respeta el límite de día por zona horaria para el equipo", () => {
    // QAT (id 5) juega 13 jun 19:00 UTC: no es 'hoy' el 12 jun en Buenos Aires...
    expect(
      getMatchesForTeamOnDay(matches, noonUtcJune12, "America/Argentina/Buenos_Aires", "QAT"),
    ).toEqual([]);
    // ...pero sí lo es el 13 jun local.
    const june13 = new Date("2026-06-13T12:00:00Z");
    expect(
      getMatchesForTeamOnDay(matches, june13, "America/Argentina/Buenos_Aires", "QAT").map((m) => m.id),
    ).toEqual([5]);
  });
});

describe("getNextMatchForTeam", () => {
  it("devuelve el próximo partido futuro de mi equipo", () => {
    // QAT juega en id 5 (13 jun 19:00 UTC)
    const next = getNextMatchForTeam(matches, new Date("2026-06-12T20:00:00Z"), "QAT");
    expect(next?.id).toBe(5);
  });

  it("ignora partidos ya jugados", () => {
    const next = getNextMatchForTeam(matches, new Date("2026-06-13T20:00:00Z"), "CAN");
    expect(next).toBeNull();
  });

  it("devuelve null si el equipo no aparece en el fixture", () => {
    expect(getNextMatchForTeam(matches, noonUtcJune12, "FRA")).toBeNull();
  });
});

describe("getUpcomingMatches", () => {
  it("devuelve solo partidos futuros, ordenados por hora", () => {
    const result = getUpcomingMatches(matches, new Date("2026-06-12T20:00:00Z"));
    expect(result.map((m) => m.id)).toEqual([4, 5]);
  });

  it("excluye un partido que arranca exactamente ahora", () => {
    const result = getUpcomingMatches(matches, new Date("2026-06-13T01:00:00Z"));
    expect(result.map((m) => m.id)).toEqual([5]);
  });
});

describe("getPastMatches", () => {
  it("devuelve los partidos ya jugados, ordenados por hora", () => {
    const result = getPastMatches(matches, new Date("2026-06-12T20:00:00Z"));
    expect(result.map((m) => m.id)).toEqual([3]);
  });

  it("incluye un partido que arranca exactamente ahora", () => {
    const result = getPastMatches(matches, new Date("2026-06-13T01:00:00Z"));
    expect(result.map((m) => m.id)).toEqual([3, 4]);
  });
});

describe("bucketMatchesByLocalDay", () => {
  it("reparte por día local en UTC (hoy = 13 jun)", () => {
    const result = bucketMatchesByLocalDay(matches, new Date("2026-06-13T12:00:00Z"), "UTC");
    expect(result.past.map((m) => m.id)).toEqual([3]);
    expect(result.today.map((m) => m.id)).toEqual([4, 5]);
    expect(result.future.map((m) => m.id)).toEqual([]);
  });

  it("todo futuro si hoy es anterior al primer partido", () => {
    const result = bucketMatchesByLocalDay(matches, new Date("2026-06-11T12:00:00Z"), "UTC");
    expect(result.past.map((m) => m.id)).toEqual([]);
    expect(result.today.map((m) => m.id)).toEqual([]);
    expect(result.future.map((m) => m.id)).toEqual([3, 4, 5]);
  });

  it("todo pasado si hoy es posterior", () => {
    const result = bucketMatchesByLocalDay(matches, new Date("2026-06-20T12:00:00Z"), "UTC");
    expect(result.past.map((m) => m.id)).toEqual([3, 4, 5]);
    expect(result.today.map((m) => m.id)).toEqual([]);
    expect(result.future.map((m) => m.id)).toEqual([]);
  });

  it("respeta la zona horaria al definir el día (Buenos Aires)", () => {
    // hoy = 13 jun en BA. id4 (06-13T01Z) es 06-12 22:00 en BA → pasado.
    const result = bucketMatchesByLocalDay(matches, new Date("2026-06-13T12:00:00Z"), "America/Argentina/Buenos_Aires");
    expect(result.past.map((m) => m.id)).toEqual([3, 4]);
    expect(result.today.map((m) => m.id)).toEqual([5]);
    expect(result.future.map((m) => m.id)).toEqual([]);
  });
});
