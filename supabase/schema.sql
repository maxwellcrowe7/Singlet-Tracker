-- Singlet Tracker: full schema. Run in the Supabase SQL Editor. Safe to run again.
-- The project is shared with other apps, so every object here is prefixed singlet_.
-- Access: only emails on singlet_coaches can see or change anything. All coaches share one team.

-- ---------- coaches ----------
create table if not exists public.singlet_coaches (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);

create or replace function public.singlet_is_coach() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.singlet_coaches where email = lower(auth.jwt() ->> 'email'))
$$;

-- ---------- wrestlers ----------
create table if not exists public.singlet_wrestlers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),  -- "First Last", kept for display and history
  first_name text not null default '',
  last_name text not null default '',
  size text,
  notes text,
  created_at timestamptz not null default now()
);
-- Wrestler's current size. (Added after the first version of this file; safe on either.)
alter table public.singlet_wrestlers add column if not exists size text;
-- First/last name boxes (2026-12-13; see migrations-2026-12-13-first-last-names.sql).
alter table public.singlet_wrestlers add column if not exists first_name text not null default '';
alter table public.singlet_wrestlers add column if not exists last_name text not null default '';

-- ---------- singlets ----------
create table if not exists public.singlet_singlets (
  id uuid primary key default gen_random_uuid(),
  color text not null check (color in ('R', 'B', 'W')),
  number int not null check (number between 0 and 9999),  -- 0 = the color's dash singlet, shown as e.g. "B-"
  size text,
  wrestler_id uuid references public.singlet_wrestlers on delete set null,
  is_out boolean not null default false,
  out_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (color, number)
);
create index if not exists singlet_singlets_wrestler on public.singlet_singlets (wrestler_id);
-- Allow number 0 for dash singlets (2026-12-13; see migrations-2026-12-13-dash-singlets.sql).
alter table public.singlet_singlets drop constraint if exists singlet_singlets_number_check;
alter table public.singlet_singlets add constraint singlet_singlets_number_check check (number between 0 and 9999);

-- ---------- history ----------
-- Written by the trigger below, never by the app. Names are copied in so history survives deletes.
create table if not exists public.singlet_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  singlet_id uuid,
  singlet_label text not null,
  wrestler_id uuid,
  wrestler_name text,
  action text not null check (action in ('assigned', 'unassigned', 'out', 'in')),
  by_email text default lower(auth.jwt() ->> 'email')
);
create index if not exists singlet_log_at on public.singlet_log (at desc);

create or replace function public.singlet_track() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  lbl text := new.color || case when new.number = 0 then '-' else new.number::text end;
  name_of text;
begin
  -- A singlet with no owner can't be out, and moving it to someone else returns it first.
  if new.wrestler_id is null then new.is_out := false; end if;
  if tg_op = 'UPDATE' and old.wrestler_id is distinct from new.wrestler_id then new.is_out := false; end if;

  if tg_op = 'UPDATE' and old.wrestler_id is distinct from new.wrestler_id and old.wrestler_id is not null then
    -- Returned first if it was out, then unassigned.
    select name into name_of from public.singlet_wrestlers where id = old.wrestler_id;
    if old.is_out then
      insert into public.singlet_log (singlet_id, singlet_label, wrestler_id, wrestler_name, action)
      values (new.id, lbl, old.wrestler_id, name_of, 'in');
    end if;
    insert into public.singlet_log (singlet_id, singlet_label, wrestler_id, wrestler_name, action)
    values (new.id, lbl, old.wrestler_id, name_of, 'unassigned');
  end if;

  if new.wrestler_id is not null and (tg_op = 'INSERT' or old.wrestler_id is distinct from new.wrestler_id) then
    select name into name_of from public.singlet_wrestlers where id = new.wrestler_id;
    insert into public.singlet_log (singlet_id, singlet_label, wrestler_id, wrestler_name, action)
    values (new.id, lbl, new.wrestler_id, name_of, 'assigned');
  end if;

  -- Out/in, counted only for the same owner (an owner change already logged its own return).
  if (tg_op = 'INSERT' and new.is_out)
     or (tg_op = 'UPDATE' and new.is_out is distinct from old.is_out
         and (new.is_out or old.wrestler_id is not distinct from new.wrestler_id)) then
    select name into name_of from public.singlet_wrestlers where id = new.wrestler_id;
    insert into public.singlet_log (singlet_id, singlet_label, wrestler_id, wrestler_name, action)
    values (new.id, lbl, new.wrestler_id, name_of, case when new.is_out then 'out' else 'in' end);
  end if;

  if tg_op = 'INSERT' or new.is_out is distinct from old.is_out then
    new.out_at := case when new.is_out then now() end;
  end if;
  return new;
end;
$$;

drop trigger if exists singlet_track on public.singlet_singlets;
create trigger singlet_track before insert or update on public.singlet_singlets
  for each row execute function public.singlet_track();

-- When a wrestler is deleted, unassign their singlets first (while their name can still be
-- looked up) so the history records the return and unassign.
create or replace function public.singlet_wrestler_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.singlet_singlets set wrestler_id = null where wrestler_id = old.id;
  return old;
end;
$$;

drop trigger if exists singlet_wrestler_gone on public.singlet_wrestlers;
create trigger singlet_wrestler_gone before delete on public.singlet_wrestlers
  for each row execute function public.singlet_wrestler_gone();

-- ---------- row level security ----------
alter table public.singlet_coaches enable row level security;
alter table public.singlet_wrestlers enable row level security;
alter table public.singlet_singlets enable row level security;
alter table public.singlet_log enable row level security;

-- Anyone signed in can see whether they themselves are a coach; coaches see the whole list.
drop policy if exists singlet_coaches_read on public.singlet_coaches;
create policy singlet_coaches_read on public.singlet_coaches for select to authenticated
  using (email = lower(auth.jwt() ->> 'email') or public.singlet_is_coach());
drop policy if exists singlet_coaches_add on public.singlet_coaches;
create policy singlet_coaches_add on public.singlet_coaches for insert to authenticated
  with check (public.singlet_is_coach());
drop policy if exists singlet_coaches_remove on public.singlet_coaches;
create policy singlet_coaches_remove on public.singlet_coaches for delete to authenticated
  using (public.singlet_is_coach() and email <> lower(auth.jwt() ->> 'email'));

drop policy if exists singlet_wrestlers_coach on public.singlet_wrestlers;
create policy singlet_wrestlers_coach on public.singlet_wrestlers for all to authenticated
  using (public.singlet_is_coach()) with check (public.singlet_is_coach());

drop policy if exists singlet_singlets_coach on public.singlet_singlets;
create policy singlet_singlets_coach on public.singlet_singlets for all to authenticated
  using (public.singlet_is_coach()) with check (public.singlet_is_coach());

drop policy if exists singlet_log_read on public.singlet_log;
create policy singlet_log_read on public.singlet_log for select to authenticated
  using (public.singlet_is_coach());

-- Auto-expose is off in this project, so grant explicitly.
grant select, insert, delete on public.singlet_coaches to authenticated;
grant select, insert, update, delete on public.singlet_wrestlers to authenticated;
grant select, insert, update, delete on public.singlet_singlets to authenticated;
grant select on public.singlet_log to authenticated;
revoke execute on function public.singlet_track() from public, anon, authenticated;
revoke execute on function public.singlet_wrestler_gone() from public, anon, authenticated;
grant execute on function public.singlet_is_coach() to authenticated;

-- ---------- live updates between coaches' devices ----------
do $$
declare t text;
begin
  foreach t in array array['singlet_wrestlers', 'singlet_singlets', 'singlet_coaches'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- first coach ----------
-- Run once with your own email (lowercase) so you can get in; add other coaches from the app.
-- insert into public.singlet_coaches (email) values ('you@example.com') on conflict do nothing;
