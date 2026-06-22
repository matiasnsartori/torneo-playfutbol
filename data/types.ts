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

export type GroupId =
  | "A" | "B" | "C" | "D" | "E" | "F"
  | "G" | "H" | "I" | "J" | "K" | "L";

export type CityKey =
  | "mexicoCity" | "guadalajara" | "monterrey"
  | "toronto" | "vancouver"
  | "losAngeles" | "sanFrancisco" | "newYork" | "boston"
  | "houston" | "dallas" | "philadelphia" | "atlanta"
  | "seattle" | "miami" | "kansasCity";

export interface Match {
  id: number;
  group: GroupId;
  home: TeamCode;
  away: TeamCode;
  /** Kickoff in UTC, ISO 8601. The client converts to the visitor's timezone. */
  kickoffUtc: string;
  city: CityKey;
  country: "US" | "MX" | "CA";
}

export type KnockoutStage = "r32" | "r16" | "qf" | "sf" | "thirdPlace" | "final";

export interface StageWindow {
  stage: KnockoutStage;
  /** Inclusive local-date range, ISO yyyy-mm-dd. */
  from: string;
  to: string;
}
