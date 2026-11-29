-- A daily snapshot of the platform's figures ("Itqan in numbers" and the measured impact), kept as evidence of
-- the platform's effectiveness over time. Totals and means only: no names, no ids. Written by the server.
create table if not exists public.platform_stats (
  day date primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.platform_stats enable row level security;
revoke all on public.platform_stats from anon, authenticated;
