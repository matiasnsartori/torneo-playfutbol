export type TeamCode =
  | "MEX" | "RSA" | "KOR" | "CZE"
  | "CAN" | "BIH" | "QAT" | "SUI"
  | "BRA" | "MAR" | "HAI" | "SCO"
  | "USA" | "PAR" | "AUS" | "TUR"
  | "GER" | "CUW" | "CIV" | "ECU"
  | "NED" | "JPN" | "SWE" | "TUN"
  | "BEL" | "EGY" | "IRN" | "NZL"
  | "ESP" | "CPV" | "KSA" | "URU"
  | "FRA" | "SEN" | "IRQ" | "NOR"
  | "ARG" | "ALG" | "AUT" | "JOR"
  | "POR" | "COD" | "UZB" | "COL"
  | "ENG" | "CRO" | "GHA" | "PAN";

export type ZonaId = "A" | "B" | "C" | "D" | "E" | "H";
export type Sede = "EXC" | "BVA";
export type Dia = "lunes" | "martes" | "miercoles" | "jueves";

export interface Zona {
  id: ZonaId;
  dia: Dia;
  sede: Sede;
  equipos: TeamCode[];
}

export interface ZonaMatch {
  id: number;
  zona: ZonaId;
  jornada: number;
  home: TeamCode;
  away: TeamCode;
}

export type KnockoutStageId = "QF" | "SF" | "F" | "TP";

/** Referencia a un participante de un cruce: ganador de zona, o ganador/perdedor de otro cruce. */
export type SlotRef =
  | { kind: "zona"; zona: ZonaId }
  | { kind: "winner"; ref: string }
  | { kind: "loser"; ref: string };

export interface KnockoutMatch {
  id: string;
  stage: KnockoutStageId;
  matchId: number;
  home: SlotRef;
  away: SlotRef;
  label: string;
}

export interface MatchScore {
  home_score: number;
  away_score: number;
}
