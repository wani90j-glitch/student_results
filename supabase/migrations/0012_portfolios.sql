-- A teacher's achievement file for the job-performance evaluation committee: a snapshot of her activities,
-- performance tasks, sample works (students anonymised) and results, opened by a QR code (an unguessable token).
-- Written by the server for the signed-in teacher; read by the public page /p/<token>. She can withdraw it (revoked).
create table if not exists public.teacher_portfolios (
  token text primary key check (length(token) >= 20),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  data jsonb not null,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists teacher_portfolios_teacher on public.teacher_portfolios (teacher_id);
alter table public.teacher_portfolios enable row level security;
revoke all on public.teacher_portfolios from anon, authenticated;
