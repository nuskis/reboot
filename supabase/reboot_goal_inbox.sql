-- Additive transport, independent of reboot_state. No user state is read or rewritten.
create table public.reboot_goal_inbox (
 user_id uuid not null references auth.users(id) on delete cascade,
 batch_id uuid not null,
 payload jsonb not null check (jsonb_typeof(payload)='array' and jsonb_array_length(payload) between 1 and 100),
 created_at timestamptz not null default now(),
 primary key (user_id,batch_id)
);
alter table public.reboot_goal_inbox enable row level security;
revoke all on public.reboot_goal_inbox from public, anon, authenticated;
grant select on public.reboot_goal_inbox to authenticated;
create policy reboot_goal_inbox_read on public.reboot_goal_inbox for select to authenticated using ((select auth.uid())=user_id);
