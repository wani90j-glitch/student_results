-- The school's official national results (Nafes; Qudurat and Tahsili), entered once a year from the school's card
-- issued by the Education and Training Evaluation Commission. School-level figures only (percentages, counts):
-- no student names or numbers. Read and written only by the server, which checks the role:
-- principal and academic deputy enter them (or the teacher herself when her school has no principal on Itqan);
-- teachers, deputies and the counselor of the school read them.
create table if not exists public.national_results (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  kind text not null check (kind in ('nafes', 'tahsili', 'qudurat')),
  year text not null check (year ~ '^[0-9]{4}$'),
  grade text not null default '',
  data jsonb not null,
  created_by uuid,
  updated_at timestamptz not null default now(),
  unique (school_id, kind, year, grade)
);
alter table public.national_results enable row level security;
revoke all on public.national_results from anon, authenticated;
