-- Separate first and last name boxes. `name` stays as "First Last" for display and history.
-- Safe to run more than once.
alter table public.singlet_wrestlers add column if not exists first_name text not null default '';
alter table public.singlet_wrestlers add column if not exists last_name text not null default '';

-- Fill them in for wrestlers added before this change: last word is the last name.
update public.singlet_wrestlers
set first_name = trim(regexp_replace(name, '\s*\S+\s*$', '')),
    last_name = coalesce(substring(trim(name) from '(\S+)$'), '')
where first_name = '' and last_name = '';
