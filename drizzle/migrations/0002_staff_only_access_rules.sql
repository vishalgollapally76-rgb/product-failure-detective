create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.user_roles enable row level security;

create policy "Users read their own roles" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role from auth.users
where lower(email) in ('vishalgollapally76@gmail.com', 'gadeela.lokeshwar@gmail.com')
on conflict do nothing;

-- complaints: own rows, or everything for administrators
drop policy "Signed-in users read complaints" on public.complaints;
create policy "Customers read own complaints, admins read all" on public.complaints
  for select to authenticated
  using (
    created_by = (select auth.uid())
    or (select public.has_role((select auth.uid()), 'admin'))
  );
create index if not exists complaints_created_by_idx on public.complaints (created_by);

-- investigations: administrators only
drop policy "Signed-in users read investigations" on public.investigations;
drop policy "Signed-in users update investigations" on public.investigations;
drop policy "Signed-in users open investigations" on public.investigations;
create policy "Admins read investigations" on public.investigations
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins open investigations" on public.investigations
  for insert to authenticated
  with check (
    opened_by = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'admin'))
  );
create policy "Admins update investigations" on public.investigations
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- investigation findings: administrators only
drop policy "Signed-in users read findings" on public.investigation_findings;
drop policy "Signed-in users add findings" on public.investigation_findings;
create policy "Admins read findings" on public.investigation_findings
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins add findings" on public.investigation_findings
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select public.has_role((select auth.uid()), 'admin'))
  );

-- defect alerts: administrators only
drop policy "Signed-in users read defect alerts" on public.defect_alerts;
create policy "Admins read defect alerts" on public.defect_alerts
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));