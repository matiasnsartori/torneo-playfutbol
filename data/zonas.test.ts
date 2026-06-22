import { describe, it, expect } from "vitest";
import { ZONAS, ZONA_MATCHES, roundRobin, matchesByZona } from "./zonas";

describe("ZONAS", () => {
  it("tiene 6 zonas con los equipos correctos", () => {
    expect(ZONAS.map((z) => z.id)).toEqual(["A", "B", "C", "D", "E", "H"]);
    expect(ZONAS.find((z) => z.id === "A")!.equipos).toEqual(["MEX", "RSA", "KOR", "CZE"]);
    expect(ZONAS.find((z) => z.id === "B")!.equipos).toEqual(["AUT", "ALG", "ARG"]);
    expect(ZONAS.find((z) => z.id === "H")!.equipos).toEqual(["COL", "JOR", "POR"]);
  });
});

describe("roundRobin", () => {
  it("4 equipos → 6 partidos, cada par una vez", () => {
    const rr = roundRobin(["A", "B", "C", "D"] as never);
    expect(rr).toHaveLength(6);
    const pairs = rr.map((m) => [m.home, m.away].sort().join("-")).sort();
    expect(new Set(pairs).size).toBe(6);
  });

  it("3 equipos → 3 partidos (1 libre por jornada)", () => {
    const rr = roundRobin(["A", "B", "C"] as never);
    expect(rr).toHaveLength(3);
    expect(new Set(rr.map((m) => m.jornada))).toEqual(new Set([1, 2, 3]));
  });
});

describe("ZONA_MATCHES", () => {
  it("genera 6+6+6+6+3+3 = 30 partidos con ids únicos", () => {
    expect(ZONA_MATCHES).toHaveLength(30);
    expect(new Set(ZONA_MATCHES.map((m) => m.id)).size).toBe(30);
  });

  it("matchesByZona filtra por zona", () => {
    expect(matchesByZona("B")).toHaveLength(3);
    expect(matchesByZona("A")).toHaveLength(6);
  });
});
