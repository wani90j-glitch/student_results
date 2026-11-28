-- A student's level across the school years (primary 1-6, intermediate 1-3, secondary 1-3) in the core subjects,
-- so that every new teacher sees where her students come from, and the student and her parent see her path towards
-- Nafes (primary, intermediate) and Tahsili / Qudurat (secondary).
-- Linked by pin_lookup (the keyed hash of the national ID, never the ID itself): one student, one record, across
-- teachers, schools and years. Only percentages are stored; no names.
-- Read and written only by the server (service role), which checks who asks: no policies are granted to users.
create table if not exists public.student_progress (
  id uuid primary key default gen_random_uuid(),
  pin_lookup text not null,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  year text not null,
  stage text not null check (stage in ('primary', 'intermediate', 'secondary')),
  grade_no int not null check (grade_no between 1 and 6),
  subject text not null check (subject ~ '^[a-z_]{2,20}$'),
  mastery numeric not null check (mastery between 0 and 100),
  mastery0 numeric check (mastery0 between 0 and 100),
  levels jsonb not null default '{}'::jsonb,
  tests int not null default 1,
  updated_at timestamptz not null default now(),
  unique (pin_lookup, year, stage, grade_no, subject, teacher_id)
);
create index if not exists student_progress_pin on public.student_progress (pin_lookup);
alter table public.student_progress enable row level security;
revoke all on public.student_progress from anon, authenticated;
