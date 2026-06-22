# Logo, banner siempre visible y fixture virtual — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agregar el logo del Mundial sobre el título, hacer que el banner del equipo favorito se muestre siempre que haya favorito, y crear un fixture virtual (solo logueado) con secciones Próximos/Jugados donde se cargan resultados con un botón explícito.

**Architecture:** Lógica de partición de partidos pura y testeada en `lib/matches.ts`. El fixture hace UNA sola consulta de resultados y la distribuye a las cards (evita N+1); `MatchCard` acepta un prop `result` para no auto-consultar. Acceso al fixture con doble candado: link en header visible solo logueado + guard server-side que redirige al home. Eliminatorias mostradas como filas informativas (no tienen equipos/cruces).

**Tech Stack:** Next 15 (App Router), React 19, next-intl (7 idiomas, `ar` RTL), Supabase (`@supabase/ssr`), Tailwind v4, Vitest.

**Convenciones del proyecto:**
- Commits convencionales, ≤8 palabras, SIN `Co-Authored-By` ni atribución de IA.
- NUNCA correr `npm run build`. Verificar con `npm run typecheck`, `npm test`, `npm run lint` y `npm run dev`.
- Solo `lib/` tiene infraestructura de tests (Vitest, sin React Testing Library). Los componentes se verifican manualmente.

---

## Task 0: Crear branch de feature

**Files:** ninguno (operación git).

- [ ] **Step 1: Crear y posicionarse en la branch**

```bash
git checkout -b feat/logo-banner-fixture
```

- [ ] **Step 2: Verificar branch**

Run: `git branch --show-current`
Expected: `feat/logo-banner-fixture`

---

## Task 1: Helpers de partición de partidos (TDD)

Funciones puras que separan los partidos en pasados y futuros respecto de un instante. Base del fixture.

**Files:**
- Modify: `lib/matches.ts` (agregar dos funciones al final)
- Test: `lib/matches.test.ts` (agregar dos `describe`)

- [ ] **Step 1: Escribir los tests que fallan**

Agregar al final de `lib/matches.test.ts` (el array `matches` y los imports ya existen; sumar las dos funciones nuevas al import existente desde `./matches`):

```ts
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
```

Actualizar la línea de import existente para incluir las nuevas funciones:

```ts
import {
  getKnockoutStageForDay,
  getMatchesForLocalDay,
  getMatchesForTeamOnDay,
  getNextMatch,
  getNextMatchForTeam,
  getPastMatches,
  getTournamentPhase,
  getUpcomingMatches,
} from "./matches";
```

- [ ] **Step 2: Correr los tests para verificar que fallan**

Run: `npx vitest run lib/matches.test.ts`
Expected: FAIL — `getUpcomingMatches is not a function` / `getPastMatches is not a function`.

- [ ] **Step 3: Implementar las funciones**

Agregar al final de `lib/matches.ts`:

```ts
/** Partidos que todavía no arrancaron (kickoff > now), ordenados cronológicamente. */
export function getUpcomingMatches(matches: Match[], now: Date): Match[] {
  return [...matches]
    .filter((m) => new Date(m.kickoffUtc).getTime() > now.getTime())
    .sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc));
}

/** Partidos ya jugados o en curso (kickoff <= now), ordenados cronológicamente. */
export function getPastMatches(matches: Match[], now: Date): Match[] {
  return [...matches]
    .filter((m) => new Date(m.kickoffUtc).getTime() <= now.getTime())
    .sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc));
}
```

- [ ] **Step 4: Correr los tests para verificar que pasan**

Run: `npx vitest run lib/matches.test.ts`
Expected: PASS (todos los describe, incluidos los previos).

- [ ] **Step 5: Commit**

```bash
git add lib/matches.ts lib/matches.test.ts
git commit -m "feat: add past/upcoming match helpers"
```

---

## Task 2: Banner del favorito visible al cargar

Mover el cálculo del estado del `onChange` a un `useEffect` que reacciona a `team`, para que se muestre apenas hay favorito (de localStorage o DB) y se oculte si no hay.

**Files:**
- Modify: `components/favorite-team-banner.tsx` (reemplazo completo)

- [ ] **Step 1: Reemplazar el archivo completo**

Sobrescribir `components/favorite-team-banner.tsx` con:

```tsx
"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { GROUP_STAGE_MATCHES } from "@/data/fixtures";
import type { Match } from "@/data/types";
import { getMatchesForTeamOnDay, getNextMatchForTeam } from "@/lib/matches";
import { useFavoriteTeam } from "@/hooks/use-favorite-team";
import { FavoriteTeamPicker } from "./favorite-team-picker";

interface Status {
  playsToday: boolean;
  next: Match | null;
  timeZone: string;
}

export function FavoriteTeamBanner() {
  const t = useTranslations("favorite");
  const tTeams = useTranslations("teams");
  const format = useFormatter();
  const { team, setTeam } = useFavoriteTeam();
  const [status, setStatus] = useState<Status | null>(null);

  // Recalcula el estado cada vez que cambia el favorito (incluida la carga inicial
  // desde localStorage/DB). Se calcula con la zona horaria real del visitante.
  useEffect(() => {
    if (!team) {
      setStatus(null);
      return;
    }
    const now = new Date();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setStatus({
      playsToday: getMatchesForTeamOnDay(GROUP_STAGE_MATCHES, now, timeZone, team).length > 0,
      next: getNextMatchForTeam(GROUP_STAGE_MATCHES, now, team),
      timeZone,
    });
  }, [team]);

  return (
    <section className="w-full space-y-3">
      <FavoriteTeamPicker team={team} onChange={(next) => setTeam(next)} />
      {team && status && (
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {status.playsToday
            ? t("playsToday", { team: tTeams(team) })
            : status.next
              ? t("nextMatch", {
                  team: tTeams(team),
                  match: `${tTeams(status.next.home)} vs ${tTeams(status.next.away)} · ${format.dateTime(
                    new Date(status.next.kickoffUtc),
                    { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: status.timeZone },
                  )}`,
                })
              : t("noMoreMatches", { team: tTeams(team) })}
        </p>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Typecheck y lint**

Run: `npm run typecheck && npm run lint`
Expected: sin errores (sin warnings de `react-hooks/exhaustive-deps`; el effect solo depende de `team`).

- [ ] **Step 3: Verificación manual**

Run: `npm run dev`
- Sin favorito: no se ve ningún cartel de estado bajo el picker.
- Elegir un equipo: aparece "juega hoy" o "Próximo: …".
- **Recargar la página (F5):** el cartel debe seguir visible sin tocar el picker (este era el bug).
- Volver a "Sin equipo favorito": el cartel desaparece.

- [ ] **Step 4: Commit**

```bash
git add components/favorite-team-banner.tsx
git commit -m "fix: banner shows status on load"
```

---

## Task 3: Logo del Mundial sobre el kicker

**Prerrequisito:** el usuario coloca el archivo del logo en `/public`. Antes de empezar, confirmar el nombre exacto del archivo (p. ej. `mundial-2026.png`) y usarlo en `src`. En los snippets se usa el placeholder `LOGO_FILE` — reemplazar por el nombre real.

**Files:**
- Modify: `app/[locale]/page.tsx` (bloque del título)

- [ ] **Step 1: Confirmar el asset**

Run: `ls public`
Expected: el archivo del logo está presente. Anotar su nombre exacto.

- [ ] **Step 2: Agregar el logo sobre el kicker**

En `app/[locale]/page.tsx`, reemplazar el bloque:

```tsx
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-muted-foreground">
            {t("kicker")}
          </p>
```

por (reemplazar `LOGO_FILE` por el nombre real del archivo):

```tsx
        <div className="space-y-4">
          {/* Logo decorativo: el kicker de abajo ya nombra el torneo (alt vacío a propósito). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/LOGO_FILE" alt="" className="mx-auto h-24 w-auto sm:h-28" />
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-muted-foreground">
            {t("kicker")}
          </p>
```

- [ ] **Step 3: Typecheck y lint**

Run: `npm run typecheck && npm run lint`
Expected: sin errores.

- [ ] **Step 4: Verificación manual**

Run: `npm run dev`
- El logo aparece centrado sobre "COPA MUNDIAL FIFA 2026".
- Se ve bien en mobile y en tema claro/oscuro (probar el toggle).

- [ ] **Step 5: Commit**

```bash
git add app/[locale]/page.tsx public
git commit -m "feat: add world cup logo to header"
```

---

## Task 4: Botón "Guardar" explícito + prop `result` en MatchCard

Reemplaza el guardado invisible en `onBlur` por un botón explícito con feedback, y agrega el prop `result` para que el fixture pueda precargar el marcador (evita el N+1). Backward-compatible con el home.

**Files:**
- Modify: `components/match-card.tsx` (reemplazo completo)
- Modify: `messages/es.json`, `messages/en.json`, `messages/pt.json`, `messages/fr.json`, `messages/de.json`, `messages/it.json`, `messages/ar.json` (claves `result.save` y `result.loaded`)

- [ ] **Step 1: Agregar claves i18n a los 7 idiomas**

En cada archivo de `messages/`, dentro del objeto `"result"` (que ya tiene `"saved"`), agregar `"save"` y `"loaded"` con estos valores:

| locale | `result.save` | `result.loaded` |
|--------|---------------|------------------|
| es | `Guardar` | `Cargado` |
| en | `Save` | `Loaded` |
| pt | `Salvar` | `Carregado` |
| fr | `Enregistrer` | `Enregistré` |
| de | `Speichern` | `Gespeichert` |
| it | `Salva` | `Caricato` |
| ar | `حفظ` | `محفوظ` |

Ejemplo para `messages/es.json`:

```json
  "result": {
    "saved": "Resultado guardado",
    "save": "Guardar",
    "loaded": "Cargado"
  },
```

- [ ] **Step 2: Reemplazar el archivo completo**

Sobrescribir `components/match-card.tsx` con:

```tsx
"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { COUNTRY_FLAGS, TEAM_FLAGS } from "@/data/teams";
import type { Match } from "@/data/types";
import { createClient } from "@/lib/supabase/client";

interface Props {
  match: Match;
  timeZone: string;
  index: number;
  showDate?: boolean;
  userId?: string | null;
  /** Resultado precargado por el padre (evita una consulta por card). Si es `undefined`, la card lo busca sola. */
  result?: { home_score: number; away_score: number } | null;
  /** Permite cargar/editar el marcador. Default `true`. */
  editable?: boolean;
}

export function MatchCard({
  match,
  timeZone,
  index,
  showDate = false,
  userId,
  result,
  editable = true,
}: Props) {
  const tTeams = useTranslations("teams");
  const tCities = useTranslations("cities");
  const tMatch = useTranslations("match");
  const tResult = useTranslations("result");
  const format = useFormatter();
  const kickoff = new Date(match.kickoffUtc);

  // Si el padre pasó `result` (aunque sea null), la card NO consulta sola.
  const managed = result !== undefined;
  const [home, setHome] = useState<string>(result ? String(result.home_score) : "");
  const [away, setAway] = useState<string>(result ? String(result.away_score) : "");
  const [saved, setSaved] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    if (managed || !userId) return;
    supabase
      .from("match_results")
      .select("home_score, away_score")
      .eq("user_id", userId)
      .eq("match_id", match.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setHome(String(data.home_score));
          setAway(String(data.away_score));
        }
      });
  }, [managed, userId, match.id, supabase]);

  async function save() {
    if (!userId || home === "" || away === "") return;
    await supabase.from("match_results").upsert(
      {
        user_id: userId,
        match_id: match.id,
        home_score: Number(home),
        away_score: Number(away),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,match_id" },
    );
    setSaved(true);
  }

  return (
    <li
      className="animate-rise list-none rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className="mb-3 flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-muted px-2.5 py-1">
            {tMatch("group", { group: match.group })}
          </span>
          {managed && result && (
            <span className="rounded-full bg-accent/15 px-2.5 py-1 text-accent">
              {tResult("loaded")}
            </span>
          )}
        </span>
        <span>
          {showDate &&
            format.dateTime(kickoff, { day: "numeric", month: "short", timeZone }) + " · "}
          {COUNTRY_FLAGS[match.country]} {tCities(match.city)}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex flex-col items-center gap-1">
          <span aria-hidden="true" className="text-4xl leading-none">
            {TEAM_FLAGS[match.home]}
          </span>
          <span className="text-balance text-center text-sm font-semibold">
            {tTeams(match.home)}
          </span>
        </div>

        <div className="flex flex-col items-center gap-0.5 px-2">
          <span className="font-display text-2xl tabular-nums tracking-tight">
            {format.dateTime(kickoff, { hour: "numeric", minute: "2-digit", timeZone })}
          </span>
          <span className="text-[0.65rem] font-bold uppercase text-muted-foreground">
            {tMatch("versus")}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <span aria-hidden="true" className="text-4xl leading-none">
            {TEAM_FLAGS[match.away]}
          </span>
          <span className="text-balance text-center text-sm font-semibold">
            {tTeams(match.away)}
          </span>
        </div>
      </div>

      {userId && editable && (
        <div className="mt-3 flex flex-col items-center gap-2 border-t border-border pt-3">
          <div className="flex items-center justify-center gap-2">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              aria-label={`${tTeams(match.home)} score`}
              value={home}
              onChange={(e) => {
                setHome(e.target.value);
                setSaved(false);
              }}
              className="h-11 w-14 rounded-lg border border-border bg-background text-center text-lg tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <span aria-hidden="true" className="text-muted-foreground">–</span>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              aria-label={`${tTeams(match.away)} score`}
              value={away}
              onChange={(e) => {
                setAway(e.target.value);
                setSaved(false);
              }}
              className="h-11 w-14 rounded-lg border border-border bg-background text-center text-lg tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <button
            type="button"
            onClick={save}
            disabled={home === "" || away === ""}
            className="min-h-[40px] touch-manipulation rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
          >
            {tResult("save")}
          </button>
          {saved && (
            <p aria-live="polite" className="text-xs font-medium text-accent">
              {tResult("saved")} ✓
            </p>
          )}
        </div>
      )}
    </li>
  );
}
```

- [ ] **Step 3: Typecheck y lint**

Run: `npm run typecheck && npm run lint`
Expected: sin errores.

- [ ] **Step 4: Verificación manual (home)**

Run: `npm run dev`, loguearse, abrir "¿Qué partidos hay hoy?":
- Cada partido muestra inputs + botón "Guardar" (ya no guarda solo al perder foco).
- Cargar un marcador y tocar "Guardar": aparece "Resultado guardado ✓".
- Recargar: el marcador sigue cargado (la card lo busca sola porque el home no pasa `result`).

- [ ] **Step 5: Commit**

```bash
git add components/match-card.tsx messages
git commit -m "feat: explicit save button on match card"
```

---

## Task 5: i18n del fixture + link en el header

Agrega las cadenas del fixture (7 idiomas) y un link en el header del home visible solo si hay sesión.

**Files:**
- Modify: `messages/*.json` (objeto nuevo `"fixture"`)
- Create: `components/fixture-link.tsx`
- Modify: `app/[locale]/page.tsx` (header)

- [ ] **Step 1: Agregar el objeto `"fixture"` a los 7 idiomas**

En cada archivo de `messages/`, agregar un objeto `"fixture"` de primer nivel (p. ej. después de `"result"`). Valores por idioma:

`messages/es.json`:
```json
  "fixture": {
    "link": "Fixture",
    "title": "Mi fixture",
    "subtitle": "Cargá los resultados de los partidos que ya se jugaron.",
    "upcoming": "Próximos",
    "played": "Jugados",
    "loading": "Cargando tu fixture…",
    "emptyUpcoming": "No quedan partidos por venir.",
    "emptyPlayed": "Todavía no se jugó ningún partido.",
    "knockoutHint": "Cruces a confirmar",
    "back": "Volver"
  },
```

`messages/en.json`:
```json
  "fixture": {
    "link": "Fixture",
    "title": "My fixture",
    "subtitle": "Log the results of matches that have already been played.",
    "upcoming": "Upcoming",
    "played": "Played",
    "loading": "Loading your fixture…",
    "emptyUpcoming": "No upcoming matches left.",
    "emptyPlayed": "No matches have been played yet.",
    "knockoutHint": "Matchups TBD",
    "back": "Back"
  },
```

`messages/pt.json`:
```json
  "fixture": {
    "link": "Fixture",
    "title": "Meu fixture",
    "subtitle": "Registre os resultados das partidas que já foram jogadas.",
    "upcoming": "Próximos",
    "played": "Jogados",
    "loading": "Carregando seu fixture…",
    "emptyUpcoming": "Não há mais partidas por vir.",
    "emptyPlayed": "Nenhuma partida foi jogada ainda.",
    "knockoutHint": "Confrontos a confirmar",
    "back": "Voltar"
  },
```

`messages/fr.json`:
```json
  "fixture": {
    "link": "Calendrier",
    "title": "Mon calendrier",
    "subtitle": "Enregistrez les résultats des matchs déjà joués.",
    "upcoming": "À venir",
    "played": "Joués",
    "loading": "Chargement de votre calendrier…",
    "emptyUpcoming": "Plus de matchs à venir.",
    "emptyPlayed": "Aucun match n'a encore été joué.",
    "knockoutHint": "Affiches à confirmer",
    "back": "Retour"
  },
```

`messages/de.json`:
```json
  "fixture": {
    "link": "Spielplan",
    "title": "Mein Spielplan",
    "subtitle": "Trage die Ergebnisse der bereits gespielten Spiele ein.",
    "upcoming": "Anstehend",
    "played": "Gespielt",
    "loading": "Dein Spielplan wird geladen…",
    "emptyUpcoming": "Keine anstehenden Spiele mehr.",
    "emptyPlayed": "Es wurde noch kein Spiel gespielt.",
    "knockoutHint": "Paarungen offen",
    "back": "Zurück"
  },
```

`messages/it.json`:
```json
  "fixture": {
    "link": "Calendario",
    "title": "Il mio calendario",
    "subtitle": "Inserisci i risultati delle partite già giocate.",
    "upcoming": "Prossime",
    "played": "Giocate",
    "loading": "Caricamento del calendario…",
    "emptyUpcoming": "Nessuna partita in arrivo.",
    "emptyPlayed": "Nessuna partita ancora giocata.",
    "knockoutHint": "Accoppiamenti da definire",
    "back": "Indietro"
  },
```

`messages/ar.json`:
```json
  "fixture": {
    "link": "البرنامج",
    "title": "برنامجي",
    "subtitle": "سجّل نتائج المباريات التي لُعبت بالفعل.",
    "upcoming": "القادمة",
    "played": "المُلعَبة",
    "loading": "جارٍ تحميل برنامجك…",
    "emptyUpcoming": "لا توجد مباريات قادمة.",
    "emptyPlayed": "لم تُلعب أي مباراة بعد.",
    "knockoutHint": "المواجهات قيد التأكيد",
    "back": "رجوع"
  },
```

- [ ] **Step 2: Crear `components/fixture-link.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Link } from "@/i18n/navigation";

export function FixtureLink() {
  const t = useTranslations("fixture");
  const [show, setShow] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setShow(!!data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setShow(!!session?.user),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!show) return null;

  return (
    <Link
      href="/fixture"
      className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden="true">📋</span>
      {t("link")}
    </Link>
  );
}
```

- [ ] **Step 3: Agregar el link al header del home**

En `app/[locale]/page.tsx`, agregar el import:

```tsx
import { FixtureLink } from "@/components/fixture-link";
```

y en el header, dentro del `<div className="flex items-center gap-2">`, agregar `<FixtureLink />` como primer elemento:

```tsx
        <div className="flex items-center gap-2">
          <FixtureLink />
          <AuthButton />
          <ThemeToggle />
        </div>
```

- [ ] **Step 4: Typecheck y lint**

Run: `npm run typecheck && npm run lint`
Expected: sin errores.

- [ ] **Step 5: Verificación manual**

Run: `npm run dev`
- Deslogueado: el link "Fixture" NO aparece en el header.
- Logueado: aparece el link "📋 Fixture"; al iniciar/cerrar sesión aparece/desaparece sin recargar.

- [ ] **Step 6: Commit**

```bash
git add components/fixture-link.tsx app/[locale]/page.tsx messages
git commit -m "feat: add fixture link in header"
```

---

## Task 6: Página del fixture + vista

Ruta protegida (redirige al home sin sesión) que renderiza la vista del fixture: una sola consulta de resultados, secciones Próximos/Jugados y eliminatorias informativas.

**Files:**
- Create: `app/[locale]/fixture/page.tsx`
- Create: `components/fixture-view.tsx`

- [ ] **Step 1: Crear `components/fixture-view.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { GROUP_STAGE_MATCHES, KNOCKOUT_WINDOWS } from "@/data/fixtures";
import { createClient } from "@/lib/supabase/client";
import type { Match } from "@/data/types";
import { getPastMatches, getUpcomingMatches, toLocalDayKey } from "@/lib/matches";
import { MatchCard } from "./match-card";

type ScoreMap = Map<number, { home_score: number; away_score: number }>;

interface FixtureState {
  userId: string | null;
  timeZone: string;
  today: string;
  past: Match[];
  upcoming: Match[];
  results: ScoreMap;
}

export function FixtureView() {
  const t = useTranslations("fixture");
  const tStages = useTranslations("stages");
  const format = useFormatter();
  const [state, setState] = useState<FixtureState | null>(null);

  // Una sola consulta de resultados para todo el fixture (evita N+1 con 72 partidos).
  useEffect(() => {
    const supabase = createClient();
    const now = new Date();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData.user?.id ?? null;
      const results: ScoreMap = new Map();
      if (userId) {
        const { data } = await supabase
          .from("match_results")
          .select("match_id, home_score, away_score")
          .eq("user_id", userId);
        for (const r of data ?? []) {
          results.set(r.match_id, { home_score: r.home_score, away_score: r.away_score });
        }
      }
      setState({
        userId,
        timeZone,
        today: toLocalDayKey(now, timeZone),
        past: getPastMatches(GROUP_STAGE_MATCHES, now),
        upcoming: getUpcomingMatches(GROUP_STAGE_MATCHES, now),
        results,
      });
    })();
  }, []);

  if (!state) {
    return <p className="text-center text-muted-foreground">{t("loading")}</p>;
  }

  // Eliminatorias cuya ventana todavía no terminó (info, sin marcador).
  const upcomingKnockout = KNOCKOUT_WINDOWS.filter((w) => w.to >= state.today);

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h2 className="font-display text-2xl uppercase tracking-wide">{t("upcoming")}</h2>
        {state.upcoming.length === 0 && upcomingKnockout.length === 0 ? (
          <p className="text-muted-foreground">{t("emptyUpcoming")}</p>
        ) : (
          <ul className="space-y-3">
            {state.upcoming.map((match, index) => (
              <MatchCard
                key={match.id}
                match={match}
                timeZone={state.timeZone}
                index={index}
                showDate
                userId={state.userId}
                result={state.results.get(match.id) ?? null}
                editable={false}
              />
            ))}
            {upcomingKnockout.map((w) => (
              <li
                key={w.stage}
                className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-border bg-card/50 p-4 text-card-foreground"
              >
                <span className="font-semibold">{tStages(w.stage)}</span>
                <span className="text-end text-sm text-muted-foreground">
                  {format.dateTime(new Date(`${w.from}T12:00:00Z`), {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                  {" – "}
                  {format.dateTime(new Date(`${w.to}T12:00:00Z`), {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                  {" · "}
                  {t("knockoutHint")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl uppercase tracking-wide">{t("played")}</h2>
        {state.past.length === 0 ? (
          <p className="text-muted-foreground">{t("emptyPlayed")}</p>
        ) : (
          <ul className="space-y-3">
            {state.past.map((match, index) => (
              <MatchCard
                key={match.id}
                match={match}
                timeZone={state.timeZone}
                index={index}
                showDate
                userId={state.userId}
                result={state.results.get(match.id) ?? null}
                editable
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Crear `app/[locale]/fixture/page.tsx`**

```tsx
import { getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Link, redirect } from "@/i18n/navigation";
import { AuthButton } from "@/components/auth-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { FixtureView } from "@/components/fixture-view";

// Auth-gated: se evalúa en cada request con las cookies reales, nunca prerenderiza.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export default async function FixturePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    redirect({ href: "/", locale });
  }

  const t = await getTranslations("fixture");

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span aria-hidden="true">←</span>
          {t("back")}
        </Link>
        <div className="flex items-center gap-2">
          <AuthButton />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-8 py-8">
        <div className="space-y-2 text-center">
          <h1 className="font-display text-[clamp(2rem,6vw+1rem,3.5rem)] uppercase leading-[0.95] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <FixtureView />
      </main>
    </div>
  );
}
```

- [ ] **Step 3: Typecheck y lint**

Run: `npm run typecheck && npm run lint`
Expected: sin errores.

- [ ] **Step 4: Verificación manual**

Run: `npm run dev`
- Deslogueado, ir a `/fixture` (o `/en/fixture`): redirige al home.
- Logueado, click en "📋 Fixture": carga la página.
  - Sección **Próximos**: partidos futuros sin inputs + filas punteadas de eliminatorias con etapa y rango de fechas.
  - Sección **Jugados**: partidos pasados con inputs + botón "Guardar". Los ya cargados aparecen con el marcador y el chip "Cargado".
  - Cargar un resultado, "Guardar" → "Resultado guardado ✓". Recargar: sigue cargado y con chip.
- Abrir la red del navegador: una sola consulta a `match_results` al cargar (no 72).

- [ ] **Step 5: Commit**

```bash
git add app/[locale]/fixture/page.tsx components/fixture-view.tsx
git commit -m "feat: add virtual fixture page"
```

---

## Task 7: Verificación final

**Files:** ninguno.

- [ ] **Step 1: Suite completa de tests**

Run: `npm test`
Expected: PASS (incluye los nuevos `getPastMatches`/`getUpcomingMatches`).

- [ ] **Step 2: Typecheck y lint del proyecto**

Run: `npm run typecheck && npm run lint`
Expected: sin errores.

- [ ] **Step 3: Smoke test manual integral**

Run: `npm run dev`
- Home: logo arriba del kicker; banner del favorito visible tras recargar; botón "Guardar" en los partidos de hoy.
- Header: link "Fixture" solo logueado.
- `/fixture`: guard server-side; Próximos/Jugados; eliminatorias informativas; carga con una sola consulta.

---

## Cobertura del spec

- Logo sobre el kicker → Task 3.
- Banner siempre visible con favorito / oculto sin favorito → Task 2.
- Fixture solo logueado (link + guard server-side) → Tasks 5 y 6.
- Secciones Próximos/Jugados; carga de resultados pasados → Task 6 (+ MatchCard Task 4).
- N+1 evitado (una consulta, prop `result`) → Tasks 4 y 6.
- Eliminatorias info-only → Task 6.
- Botón "Guardar" explícito con feedback → Task 4.
- `getPastMatches`/`getUpcomingMatches` con TDD → Task 1.
- i18n en los 7 idiomas → Tasks 4 y 5.
