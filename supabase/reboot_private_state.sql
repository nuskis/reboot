create table public.reboot_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision bigint not null default 1 check (revision > 0),
 state jsonb not null check (jsonb_typeof(state) = 'object' and state->>'schema' = '1'),
 updated_at timestamptz not null default now()
);
alter table public.reboot_state enable row level security;
revoke all on public.reboot_state from anon, authenticated;
grant select, insert, update on public.reboot_state to authenticated;
create policy reboot_read on public.reboot_state for select to authenticated using ((select auth.uid()) = user_id);
create policy reboot_insert on public.reboot_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy reboot_update on public.reboot_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
