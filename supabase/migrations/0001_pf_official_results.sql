-- Tabla de resultados oficiales del torneo Play Futbol CUP.
-- Lectura pública (la app es de solo-lectura para los usuarios); escritura solo admins.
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

-- Escritura solo para admins (emails embebidos, en minúsculas).
create policy "pf_results_admin_write"
  on public.pf_official_results for all
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) in
      ('sartorinmatias@gmail.com', 'sartoridbz@gmail.com')
  )
  with check (
    lower(coalesce(auth.jwt() ->> 'email', '')) in
      ('sartorinmatias@gmail.com', 'sartoridbz@gmail.com')
  );
