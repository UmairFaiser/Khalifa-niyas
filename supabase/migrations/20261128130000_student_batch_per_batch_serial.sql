-- Per-batch serial numbers.
--
-- The current batch is 2027, and every student already in the database belongs
-- to it. Each (batch, institute) gets its own counter, so a batch always starts
-- at 0001:
--
--   2027 batch: 27FR0001 ... 27FR0032 (students already in the database)
--   2027 batch: next Farade student -> 27FR0033
--   2028 batch: 28FR0001, 28FR0002, ...
--
-- This file also converts rows if 20261128120000_student_batch_index_prefix.sql
-- was already applied while 2026 was the default batch, so it is safe to run on
-- a database that has only run the old version of that migration.
--
-- Run this in the Supabase SQL editor.

-- ---------------------------------------------------------------------------
-- 1. Batch column: 2027 is the current batch.
-- ---------------------------------------------------------------------------
alter table public.students
  add column if not exists batch integer;

update public.students
set batch = 2027
where batch is null or batch = 2026;

alter table public.students
  alter column batch set default 2027;

alter table public.students
  alter column batch set not null;

alter table public.students
  drop constraint if exists students_batch_range;

alter table public.students
  add constraint students_batch_range
  check (batch between 2027 and 2100);

-- Old two-letter codes (FR0001) -> 27FR0001.
update public.students
set index_number = '27' || upper(index_number)
where index_number ~ '^[A-Za-z]{2}[0-9]{4}$';

-- Anything already stamped as the 2026 batch (26FR0001) -> 27FR0001.
update public.students
set index_number = '27' || substring(index_number from 3)
where index_number ~ '^26[A-Z]{2}[0-9]{4}$';

-- ---------------------------------------------------------------------------
-- 2. Counter table: one row per batch + institute.
-- ---------------------------------------------------------------------------
create table if not exists public.student_index_counters (
  batch integer not null,
  institute text not null,
  last_serial integer not null default 0,
  primary key (batch, institute)
);

-- Internal bookkeeping only: not reachable through the public REST API.
alter table public.student_index_counters enable row level security;
revoke all on table public.student_index_counters from anon, authenticated;

-- Seed from the numbers already issued, so nothing is handed out twice
-- (27FR0001..27FR0032 -> batch 2027 + farade continues from 32).
insert into public.student_index_counters (batch, institute, last_serial)
select s.batch, s.institute, max(right(s.index_number, 4)::int)
from public.students s
where s.index_number ~ '^[0-9]{2}[A-Z]{2}[0-9]{4}$'
group by s.batch, s.institute
on conflict (batch, institute) do update
set last_serial = greatest(
  public.student_index_counters.last_serial,
  excluded.last_serial
);

-- ---------------------------------------------------------------------------
-- 3. Replace the prefix-only trigger with the full per-batch generator.
--
-- Kept on BEFORE INSERT only: an index number is issued once and never changes.
-- The "zz_" name keeps it after the original set_index_number trigger, whose
-- value (e.g. FR0033 from the old shared sequence) is overwritten here.
-- ---------------------------------------------------------------------------
drop trigger if exists zz_student_index_batch on public.students;
drop function if exists public.prefix_student_index_with_batch();

create or replace function public.set_batch_index_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
  issued integer;
begin
  -- A real index number was supplied by hand (e.g. 28MX0007): keep it.
  if new.index_number is not null
     and btrim(new.index_number) <> ''
     and new.index_number !~ '^[A-Za-z]{2}[0-9]{4}$'
  then
    return new;
  end if;

  if new.institute is null then
    return new;
  end if;

  code := case new.institute
    when 'maxicon' then 'MX'
    when 'sigma'   then 'SG'
    when 'sasik'   then 'SK'
    when 'farade'  then 'FR'
    when 'online'  then 'ON'
    else upper(left(new.institute, 2))
  end;

  insert into public.student_index_counters (batch, institute, last_serial)
  values (new.batch, new.institute, 1)
  on conflict (batch, institute) do update
  set last_serial = public.student_index_counters.last_serial + 1
  returning last_serial into issued;

  new.index_number :=
    lpad((new.batch % 100)::text, 2, '0') || code || lpad(issued::text, 4, '0');

  return new;
end;
$$;

create trigger zz_batch_index_number
  before insert on public.students
  for each row
  execute function public.set_batch_index_number();
