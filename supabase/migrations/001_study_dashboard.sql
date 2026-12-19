-- Simbi / StudyFold Personal Dashboard & Streak Schema
-- Enforces per-learner isolation via Row Level Security (RLS).

create table if not exists public.study_events (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null,
  event_type text not null check (event_type in ('quiz_completed', 'flashcard_reviewed')),
  subject text not null,
  chapter text not null default '',
  item_ref text not null,
  ok boolean,
  occurred_at timestamptz not null default now(),
  local_day date not null,
  created_at timestamptz not null default now(),
  constraint study_events_learner_event_unique unique (learner_id, event_id)
);

create index if not exists study_events_learner_occurred_idx
  on public.study_events (learner_id, occurred_at desc);

create table if not exists public.study_days (
  learner_id uuid not null references auth.users(id) on delete cascade,
  local_day date not null,
  first_event_at timestamptz not null default now(),
  primary key (learner_id, local_day)
);

alter table public.study_events enable row level security;
alter table public.study_days enable row level security;

grant select, insert on public.study_events to authenticated;
grant select, insert on public.study_days to authenticated;

-- Owner-only policies: identity derived exclusively from auth.uid()
drop policy if exists "study_events_select_own" on public.study_events;
create policy "study_events_select_own"
  on public.study_events
  for select
  to authenticated
  using ((select auth.uid()) = learner_id);

drop policy if exists "study_events_insert_own" on public.study_events;
create policy "study_events_insert_own"
  on public.study_events
  for insert
  to authenticated
  with check ((select auth.uid()) = learner_id);

drop policy if exists "study_days_select_own" on public.study_days;
create policy "study_days_select_own"
  on public.study_days
  for select
  to authenticated
  using ((select auth.uid()) = learner_id);

drop policy if exists "study_days_insert_own" on public.study_days;
create policy "study_days_insert_own"
  on public.study_days
  for insert
  to authenticated
  with check ((select auth.uid()) = learner_id);
