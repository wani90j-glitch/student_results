-- Each saved year level also keeps the student's mastery in every measured Nafes indicator ({"9-5-3-2-6#0": 83, ...}),
-- so the teacher of a tested grade can follow her students through the stage (e.g. 1st -> 2nd -> 3rd intermediate)
-- indicator by indicator. Percentages only.
alter table public.student_progress add column if not exists indicators jsonb not null default '{}'::jsonb;
