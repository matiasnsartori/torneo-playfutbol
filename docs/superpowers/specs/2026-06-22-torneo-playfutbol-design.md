# Diseño — `torneo-playfutbol`

**Fecha:** 2026-06-22
**Estado:** Aprobado (brainstorming) — pendiente de spec review del usuario
**Base:** Reutiliza el codebase de `mundial-hoy` (Next 15 + React 19 + Supabase + Tailwind 4)

---

## 1. Resumen

App web para seguir un torneo de fútbol amateur entre amigos. Los usuarios **solo miran**
(fixture, posiciones y eliminatorias); los resultados los cargan **dos admins**. La feature
estrella, que `mundial-hoy` no tiene, es la **tabla de posiciones por zona** calculada a partir
de los resultados oficiales.

Es una app **pública de solo-lectura**: los usuarios NO se loguean. El único login es el de los
admins, para entrar al panel de carga de resultados.

## 2. Decisiones de arquitectura

| Decisión | Elección | Por qué |
|----------|----------|---------|
| Reuso vs cero | Reutilizar codebase de `mundial-hoy` como proyecto nuevo | ~80% reutilizable; el fixture vive en TS, no en la base |
| Deploy | Proyecto Vercel nuevo: `torneo-playfutbol.vercel.app` | Hobby da subdominios `*.vercel.app` gratis e ilimitados; app independiente, sin colisión de `match_id` con el mundial |
| Base de datos | Mismo proyecto Supabase que `mundial-hoy`, tabla nueva con prefijo `pf_` | Free permite 2 proyectos; reusar el actual evita gastar el slot. Login Google compartido (solo lo usa el admin) |
| Auth de usuarios | Ninguna — app pública de lectura | Los usuarios solo miran. Menos pantallas, menos RLS, menos bugs |
| Auth de admin | Login Google, gating por lista de emails | Solo los admins cargan resultados |
| i18n | **Solo español** (se quita `next-intl` y el routing `[locale]`) | Es para amigos locales; el multi-idioma del mundial no aporta |
| Fixture | Hardcodeado en TS (`data/zonas.ts`), partidos generados por round-robin | Igual que el mundial; dato versionado en git, sin tabla de fixture |
| Tabla de posiciones | **Calculada** en código desde fixture + resultados (no se persiste) | Un dato calculado nunca se desincroniza |

### Lo que se REMUEVE de `mundial-hoy`
- Pronósticos de usuarios (`match_results` y toda su UI)
- Equipo favorito (`profiles`, `favorite-team-banner`, `favorite-team-picker`, `use-favorite-team`)
- Multi-idioma (`next-intl`, `messages/`, `language-switcher`, routing `app/[locale]`)
- Login para usuarios comunes

### Lo que se REUTILIZA
- Cliente Supabase (`lib/supabase/*`), middleware de sesión (solo para el admin)
- `match-card`, `fixture-view`, `today-matches` (adaptados)
- Panel admin (`app/admin`, adaptado a `pf_official_results` y a lista de admins)
- PWA (manifest, íconos), theme toggle, banderas (`TEAM_FLAGS`)

## 3. Fixture (datos del torneo)

Equipos = selecciones que ya existen en `TeamCode` / `TEAM_FLAGS` (reuso directo de banderas).

| Zona | Día | Sede | Equipos |
|------|-----|------|---------|
| A | Lunes | EXC | MEX, RSA, KOR, CZE |
| C | Miércoles | EXC | GER, CUW, CIV, ECU |
| D | Jueves | EXC | ESP, CPV, KSA, URU |
| E | Jueves | BVA | NED, JPN, SWE, TUN |
| B | Martes | BVA | AUT, ALG, ARG (3 equipos) |
| H | Martes | EXC | COL, JOR, POR (3 equipos) |

**Las fechas exactas no importan** (es entre amigos, cambian). El fixture modela quién juega
contra quién por jornada, no fechas/horas reales.

### Generación de partidos
- **Zona de 4 equipos** → round-robin completo = 6 partidos (3 jornadas × 2 partidos).
- **Zona de 3 equipos** → round-robin = 3 partidos (3 jornadas × 1 partido, 1 equipo libre por jornada):
  - Zona B: `AUT vs ALG`, `ARG vs ALG`, `ARG vs AUT`
  - Zona H: `COL vs JOR`, `POR vs COL`, `POR vs JOR`

Cada partido tiene un `match_id` entero único en todo el torneo (numeración propia, independiente
del mundial).

## 4. Eliminatorias

Cuatro semifinalistas:
- **1ro Zona A** → semifinal directo
- **1ro Zona C** → semifinal directo
- **Cuarto 1:** 1ro Zona D vs 1ro Zona E → ganador = 3er semifinalista
- **Cuarto 2:** 1ro Zona B vs 1ro Zona H → ganador = 4to semifinalista

Bracket (aprobado):
- **Semifinal 1:** 1ro Zona A vs ganador(Cuarto 2: B/H)
- **Semifinal 2:** 1ro Zona C vs ganador(Cuarto 1: D/E)
- **Final:** ganador SF1 vs ganador SF2
- **Tercer puesto:** opcional, controlado por un toggle (`THIRD_PLACE_ENABLED` o constante de config)

El bracket se completa **solo** a medida que se cargan resultados: el 1ro de cada zona sale de la
tabla de posiciones; el ganador de cada cruce sale de `pf_official_results`.

## 5. Modelo de datos

### En código (TS)
```
data/zonas.ts
  - type Sede = "EXC" | "BVA"
  - type Dia = "lunes" | "martes" | "miercoles" | "jueves"
  - interface Zona { id: ZonaId; dia: Dia; sede: Sede; equipos: TeamCode[] }
  - ZONAS: Zona[]                       // las 6 zonas
  - ZONA_MATCHES: Match[]               // partidos generados (round-robin)
  - KNOCKOUT: definición de cuartos/semis/final con referencias a "1ro de zona X" / "ganador de cruce Y"
```

### En Supabase — una sola tabla
```sql
create table public.pf_official_results (
  match_id   integer primary key,
  home_score integer not null check (home_score >= 0),
  away_score integer not null check (away_score >= 0),
  status     text    not null default 'finished',
  updated_at timestamptz not null default now()
);
alter table public.pf_official_results enable row level security;
-- SELECT público (lectura para todos, incluso anónimos)
-- INSERT/UPDATE/DELETE: solo admins (ver sección Auth)
```

## 6. Tabla de posiciones (feature estrella)

`lib/standings.ts` — función pura que recibe `(zona, resultados)` y devuelve filas ordenadas:

```
interface StandingRow {
  team: TeamCode;
  pj: number;   // jugados
  pg: number;   // ganados
  pe: number;   // empatados
  pp: number;   // perdidos
  gf: number;   // goles a favor
  gc: number;   // goles en contra
  dg: number;   // diferencia
  pts: number;  // puntos (G=3, E=1, P=0)
}
```

**Orden de desempate:** 1) puntos desc → 2) diferencia de gol desc → 3) goles a favor desc.
Si persiste el empate, el admin desempata a mano (es entre amigos). El 1ro de cada zona para las
eliminatorias sale de esta tabla ya ordenada.

Solo se computan partidos con resultado cargado (`status = 'finished'`); los no jugados no suman.

## 7. Pantallas

App de una sola sección con tabs (estilo el screenshot de referencia):
- **Fixture** — partidos agrupados por zona (reusa `match-card` / `fixture-view`)
- **Posiciones** — tabla por zona con columnas Pos, Equipo, Pts, PJ, G, E, P, DG ⭐ (nueva)
- **Eliminatorias** — bracket cuartos → semis → final, autocompletado (nueva)
- **Admin** (`/admin`) — login Google + grilla de carga/edición de resultados (gated)

> Pestaña **GOLEADORES** del screenshot: **fuera del v1.** Requiere modelar jugadores y goles
> uno por uno — es casi otra app. Se evalúa en v2 si el hermano lo pide.

## 8. Auth y seguridad

- **Usuarios:** sin login. Las páginas públicas leen `pf_official_results` con la clave publishable
  (RLS permite SELECT a anónimos).
- **Admins (2):** `sartorinmatias@gmail.com` y `Sartoridbz@gmail.com`.
- **Gating:** env var `ADMIN_EMAILS="sartorinmatias@gmail.com,Sartoridbz@gmail.com"`.
  `lib/admin.ts` cambia de comparar contra un solo email a chequear pertenencia a la lista
  (case-insensitive, trim). Escala a N admins sin tocar código ni redeployar lógica.
- **Escrituras:** pasan por el panel admin autenticado. RLS de `pf_official_results` restringe
  INSERT/UPDATE/DELETE a los emails admin (vía `auth.jwt() ->> 'email'`), de modo que la
  protección no dependa solo de la capa de app.

## 9. Variables de entorno (proyecto Vercel nuevo)

```
NEXT_PUBLIC_SUPABASE_URL=...                 # mismo proyecto Supabase que mundial-hoy
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...      # clave publishable (sb_publishable_...)
ADMIN_EMAILS=sartorinmatias@gmail.com,Sartoridbz@gmail.com
```

## 10. Fuera de alcance (v1)

- Goleadores / tarjetas / estadísticas de jugadores
- Pronósticos de usuarios y ranking de pronosticadores
- Multi-idioma
- Notificaciones / push
- Fechas y horarios reales de los partidos

## 11. Criterios de aceptación (v1)

1. Un visitante anónimo ve Fixture, Posiciones y Eliminatorias sin loguearse.
2. La tabla de posiciones de cada zona se calcula correctamente desde los resultados cargados,
   con el orden de desempate definido.
3. Las 6 zonas y sus partidos round-robin están bien generados (B y H con 3 equipos y 1 libre).
4. El bracket de eliminatorias se completa solo según el 1ro de cada zona y los ganadores de cruces.
5. Solo `sartorinmatias@gmail.com` y `Sartoridbz@gmail.com` pueden entrar al admin y cargar resultados.
6. Cargar/editar un resultado en el admin reordena la tabla de posiciones al instante.
