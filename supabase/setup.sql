-- Itqan: full database setup. Paste this whole file once into Supabase → SQL Editor → Run.
-- (Generated from supabase/migrations/*.sql — do not edit here.)

-- ===== supabase/migrations/0001_init.sql
-- Itqan schema: tables, helper functions and Row Level Security.
-- Every row carries school_id (and teacher_id where a teacher owns it) so several teachers and schools can share one project later.
-- Imported entities keep their original text ids (students s0011jmg, tests t_p1_1448, rounds m_p1_1448, questions q001, skills s001).

create schema if not exists app;

-- ---------------------------------------------------------------- tables
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  region text,
  logo text,   -- small PNG as a data URI (printed in every PDF header, also offline)
  logo2 text,
  created_at timestamptz not null default now()
);

create table public.teachers (
  id uuid primary key references auth.users (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  display_name text not null,
  subject text, grade text, term text, year text,
  pfont text default 'IBM Plex Sans Arabic',
  settings jsonb not null default '{}'::jsonb, -- gap cfg, timetable, groups, aiLog, lang
  created_at timestamptz not null default now()
);

create table public.subjects (
  id text primary key,
  school_id uuid not null references public.schools (id),
  name text not null,
  grade text
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  name text not null,
  unique (teacher_id, name)
);

create table public.students (
  id text primary key,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  class_id uuid not null references public.classes (id),
  seat_no int not null,
  name text not null,
  pin_lookup text unique,          -- HMAC-SHA256(PIN_PEPPER, pin), hex. The pin itself is never stored.
  pin_hash text,                   -- scrypt$salt$hash
  has_pin boolean generated always as (pin_hash is not null) stored,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  stars int not null default 0,
  sort int not null default 0,     -- roster order of the old app (improvement papers depend on it)
  created_at timestamptz not null default now()
);
create index on public.students (teacher_id);
create index on public.students (class_id);

create table public.skills (
  id text primary key,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  subject_id text references public.subjects (id),
  chapter text not null,
  chapter_no int,
  lesson text,
  level text not null check (level in ('K', 'A', 'R')),
  name text not null,
  sort int not null default 0
);

create table public.questions (
  id text primary key,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  skill_id text references public.skills (id),
  type text not null check (type in ('mc', 'tf', 'fix', 'match', 'mcj', 'compare', 'fig', 'essay')),
  text text not null,
  body jsonb not null default '{}'::jsonb, -- opts, ans, key, pairs, x, y, crit, parts, ul, max
  image_path text,
  src text,
  adapted boolean not null default false,
  v int,
  sort int not null default 0
);

-- question figures (small JPEG data URIs, needed offline for printing papers)
create table public.qimg (
  id text primary key,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  data text not null
);

create table public.tests (
  id text primary key,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  name text not null,
  type text not null,
  date date not null,
  dur text,
  qs jsonb not null, -- frozen question snapshots, in paper order
  demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.test_results (
  test_id text not null references public.tests (id) on delete cascade,
  student_id text not null references public.students (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  marks numeric[] not null,
  updated_at timestamptz not null default now(),
  primary key (test_id, student_id)
);

create table public.improvement_rounds (
  id text primary key,
  test_id text not null references public.tests (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  crit text not null,
  date date not null,
  round int,
  qs jsonb not null
);

create table public.improvement_items (
  round_id text not null references public.improvement_rounds (id) on delete cascade,
  student_id text not null references public.students (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  items int[] not null,     -- indexes into improvement_rounds.qs
  results int[],            -- 0/1 per item, null until graded
  primary key (round_id, student_id)
);

-- Scanned papers. key = test id (answer sheet), round id (teacher's improvement paper) or '<round id>_g' (graded improvement paper).
create table public.sheets (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  student_id text not null references public.students (id) on delete cascade,
  key text not null,
  storage_path text,        -- original file in the private bucket
  pages text[] not null default '{}', -- JPEG renditions shown on phones
  mime text,
  legacy_asset text,        -- asset id in the old app, until the file is uploaded
  sent_at timestamptz,      -- visible to the student and parent only once sent
  uploaded_at timestamptz not null default now(),
  unique (student_id, key)
);

-- What the teacher sent to a student's page for one test.
create table public.sends (
  student_id text not null references public.students (id) on delete cascade,
  test_id text not null references public.tests (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  paper_at timestamptz,
  imps jsonb not null default '{}'::jsonb,  -- round id -> sent at
  plan jsonb,                                -- {kind, text, at}
  primary key (student_id, test_id)
);

create table public.perf_tasks (
  id uuid primary key default gen_random_uuid(),
  student_id text not null references public.students (id) on delete cascade,
  test_id text not null references public.tests (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  skills text[] not null default '{}',
  title text not null,
  descr text not null default '',
  deliver text not null default 'any' check (deliver in ('any', 'img', 'pdf', 'vid')),
  due date,
  rubric jsonb not null,
  sent_at timestamptz not null default now(),
  ai_eval jsonb,
  teacher_grade numeric,
  teacher_note text,
  unique (student_id, test_id)
);

create table public.task_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.perf_tasks (id) on delete cascade,
  student_id text not null references public.students (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  kind text not null check (kind in ('img', 'pdf', 'vid')),
  storage_path text,
  thumbs text[] not null default '{}',  -- up to 4 small JPEG data URIs
  name text, size bigint, note text, duration int,
  submitted_at timestamptz not null default now()
);

-- Parent acknowledgements: key = test id, or 'ew:<test id>' for the early-warning notice.
create table public.acks (
  student_id text not null references public.students (id) on delete cascade,
  key text not null,
  school_id uuid not null references public.schools (id),
  seen_at timestamptz not null default now(),
  primary key (student_id, key)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  student_id text not null references public.students (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  test_id text references public.tests (id) on delete set null,
  by text not null check (by in ('t', 'p')),
  text text not null check (length(text) <= 4000),
  at timestamptz not null default now()
);

create table public.behavior_events (
  id text primary key,
  student_id text not null references public.students (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  kind text not null check (kind in ('pos', 'neg')),
  type text not null,
  note text,
  date date not null,
  shared boolean not null default false,
  parent_seen_at timestamptz
);

create table public.class_groups (
  class_id uuid not null references public.classes (id) on delete cascade,
  idx int not null,
  school_id uuid not null references public.schools (id),
  teacher_id uuid not null references public.teachers (id),
  stars int not null default 0,
  members text[] not null default '{}',
  primary key (class_id, idx)
);

create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid references public.teachers (id),
  student_id text references public.students (id) on delete set null,
  kind text not null,
  status text not null default 'ok',
  input_tokens int, output_tokens int,
  created_at timestamptz not null default now()
); -- never stores prompts, answers or names

create table public.login_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  ok boolean not null,
  at timestamptz not null default now()
);
create index on public.login_attempts (ip_hash, at);

-- ---------------------------------------------------------------- helpers
create or replace function app.my_teacher() returns uuid
language sql stable security definer set search_path = '' as $$
  select t.id from public.teachers t where t.id = auth.uid()
$$;

create or replace function app.my_student() returns text
language sql stable security definer set search_path = '' as $$
  select s.id from public.students s where s.auth_user_id is not null and s.auth_user_id = auth.uid()
$$;

create or replace function app.my_school() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select t.school_id from public.teachers t where t.id = auth.uid()),
    (select s.school_id from public.students s where s.auth_user_id = auth.uid()))
$$;

revoke all on schema app from public;
grant usage on schema app to authenticated;
grant execute on all functions in schema app to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.schools enable row level security;
alter table public.teachers enable row level security;
alter table public.subjects enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.skills enable row level security;
alter table public.questions enable row level security;
alter table public.qimg enable row level security;
alter table public.tests enable row level security;
alter table public.test_results enable row level security;
alter table public.improvement_rounds enable row level security;
alter table public.improvement_items enable row level security;
alter table public.sheets enable row level security;
alter table public.sends enable row level security;
alter table public.perf_tasks enable row level security;
alter table public.task_submissions enable row level security;
alter table public.acks enable row level security;
alter table public.notes enable row level security;
alter table public.behavior_events enable row level security;
alter table public.class_groups enable row level security;
alter table public.ai_jobs enable row level security;
alter table public.login_attempts enable row level security; -- no policies: server (service role) only

-- school header: anyone signed in to that school may read it
create policy school_read on public.schools for select to authenticated using (id = app.my_school());
create policy school_write on public.schools for update to authenticated using (id = (select school_id from public.teachers where id = app.my_teacher()));

create policy teacher_self on public.teachers for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy subjects_read on public.subjects for select to authenticated using (school_id = app.my_school());
create policy subjects_teacher on public.subjects for all to authenticated
  using (app.my_teacher() is not null and school_id = app.my_school()) with check (app.my_teacher() is not null and school_id = app.my_school());

-- teacher-owned tables: the teacher reads and writes her own rows
do $$
declare t text;
begin
  foreach t in array array['classes','students','skills','questions','qimg','tests','test_results','improvement_rounds',
                           'improvement_items','sheets','sends','perf_tasks','behavior_events','class_groups'] loop
    execute format('create policy %I on public.%I for all to authenticated using (teacher_id = app.my_teacher()) with check (teacher_id = app.my_teacher() and school_id = app.my_school())', t || '_teacher', t);
  end loop;
end $$;

-- tables without teacher_id: reach the teacher through the student
create policy acks_teacher on public.acks for all to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and s.teacher_id = app.my_teacher()))
  with check (exists (select 1 from public.students s where s.id = student_id and s.teacher_id = app.my_teacher()));
create policy notes_teacher on public.notes for all to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and s.teacher_id = app.my_teacher()))
  with check (by = 't' and exists (select 1 from public.students s where s.id = student_id and s.teacher_id = app.my_teacher()));
create policy subs_teacher on public.task_submissions for select to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and s.teacher_id = app.my_teacher()));
create policy ai_jobs_teacher on public.ai_jobs for select to authenticated using (teacher_id = app.my_teacher());

-- student (and parent, who uses the same login): only her own rows
create policy students_self on public.students for select to authenticated using (id = app.my_student());
create policy classes_self on public.classes for select to authenticated
  using (id = (select class_id from public.students where id = app.my_student()));
create policy skills_student on public.skills for select to authenticated using (school_id = app.my_school());
create policy results_self on public.test_results for select to authenticated using (student_id = app.my_student());
create policy items_self on public.improvement_items for select to authenticated using (student_id = app.my_student());
create policy sheets_self on public.sheets for select to authenticated using (student_id = app.my_student() and sent_at is not null);
create policy sends_self on public.sends for select to authenticated using (student_id = app.my_student());
create policy tasks_self on public.perf_tasks for select to authenticated using (student_id = app.my_student());
create policy subs_self_read on public.task_submissions for select to authenticated using (student_id = app.my_student());
create policy subs_self_insert on public.task_submissions for insert to authenticated
  with check (student_id = app.my_student()
    and exists (select 1 from public.perf_tasks p where p.id = task_id and p.student_id = app.my_student() and p.teacher_grade is null));
create policy acks_self_read on public.acks for select to authenticated using (student_id = app.my_student());
create policy acks_self_write on public.acks for insert to authenticated with check (student_id = app.my_student());
create policy notes_self_read on public.notes for select to authenticated using (student_id = app.my_student());
create policy notes_self_write on public.notes for insert to authenticated with check (student_id = app.my_student() and by = 'p');
create policy beh_self_read on public.behavior_events for select to authenticated using (student_id = app.my_student() and shared);
create policy beh_self_seen on public.behavior_events for update to authenticated
  using (student_id = app.my_student() and shared) with check (student_id = app.my_student() and shared);

-- ---------------------------------------------------------------- column privileges
-- Test papers, question bank and improvement papers hold answer keys: students never read them directly
-- (the student page is built on the server and strips the keys). RLS above already limits them to the teacher;
-- column grants below add a second lock on the secrets inside students.
revoke all on all tables in schema public from anon;
revoke select, update on public.students from authenticated;
grant select (id, school_id, teacher_id, class_id, seat_no, name, stars, sort, has_pin, auth_user_id, created_at) on public.students to authenticated;
grant insert (id, school_id, teacher_id, class_id, seat_no, name, sort) on public.students to authenticated;
grant delete on public.students to authenticated;
-- the PIN columns are written only by the server (service role) after hashing
revoke update on public.teachers from authenticated;
grant update (display_name, subject, grade, term, year, pfont, settings) on public.teachers to authenticated;
revoke insert, delete on public.teachers from authenticated;
grant update (id, school_id, teacher_id, class_id, seat_no, name, stars, sort) on public.students to authenticated;
-- a student may only stamp parent_seen_at on a shared behaviour note
revoke update on public.behavior_events from authenticated;
grant update (parent_seen_at, kind, type, note, date, shared) on public.behavior_events to authenticated;
create or replace function app.beh_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if app.my_teacher() is null and (new.kind, new.type, new.note, new.date, new.shared) is distinct from (old.kind, old.type, old.note, old.date, old.shared) then
    raise exception 'students may only confirm they have seen a note';
  end if;
  return new;
end $$;
create trigger beh_guard before update on public.behavior_events for each row execute function app.beh_guard();

-- ===== supabase/migrations/0002_storage.sql
-- Private storage buckets. Nothing is public: pages get short-lived signed URLs from the server,
-- which first checks (with the user's own session and RLS) that the file belongs to her.
-- Paths: <school_id>/student/<student_id>/<key>/<file>   for sheets and submissions
insert into storage.buckets (id, name, public) values
  ('sheets', 'sheets', false), ('submissions', 'submissions', false)
on conflict (id) do nothing;

-- teacher: everything under her own students' folders, and her school's images
create policy itqan_teacher_student_files on storage.objects for all to authenticated
  using (bucket_id in ('sheets', 'submissions') and exists (
    select 1 from public.students s where s.id = (storage.foldername(objects.name))[3] and s.teacher_id = app.my_teacher()))
  with check (bucket_id in ('sheets', 'submissions') and exists (
    select 1 from public.students s where s.id = (storage.foldername(objects.name))[3] and s.teacher_id = app.my_teacher()));


-- student: may upload her own performance-task work (read access goes through the server's signed URLs)
create policy itqan_student_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and (storage.foldername(objects.name))[3] = app.my_student());

-- ===== supabase/migrations/0003_audit.sql
-- Audit log (accountability for accreditation): every change to a mark, an improvement result, an approved task
-- grade, a sent/withdrawn item and the roster is recorded by the database itself. Append-only: nobody can edit
-- or delete entries through the app (only the project owner, with the service key). Stores ids and numbers, no names.

create table public.audit_log (
  id bigint generated always as identity primary key,
  school_id uuid not null,
  teacher_id uuid,
  actor uuid,                      -- who made the change (auth user), null when done by the server/import
  actor_role text,                 -- teacher | student | server
  at timestamptz not null default now(),
  entity text not null,            -- test_results | improvement_items | perf_tasks | sheets | students | tests
  action text not null,            -- insert | update | delete
  test_id text,
  student_id text,
  detail jsonb not null default '{}'::jsonb
);
create index on public.audit_log (teacher_id, at desc);
create index on public.audit_log (test_id);
alter table public.audit_log enable row level security;
create policy audit_teacher_read on public.audit_log for select to authenticated using (teacher_id = app.my_teacher());
revoke insert, update, delete on public.audit_log from authenticated, anon;

create or replace function app.audit_actor_role() returns text language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then 'server' when app.my_teacher() is not null then 'teacher' when app.my_student() is not null then 'student' else 'server' end
$$;

create or replace function app.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end;
  n jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end;
  r jsonb := coalesce(n, o);
  d jsonb := '{}'::jsonb;
  tid text;
  i int;
begin
  if tg_table_name = 'test_results' then
    tid := r->>'test_id';
    if tg_op = 'UPDATE' then
      -- the questions whose mark changed: [[question number, old, new], ...]
      d := jsonb_build_object('changed', (
        select coalesce(jsonb_agg(jsonb_build_array(k, (o->'marks')->(k - 1), (n->'marks')->(k - 1))), '[]'::jsonb)
        from generate_series(1, greatest(jsonb_array_length(o->'marks'), jsonb_array_length(n->'marks'))) k
        where (o->'marks')->(k - 1) is distinct from (n->'marks')->(k - 1)));
    end if;
    d := d || jsonb_build_object(
      'from', case when o is null then null else (select sum(v::numeric) from jsonb_array_elements_text(o->'marks') v) end,
      'to',   case when n is null then null else (select sum(v::numeric) from jsonb_array_elements_text(n->'marks') v) end);
  elsif tg_table_name = 'improvement_items' then
    tid := (select test_id from public.improvement_rounds where id = r->>'round_id');
    d := jsonb_build_object('round', r->>'round_id',
      'from', case when o is null or o->'results' = 'null'::jsonb then null else (select sum(v::int) from jsonb_array_elements_text(o->'results') v) end,
      'to',   case when n is null or n->'results' = 'null'::jsonb then null else (select sum(v::int) from jsonb_array_elements_text(n->'results') v) end,
      'of', jsonb_array_length(r->'items'));
  elsif tg_table_name = 'perf_tasks' then
    tid := r->>'test_id';
    d := jsonb_build_object('title', r->>'title', 'from', o->'teacher_grade', 'to', n->'teacher_grade', 'status', n->>'status', 'set', r->>'set_id');
  elsif tg_table_name = 'sheets' then
    tid := null;
    d := jsonb_build_object('key', r->>'key', 'sent', n->>'sent_at' is not null, 'file', (n->>'storage_path') is distinct from (o->>'storage_path'));
  elsif tg_table_name = 'students' then
    d := jsonb_build_object('class', r->>'class_id', 'seat', r->'seat_no');
  elsif tg_table_name = 'tests' then
    tid := r->>'id';
    d := jsonb_build_object('name', r->>'name', 'questions', jsonb_array_length(r->'qs'));
  end if;
  insert into public.audit_log (school_id, teacher_id, actor, actor_role, entity, action, test_id, student_id, detail)
  values ((r->>'school_id')::uuid, nullif(r->>'teacher_id', '')::uuid, auth.uid(), app.audit_actor_role(), tg_table_name, lower(tg_op), tid,
          case when tg_table_name = 'students' then r->>'id' else r->>'student_id' end, d);
  return null;
end $$;

-- only real changes are logged (re-saving the same marks writes nothing)
create trigger audit_results_ins after insert or delete on public.test_results for each row execute function app.audit();
create trigger audit_results_upd after update on public.test_results for each row when (old.marks is distinct from new.marks) execute function app.audit();
create trigger audit_items_ins after insert or delete on public.improvement_items for each row execute function app.audit();
create trigger audit_items_upd after update on public.improvement_items for each row when (old.results is distinct from new.results) execute function app.audit();
create trigger audit_tasks_upd after update on public.perf_tasks for each row when (old.teacher_grade is distinct from new.teacher_grade) execute function app.audit();
create trigger audit_sheets_upd after update on public.sheets for each row when (old.sent_at is distinct from new.sent_at or old.storage_path is distinct from new.storage_path) execute function app.audit();
create trigger audit_students after insert or delete on public.students for each row execute function app.audit();
create trigger audit_tests after insert or delete on public.tests for each row execute function app.audit();

-- ===== supabase/migrations/0004_answers.sql
-- The option each student chose (from Excel files and photographed sheets), for distractor analysis.
alter table public.test_results add column answers text[];

-- ===== supabase/migrations/0005_task_sets.sql
-- Performance tasks for a group of students or one student, repeated until the skill is mastered.
-- One perf_tasks row per assigned student; rows of the same task share set_id. test_id stays null for these.
alter table public.perf_tasks alter column test_id drop not null;
alter table public.perf_tasks add column set_id text;
alter table public.perf_tasks add column mastery int not null default 80;          -- % of the rubric total that counts as mastered
alter table public.perf_tasks add column target jsonb;                            -- how the students were chosen (group / skill / picked)
alter table public.perf_tasks add column status text not null default 'assigned'
  check (status in ('assigned', 'submitted', 'retry', 'mastered'));
alter table public.perf_tasks add column attempts int not null default 0;
alter table public.perf_tasks add column decided_at timestamptz;
create index on public.perf_tasks (set_id);
-- status changes are part of the audit trail
create trigger audit_tasks_status after update on public.perf_tasks for each row when (old.status is distinct from new.status) execute function app.audit();

-- ===== supabase/migrations/0006_schools_roles.sql
-- Phase 2: many schools, school roles, one sign-in per student across all her teachers, and parents with their own code.
--
-- Ownership stays as before: every row of a teacher's work belongs to that teacher (teacher_id) inside a school.
-- * An individual teacher (school not subscribed, or not joined) is seen by nobody else.
-- * In a subscribed school, the principal / deputies / counselor read the work of the teachers who JOINED the school
--   (school_members, status 'active'), each role only what it needs. They never write teachers' data.
-- * A student signs in once (her national ID) and reads her records from every teacher who has her.
-- * A parent signs in with a parent code; one parent account can follow several daughters.

-- ---------------------------------------------------------------- school directory
alter table public.schools add column code text unique;                 -- short link: itqanloop.com/s/<code>
alter table public.schools add column ministry_no text unique;          -- الرقم الوزاري: prevents duplicates
alter table public.schools add column city text;
alter table public.schools add column edu_dept text;
alter table public.schools add column stage text check (stage in ('primary', 'intermediate', 'secondary', 'other'));
alter table public.schools add column gender text check (gender in ('girls', 'boys', 'mixed'));
alter table public.schools add column plan text not null default 'none' check (plan in ('none', 'school'));
alter table public.schools add column created_by uuid references auth.users (id) on delete set null;
alter table public.schools add column reviewed boolean not null default false;
alter table public.schools add column merged_into uuid references public.schools (id);

-- ---------------------------------------------------------------- school roles
create table public.school_members (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  email text,                                   -- invitation sent before the person has an account
  role text not null check (role in ('principal', 'academic_deputy', 'student_deputy', 'counselor', 'teacher')),
  status text not null default 'invited' check (status in ('invited', 'requested', 'active', 'removed')),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (school_id, user_id, role)
);
create index on public.school_members (user_id);
alter table public.school_members enable row level security;

-- the school a staff member (non-teacher role) actively serves, and that role; only for subscribed schools
create or replace function app.my_staff() returns table (school_id uuid, role text)
language sql stable security definer set search_path = '' as $$
  select m.school_id, m.role from public.school_members m join public.schools s on s.id = m.school_id
  where m.user_id = auth.uid() and m.status = 'active' and m.role <> 'teacher' and s.plan = 'school'
$$;
-- teachers whose work this staff member may read: active teacher members of her subscribed school
create or replace function app.staff_teachers(area text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.user_id from public.school_members m
  join app.my_staff() st on st.school_id = m.school_id
  where m.role = 'teacher' and m.status = 'active' and m.user_id is not null
    and case area
      when 'academic' then st.role in ('principal', 'academic_deputy')
      when 'behavior' then st.role in ('principal', 'student_deputy', 'counselor')
      when 'parents'  then st.role in ('principal', 'student_deputy', 'counselor', 'academic_deputy')
      when 'warning'  then st.role in ('principal', 'academic_deputy', 'counselor')
      when 'roster'   then true
      else false end
$$;

-- members: each person sees her own memberships; a principal manages her school's
create policy members_self on public.school_members for select to authenticated using (user_id = auth.uid());
create policy members_principal on public.school_members for select to authenticated
  using (school_id in (select school_id from app.my_staff() where role = 'principal'));
-- (invitations, requests and approvals are written by the server after checking the caller)

-- ---------------------------------------------------------------- one sign-in per student
create table public.student_identities (
  pin_lookup text primary key,                  -- HMAC of the national ID (never the number itself)
  pin_hash text not null,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.student_identities enable row level security;  -- server only
insert into public.student_identities (pin_lookup, pin_hash, auth_user_id)
  select distinct on (pin_lookup) pin_lookup, pin_hash, auth_user_id from public.students where pin_lookup is not null and pin_hash is not null
  on conflict do nothing;
-- the same student may now appear once per teacher
alter table public.students drop constraint if exists students_pin_lookup_key;
alter table public.students drop constraint if exists students_auth_user_id_key;
create unique index students_teacher_pin on public.students (teacher_id, pin_lookup);

-- ---------------------------------------------------------------- parents
create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.parent_codes (
  code_lookup text primary key,                 -- HMAC of the code; the code itself is shown once to the teacher
  code_hash text not null,
  student_pin_lookup text not null,             -- the daughter (through her identity, so it covers all her teachers)
  guardian_id uuid references public.guardians (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.guardians enable row level security;    -- server only
alter table public.parent_codes enable row level security; -- server only

-- ---------------------------------------------------------------- who the signed-in student or parent is
create or replace function app.my_student_ids() returns setof text
language sql stable security definer set search_path = '' as $$
  select s.id from public.students s join public.student_identities i on i.pin_lookup = s.pin_lookup
  where i.auth_user_id is not null and i.auth_user_id = auth.uid()
$$;
create or replace function app.my_child_ids() returns setof text
language sql stable security definer set search_path = '' as $$
  select s.id from public.students s
  join public.parent_codes c on c.student_pin_lookup = s.pin_lookup and not c.revoked
  join public.guardians g on g.id = c.guardian_id
  where g.auth_user_id is not null and g.auth_user_id = auth.uid()
$$;
-- records a student or a parent may read
create or replace function app.my_reader_ids() returns setof text
language sql stable security definer set search_path = '' as $$
  select app.my_student_ids() union select app.my_child_ids()
$$;
-- kept for older code paths: one of the student's records
create or replace function app.my_student() returns text
language sql stable security definer set search_path = '' as $$
  select app.my_student_ids() limit 1
$$;
create or replace function app.my_school() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select t.school_id from public.teachers t where t.id = auth.uid()),
    (select school_id from app.my_staff() limit 1),
    (select s.school_id from public.students s where s.id in (select app.my_reader_ids()) limit 1))
$$;
create or replace function app.audit_actor_role() returns text language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then 'server' when app.my_teacher() is not null then 'teacher'
    when exists (select 1 from app.my_staff()) then 'staff'
    when exists (select 1 from app.my_child_ids()) then 'guardian'
    when exists (select 1 from app.my_student_ids()) then 'student' else 'server' end
$$;
grant execute on all functions in schema app to authenticated;

-- ---------------------------------------------------------------- student & parent policies (replace the single-student ones)
drop policy students_self on public.students;
drop policy classes_self on public.classes;
drop policy results_self on public.test_results;
drop policy items_self on public.improvement_items;
drop policy sheets_self on public.sheets;
drop policy sends_self on public.sends;
drop policy tasks_self on public.perf_tasks;
drop policy subs_self_read on public.task_submissions;
drop policy subs_self_insert on public.task_submissions;
drop policy acks_self_read on public.acks;
drop policy acks_self_write on public.acks;
drop policy notes_self_read on public.notes;
drop policy notes_self_write on public.notes;
drop policy beh_self_read on public.behavior_events;
drop policy beh_self_seen on public.behavior_events;

create policy students_reader on public.students for select to authenticated using (id in (select app.my_reader_ids()));
create policy classes_reader on public.classes for select to authenticated
  using (id in (select class_id from public.students where id in (select app.my_reader_ids())));
create policy results_reader on public.test_results for select to authenticated using (student_id in (select app.my_reader_ids()));
create policy items_reader on public.improvement_items for select to authenticated using (student_id in (select app.my_reader_ids()));
create policy sheets_reader on public.sheets for select to authenticated using (student_id in (select app.my_reader_ids()) and sent_at is not null);
create policy sends_reader on public.sends for select to authenticated using (student_id in (select app.my_reader_ids()));
create policy tasks_reader on public.perf_tasks for select to authenticated using (student_id in (select app.my_reader_ids()));
create policy subs_reader on public.task_submissions for select to authenticated using (student_id in (select app.my_reader_ids()));
-- the student hands in her own work (the server records it); a parent does not
create policy subs_student_insert on public.task_submissions for insert to authenticated
  with check (student_id in (select app.my_student_ids())
    and exists (select 1 from public.perf_tasks p where p.id = task_id and p.student_id = task_submissions.student_id
                and (case when p.set_id is null then p.teacher_grade is null else p.status <> 'mastered' end)));
create policy acks_reader on public.acks for select to authenticated using (student_id in (select app.my_reader_ids()));
create policy notes_reader on public.notes for select to authenticated using (student_id in (select app.my_reader_ids()));
create policy beh_reader on public.behavior_events for select to authenticated using (student_id in (select app.my_reader_ids()) and shared);
-- acknowledgements, parent notes and "seen" on behaviour notes come from the PARENT only
create policy acks_guardian_write on public.acks for insert to authenticated with check (student_id in (select app.my_child_ids()));
create policy notes_guardian_write on public.notes for insert to authenticated with check (student_id in (select app.my_child_ids()) and by = 'p');
create policy beh_guardian_seen on public.behavior_events for update to authenticated
  using (student_id in (select app.my_child_ids()) and shared) with check (student_id in (select app.my_child_ids()) and shared);

drop policy itqan_student_upload on storage.objects;
create policy itqan_student_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'submissions' and (storage.foldername(objects.name))[3] in (select app.my_student_ids()));

-- ---------------------------------------------------------------- school staff: read-only, by role
create policy staff_roster_students on public.students for select to authenticated using (teacher_id in (select app.staff_teachers('roster')));
create policy staff_roster_classes on public.classes for select to authenticated using (teacher_id in (select app.staff_teachers('roster')));
create policy staff_tests on public.tests for select to authenticated
  using (teacher_id in (select app.staff_teachers('academic')) or teacher_id in (select app.staff_teachers('warning')) or teacher_id in (select app.staff_teachers('parents')));
create policy staff_results on public.test_results for select to authenticated
  using (teacher_id in (select app.staff_teachers('academic')) or teacher_id in (select app.staff_teachers('warning')));
create policy staff_rounds on public.improvement_rounds for select to authenticated using (teacher_id in (select app.staff_teachers('academic')) or teacher_id in (select app.staff_teachers('warning')));
create policy staff_items on public.improvement_items for select to authenticated using (teacher_id in (select app.staff_teachers('academic')) or teacher_id in (select app.staff_teachers('warning')));
create policy staff_skills on public.skills for select to authenticated using (teacher_id in (select app.staff_teachers('academic')) or teacher_id in (select app.staff_teachers('warning')));
create policy staff_questions on public.questions for select to authenticated using (teacher_id in (select app.staff_teachers('academic')));
create policy staff_tasks on public.perf_tasks for select to authenticated using (teacher_id in (select app.staff_teachers('academic')));
create policy staff_sends on public.sends for select to authenticated using (teacher_id in (select app.staff_teachers('parents')));
create policy staff_behavior on public.behavior_events for select to authenticated using (teacher_id in (select app.staff_teachers('behavior')));
create policy staff_acks on public.acks for select to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and s.teacher_id in (select app.staff_teachers('parents'))));
create policy staff_notes on public.notes for select to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and s.teacher_id in (select app.staff_teachers('parents'))));
create policy staff_audit on public.audit_log for select to authenticated using (teacher_id in (select app.staff_teachers('academic')));
-- staff may read the teachers' names of their school
create policy staff_teachers on public.teachers for select to authenticated using (id in (select app.staff_teachers('roster')));

-- ===== supabase/migrations/0007_subjects_per_school.sql
-- Subjects are named per school (two schools may both have "sci9"): key them by (school_id, id).
alter table public.skills drop constraint if exists skills_subject_id_fkey;
alter table public.subjects drop constraint subjects_pkey;
alter table public.subjects add primary key (school_id, id);

-- ===== supabase/migrations/0008_progress.sql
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

-- ===== supabase/migrations/0009_national.sql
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

-- ===== supabase/migrations/0010_platform_stats.sql
-- A daily snapshot of the platform's figures ("Itqan in numbers" and the measured impact), kept as evidence of
-- the platform's effectiveness over time. Totals and means only: no names, no ids. Written by the server.
create table if not exists public.platform_stats (
  day date primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.platform_stats enable row level security;
revoke all on public.platform_stats from anon, authenticated;

-- ===== supabase/migrations/0011_progress_indicators.sql
-- Each saved year level also keeps the student's mastery in every measured Nafes indicator ({"9-5-3-2-6#0": 83, ...}),
-- so the teacher of a tested grade can follow her students through the stage (e.g. 1st -> 2nd -> 3rd intermediate)
-- indicator by indicator. Percentages only.
alter table public.student_progress add column if not exists indicators jsonb not null default '{}'::jsonb;

-- ===== supabase/migrations/0012_portfolios.sql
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
