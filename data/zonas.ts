import type { Dia, Sede, TeamCode, Zona, ZonaId, ZonaMatch } from "./types";

export const ZONAS: Zona[] = [
  { id: "A", dia: "lunes", sede: "EXC", equipos: ["MEX", "RSA", "KOR", "CZE"] },
  { id: "B", dia: "martes", sede: "BVA", equipos: ["AUT", "ALG", "ARG"] },
  { id: "C", dia: "miercoles", sede: "EXC", equipos: ["GER", "CUW", "CIV", "ECU"] },
  { id: "D", dia: "jueves", sede: "EXC", equipos: ["ESP", "CPV", "KSA", "URU"] },
  { id: "E", dia: "jueves", sede: "BVA", equipos: ["NED", "JPN", "SWE", "TUN"] },
  { id: "H", dia: "martes", sede: "EXC", equipos: ["COL", "JOR", "POR"] },
];

/** Round-robin por método del círculo. Con bye (BYE) si la cantidad es impar. */
export function roundRobin(
  teams: TeamCode[],
): Array<{ jornada: number; home: TeamCode; away: TeamCode }> {
  const list: (TeamCode | "BYE")[] = [...teams];
  if (list.length % 2 !== 0) list.push("BYE");
  const n = list.length;
  const rounds = n - 1;
  const half = n / 2;
  const out: Array<{ jornada: number; home: TeamCode; away: TeamCode }> = [];
  const arr = [...list];
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < half; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      if (a !== "BYE" && b !== "BYE") {
        out.push({ jornada: r + 1, home: a, away: b });
      }
    }
    // rotar todos menos el primero
    const fixed = arr[0];
    const rest = arr.slice(1);
    rest.unshift(rest.pop()!);
    arr.splice(0, arr.length, fixed, ...rest);
  }
  return out;
}

export const ZONA_MATCHES: ZonaMatch[] = (() => {
  const out: ZonaMatch[] = [];
  let id = 1;
  for (const zona of ZONAS) {
    for (const m of roundRobin(zona.equipos)) {
      out.push({ id: id++, zona: zona.id, jornada: m.jornada, home: m.home, away: m.away });
    }
  }
  return out;
})();

export function matchesByZona(zona: ZonaId): ZonaMatch[] {
  return ZONA_MATCHES.filter((m) => m.zona === zona);
}

export function zonaById(id: ZonaId): Zona {
  return ZONAS.find((z) => z.id === id)!;
}

export const DIA_LABEL: Record<Dia, string> = {
  lunes: "Lunes",
  martes: "Martes",
  miercoles: "Miércoles",
  jueves: "Jueves",
};

export const SEDE_LABEL: Record<Sede, string> = { EXC: "EXC", BVA: "BVA" };
