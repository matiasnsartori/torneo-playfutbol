# ⚽ Mundial Hoy

App mobile-first que responde una sola pregunta: **¿qué partidos del Mundial 2026 se juegan hoy?**

Apretás el botón y te muestra los partidos del día **en tu zona horaria**, con modo oscuro y 7 idiomas (español, inglés, portugués, francés, alemán, italiano y árabe con RTL completo).

## Stack

- **Next.js 15** (App Router, 100% prerenderizado estático)
- **next-intl** — i18n con rutas `/es`, `/en`, `/pt`, `/fr`, `/de`, `/it`, `/ar`
- **next-themes** — dark mode (default: preferencia del sistema)
- **Tailwind CSS v4** — tokens semánticos con CSS variables
- **Vitest** — tests de la lógica de zonas horarias

## Decisiones de arquitectura

- **Fixture estático**: los 72 partidos de fase de grupos viven en `data/fixtures.ts` con horarios en UTC. Cero API keys, cero dependencias externas, funciona siempre.
- **"Hoy" se calcula en el cliente**: un partido a las 20:00 de Nueva York es "mañana" en Tokio. Por eso el día local se resuelve al apretar el botón, con la zona horaria del visitante (`Intl.DateTimeFormat().resolvedOptions().timeZone`). El HTML estático es válido para cualquier persona en cualquier lugar.
- **Fases eliminatorias**: tienen ventana de fechas (`KNOCKOUT_WINDOWS`) pero los cruces se definen al cerrar los grupos, así que la app lo comunica honestamente.

## Comandos

```bash
npm run dev        # desarrollo
npm run test       # tests (vitest)
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm run build      # build de producción
```

## Deploy en Vercel

No requiere configuración: sin variables de entorno, sin base de datos.

```bash
vercel deploy --prod
```

O conectá el repo en [vercel.com/new](https://vercel.com/new) y listo.
