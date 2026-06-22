# Resultados reales por API (football-data.org) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar el resultado real (grisado) de los partidos terminados debajo de la predicción del usuario en cada `MatchCard`, traído de football-data.org vía un job en Supabase.

**Architecture:** El hardcode sigue mandando. Una Edge Function en Supabase consulta football-data.org cada 3 hs (ventana 13–03 ART), mapea cada partido por **par de equipos (`tla` ≡ nuestro `TeamCode`)** a nuestro `match_id`, orienta el marcador a nuestro home/away, y hace upsert en la tabla `official_results`. La app la lee en 1 query y la reparte a las cards (anti-N+1, mismo patrón que las predicciones).

**Tech Stack:** Next 15 / React 19 / next-intl (7 idiomas), Supabase (Postgres + Edge Functions Deno + pg_cron + pg_net + Vault), Vitest. football-data.org v4 (`X-Auth-Token`, competición `WC`).

**Convenciones:** commits convencionales ≤8 palabras SIN `Co-Authored-By`. NUNCA `npm run build`. Verificar con `npm test` / `npm run typecheck` / `npm run lint`. Solo `lib/` tiene tests (Vitest). Project ref Supabase: `bdmaryvfvxemnxzgzlel`.

## Estructura de archivos
- `lib/official-results.ts` (nuevo) — lógica pura: `pairKey`, `buildPairToMatchId`, `mapApiMatchToResult`, tipos. TDD.
- `lib/official-results.test.ts` (nuevo) — tests.
- `supabase/functions/sync-results/index.ts` (nuevo) — Edge Function (Deno): fetch + map + upsert. Embebe `GROUP_MATCHES` (generado) y replica la lógica pura.
- `supabase/functions/sync-results/group-matches.ts` (nuevo, generado) — `GROUP_MATCHES: {id,home,away}[]` derivado de `GROUP_STAGE_MATCHES`.
- Migración SQL: tabla `official_results` + RLS.
- Migración SQL: `pg_cron` + `pg_net` + `cron.schedule`.
- `components/match-card.tsx` (modif) — prop `officialResult` + display grisado.
- `components/fixture-view.tsx` (modif) — batch-load `official_results` + pasar prop.
- `components/today-matches.tsx` (modif) — idem.
- `messages/*.json` (7) — clave `result.official`.

---

## Task 1: Lógica pura de mapeo (TDD)

**Files:**
- Create: `lib/official-results.ts`
- Test: `lib/official-results.test.ts`

- [ ] **Step 1: Escribir el test que falla**

Crear `lib/official-results.test.ts`:

```ts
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
    // Nuestro fixture: MEX(home) vs RSA(away) → debe quedar 2-0.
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
```

- [ ] **Step 2: Correr el test (debe fallar)**

Run: `npx vitest run lib/official-results.test.ts`
Expected: FAIL — `Cannot find module './official-results'`.

- [ ] **Step 3: Implementar `lib/official-results.ts`**

```ts
import type { Match, TeamCode } from "@/data/types";

/** Clave de par de equipos sin orden (alfabética). Único por partido en fase de grupos. */
export function pairKey(a: string, b: string): string {
  return [a, b].sort().join("-");
}

/** Mapa "par de tlas" → nuestro match_id, derivado del fixture. */
export function buildPairToMatchId(matches: Match[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const m of matches) map[pairKey(m.home, m.away)] = m.id;
  return map;
}

/** Forma mínima de un partido de football-data.org que nos interesa. */
export interface ApiMatch {
  stage: string;
  status: string;
  homeTeam: { tla: string | null };
  awayTeam: { tla: string | null };
  score: { fullTime: { home: number | null; away: number | null } };
}

export interface OfficialResult {
  match_id: number;
  home_score: number;
  away_score: number;
}

/**
 * Traduce un partido de la API a un resultado nuestro, o null si no aplica
 * (no es de grupos, no terminó, faltan equipos/goles, o el par no está en el fixture).
 * Orienta el marcador a NUESTRO home/away.
 */
export function mapApiMatchToResult(
  api: ApiMatch,
  matches: Match[],
  pairToMatchId: Record<string, number>,
): OfficialResult | null {
  if (api.stage !== "GROUP_STAGE" || api.status !== "FINISHED") return null;
  const home = api.homeTeam.tla;
  const away = api.awayTeam.tla;
  const gh = api.score.fullTime.home;
  const ga = api.score.fullTime.away;
  if (!home || !away || gh === null || ga === null) return null;

  const match_id = pairToMatchId[pairKey(home, away)];
  if (match_id === undefined) return null;

  const ours = matches.find((m) => m.id === match_id);
  if (!ours) return null;

  // Orientar a nuestro home/away (la predicción del usuario es relativa a eso).
  return ours.home === (home as TeamCode)
    ? { match_id, home_score: gh, away_score: ga }
    : { match_id, home_score: ga, away_score: gh };
}
```

- [ ] **Step 4: Correr el test (debe pasar)**

Run: `npx vitest run lib/official-results.test.ts`
Expected: PASS (todos).

- [ ] **Step 5: Commit**

```bash
git add lib/official-results.ts lib/official-results.test.ts
git commit -m "feat: add official results mapping logic"
```

---

## Task 2: Tabla `official_results` + RLS

**Files:** migración SQL (aplicar vía MCP `apply_migration` o el SQL editor de Supabase).

- [ ] **Step 1: Aplicar la migración**

Nombre: `create_official_results`. SQL:

```sql
create table if not exists public.official_results (
  match_id   integer primary key,
  home_score integer not null,
  away_score integer not null,
  status     text not null default 'finished',
  updated_at timestamptz not null default now()
);

alter table public.official_results enable row level security;

-- Dato público: lo lee cualquiera (anon + authenticated).
create policy "official_results readable by all"
  on public.official_results
  for select
  using (true);
-- Sin policy de insert/update → solo service_role (la Edge Function) escribe.

grant select on public.official_results to anon, authenticated;
```

- [ ] **Step 2: Verificar**

Run (MCP `list_tables` o SQL): confirmar que existe `public.official_results` con RLS habilitada y la policy de SELECT.
Expected: tabla presente, `rls_enabled = true`.

- [ ] **Step 3: Verificar advisors de seguridad**

Run: MCP `get_advisors` (type security).
Expected: sin nuevos errores críticos sobre `official_results` (RLS habilitada, SELECT público es intencional).

---

## Task 3: Generar `GROUP_MATCHES` y la Edge Function

**Files:**
- Create: `supabase/functions/sync-results/group-matches.ts`
- Create: `supabase/functions/sync-results/index.ts`

- [ ] **Step 1: Generar `group-matches.ts` desde el fixture**

Crear un script temporal en la raíz `_gen-group-matches.cjs` y correrlo:

```js
// Genera supabase/functions/sync-results/group-matches.ts desde data/fixtures.ts.
// Requiere transpilar TS: usamos un require simple leyendo el array por regex no es robusto,
// así que importamos vía tsx si está, o lo hacemos a mano. Acá: lo hacemos con un import dinámico.
const fs = require("fs");
const { execSync } = require("child_process");
// Extrae {id,home,away} de GROUP_STAGE_MATCHES usando el compilador TS del proyecto.
const out = execSync(
  "npx --yes tsx -e \"import {GROUP_STAGE_MATCHES} from './data/fixtures.ts'; console.log(JSON.stringify(GROUP_STAGE_MATCHES.map(m=>({id:m.id,home:m.home,away:m.away}))))\"",
  { encoding: "utf8" },
).trim();
const arr = JSON.parse(out);
const body =
  "// GENERADO desde data/fixtures.ts — no editar a mano.\n" +
  "export interface GroupMatch { id: number; home: string; away: string }\n" +
  "export const GROUP_MATCHES: GroupMatch[] = " +
  JSON.stringify(arr, null, 2) +
  ";\n";
fs.mkdirSync("supabase/functions/sync-results", { recursive: true });
fs.writeFileSync("supabase/functions/sync-results/group-matches.ts", body);
console.log("wrote", arr.length, "matches");
```

Run:
```bash
node _gen-group-matches.cjs && rm _gen-group-matches.cjs
```
Expected: `wrote 72 matches` y el archivo `supabase/functions/sync-results/group-matches.ts` creado con 72 entradas `{id, home, away}`.

(Si `tsx` no está disponible, alternativa: copiar a mano las 72 entradas `{id, home, away}` desde `data/fixtures.ts`.)

- [ ] **Step 2: Crear `supabase/functions/sync-results/index.ts`**

```ts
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
```

- [ ] **Step 3: Typecheck + lint del proyecto (no rompe nada del app)**

Run: `npm run typecheck && npm run lint`
Expected: sin errores. (Nota: `supabase/functions` usa Deno; si el linter del app intenta procesarlo y se queja, agregar `supabase/functions` a `ignores` en `eslint.config.mjs` y excluirlo del `tsconfig` del app. Reportar como concern si aparece.)

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/sync-results
git commit -m "feat: add sync-results edge function"
```

---

## Task 4: Deploy de la Edge Function + secret (acción del usuario + MCP)

**Files:** ninguno (deploy/secret).

- [ ] **Step 1: Cargar el secret `FOOTBALL_DATA_TOKEN`**

El **usuario** lo hace (es secreto): Supabase Dashboard → Project Settings → Edge Functions → Secrets → agregar `FOOTBALL_DATA_TOKEN` con su token de football-data.org.

- [ ] **Step 2: Deploy de la función**

Vía MCP `deploy_edge_function` (name `sync-results`, archivos `index.ts` + `group-matches.ts`), o `supabase functions deploy sync-results`.
Expected: deploy OK, función disponible en `https://bdmaryvfvxemnxzgzlel.supabase.co/functions/v1/sync-results`.

- [ ] **Step 3: Invocación de prueba**

El usuario (o MCP) invoca la función una vez con la Authorization de service role. Con curl:
```bash
curl -s -X POST "https://bdmaryvfvxemnxzgzlel.supabase.co/functions/v1/sync-results" \
  -H "Authorization: Bearer <SERVICE_ROLE_KEY>"
```
Expected: `{"upserted": N}` con N > 0 (16 partidos terminados al 16/06). Luego verificar en la tabla:
```sql
select count(*) from public.official_results;
```
Expected: N filas con scores razonables (ej. match_id 1 → 2-0).

---

## Task 5: pg_cron + pg_net + agendar el job

**Files:** migración SQL + un secret en Vault (acción del usuario).

- [ ] **Step 1: El usuario guarda la service role key en Vault**

En el SQL editor de Supabase (la key es secreta, no va al repo):
```sql
select vault.create_secret('<SERVICE_ROLE_KEY>', 'service_role_key');
```

- [ ] **Step 2: Habilitar extensiones y agendar el cron**

Migración `schedule_sync_results` (vía MCP `apply_migration` o SQL editor):

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Ventana 13:00–03:00 ART cada 3 hs → disparos 13,16,19,22,01 ART.
-- ART = UTC-3, así que en UTC son las horas 16,19,22,01,04 → lista 1,4,16,19,22.
select cron.schedule(
  'sync-official-results',
  '0 1,4,16,19,22 * * *',
  $$
  select net.http_post(
    url := 'https://bdmaryvfvxemnxzgzlel.supabase.co/functions/v1/sync-results',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

- [ ] **Step 3: Verificar el agendamiento**

Run (SQL):
```sql
select jobname, schedule, active from cron.job where jobname = 'sync-official-results';
```
Expected: una fila, schedule `0 1,4,16,19,22 * * *`, `active = true`.

(Para forzar una corrida y ver el log: `select cron.job_run_details ...` o re-invocar la función como en Task 4. Confirmar que `official_results` se actualiza.)

---

## Task 6: Display del resultado real en `MatchCard` + i18n

**Files:**
- Modify: `components/match-card.tsx`
- Modify: `messages/*.json` (7) — `result.official`

- [ ] **Step 1: Agregar la clave i18n a los 7 idiomas**

Dentro del objeto `"result"` existente (sin tocar `saved`/`save`/`loaded`), agregar `"official"`:

| archivo | result.official |
|---------|-----------------|
| es | Resultado real |
| en | Final result |
| pt | Resultado real |
| fr | Résultat final |
| de | Endergebnis |
| it | Risultato finale |
| ar | النتيجة الحقيقية |

- [ ] **Step 2: Agregar el prop y el display en `MatchCard`**

En `components/match-card.tsx`, agregar al `interface Props` (después de `editable`):
```tsx
  /** Resultado oficial (real) del partido, si ya terminó. Se muestra grisado. */
  officialResult?: { home_score: number; away_score: number } | null;
```
Agregar `officialResult` a la desestructuración de props:
```tsx
export function MatchCard({
  match,
  timeZone,
  index,
  showDate = false,
  userId,
  result,
  editable = true,
  officialResult,
}: Props) {
```
Y justo ANTES del `</li>` de cierre (después del bloque `{userId && editable && (...)}`), agregar:
```tsx
      {officialResult && (
        <p className="mt-3 border-t border-border pt-2 text-center text-xs text-muted-foreground">
          {tResult("official")}:{" "}
          <span className="font-semibold tabular-nums text-foreground/70">
            {officialResult.home_score} – {officialResult.away_score}
          </span>
        </p>
      )}
```

- [ ] **Step 3: Typecheck + lint + JSON válido**

Run: `npm run typecheck && npm run lint`
Run: `node -e "['es','en','pt','fr','de','it','ar'].forEach(l=>JSON.parse(require('fs').readFileSync('messages/'+l+'.json','utf8')));console.log('JSON OK')"`
Expected: sin errores, `JSON OK`.

- [ ] **Step 4: Commit**

```bash
git add components/match-card.tsx messages
git commit -m "feat: show official result in match card"
```

---

## Task 7: Cargar resultados oficiales y pasarlos a las cards

**Files:**
- Modify: `components/fixture-view.tsx`
- Modify: `components/today-matches.tsx`

- [ ] **Step 1: `fixture-view.tsx` — agregar la query de official_results**

Dentro del `useEffect` que ya trae `match_results`, agregar (en paralelo) la consulta pública de resultados oficiales y guardarla en el estado. Agregar al tipo `FixtureState` el campo `official: Map<number, { home_score: number; away_score: number }>`. En el IIFE async, después de armar `results`:
```ts
      const official = new Map<number, { home_score: number; away_score: number }>();
      const { data: off } = await supabase
        .from("official_results")
        .select("match_id, home_score, away_score");
      for (const r of off ?? []) {
        official.set(r.match_id, { home_score: r.home_score, away_score: r.away_score });
      }
```
Incluir `official` en el `setState({...})`. Luego, en CADA `<MatchCard .../>` (las dos secciones, partidos), agregar el prop:
```tsx
                officialResult={state.official.get(match.id) ?? null}
```

- [ ] **Step 2: `today-matches.tsx` — cargar official_results en el mount**

En el `useEffect` existente (el que setea `userId`), agregar la carga pública de oficiales en un estado nuevo `official` (`useState<Map<number,{home_score:number;away_score:number}>>(new Map())`):
```ts
    createClient()
      .from("official_results")
      .select("match_id, home_score, away_score")
      .then(({ data }) => {
        const m = new Map<number, { home_score: number; away_score: number }>();
        for (const r of data ?? []) m.set(r.match_id, { home_score: r.home_score, away_score: r.away_score });
        setOfficial(m);
      });
```
En cada `<MatchCard .../>` del archivo (los del día y el `nextMatch`), agregar:
```tsx
                officialResult={official.get(match.id) ?? null}
```
(para el `nextMatch` usar `official.get(day.nextMatch.id) ?? null`).

- [ ] **Step 3: Typecheck + lint**

Run: `npm run typecheck && npm run lint`
Expected: sin errores.

- [ ] **Step 4: Verificación manual**

Run: `npm run dev`, loguearse, ir a `/fixture` → pestaña "Pasados":
- En partidos terminados aparece, debajo de la predicción + botón Guardar, una línea grisada "Resultado real: 2 – 0".
- El número es el oficial (de `official_results`), independiente de lo que cargó el usuario.
- En "Próximos" (sin resultado real) NO aparece la línea.

- [ ] **Step 5: Commit**

```bash
git add components/fixture-view.tsx components/today-matches.tsx
git commit -m "feat: load official results into cards"
```

---

## Task 8: Verificación final

- [ ] **Step 1: Suite + typecheck + lint**

Run: `npm test && npm run typecheck && npm run lint`
Expected: todos los tests PASS (incluye `official-results`), sin errores de tipos/lint.

- [ ] **Step 2: Smoke test integral**

- `official_results` tiene filas (job/invocación corrió).
- `/fixture` muestra el resultado real grisado en los terminados; la predicción del usuario sigue editable y separada del real.
- El cron está `active` con schedule `0 1,4,16,19,22 * * *`.

---

## Cobertura del spec
- Tabla `official_results` + RLS (lectura pública, escritura service role) → Task 2.
- Mapeo por par de tlas + orientación (sin bootstrap, sin fechas) → Task 1 (TDD) + Task 3 (edge).
- Edge Function football-data.org (`WC`, `X-Auth-Token`, FINISHED, `score.fullTime`) → Task 3.
- Secret `FOOTBALL_DATA_TOKEN` → Task 4.
- pg_cron cada 3 hs ventana 13–03 ART (UTC `0 1,4,16,19,22`) + pg_net + Vault → Task 5.
- Display grisado debajo de la predicción + i18n 7 idiomas → Task 6.
- Lectura en 1 query y reparto a las cards (anti-N+1) en fixture y home → Task 7.
- Eliminatorias ignoradas (equipos null / no GROUP_STAGE) → Task 1/Task 3.
