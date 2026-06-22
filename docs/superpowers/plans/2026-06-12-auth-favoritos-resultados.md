# Cuentas, fixture personal y dashboard admin — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agregar login con Google, equipo favorito, resultados personales y un dashboard admin a "Mundial Hoy", sin romper el flujo anónimo "quién juega hoy".

**Architecture:** El home y el favorito siguen siendo anónimos (favorito en localStorage). Auth con `@supabase/ssr` (sesión en cookies httpOnly) mediante un middleware compuesto que corre next-intl primero y luego refresca la sesión de Supabase. Resultados y perfil viven en Supabase con RLS por usuario. `/admin` se protege server-side comparando el email contra `ADMIN_EMAIL`. El tráfico lo mide Vercel Analytics.

**Tech Stack:** Next.js 15 (App Router), `@supabase/ssr`, `@supabase/supabase-js`, next-intl, `@vercel/analytics`, Vitest.

**Spec:** `docs/superpowers/specs/2026-06-12-auth-favoritos-resultados-design.md`

---

## File Structure

```
lib/
  matches.ts            (MODIFY) + getNextMatchForTeam, getMatchesForTeamOnDay
  matches.test.ts       (MODIFY) + tests de las dos funciones nuevas
  admin.ts              (CREATE) isAdminEmail(email, adminEmail) — gate puro
  admin.test.ts         (CREATE) tests del gate
  supabase/
    client.ts           (CREATE) createBrowserClient para componentes cliente
    server.ts           (CREATE) createServerClient para server components/route handlers
    middleware.ts       (CREATE) helper updateSession para el middleware

hooks/
  use-favorite-team.ts  (CREATE) lee/escribe favorito: localStorage + sync DB

components/
  auth-button.tsx       (CREATE) "Continuar con Google" / avatar + salir
  favorite-team-picker.tsx (CREATE) elegir 1 equipo entre los 48
  favorite-team-banner.tsx (CREATE) estado de mi equipo hoy / próximo
  match-card.tsx        (MODIFY) input de resultado si hay sesión

app/[locale]/
  page.tsx              (MODIFY) montar AuthButton + FavoriteTeamBanner + picker
  layout.tsx            (MODIFY) <Analytics /> de Vercel
  admin/page.tsx        (CREATE) ruta protegida por ADMIN_EMAIL
  auth/callback/route.ts (CREATE) exchangeCodeForSession
  auth/signout/route.ts (CREATE) cerrar sesión

middleware.ts           (MODIFY) componer next-intl + Supabase

messages/*.json         (MODIFY x7) claves nuevas: auth, favorite, result, admin

supabase/migrations/    (CREATE) migración profiles + match_results + RLS

.env.example            (CREATE) plantilla de variables
```

---

## Task 1: Dependencias y variables de entorno

**Files:**
- Modify: `package.json` (vía npm install)
- Create: `.env.example`
- Create: `.env.local` (local, no se commitea)

- [ ] **Step 1: Instalar dependencias**

Run:
```bash
npm install @supabase/supabase-js @supabase/ssr @vercel/analytics
```

- [ ] **Step 2: Crear `.env.example`**

```bash
# Supabase — Project Settings → API
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key

# Email del admin que puede ver /admin
ADMIN_EMAIL=matias.sartori@inviu.com.ar
```

- [ ] **Step 3: Crear `.env.local` con valores reales**

Copiar `.env.example` a `.env.local` y completar con los valores del proyecto Supabase real (los completa el usuario; ver checklist de setup en el spec).

- [ ] **Step 4: Verificar que `.env.local` está ignorado**

Run: `git check-ignore .env.local`
Expected: imprime `.env.local` (ya está en el `.gitignore` de create-next-app).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .env.example
git commit -m "chore: deps de supabase y vercel analytics"
```

---

## Task 2: Lógica pura — mi equipo hoy y próximo partido (TDD)

**Files:**
- Test: `lib/matches.test.ts` (MODIFY)
- Modify: `lib/matches.ts`

- [ ] **Step 1: Escribir los tests que fallan**

Agregar al final de `lib/matches.test.ts`:

```typescript
import {
  getMatchesForLocalDay,
  getMatchesForTeamOnDay,
  getNextMatch,
  getNextMatchForTeam,
  getKnockoutStageForDay,
  getTournamentPhase,
} from "./matches";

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

  it("devuelve null si el equipo no tiene más partidos", () => {
    expect(getNextMatchForTeam(matches, noonUtcJune12, "FRA")).toBeNull();
  });
});
```

- [ ] **Step 2: Correr los tests y verificar que fallan**

Run: `npm run test -- matches`
Expected: FAIL — `getMatchesForTeamOnDay` / `getNextMatchForTeam` no existen.

- [ ] **Step 3: Implementar las funciones**

Agregar a `lib/matches.ts` (después de `getNextMatch`):

```typescript
import type { Match, TeamCode } from "@/data/types";

function teamPlays(match: Match, team: TeamCode): boolean {
  return match.home === team || match.away === team;
}

export function getMatchesForTeamOnDay(
  matches: Match[],
  now: Date,
  timeZone: string,
  team: TeamCode,
): Match[] {
  return getMatchesForLocalDay(matches, now, timeZone).filter((m) => teamPlays(m, team));
}

export function getNextMatchForTeam(
  matches: Match[],
  now: Date,
  team: TeamCode,
): Match | null {
  return (
    [...matches]
      .filter((m) => teamPlays(m, team))
      .sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc))
      .find((m) => new Date(m.kickoffUtc).getTime() > now.getTime()) ?? null
  );
}
```

Nota: `Match` ya se importa en el archivo; agregá `TeamCode` al import existente de `@/data/types` en vez de duplicar la línea.

- [ ] **Step 4: Correr los tests y verificar que pasan**

Run: `npm run test -- matches`
Expected: PASS (todos, incluidos los previos).

- [ ] **Step 5: Commit**

```bash
git add lib/matches.ts lib/matches.test.ts
git commit -m "feat: lógica de equipo favorito hoy y próximo"
```

---

## Task 3: Gate de admin — función pura (TDD)

**Files:**
- Create: `lib/admin.test.ts`
- Create: `lib/admin.ts`

- [ ] **Step 1: Escribir el test que falla**

Crear `lib/admin.test.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { isAdminEmail } from "./admin";

describe("isAdminEmail", () => {
  it("acepta el email admin exacto", () => {
    expect(isAdminEmail("matias@x.com", "matias@x.com")).toBe(true);
  });

  it("es case-insensitive y tolera espacios", () => {
    expect(isAdminEmail("  Matias@X.com ", "matias@x.com")).toBe(true);
  });

  it("rechaza otro email", () => {
    expect(isAdminEmail("otro@x.com", "matias@x.com")).toBe(false);
  });

  it("rechaza si falta el email del usuario o el admin", () => {
    expect(isAdminEmail(undefined, "matias@x.com")).toBe(false);
    expect(isAdminEmail("matias@x.com", undefined)).toBe(false);
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run: `npm run test -- admin`
Expected: FAIL — `isAdminEmail` no existe.

- [ ] **Step 3: Implementar**

Crear `lib/admin.ts`:

```typescript
/** True solo si el email del usuario coincide con el admin configurado. */
export function isAdminEmail(
  userEmail: string | undefined | null,
  adminEmail: string | undefined | null,
): boolean {
  if (!userEmail || !adminEmail) return false;
  return userEmail.trim().toLowerCase() === adminEmail.trim().toLowerCase();
}
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run: `npm run test -- admin`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/admin.ts lib/admin.test.ts
git commit -m "feat: gate de admin por email"
```

---

## Task 4: Clientes Supabase (browser + server)

**Files:**
- Create: `lib/supabase/client.ts`
- Create: `lib/supabase/server.ts`

- [ ] **Step 1: Cliente de browser**

Crear `lib/supabase/client.ts`:

```typescript
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

- [ ] **Step 2: Cliente de server**

Crear `lib/supabase/server.ts`:

```typescript
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // setAll desde un Server Component: lo refresca el middleware.
          }
        },
      },
    },
  );
}
```

- [ ] **Step 3: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores nuevos.

- [ ] **Step 4: Commit**

```bash
git add lib/supabase/client.ts lib/supabase/server.ts
git commit -m "feat: clientes supabase browser y server"
```

---

## Task 5: Middleware compuesto (next-intl + Supabase)

**Files:**
- Create: `lib/supabase/middleware.ts`
- Modify: `middleware.ts`

- [ ] **Step 1: Helper de refresh de sesión**

Crear `lib/supabase/middleware.ts`:

```typescript
import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";

/**
 * Refresca la sesión de Supabase sobre una NextResponse ya creada (la de next-intl),
 * preservando sus cookies. Devuelve la misma response con las cookies de sesión.
 */
export async function refreshSession(request: NextRequest, response: NextResponse) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Refresca el token si está por vencer. No usar el resultado para autorizar acá.
  await supabase.auth.getUser();
  return response;
}
```

- [ ] **Step 2: Componer en `middleware.ts`**

Reemplazar el contenido de `middleware.ts`:

```typescript
import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { refreshSession } from "./lib/supabase/middleware";

const intlMiddleware = createMiddleware(routing);

export default async function middleware(request: NextRequest) {
  const response = intlMiddleware(request);
  return refreshSession(request, response);
}

export const config = {
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
```

- [ ] **Step 3: Verificar que el dev server arranca**

Run: `npm run dev` (luego cortar con Ctrl-C)
Expected: arranca sin error de compilación del middleware. Si falta `.env.local`, el cliente Supabase tira error en runtime — completar env antes de probar auth.

- [ ] **Step 4: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores.

- [ ] **Step 5: Commit**

```bash
git add middleware.ts lib/supabase/middleware.ts
git commit -m "feat: middleware compuesto intl y supabase"
```

---

## Task 6: Route handlers de auth (callback + signout)

**Files:**
- Create: `app/[locale]/auth/callback/route.ts`
- Create: `app/[locale]/auth/signout/route.ts`

- [ ] **Step 1: Callback de OAuth**

Crear `app/[locale]/auth/callback/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}${next}?auth_error=1`);
}
```

- [ ] **Step 2: Signout**

Crear `app/[locale]/auth/signout/route.ts`:

```typescript
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { origin } = new URL(request.url);
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${origin}/`, { status: 303 });
}
```

- [ ] **Step 3: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores.

- [ ] **Step 4: Commit**

```bash
git add "app/[locale]/auth"
git commit -m "feat: route handlers de auth callback y signout"
```

---

## Task 7: Migración SQL — profiles + match_results + RLS

**Files:**
- Create: `supabase/migrations/<timestamp>_init_profiles_results.sql` (vía CLI)

- [ ] **Step 1: Crear el archivo de migración**

Run:
```bash
supabase migration new init_profiles_results
```
Expected: crea `supabase/migrations/<timestamp>_init_profiles_results.sql`.

> Si la CLI de Supabase no está instalada/inicializada, ejecutar el SQL del Step 2 directamente en el SQL Editor del dashboard. No inventar el nombre del archivo de migración.

- [ ] **Step 2: Escribir el SQL**

Contenido del archivo de migración:

```sql
-- profiles: 1:1 con auth.users, guarda el equipo favorito (uno solo)
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  favorite_team text,
  updated_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- match_results: resultados privados por usuario
create table if not exists public.match_results (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  match_id    int  not null,
  home_score  int  not null check (home_score >= 0),
  away_score  int  not null check (away_score >= 0),
  note        text,
  updated_at  timestamptz not null default now(),
  unique (user_id, match_id)
);

alter table public.match_results enable row level security;

-- ALL cubre select/insert/update/delete; el with check evita escribir filas de otro.
create policy "match_results_all_own" on public.match_results
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

- [ ] **Step 3: Aplicar el SQL a la base**

Aplicar vía MCP `execute_sql`, o `supabase db push`, o pegándolo en el SQL Editor del dashboard.

- [ ] **Step 4: Verificar RLS y políticas**

Correr esta query de verificación (MCP `execute_sql` o SQL Editor):

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename in ('profiles', 'match_results');
```
Expected: ambas filas con `rowsecurity = true`. Correr los advisors de seguridad y resolver lo que marquen.

- [ ] **Step 5: Commit**

```bash
git add supabase/
git commit -m "feat: schema profiles y match_results con rls"
```

---

## Task 8: AuthButton

**Files:**
- Create: `components/auth-button.tsx`

- [ ] **Step 1: Implementar el componente**

Crear `components/auth-button.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export function AuthButton() {
  const t = useTranslations("auth");
  const [user, setUser] = useState<User | null>(null);
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setUser(session?.user ?? null),
    );
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  async function signIn() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  if (user) {
    return (
      <form action="/auth/signout" method="post">
        <button
          type="submit"
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {user.user_metadata.avatar_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.user_metadata.avatar_url} alt="" className="h-6 w-6 rounded-full" />
          )}
          {t("signOut")}
        </button>
      </form>
    );
  }

  return (
    <button
      type="button"
      onClick={signIn}
      className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden="true">🔑</span>
      {t("signIn")}
    </button>
  );
}
```

- [ ] **Step 2: Montar en el header de la home**

En `app/[locale]/page.tsx`, importar y agregar `<AuthButton />` en el `<header>` junto a `LanguageSwitcher` y `ThemeToggle`:

```tsx
import { AuthButton } from "@/components/auth-button";
// ...
<header className="flex items-center justify-between gap-3">
  <LanguageSwitcher />
  <div className="flex items-center gap-2">
    <AuthButton />
    <ThemeToggle />
  </div>
</header>
```

- [ ] **Step 3: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores (requiere las claves i18n del Task 13 para no romper en runtime; los tipos compilan igual).

- [ ] **Step 4: Commit**

```bash
git add components/auth-button.tsx "app/[locale]/page.tsx"
git commit -m "feat: boton de login con google"
```

---

## Task 9: Hook useFavoriteTeam (localStorage + sync DB)

**Files:**
- Create: `hooks/use-favorite-team.ts`

- [ ] **Step 1: Implementar el hook**

Crear `hooks/use-favorite-team.ts`:

```typescript
"use client";

import { useCallback, useEffect, useState } from "react";
import type { TeamCode } from "@/data/types";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "mundial-hoy:favorite-team";

export function useFavoriteTeam() {
  const [team, setTeamState] = useState<TeamCode | null>(null);
  const supabase = createClient();

  // 1) Lectura inicial desde localStorage (anónimo).
  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) setTeamState(stored as TeamCode);
  }, []);

  // 2) Al loguearse: la DB gana; si está vacía, adopta el de localStorage.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, session) => {
      if (!session?.user) return;
      const local = window.localStorage.getItem(STORAGE_KEY) as TeamCode | null;
      const { data } = await supabase
        .from("profiles")
        .select("favorite_team")
        .eq("id", session.user.id)
        .maybeSingle();

      const dbTeam = (data?.favorite_team ?? null) as TeamCode | null;
      if (dbTeam) {
        window.localStorage.setItem(STORAGE_KEY, dbTeam);
        setTeamState(dbTeam);
      } else if (local) {
        await supabase.from("profiles").upsert({ id: session.user.id, favorite_team: local });
        setTeamState(local);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  const setTeam = useCallback(
    async (next: TeamCode | null) => {
      setTeamState(next);
      if (next) window.localStorage.setItem(STORAGE_KEY, next);
      else window.localStorage.removeItem(STORAGE_KEY);

      const { data } = await supabase.auth.getUser();
      if (data.user) {
        await supabase
          .from("profiles")
          .upsert({ id: data.user.id, favorite_team: next, updated_at: new Date().toISOString() });
      }
    },
    [supabase],
  );

  return { team, setTeam };
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores.

- [ ] **Step 3: Commit**

```bash
git add hooks/use-favorite-team.ts
git commit -m "feat: hook de equipo favorito con sync"
```

---

## Task 10: FavoriteTeamPicker

**Files:**
- Create: `components/favorite-team-picker.tsx`

- [ ] **Step 1: Implementar el picker**

Crear `components/favorite-team-picker.tsx`. Usa `TEAM_FLAGS` (las claves son los 48 `TeamCode`) y traduce los nombres con el namespace `teams`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { TEAM_FLAGS } from "@/data/teams";
import type { TeamCode } from "@/data/types";

const TEAM_CODES = Object.keys(TEAM_FLAGS) as TeamCode[];

interface Props {
  team: TeamCode | null;
  onChange: (team: TeamCode | null) => void;
}

export function FavoriteTeamPicker({ team, onChange }: Props) {
  const t = useTranslations("favorite");
  const tTeams = useTranslations("teams");
  const sorted = [...TEAM_CODES].sort((a, b) => tTeams(a).localeCompare(tTeams(b)));

  return (
    <label className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-card-foreground">
      <span aria-hidden="true">⭐</span>
      <span className="sr-only">{t("pickLabel")}</span>
      <select
        value={team ?? ""}
        onChange={(e) => onChange((e.target.value || null) as TeamCode | null)}
        className="bg-transparent text-base font-medium focus-visible:outline-none"
      >
        <option value="">{t("none")}</option>
        {sorted.map((code) => (
          <option key={code} value={code}>
            {TEAM_FLAGS[code]} {tTeams(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
```

- [ ] **Step 2: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores.

- [ ] **Step 3: Commit**

```bash
git add components/favorite-team-picker.tsx
git commit -m "feat: selector de equipo favorito"
```

---

## Task 11: FavoriteTeamBanner + montaje en la home

**Files:**
- Create: `components/favorite-team-banner.tsx`
- Modify: `app/[locale]/page.tsx`

- [ ] **Step 1: Implementar el banner**

Crear `components/favorite-team-banner.tsx`. Reusa la lógica pura del Task 2:

```tsx
"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { GROUP_STAGE_MATCHES } from "@/data/fixtures";
import type { TeamCode } from "@/data/types";
import { getMatchesForTeamOnDay, getNextMatchForTeam } from "@/lib/matches";
import { useFavoriteTeam } from "@/hooks/use-favorite-team";
import { FavoriteTeamPicker } from "./favorite-team-picker";

export function FavoriteTeamBanner() {
  const t = useTranslations("favorite");
  const tTeams = useTranslations("teams");
  const format = useFormatter();
  const { team, setTeam } = useFavoriteTeam();
  const [checked, setChecked] = useState<{ playsToday: boolean; nextLabel: string | null } | null>(
    null,
  );

  function check(selected: TeamCode) {
    const now = new Date();
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const today = getMatchesForTeamOnDay(GROUP_STAGE_MATCHES, now, tz, selected);
    const next = getNextMatchForTeam(GROUP_STAGE_MATCHES, now, selected);
    setChecked({
      playsToday: today.length > 0,
      nextLabel: next
        ? `${tTeams(next.home)} vs ${tTeams(next.away)} · ${format.dateTime(new Date(next.kickoffUtc), { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: tz })}`
        : null,
    });
  }

  return (
    <section className="w-full space-y-3">
      <FavoriteTeamPicker
        team={team}
        onChange={(next) => {
          setTeam(next);
          setChecked(null);
          if (next) check(next);
        }}
      />
      {team && checked && (
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {checked.playsToday
            ? t("playsToday", { team: tTeams(team) })
            : checked.nextLabel
              ? t("nextMatch", { team: tTeams(team), match: checked.nextLabel })
              : t("noMoreMatches", { team: tTeams(team) })}
        </p>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Montar en la home**

En `app/[locale]/page.tsx`, importar y colocar `<FavoriteTeamBanner />` dentro del `<main>`, arriba de `<TodayMatches />`:

```tsx
import { FavoriteTeamBanner } from "@/components/favorite-team-banner";
// ...
<FavoriteTeamBanner />
<TodayMatches />
```

- [ ] **Step 3: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores.

- [ ] **Step 4: Commit**

```bash
git add components/favorite-team-banner.tsx "app/[locale]/page.tsx"
git commit -m "feat: banner de mi equipo hoy"
```

---

## Task 12: Anotar resultados en MatchCard

**Files:**
- Modify: `components/match-card.tsx`
- Modify: `components/today-matches.tsx` (pasar `userId`)

- [ ] **Step 1: Extender MatchCard con input de resultado**

En `components/match-card.tsx`, agregar a `Props` un `userId?: string | null` y, cuando exista, renderizar inputs de marcador que persisten en Supabase. Agregar al inicio del archivo:

```tsx
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
```

Extender la interface:

```tsx
interface Props {
  match: Match;
  timeZone: string;
  index: number;
  showDate?: boolean;
  userId?: string | null;
}
```

Dentro del componente, antes del `return`, agregar el estado y la carga/guardado:

```tsx
const [home, setHome] = useState<string>("");
const [away, setAway] = useState<string>("");
const supabase = createClient();

useEffect(() => {
  if (!userId) return;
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
}, [userId, match.id, supabase]);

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
}
```

Y al final del `<li>`, antes de cerrarlo, renderizar el editor solo si hay sesión:

```tsx
{userId && (
  <div className="mt-3 flex items-center justify-center gap-2 border-t border-border pt-3">
    <input
      type="number"
      min="0"
      inputMode="numeric"
      aria-label={`${tTeams(match.home)} score`}
      value={home}
      onChange={(e) => setHome(e.target.value)}
      onBlur={save}
      className="h-11 w-14 rounded-lg border border-border bg-background text-center text-lg tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
    <span aria-hidden="true" className="text-muted-foreground">–</span>
    <input
      type="number"
      min="0"
      inputMode="numeric"
      aria-label={`${tTeams(match.away)} score`}
      value={away}
      onChange={(e) => setAway(e.target.value)}
      onBlur={save}
      className="h-11 w-14 rounded-lg border border-border bg-background text-center text-lg tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  </div>
)}
```

- [ ] **Step 2: Pasar `userId` desde TodayMatches**

En `components/today-matches.tsx`, obtener el usuario y pasarlo a cada `<MatchCard>`. Agregar imports y estado:

```tsx
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
```

Dentro de `TodayMatches`, agregar:

```tsx
const [userId, setUserId] = useState<string | null>(null);
useEffect(() => {
  const supabase = createClient();
  supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  const { data: sub } = supabase.auth.onAuthStateChange((_e, s) =>
    setUserId(s?.user?.id ?? null),
  );
  return () => sub.subscription.unsubscribe();
}, []);
```

Y pasar `userId={userId}` en las tres invocaciones de `<MatchCard>` (la lista del día, y la del próximo partido).

- [ ] **Step 3: Verificar tipos**

Run: `npm run typecheck`
Expected: sin errores.

- [ ] **Step 4: Commit**

```bash
git add components/match-card.tsx components/today-matches.tsx
git commit -m "feat: anotar resultados por usuario"
```

---

## Task 13: Claves i18n en los 7 idiomas

**Files:**
- Modify: `messages/es.json`, `messages/en.json`, `messages/pt.json`, `messages/fr.json`, `messages/de.json`, `messages/it.json`, `messages/ar.json`

- [ ] **Step 1: Agregar los namespaces nuevos**

A cada archivo de `messages/`, agregar estos cuatro namespaces. Versión **es.json** (traducir a cada idioma para los demás):

```json
{
  "auth": {
    "signIn": "Iniciar sesión",
    "signOut": "Cerrar sesión"
  },
  "favorite": {
    "pickLabel": "Elegí tu equipo",
    "none": "Sin equipo favorito",
    "playsToday": "¡{team} juega hoy!",
    "nextMatch": "{team} no juega hoy. Próximo: {match}",
    "noMoreMatches": "{team} no tiene más partidos de fase de grupos."
  },
  "result": {
    "saved": "Resultado guardado"
  },
  "admin": {
    "title": "Panel de administración",
    "analyticsLink": "Ver métricas de tráfico en Vercel",
    "forbidden": "No tenés acceso a esta página."
  }
}
```

Versión **en.json**:

```json
{
  "auth": { "signIn": "Sign in", "signOut": "Sign out" },
  "favorite": {
    "pickLabel": "Pick your team",
    "none": "No favorite team",
    "playsToday": "{team} plays today!",
    "nextMatch": "{team} doesn't play today. Next: {match}",
    "noMoreMatches": "{team} has no more group-stage matches."
  },
  "result": { "saved": "Result saved" },
  "admin": {
    "title": "Admin dashboard",
    "analyticsLink": "View traffic metrics on Vercel",
    "forbidden": "You don't have access to this page."
  }
}
```

Para `pt`, `fr`, `de`, `it`, `ar`: traducir las mismas claves manteniendo los placeholders `{team}` y `{match}` intactos. En `ar.json` respetar el resto del archivo (RTL ya lo maneja el layout).

- [ ] **Step 2: Verificar que la app compila con las claves**

Run: `npm run dev` (cortar tras cargar `/es`)
Expected: la home renderiza el AuthButton, el picker y el banner sin warnings de claves i18n faltantes.

- [ ] **Step 3: Commit**

```bash
git add messages/
git commit -m "feat: traducciones de auth favorito y admin"
```

---

## Task 14: Página /admin protegida + Vercel Analytics

**Files:**
- Create: `app/[locale]/admin/page.tsx`
- Modify: `app/[locale]/layout.tsx`

- [ ] **Step 1: Agregar Vercel Analytics al layout**

En `app/[locale]/layout.tsx`, importar y montar `<Analytics />` dentro del `<body>` (después de los providers):

```tsx
import { Analytics } from "@vercel/analytics/next";
// ...
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
        </ThemeProvider>
        <Analytics />
```

- [ ] **Step 2: Página admin protegida server-side**

Crear `app/[locale]/admin/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";

type Props = { params: Promise<{ locale: string }> };

export default async function AdminPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!isAdminEmail(data.user?.email, process.env.ADMIN_EMAIL)) {
    notFound();
  }

  const t = await getTranslations("admin");

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="font-display text-3xl uppercase tracking-tight">{t("title")}</h1>
      <a
        href="https://vercel.com/dashboard/analytics"
        target="_blank"
        rel="noreferrer"
        className="rounded-2xl border border-border bg-card p-4 text-card-foreground underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t("analyticsLink")} ↗
      </a>
    </main>
  );
}
```

> `notFound()` (404) en vez de un mensaje "forbidden" evita revelar que la ruta existe. La clave `admin.forbidden` queda disponible por si se prefiere mostrarla.

- [ ] **Step 3: Verificar tipos y que /admin responde 404 sin sesión admin**

Run: `npm run typecheck`
Expected: sin errores.
Run manual: `npm run dev`, entrar a `/es/admin` sin sesión → 404. Con sesión del `ADMIN_EMAIL` → ve el panel.

- [ ] **Step 4: Commit**

```bash
git add "app/[locale]/admin/page.tsx" "app/[locale]/layout.tsx"
git commit -m "feat: pagina admin y vercel analytics"
```

---

## Task 15: Verificación end-to-end y build

**Files:** ninguno (verificación)

- [ ] **Step 1: Correr toda la suite de tests**

Run: `npm run test`
Expected: todos los tests pasan (matches + admin).

- [ ] **Step 2: Typecheck y lint**

Run: `npm run typecheck && npm run lint`
Expected: sin errores.

- [ ] **Step 3: Build de producción**

Run: `npm run build`
Expected: build exitoso. La home `/[locale]` puede seguir siendo estática; `/admin` y los route handlers de auth son dinámicos (esperado).

- [ ] **Step 4: Smoke test manual del flujo completo** (requiere `.env.local` + Google OAuth configurado)

1. `/es` carga anónimo, muestra "quién juega hoy" y el picker de favorito.
2. Elegir favorito sin login → persiste en localStorage (recargar lo mantiene).
3. Login con Google → vuelve a `/`, el favorito se sincroniza.
4. Anotar un resultado → recargar lo mantiene (vino de Supabase).
5. `/es/admin` con el email admin → ve el panel; con otro email → 404.

- [ ] **Step 5: Commit final (si quedó algo pendiente)**

```bash
git status
# si hay cambios sueltos de verificación, commitearlos con mensaje conventional
```
