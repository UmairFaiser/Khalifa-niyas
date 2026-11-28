-- Batch-aware student index numbers.
--
-- Index numbers become <batch year, last two digits><institute code><serial>:
--   2027 batch -> 27FR0001, 27FR0002, ...
--   2028 batch -> 28FR0001, 28FR0002, ...
--
-- The serial still comes from the existing per-institute sequences and the
-- set_index_number trigger, so numbering carries on where it left off. A second
-- trigger fires straight after it and stamps the batch prefix on, so both
-- batches stay identifiable.
--
-- NOTE: serial handling is superseded by
-- 20261128130000_student_batch_per_batch_serial.sql, which gives every batch
-- its own counter starting at 0001.
--
-- Run this in the Supabase SQL editor.

-- ---------------------------------------------------------------------------
-- 1. The batch column. 2027 is the batch every existing student belongs to.
-- ---------------------------------------------------------------------------
alter table public.students
  add column if not exists batch integer;

update public.students
set batch = 2027
where batch is null;

alter table public.students
  alter column batch set default 2027;

alter table public.students
  alter column batch set not null;

alter table public.students
  drop constraint if exists students_batch_range;

alter table public.students
  add constraint students_batch_range
  check (batch between 2027 and 2100);

-- ---------------------------------------------------------------------------
-- 2. Rewrite the index numbers that are still in the old two-letter form:
--    FR0001 -> 27FR0001. Anything already longer (or custom) is left alone,
--    which also makes this safe to run twice.
-- ---------------------------------------------------------------------------
update public.students
set index_number = lpad((batch % 100)::text, 2, '0') || upper(index_number)
where index_number ~ '^[A-Za-z]{2}[0-9]{4}$';

-- ---------------------------------------------------------------------------
-- 3. Prefix every newly generated index number with its batch.
--
-- Triggers for the same event fire in alphabetical order, so the "zz_" name
-- makes this run after the existing set_index_number trigger has produced the
-- base code (FR0033 -> 27FR0033). Index numbers that are already prefixed
-- (28FR0001) do not match the six-character pattern and are not touched again.
-- ---------------------------------------------------------------------------
create or replace function public.prefix_student_index_with_batch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.index_number ~ '^[A-Za-z]{2}[0-9]{4}$' then
    new.index_number :=
      lpad((new.batch % 100)::text, 2, '0') || upper(new.index_number);
  end if;

  return new;
end;
$$;

drop trigger if exists zz_student_index_batch on public.students;

create trigger zz_student_index_batch
  before insert on public.students
  for each row
  execute function public.prefix_student_index_with_batch();
