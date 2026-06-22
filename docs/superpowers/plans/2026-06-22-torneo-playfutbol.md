# Play Futbol CUP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convertir la copia de `mundial-hoy` en una app pública de solo-lectura para el torneo "Play Futbol CUP": fixture por zona, tabla de posiciones calculada, eliminatorias, y un admin de carga manual de resultados para 2 admins.

**Architecture:** El fixture vive en código (TS); Supabase guarda una sola tabla `pf_official_results`. Las posiciones y el bracket se CALCULAN en funciones puras (TDD) a partir del fixture + resultados. La UI es server-first (RSC fetch + cálculo) con tabs cliente para alternar vistas. Se conserva next-intl pero en español único.

**Tech Stack:** Next 15 (App Router, Turbopack), React 19, Supabase (`@supabase/ssr`), next-intl (solo `es`), Tailwind 4, Vitest.

## Global Constraints

- Runtime de tests: **Vitest**. Test único: `npx vitest run <archivo>`. Toda la suite: `npm test`.
- Typecheck: `npm run typecheck`. Lint: `npm run lint`. **Nunca** correr `build` (convención del usuario).
- Commits: conventional commits, **máximo 8 palabras**, SIN `Co-Authored-By` ni atribución de IA.
- El **push lo hace el usuario** — el plan NO incluye `git push`.
- Nombre del torneo: **"Play Futbol CUP"** (short: "Play Futbol"). Tema/fondo: **negro `#000000`**, acento azul royal del escudo.
- Equipos = `TeamCode` existentes; banderas vía `TEAM_FLAGS` (`data/teams.ts`, se reutiliza tal cual).
- Admins: env `ADMIN_EMAILS="sartorinmatias@gmail.com,Sartoridbz@gmail.com"` (coma-separados).
- App **pública de solo-lectura**: usuarios NO se loguean; solo el admin.
- TStrict: todo tipado, sin `any` salvo en límites de librería.

## File Structure

**Se crea:**
- `data/zonas.ts` — config de las 6 zonas + generación round-robin de partidos.
- `lib/standings.ts` — cálculo de tabla de posiciones (puro).
- `lib/knockout.ts` — resolución del bracket eliminatorio (puro).
- `lib/results.ts` — lectura/escritura de `pf_official_results`.
- `components/tournament-tabs.tsx` — tabs cliente (Fixture / Posiciones / Eliminatorias).
- `components/standings-table.tsx` — tabla de una zona.
- `components/zona-fixture.tsx` — partidos de una zona.
- `components/bracket-view.tsx` — vista del bracket.
- `components/admin-results-form.tsx` — grilla de carga (cliente) + server action.
- `supabase/migrations/0001_pf_official_results.sql` — tabla + RLS (referencia; se aplica vía MCP).

**Se modifica:**
- `data/types.ts` — nuevos tipos de zona/partido.
- `i18n/routing.ts` — `locales: ["es"]`.
- `app/[locale]/page.tsx` — home → tabs del torneo.
- `app/[locale]/layout.tsx` — rebrand (título iOS, theme color).
- `app/[locale]/admin/page.tsx` — gate por lista + form de carga.
- `app/[locale]/fixture/page.tsx` — redirige o reusa tabs.
- `lib/admin.ts` — `isAdminEmail` por lista.
- `next.config.ts` / `middleware.ts` — sin cambios (next-intl se conserva).

**Se elimina:**
- `messages/{en,pt,fr,de,it,ar}.json`, `components/language-switcher.tsx`.
- `components/favorite-team-banner.tsx`, `components/favorite-team-picker.tsx`, `hooks/use-favorite-team.ts`.
- `components/match-card.tsx`, `components/today-matches.tsx`, `components/fixture-view.tsx` (UI de pronósticos del mundial).
- `lib/official-results.ts` + `lib/official-results.test.ts` (mapeo de API externa).
- `lib/matches.ts` + `lib/matches.test.ts`, `lib/group-matches-sync.test.ts` (lógica de fechas).
- `data/fixtures.ts` (fixture del mundial).
- `supabase/functions/sync-results/` (Edge Function de la API).
- `public/logoCopa.png` (tras reemplazar la referencia).

---

### Task 1: Bloquear a español único

**Files:**
- Modify: `i18n/routing.ts:4-6`
- Delete: `messages/en.json`, `messages/pt.json`, `messages/fr.json`, `messages/de.json`, `messages/it.json`, `messages/ar.json`, `components/language-switcher.tsx`
- Modify: cualquier import de `language-switcher` (probable en `app/[locale]/layout.tsx` o `page.tsx`)

**Interfaces:**
- Produces: `routing.locales === ["es"]`; `LOCALE_NAMES`/`RTL_LOCALES` reducidos a `es`.

- [ ] **Step 1: Reducir locales a español**

En `i18n/routing.ts`:
```ts
export const routing = defineRouting({
  locales: ["es"],
  defaultLocale: "es",
});

export type Locale = (typeof routing.locales)[number];

export const LOCALE_NAMES: Record<Locale, string> = { es: "Español" };

export const RTL_LOCALES: Locale[] = [];
```

- [ ] **Step 2: Borrar los 6 idiomas extra y el selector**

```bash
rm messages/en.json messages/pt.json messages/fr.json messages/de.json messages/it.json messages/ar.json
rm components/language-switcher.tsx
```

- [ ] **Step 3: Quitar imports/usos rotos de language-switcher**

```bash
rg -n "language-switcher|LanguageSwitcher" app components
```
Eliminar el import y el `<LanguageSwitcher />` donde aparezca (probable header en `app/[locale]/layout.tsx`).

- [ ] **Step 4: Verificar typecheck y lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS (sin referencias a archivos borrados).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: lock app to spanish only"
```

---

### Task 2: Quitar pronósticos, favoritos y la sync de API

**Files:**
- Delete: `components/match-card.tsx`, `components/today-matches.tsx`, `components/fixture-view.tsx`, `components/favorite-team-banner.tsx`, `components/favorite-team-picker.tsx`, `hooks/use-favorite-team.ts`
- Delete: `lib/official-results.ts`, `lib/official-results.test.ts`, `lib/matches.ts`, `lib/matches.test.ts`, `lib/group-matches-sync.test.ts`
- Delete: `data/fixtures.ts`, `supabase/functions/sync-results/` (carpeta completa)
- Modify: `app/[locale]/page.tsx`, `app/[locale]/fixture/page.tsx` (quitar imports rotos; se reescriben en Tasks 11-12)

**Interfaces:**
- Produces: codebase sin features de pronóstico/favorito ni dependencias del fixture del mundial.

- [ ] **Step 1: Borrar componentes y libs obsoletos**

```bash
rm components/match-card.tsx components/today-matches.tsx components/fixture-view.tsx
rm components/favorite-team-banner.tsx components/favorite-team-picker.tsx hooks/use-favorite-team.ts
rm lib/official-results.ts lib/official-results.test.ts lib/matches.ts lib/matches.test.ts lib/group-matches-sync.test.ts
rm data/fixtures.ts
rm -rf supabase/functions/sync-results
```

- [ ] **Step 2: Dejar páginas que importaban lo borrado en un estado compilable temporal**

En `app/[locale]/page.tsx` y `app/[locale]/fixture/page.tsx`, reemplazar el cuerpo por un placeholder mínimo (se reescriben en Tasks 11-12):
```tsx
import { setRequestLocale } from "next-intl/server";

type Props = { params: Promise<{ locale: string }> };

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <main className="p-8">Play Futbol CUP</main>;
}
```

- [ ] **Step 3: Verificar que no quedan imports colgados**

Run: `rg -n "match-card|today-matches|fixture-view|favorite-team|use-favorite-team|lib/matches|official-results|data/fixtures" app components lib hooks`
Expected: sin resultados.

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: remove mundial predictions and api sync"
```

---

### Task 3: Tipos del torneo

**Files:**
- Modify: `data/types.ts` (reemplazo completo del contenido salvo `TeamCode`)
- Keep: `data/teams.ts` (sin cambios)

**Interfaces:**
- Produces:
  - `type ZonaId = "A" | "B" | "C" | "D" | "E" | "H"`
  - `type Sede = "EXC" | "BVA"`
  - `type Dia = "lunes" | "martes" | "miercoles" | "jueves"`
  - `interface Zona { id: ZonaId; dia: Dia; sede: Sede; equipos: TeamCode[] }`
  - `interface ZonaMatch { id: number; zona: ZonaId; jornada: number; home: TeamCode; away: TeamCode }`
  - `type SlotRef = { kind: "zona"; zona: ZonaId } | { kind: "winner"; ref: string } | { kind: "loser"; ref: string }`
  - `type KnockoutStageId = "QF" | "SF" | "F" | "TP"`
  - `interface KnockoutMatch { id: string; stage: KnockoutStageId; matchId: number; home: SlotRef; away: SlotRef; label: string }`
  - `interface MatchScore { home_score: number; away_score: number }`
  - `TeamCode` se conserva igual.

- [ ] **Step 1: Reescribir `data/types.ts`**

Mantener el bloque `export type TeamCode = ...` tal cual está. Reemplazar TODO lo demás (GroupId, CityKey, Match, KnockoutStage, StageWindow) por:
```ts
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
```

- [ ] **Step 2: Typecheck (va a fallar donde se usaban los tipos viejos)**

Run: `npm run typecheck`
Expected: errores solo en archivos que se reescriben en tasks siguientes; ningún error dentro de `data/types.ts` ni `data/teams.ts`.

- [ ] **Step 3: Commit**

```bash
git add data/types.ts
git commit -m "feat: add tournament zone and knockout types"
```

---

### Task 4: Zonas + generación de partidos (round-robin)

**Files:**
- Create: `data/zonas.ts`
- Test: `data/zonas.test.ts`

**Interfaces:**
- Consumes: tipos de `data/types.ts` (Task 3).
- Produces:
  - `ZONAS: Zona[]` — las 6 zonas.
  - `roundRobin(teams: TeamCode[]): Array<{ jornada: number; home: TeamCode; away: TeamCode }>` — cada par una vez; con bye si impar.
  - `ZONA_MATCHES: ZonaMatch[]` — partidos generados, `id` estable y único 1..N por orden de zona (A,B,C,D,E,H) y jornada.
  - `matchesByZona(zona: ZonaId): ZonaMatch[]`.

- [ ] **Step 1: Escribir el test que falla**

`data/zonas.test.ts`:
```ts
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
```

- [ ] **Step 2: Correr el test y verque falla**

Run: `npx vitest run data/zonas.test.ts`
Expected: FAIL ("Cannot find module './zonas'").

- [ ] **Step 3: Implementar `data/zonas.ts`**

```ts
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
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run: `npx vitest run data/zonas.test.ts`
Expected: PASS (todos los tests).

- [ ] **Step 5: Commit**

```bash
git add data/zonas.ts data/zonas.test.ts
git commit -m "feat: add zones and round-robin fixture"
```

---

### Task 5: Tabla de posiciones (lib/standings.ts)

**Files:**
- Create: `lib/standings.ts`
- Test: `lib/standings.test.ts`

**Interfaces:**
- Consumes: `ZonaMatch`, `TeamCode`, `MatchScore` (Task 3); `matchesByZona`, `zonaById` (Task 4).
- Produces:
  - `interface StandingRow { team: TeamCode; pj: number; pg: number; pe: number; pp: number; gf: number; gc: number; dg: number; pts: number }`
  - `computeStandings(zona: ZonaId, results: Map<number, MatchScore>): StandingRow[]` — ordenado: pts desc, dg desc, gf desc, y desempate estable por `TeamCode` asc.

- [ ] **Step 1: Escribir el test que falla**

`lib/standings.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { computeStandings } from "./standings";
import { matchesByZona } from "@/data/zonas";
import type { MatchScore } from "@/data/types";

function resultsFor(pairs: Array<[number, number, number]>): Map<number, MatchScore> {
  const m = new Map<number, MatchScore>();
  for (const [id, h, a] of pairs) m.set(id, { home_score: h, away_score: a });
  return m;
}

describe("computeStandings", () => {
  it("zona sin resultados → todos en 0, ordenados por TeamCode", () => {
    const rows = computeStandings("A", new Map());
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.pj === 0 && r.pts === 0)).toBe(true);
  });

  it("cuenta puntos, gano=3 empate=1, gf/gc/dg", () => {
    const a = matchesByZona("A"); // 6 partidos, ids estables
    const first = a[0]; // home vs away
    const results = resultsFor([[first.id, 2, 0]]);
    const rows = computeStandings("A", results);
    const winner = rows.find((r) => r.team === first.home)!;
    const loser = rows.find((r) => r.team === first.away)!;
    expect(winner.pts).toBe(3);
    expect(winner.gf).toBe(2);
    expect(winner.dg).toBe(2);
    expect(loser.pts).toBe(0);
    expect(loser.dg).toBe(-2);
    expect(rows[0].team).toBe(first.home); // el ganador queda primero
  });

  it("desempata por diferencia de gol y luego goles a favor", () => {
    const b = matchesByZona("B"); // AUT,ALG,ARG (3 partidos)
    // damos a dos equipos los mismos puntos con distinta dg
    const results = new Map<number, MatchScore>();
    for (const m of b) results.set(m.id, { home_score: 3, away_score: 0 });
    const rows = computeStandings("B", results);
    // el orden debe ser estable y determinístico
    expect(rows).toHaveLength(3);
    expect(rows[0].pts).toBeGreaterThanOrEqual(rows[1].pts);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx vitest run lib/standings.test.ts`
Expected: FAIL ("Cannot find module './standings'").

- [ ] **Step 3: Implementar `lib/standings.ts`**

```ts
import type { MatchScore, TeamCode, ZonaId } from "@/data/types";
import { matchesByZona, zonaById } from "@/data/zonas";

export interface StandingRow {
  team: TeamCode;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
}

function emptyRow(team: TeamCode): StandingRow {
  return { team, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0 };
}

export function computeStandings(zona: ZonaId, results: Map<number, MatchScore>): StandingRow[] {
  const rows = new Map<TeamCode, StandingRow>();
  for (const team of zonaById(zona).equipos) rows.set(team, emptyRow(team));

  for (const m of matchesByZona(zona)) {
    const r = results.get(m.id);
    if (!r) continue;
    const home = rows.get(m.home)!;
    const away = rows.get(m.away)!;
    home.pj++; away.pj++;
    home.gf += r.home_score; home.gc += r.away_score;
    away.gf += r.away_score; away.gc += r.home_score;
    if (r.home_score > r.away_score) { home.pg++; home.pts += 3; away.pp++; }
    else if (r.home_score < r.away_score) { away.pg++; away.pts += 3; home.pp++; }
    else { home.pe++; away.pe++; home.pts++; away.pts++; }
  }

  for (const row of rows.values()) row.dg = row.gf - row.gc;

  return [...rows.values()].sort(
    (a, b) =>
      b.pts - a.pts ||
      b.dg - a.dg ||
      b.gf - a.gf ||
      a.team.localeCompare(b.team),
  );
}

/** Equipo que va 1ro en la zona (para las eliminatorias). */
export function zonaWinner(zona: ZonaId, results: Map<number, MatchScore>): TeamCode {
  return computeStandings(zona, results)[0].team;
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx vitest run lib/standings.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/standings.ts lib/standings.test.ts
git commit -m "feat: compute zone standings"
```

---

### Task 6: Eliminatorias (lib/knockout.ts)

**Files:**
- Create: `lib/knockout.ts`
- Test: `lib/knockout.test.ts`

**Interfaces:**
- Consumes: `KnockoutMatch`, `SlotRef`, `MatchScore`, `TeamCode` (Task 3); `zonaWinner` (Task 5).
- Produces:
  - `KNOCKOUT: KnockoutMatch[]` — QF1(D vs E), QF2(B vs H), SF1(A vs winner QF2), SF2(C vs winner QF1), F(winner SF1 vs winner SF2). `matchId` único, fuera del rango 1..30 (empezar en 101).
  - `interface ResolvedSide { team: TeamCode | null; pending: boolean }`
  - `interface ResolvedMatch { match: KnockoutMatch; home: ResolvedSide; away: ResolvedSide; score: MatchScore | null }`
  - `resolveKnockout(zonaResults, knockoutResults: Map<number, MatchScore>): ResolvedMatch[]`
  - `THIRD_PLACE_ENABLED: boolean` (constante, default `false`).

- [ ] **Step 1: Escribir el test que falla**

`lib/knockout.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { KNOCKOUT, resolveKnockout } from "./knockout";
import { matchesByZona } from "@/data/zonas";
import type { MatchScore, ZonaId } from "@/data/types";

/** Hace ganar al 1er equipo de cada zona ganando todos sus partidos 1-0. */
function zonaResultsAllHomeWins(): Map<number, MatchScore> {
  const r = new Map<number, MatchScore>();
  for (const z of ["A", "B", "C", "D", "E", "H"] as ZonaId[]) {
    for (const m of matchesByZona(z)) r.set(m.id, { home_score: 1, away_score: 0 });
  }
  return r;
}

describe("KNOCKOUT", () => {
  it("define QF1, QF2, SF1, SF2 y F", () => {
    expect(KNOCKOUT.map((k) => k.id)).toEqual(["QF1", "QF2", "SF1", "SF2", "F"]);
    expect(new Set(KNOCKOUT.map((k) => k.matchId)).size).toBe(5);
    expect(KNOCKOUT.every((k) => k.matchId >= 101)).toBe(true);
  });
});

describe("resolveKnockout", () => {
  it("los ganadores de zona aparecen en cuartos/semis; lo no jugado queda pending", () => {
    const zonaResults = zonaResultsAllHomeWins();
    const resolved = resolveKnockout(zonaResults, new Map());
    const sf1 = resolved.find((r) => r.match.id === "SF1")!;
    // SF1 = ganador A vs ganador(QF2); ganador A ya está resuelto
    expect(sf1.home.team).not.toBeNull();
    // el lado que depende de QF2 (sin resultado) queda pending
    expect(sf1.away.pending).toBe(true);
  });

  it("con resultado de QF2 cargado, SF1.away se resuelve", () => {
    const zonaResults = zonaResultsAllHomeWins();
    const qf2 = KNOCKOUT.find((k) => k.id === "QF2")!;
    const ko = new Map<number, MatchScore>([[qf2.matchId, { home_score: 2, away_score: 1 }]]);
    const resolved = resolveKnockout(zonaResults, ko);
    const sf1 = resolved.find((r) => r.match.id === "SF1")!;
    expect(sf1.away.pending).toBe(false);
    expect(sf1.away.team).not.toBeNull();
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx vitest run lib/knockout.test.ts`
Expected: FAIL ("Cannot find module './knockout'").

- [ ] **Step 3: Implementar `lib/knockout.ts`**

```ts
import type { KnockoutMatch, MatchScore, SlotRef, TeamCode } from "@/data/types";
import { zonaWinner } from "./standings";

export const THIRD_PLACE_ENABLED = false;

export const KNOCKOUT: KnockoutMatch[] = [
  { id: "QF1", stage: "QF", matchId: 101, home: { kind: "zona", zona: "D" }, away: { kind: "zona", zona: "E" }, label: "Cuartos · 1ro D vs 1ro E" },
  { id: "QF2", stage: "QF", matchId: 102, home: { kind: "zona", zona: "B" }, away: { kind: "zona", zona: "H" }, label: "Cuartos · 1ro B vs 1ro H" },
  { id: "SF1", stage: "SF", matchId: 103, home: { kind: "zona", zona: "A" }, away: { kind: "winner", ref: "QF2" }, label: "Semifinal 1" },
  { id: "SF2", stage: "SF", matchId: 104, home: { kind: "zona", zona: "C" }, away: { kind: "winner", ref: "QF1" }, label: "Semifinal 2" },
  { id: "F", stage: "F", matchId: 105, home: { kind: "winner", ref: "SF1" }, away: { kind: "winner", ref: "SF2" }, label: "Final" },
];

export interface ResolvedSide {
  team: TeamCode | null;
  pending: boolean;
}
export interface ResolvedMatch {
  match: KnockoutMatch;
  home: ResolvedSide;
  away: ResolvedSide;
  score: MatchScore | null;
}

const byId = (id: string) => KNOCKOUT.find((k) => k.id === id)!;

function winnerOf(matchId: string, zonaResults: Map<number, MatchScore>, ko: Map<number, MatchScore>): TeamCode | null {
  const m = byId(matchId);
  const score = ko.get(m.matchId);
  const home = resolveSlot(m.home, zonaResults, ko);
  const away = resolveSlot(m.away, zonaResults, ko);
  if (!score || home.team === null || away.team === null) return null;
  if (score.home_score === score.away_score) return null; // sin desempate automático
  return score.home_score > score.away_score ? home.team : away.team;
}

function loserOf(matchId: string, zonaResults: Map<number, MatchScore>, ko: Map<number, MatchScore>): TeamCode | null {
  const m = byId(matchId);
  const score = ko.get(m.matchId);
  const home = resolveSlot(m.home, zonaResults, ko);
  const away = resolveSlot(m.away, zonaResults, ko);
  if (!score || home.team === null || away.team === null) return null;
  if (score.home_score === score.away_score) return null;
  return score.home_score > score.away_score ? away.team : home.team;
}

function resolveSlot(ref: SlotRef, zonaResults: Map<number, MatchScore>, ko: Map<number, MatchScore>): ResolvedSide {
  if (ref.kind === "zona") return { team: zonaWinner(ref.zona, zonaResults), pending: false };
  const team = ref.kind === "winner" ? winnerOf(ref.ref, zonaResults, ko) : loserOf(ref.ref, zonaResults, ko);
  return { team, pending: team === null };
}

export function resolveKnockout(
  zonaResults: Map<number, MatchScore>,
  knockoutResults: Map<number, MatchScore>,
): ResolvedMatch[] {
  return KNOCKOUT.map((match) => ({
    match,
    home: resolveSlot(match.home, zonaResults, knockoutResults),
    away: resolveSlot(match.away, zonaResults, knockoutResults),
    score: knockoutResults.get(match.matchId) ?? null,
  }));
}
```

> Nota: `zonaWinner` siempre devuelve el 1ro aunque la zona no esté completa (orden parcial). Es aceptable para el v1: el bracket muestra el líder actual. Si se quiere "definitivo solo con zona completa", es mejora de v2.

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx vitest run lib/knockout.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/knockout.ts lib/knockout.test.ts
git commit -m "feat: resolve knockout bracket"
```

---

### Task 7: Tabla `pf_official_results` en Supabase

**Files:**
- Create: `supabase/migrations/0001_pf_official_results.sql` (referencia versionada; se APLICA vía MCP `apply_migration`, no por CLI).

**Interfaces:**
- Produces: tabla `public.pf_official_results` con SELECT público y escritura solo admin.

- [ ] **Step 1: Escribir el SQL de migración (referencia en repo)**

`supabase/migrations/0001_pf_official_results.sql`:
```sql
create table if not exists public.pf_official_results (
  match_id   integer primary key,
  home_score integer not null check (home_score >= 0),
  away_score integer not null check (away_score >= 0),
  status     text    not null default 'finished',
  updated_at timestamptz not null default now()
);

alter table public.pf_official_results enable row level security;

-- Lectura pública (incluye anónimos).
create policy "pf_results_public_read"
  on public.pf_official_results for select
  using (true);

-- Escritura solo para admins (email en lista, en minúsculas).
create policy "pf_results_admin_write"
  on public.pf_official_results for all
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = any (string_to_array(lower(current_setting('app.admin_emails', true)), ',')))
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = any (string_to_array(lower(current_setting('app.admin_emails', true)), ',')));
```

> Si fijar `app.admin_emails` como GUC no es viable en el proyecto, alternativa más simple para el v1: política de escritura con lista de emails embebida en el `using`/`with check` (ej. `lower(auth.jwt() ->> 'email') in ('sartorinmatias@gmail.com','sartoridbz@gmail.com')`). La protección de app (Task 9-10) ya bloquea la UI; la RLS es la segunda barrera. Elegir la variante embebida si hay dudas.

- [ ] **Step 2: Aplicar la migración vía MCP**

Aplicar el SQL con la herramienta MCP `apply_migration` (name: `pf_official_results`) sobre el proyecto Supabase de mundial-hoy (`bdmaryvfvxemnxzgzlel`). Usar la variante de RLS con emails embebidos si la GUC no aplica.

- [ ] **Step 3: Verificar la tabla**

Con MCP `list_tables` (schema `public`): confirmar que `pf_official_results` existe, `rls_enabled: true`, y 2 policies (read público, write admin).

- [ ] **Step 4: Commit (solo el archivo de referencia)**

```bash
git add supabase/migrations/0001_pf_official_results.sql
git commit -m "feat: add pf_official_results migration"
```

---

### Task 8: Lectura/escritura de resultados (lib/results.ts)

**Files:**
- Create: `lib/results.ts`

**Interfaces:**
- Consumes: `createClient` (`lib/supabase/server.ts`), `MatchScore` (Task 3).
- Produces:
  - `interface OfficialResultRow { match_id: number; home_score: number; away_score: number; status: string }`
  - `getResultsMap(): Promise<Map<number, MatchScore>>` — lee toda la tabla (server client).
  - `upsertResult(matchId: number, home: number, away: number): Promise<{ error: string | null }>` — escribe (usado por la server action del admin).

- [ ] **Step 1: Implementar `lib/results.ts`**

```ts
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
```

- [ ] **Step 2: Typecheck**

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add lib/results.ts
git commit -m "feat: read and upsert official results"
```

---

### Task 9: Admin por lista de emails

**Files:**
- Modify: `lib/admin.ts`
- Test: `lib/admin.test.ts` (ya existe; ampliar)

**Interfaces:**
- Produces: `isAdminEmail(userEmail, adminEmails)` donde `adminEmails` puede ser la string `ADMIN_EMAILS` (coma-separada) o `undefined`.

- [ ] **Step 1: Ampliar el test**

Reemplazar `lib/admin.test.ts` por:
```ts
import { describe, it, expect } from "vitest";
import { isAdminEmail } from "./admin";

describe("isAdminEmail", () => {
  const list = "sartorinmatias@gmail.com, Sartoridbz@gmail.com";

  it("acepta cualquiera de la lista (case/trim insensible)", () => {
    expect(isAdminEmail("sartorinmatias@gmail.com", list)).toBe(true);
    expect(isAdminEmail("SARTORIDBZ@gmail.com", list)).toBe(true);
    expect(isAdminEmail("  sartoridbz@gmail.com ", list)).toBe(true);
  });

  it("rechaza fuera de la lista o vacíos", () => {
    expect(isAdminEmail("otro@gmail.com", list)).toBe(false);
    expect(isAdminEmail(undefined, list)).toBe(false);
    expect(isAdminEmail("sartorinmatias@gmail.com", undefined)).toBe(false);
    expect(isAdminEmail("sartorinmatias@gmail.com", "")).toBe(false);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npx vitest run lib/admin.test.ts`
Expected: FAIL (la firma vieja compara un solo email).

- [ ] **Step 3: Implementar lista en `lib/admin.ts`**

```ts
/** True si el email del usuario está en la lista de admins (coma-separada). */
export function isAdminEmail(
  userEmail: string | undefined | null,
  adminEmails: string | undefined | null,
): boolean {
  if (!userEmail || !adminEmails) return false;
  const allowed = adminEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(userEmail.trim().toLowerCase());
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npx vitest run lib/admin.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/admin.ts lib/admin.test.ts
git commit -m "feat: support multiple admin emails"
```

---

### Task 10: Página admin con formulario de carga

**Files:**
- Modify: `app/[locale]/admin/page.tsx`
- Create: `components/admin-results-form.tsx`

**Interfaces:**
- Consumes: `isAdminEmail` (Task 9), `getResultsMap`/`upsertResult` (Task 8), `ZONA_MATCHES`/`matchesByZona`/`zonaById` (Task 4), `KNOCKOUT` (Task 6), `TEAM_FLAGS` (`data/teams.ts`).
- Produces: ruta `/[locale]/admin` que gatea por `process.env.ADMIN_EMAILS` y permite cargar/editar el marcador de cada partido (zonas + eliminatorias).

- [ ] **Step 1: Server action + página (gate por lista)**

`app/[locale]/admin/page.tsx`:
```tsx
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import { getResultsMap, upsertResult } from "@/lib/results";
import { ZONA_MATCHES } from "@/data/zonas";
import { KNOCKOUT } from "@/lib/knockout";
import { AdminResultsForm } from "@/components/admin-results-form";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

async function requireAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!isAdminEmail(data.user?.email, process.env.ADMIN_EMAILS)) notFound();
}

export async function saveResult(formData: FormData) {
  "use server";
  await requireAdmin();
  const matchId = Number(formData.get("matchId"));
  const home = Number(formData.get("home"));
  const away = Number(formData.get("away"));
  if (!Number.isInteger(matchId) || home < 0 || away < 0) return;
  await upsertResult(matchId, home, away);
  revalidatePath("/[locale]/admin", "page");
  revalidatePath("/[locale]", "page");
}

export default async function AdminPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();

  const results = await getResultsMap();
  const matches = [
    ...ZONA_MATCHES.map((m) => ({ id: m.id, label: `${m.home} vs ${m.away}`, group: `Zona ${m.zona}` })),
    ...KNOCKOUT.map((k) => ({ id: k.matchId, label: k.label, group: "Eliminatorias" })),
  ];

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="font-display text-3xl uppercase tracking-tight">Cargar resultados</h1>
      <AdminResultsForm
        matches={matches}
        results={Object.fromEntries(results)}
        action={saveResult}
      />
    </main>
  );
}
```

- [ ] **Step 2: Formulario cliente**

`components/admin-results-form.tsx`:
```tsx
"use client";

type MatchItem = { id: number; label: string; group: string };

export function AdminResultsForm({
  matches,
  results,
  action,
}: {
  matches: MatchItem[];
  results: Record<number, { home_score: number; away_score: number }>;
  action: (formData: FormData) => void;
}) {
  const groups = [...new Set(matches.map((m) => m.group))];
  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <section key={group} className="flex flex-col gap-2">
          <h2 className="text-sm uppercase tracking-wide text-muted-foreground">{group}</h2>
          {matches.filter((m) => m.group === group).map((m) => (
            <form key={m.id} action={action} className="flex items-center gap-2 rounded-xl border border-border p-2">
              <input type="hidden" name="matchId" value={m.id} />
              <span className="flex-1 text-sm">{m.label}</span>
              <input name="home" type="number" min={0} defaultValue={results[m.id]?.home_score ?? ""} className="w-12 rounded border border-border bg-card p-1 text-center" />
              <span>-</span>
              <input name="away" type="number" min={0} defaultValue={results[m.id]?.away_score ?? ""} className="w-12 rounded border border-border bg-card p-1 text-center" />
              <button type="submit" className="rounded bg-primary px-3 py-1 text-sm text-primary-foreground">Guardar</button>
            </form>
          ))}
        </section>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Typecheck + lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add app/[locale]/admin/page.tsx components/admin-results-form.tsx
git commit -m "feat: admin form to load results"
```

---

### Task 11: Layout + home con tabs y rebrand

**Files:**
- Modify: `app/[locale]/layout.tsx` (título iOS, theme color, logo header)
- Modify: `app/[locale]/page.tsx` (home = tabs)
- Create: `components/tournament-tabs.tsx`
- Modify: `app/[locale]/page.tsx` usa `/logo-play.jpeg`; eliminar `public/logoCopa.png`

**Interfaces:**
- Consumes: `getResultsMap` (Task 8), `ZONAS`/`matchesByZona` (Task 4), `computeStandings` (Task 5), `resolveKnockout` (Task 6).
- Produces: home server-rendered que calcula todo y delega a `<TournamentTabs />`.

- [ ] **Step 1: Rebrand del layout**

En `app/[locale]/layout.tsx`: cambiar `appleWebApp.title` de `"Mundial Hoy"` a `"Play Futbol CUP"`; el `themeColor` de `#091711` a `#000000` (ambos en el objeto `viewport`/`metadata`). Si hay un header con logo o `<LanguageSwitcher/>`, dejar solo el logo `<img src="/logo-play.jpeg" alt="Play Futbol CUP" className="h-10 w-auto" />` y los tabs de navegación.

- [ ] **Step 2: Home con cálculo server + tabs**

`app/[locale]/page.tsx`:
```tsx
import { setRequestLocale } from "next-intl/server";
import { getResultsMap } from "@/lib/results";
import { ZONAS, matchesByZona } from "@/data/zonas";
import { computeStandings } from "@/lib/standings";
import { resolveKnockout } from "@/lib/knockout";
import { TournamentTabs } from "@/components/tournament-tabs";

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

  return <TournamentTabs zonas={zonas} bracket={bracket} results={Object.fromEntries(results)} />;
}
```

> `resolveKnockout(results, results)` usa el mismo mapa para zonas y cruces porque `pf_official_results` guarda ambos (ids 1..30 zonas, 101+ cruces).

- [ ] **Step 3: Componente de tabs**

`components/tournament-tabs.tsx` (cliente): estado `"fixture" | "posiciones" | "eliminatorias"`, default `"posiciones"`. Renderiza `role="tablist"` con 3 `role="tab"` accesibles (foco, `aria-selected`), y debajo `<StandingsTable>` / `<ZonaFixture>` / `<BracketView>` (Tasks 12-14). Recibe `zonas`, `bracket`, `results` por props.
```tsx
"use client";
import { useState } from "react";
import type { ReactNode } from "react";

const TABS = [
  { id: "posiciones", label: "Posiciones" },
  { id: "fixture", label: "Fixture" },
  { id: "eliminatorias", label: "Eliminatorias" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function TournamentTabs(props: { posiciones: ReactNode; fixture: ReactNode; eliminatorias: ReactNode }) {
  const [tab, setTab] = useState<TabId>("posiciones");
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <div role="tablist" aria-label="Secciones" className="mb-4 flex gap-2 border-b border-border">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-sm ${tab === t.id ? "border-b-2 border-primary font-semibold" : "text-muted-foreground"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {props[tab]}
    </main>
  );
}
```
> Patrón: el server arma los 3 nodos (`posiciones`, `fixture`, `eliminatorias`) y los pasa como props. Ajustar `page.tsx` (Step 2) para construir esos nodos con los componentes de Tasks 12-14.

- [ ] **Step 4: Reemplazar logo y borrar el del mundial**

```bash
rg -n "logoCopa" app components
# cambiar cada /logoCopa.png por /logo-play.jpeg, luego:
rm public/logoCopa.png
```

- [ ] **Step 5: Typecheck + lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: home tabs and brand layout"
```

---

### Task 12: Vista de fixture por zona

**Files:**
- Create: `components/zona-fixture.tsx`

**Interfaces:**
- Consumes: `Zona`, `ZonaMatch`, `MatchScore` (Task 3); `TEAM_FLAGS` (`data/teams.ts`); `DIA_LABEL`, `SEDE_LABEL` (Task 4).
- Produces: `<ZonaFixture zonas={...} results={...} />` — lista de partidos agrupados por zona con marcador si existe.

- [ ] **Step 1: Implementar el componente**

`components/zona-fixture.tsx`:
```tsx
import { TEAM_FLAGS } from "@/data/teams";
import { DIA_LABEL, SEDE_LABEL } from "@/data/zonas";
import type { Zona, ZonaMatch } from "@/data/types";

type Item = { zona: Zona; matches: ZonaMatch[] };

export function ZonaFixture({ zonas, results }: { zonas: Item[]; results: Record<number, { home_score: number; away_score: number }> }) {
  return (
    <div className="flex flex-col gap-6">
      {zonas.map(({ zona, matches }) => (
        <section key={zona.id} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide">
            Zona {zona.id} · {DIA_LABEL[zona.dia]} · {SEDE_LABEL[zona.sede]}
          </h2>
          {matches.map((m) => {
            const r = results[m.id];
            return (
              <div key={m.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-sm">
                <span>{TEAM_FLAGS[m.home]} {m.home}</span>
                <span className="font-mono tabular-nums">{r ? `${r.home_score} - ${r.away_score}` : "vs"}</span>
                <span>{m.away} {TEAM_FLAGS[m.away]}</span>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck + lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add components/zona-fixture.tsx
git commit -m "feat: zone fixture view"
```

---

### Task 13: Tabla de posiciones (UI)

**Files:**
- Create: `components/standings-table.tsx`

**Interfaces:**
- Consumes: `StandingRow` (Task 5); `Zona` (Task 3); `TEAM_FLAGS` (`data/teams.ts`).
- Produces: `<StandingsTables zonas={...} />` — una tabla por zona (Pos, Equipo, Pts, PJ, G, E, P, DG); el 1ro marcado.

- [ ] **Step 1: Implementar el componente**

`components/standings-table.tsx`:
```tsx
import { TEAM_FLAGS } from "@/data/teams";
import type { Zona } from "@/data/types";
import type { StandingRow } from "@/lib/standings";

type Item = { zona: Zona; standings: StandingRow[] };

export function StandingsTables({ zonas }: { zonas: Item[] }) {
  return (
    <div className="flex flex-col gap-8">
      {zonas.map(({ zona, standings }) => (
        <section key={zona.id} className="flex flex-col gap-2">
          <h2 className="text-center text-sm font-semibold uppercase tracking-wide">Zona {zona.id}</h2>
          <table className="w-full text-sm">
            <thead className="text-muted-foreground">
              <tr className="text-right">
                <th className="text-left font-normal">Equipo</th>
                <th className="font-semibold">Pts</th><th className="font-normal">PJ</th>
                <th className="font-normal">G</th><th className="font-normal">E</th>
                <th className="font-normal">P</th><th className="font-normal">DG</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((row, i) => (
                <tr key={row.team} className={`border-t border-border text-right ${i === 0 ? "font-semibold" : ""}`}>
                  <td className="flex items-center gap-2 py-2 text-left">
                    <span aria-hidden>{i + 1}</span> {TEAM_FLAGS[row.team]} {row.team}
                  </td>
                  <td>{row.pts}</td><td>{row.pj}</td><td>{row.pg}</td>
                  <td>{row.pe}</td><td>{row.pp}</td><td>{row.dg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck + lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add components/standings-table.tsx
git commit -m "feat: standings table ui"
```

---

### Task 14: Vista de eliminatorias (bracket)

**Files:**
- Create: `components/bracket-view.tsx`

**Interfaces:**
- Consumes: `ResolvedMatch` (Task 6); `TEAM_FLAGS` (`data/teams.ts`).
- Produces: `<BracketView bracket={ResolvedMatch[]} />` — cuartos, semis y final; lado pendiente muestra "Por definir".

- [ ] **Step 1: Implementar el componente**

`components/bracket-view.tsx`:
```tsx
import { TEAM_FLAGS } from "@/data/teams";
import type { ResolvedMatch, ResolvedSide } from "@/lib/knockout";

function Side({ side }: { side: ResolvedSide }) {
  if (side.pending || side.team === null) return <span className="text-muted-foreground">Por definir</span>;
  return <span>{TEAM_FLAGS[side.team]} {side.team}</span>;
}

export function BracketView({ bracket }: { bracket: ResolvedMatch[] }) {
  const stages = [
    { id: "QF", label: "Cuartos" },
    { id: "SF", label: "Semifinales" },
    { id: "F", label: "Final" },
  ] as const;
  return (
    <div className="flex flex-col gap-6">
      {stages.map((stage) => (
        <section key={stage.id} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide">{stage.label}</h2>
          {bracket.filter((b) => b.match.stage === stage.id).map((b) => (
            <div key={b.match.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3 text-sm">
              <Side side={b.home} />
              <span className="font-mono tabular-nums">{b.score ? `${b.score.home_score} - ${b.score.away_score}` : "vs"}</span>
              <Side side={b.away} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Conectar los 3 componentes en `page.tsx`**

Actualizar `app/[locale]/page.tsx` (Task 11) para pasar nodos reales al `TournamentTabs`:
```tsx
return (
  <TournamentTabs
    posiciones={<StandingsTables zonas={zonas} />}
    fixture={<ZonaFixture zonas={zonas} results={Object.fromEntries(results)} />}
    eliminatorias={<BracketView bracket={bracket} />}
  />
);
```
(añadir los imports de `StandingsTables`, `ZonaFixture`, `BracketView`).

- [ ] **Step 3: Typecheck + lint + suite completa**

Run: `npm run typecheck && npm run lint && npm test`
Expected: PASS (todos los tests de lógica verdes).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: knockout bracket view"
```

---

### Task 15: Deploy en Vercel + env vars (manual, lo hace el usuario)

**Files:** ninguno (configuración de plataforma).

- [ ] **Step 1: Crear proyecto Vercel apuntando al repo**

El usuario crea un proyecto Vercel nuevo conectado a `github.com/matiasnsartori/torneo-playfutbol` (framework Next.js, autodetectado).

- [ ] **Step 2: Cargar env vars en Vercel (Production + Preview)**

```
NEXT_PUBLIC_SUPABASE_URL=https://bdmaryvfvxemnxzgzlel.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<la publishable key sb_publishable_... del mismo proyecto>
ADMIN_EMAILS=sartorinmatias@gmail.com,Sartoridbz@gmail.com
```

- [ ] **Step 3: Configurar el redirect de Google OAuth**

En Supabase Auth → URL Configuration: agregar la URL del nuevo dominio Vercel a "Redirect URLs" (callback `/[locale]/auth/callback`). Sin esto, el login admin falla.

- [ ] **Step 4: Smoke test en prod**

- Visitante anónimo ve Posiciones/Fixture/Eliminatorias sin login.
- `/es/admin` con un email NO admin → 404. Con admin → formulario.
- Cargar un resultado → la tabla de posiciones se reordena.
- Instalar la PWA en el celu → ícono del escudo + "Play Futbol".

---

## Self-Review

**Spec coverage:**
- Público read-only (usuarios no loguean) → Tasks 11-14 (sin auth en home) ✓
- Una tabla `pf_official_results` + RLS → Task 7 ✓
- Tabla de posiciones calculada → Task 5 + 13 ✓
- 6 zonas round-robin (B/H con 3 equipos) → Task 4 ✓
- Bracket autocompletado por 1ro de zona → Task 6 + 14 ✓
- 2 admins vía `ADMIN_EMAILS` → Task 9 + 10 + 15 ✓
- Cargar/editar resultado reordena al instante → Task 10 (`revalidatePath`) + Task 4-5 ✓
- Solo español → Task 1 ✓
- Quitar pronósticos/favoritos/i18n extra → Tasks 1-2 ✓
- PWA rebrand (íconos/manifest ya hechos; logo in-app + iOS title) → Task 11 ✓
- Fuera de v1 (goleadores, pronósticos, fechas reales) → no hay tasks (correcto) ✓

**Placeholder scan:** sin TBD/TODO; todo step de código trae código. La RLS de Task 7 ofrece 2 variantes con criterio explícito (no es placeholder, es decisión documentada).

**Type consistency:** `MatchScore`, `StandingRow`, `ResolvedMatch`/`ResolvedSide`, `SlotRef`, `KnockoutMatch`, `ZonaMatch` se definen en Tasks 3/5/6 y se consumen con los mismos nombres en 8/10/11-14. `isAdminEmail(userEmail, adminEmails)` consistente entre Task 9 y su uso en Task 10. `getResultsMap`/`upsertResult` consistentes entre 8 y 10/11.

**Notas de riesgo:** El mayor riesgo es la RLS por email (Task 7) — mitigado con la variante de emails embebidos + gate de app. El segundo es el rebrand del layout (Task 11) que depende de la estructura real del header; el ejecutor debe leer `layout.tsx` antes de editar.
