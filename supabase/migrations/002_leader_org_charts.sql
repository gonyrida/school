-- Add structure/tier metadata while keeping existing leadership rows visible.
alter table public.leaders
  add column if not exists structure text not null default 'leadership',
  add column if not exists tier text not null default 'child',
  add column if not exists is_visible boolean not null default true;

alter table public.leaders
  drop constraint if exists leaders_structure_check,
  drop constraint if exists leaders_tier_check;

alter table public.leaders
  add constraint leaders_structure_check check (structure in ('board', 'leadership')),
  add constraint leaders_tier_check check (tier in ('root', 'side', 'child'));

-- Older deployments may have a trigger that validates the deprecated
-- group/row-position layout. That layout is no longer used, and the trigger
-- rejects ordinary leader updates when legacy rows already share a position.
do $$
declare
  legacy_trigger record;
begin
  for legacy_trigger in
    select trigger_row.tgname
    from pg_trigger as trigger_row
    join pg_proc as trigger_function on trigger_function.oid = trigger_row.tgfoid
    where trigger_row.tgrelid = 'public.leaders'::regclass
    and trigger_function.proname = 'check_no_duplicate_row_positions'
    and not trigger_row.tgisinternal
  loop
    execute format('drop trigger %I on public.leaders', legacy_trigger.tgname);
  end loop;
end;
$$;

-- Promote the first legacy leader to root; keep all other rows as children.
with first_legacy_leader as (
  select id
  from public.leaders
  where structure = 'leadership'
  order by sort_order asc nulls last, created_at asc nulls last, id asc
  limit 1
)
update public.leaders
set tier = 'root'
where id in (select id from first_legacy_leader)
  and not exists (
    select 1 from public.leaders where structure = 'leadership' and tier = 'root'
  );

-- Resolve duplicate roots in a partially migrated database deterministically.
with ranked_roots as (
  select id,
         row_number() over (
           partition by structure
           order by sort_order asc nulls last, created_at asc nulls last, id asc
         ) as root_rank
  from public.leaders
  where tier = 'root'
)
update public.leaders as leader
set tier = 'child'
from ranked_roots
where leader.id = ranked_roots.id
  and ranked_roots.root_rank > 1;

create unique index if not exists leaders_one_root_per_structure
  on public.leaders (structure)
  where tier = 'root';

-- Re-number tiers independently, preserving the previous display order.
with ranked_people as (
  select id,
         row_number() over (
           partition by structure, tier
           order by sort_order asc nulls last, created_at asc nulls last, id asc
         ) - 1 as next_sort_order
  from public.leaders
)
update public.leaders as leader
set sort_order = ranked_people.next_sort_order
from ranked_people
where leader.id = ranked_people.id;

-- Make the existing public leadership page show both charts. Existing
-- leadership sections on other pages keep their current layout unless set.
update public.pages as page
set sections = (
  select jsonb_agg(
    case
      when section.value->>'type' = 'leadership'
       and not (coalesce(section.value->'data', '{}'::jsonb) ? 'structure')
      then jsonb_set(section.value, '{data,structure}', '"tabs"'::jsonb, true)
      else section.value
    end
    order by section.ordinality
  )
  from jsonb_array_elements(page.sections) with ordinality as section(value, ordinality)
)
where page.key = 'about/leader'
  and jsonb_typeof(page.sections) = 'array'
  and exists (
    select 1
    from jsonb_array_elements(page.sections) as section(value)
    where section.value->>'type' = 'leadership'
      and not (coalesce(section.value->'data', '{}'::jsonb) ? 'structure')
  );

-- Existing profiles policies allow users to update their own row. Preserve
-- those policies, but prevent self-assignment of privileged roles.
alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('admin', 'editor'));

create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_current_user_admin() from public;
grant execute on function public.is_current_user_admin() to authenticated;

drop policy if exists profiles_view_own_role on public.profiles;
create policy profiles_view_own_role
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create or replace function public.guard_profile_role_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and auth.uid() = new.id
     and not public.is_current_user_admin() then
    if tg_op = 'INSERT' then
      new.role := 'editor';
    elsif new.role is distinct from old.role then
      raise exception 'Only an administrator can change account roles';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_role_changes on public.profiles;
create trigger guard_profile_role_changes
  before insert or update of role on public.profiles
  for each row execute function public.guard_profile_role_changes();

-- Never trust role values supplied in public auth metadata during signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'editor'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name;
  return new;
end;
$$;

-- There were no leaders-table RLS policies in this repository's migrations.
alter table public.leaders enable row level security;

drop policy if exists leaders_public_visible_read on public.leaders;
drop policy if exists leaders_admin_read on public.leaders;
drop policy if exists leaders_admin_insert on public.leaders;
drop policy if exists leaders_admin_update on public.leaders;
drop policy if exists leaders_admin_delete on public.leaders;

create policy leaders_public_visible_read
  on public.leaders for select
  to anon, authenticated
  using (is_visible = true);

create policy leaders_admin_read
  on public.leaders for select
  to authenticated
  using (public.is_current_user_admin());

create policy leaders_admin_insert
  on public.leaders for insert
  to authenticated
  with check (public.is_current_user_admin());

create policy leaders_admin_update
  on public.leaders for update
  to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

create policy leaders_admin_delete
  on public.leaders for delete
  to authenticated
  using (public.is_current_user_admin());

grant select on public.leaders to anon, authenticated;
grant insert, update, delete on public.leaders to authenticated;

-- Replace this repository's earlier authenticated-user media write policies.
drop policy if exists media_upload on storage.objects;
drop policy if exists media_update on storage.objects;
drop policy if exists media_delete on storage.objects;
drop policy if exists "Admins can upload media files" on storage.objects;
drop policy if exists "Admins can update media files" on storage.objects;
drop policy if exists "Admins can delete media files" on storage.objects;
drop policy if exists leaders_media_admin_insert on storage.objects;
drop policy if exists leaders_media_admin_update on storage.objects;
drop policy if exists leaders_media_admin_delete on storage.objects;

create policy leaders_media_admin_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'media'
    and public.is_current_user_admin()
  );

create policy leaders_media_admin_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'media'
    and public.is_current_user_admin()
  )
  with check (
    bucket_id = 'media'
    and public.is_current_user_admin()
  );

create policy leaders_media_admin_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'media'
    and public.is_current_user_admin()
  );
