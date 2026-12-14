-- Dash singlets: one extra per color outside the numbering, shown as "B-" (stored as number 0).
-- Safe to run more than once.
alter table public.singlet_singlets drop constraint if exists singlet_singlets_number_check;
alter table public.singlet_singlets add constraint singlet_singlets_number_check check (number between 0 and 9999);

-- History records the dash singlet as "B-" rather than "B0".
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
