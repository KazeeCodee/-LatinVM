-- Personnel is maintained by the server only. Browser and Data API roles have no access.
alter type public.role add value if not exists 'collaborator';

create table public.collaborators (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  position text not null,
  description text not null default '',
  permissions text[] not null default '{}',
  constraint collaborator_permissions_allowed check (
    permissions <@ array['dashboard','agenda','create','reschedule','cancel','members','spaces','plans','renewals']::text[]
  )
);

create table public.personnel_days (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.collaborators(profile_id) on delete cascade,
  day date not null,
  kind text not null,
  starts_at time,
  ends_at time,
  note text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null,
  constraint personnel_days_unique unique (profile_id, day),
  constraint personnel_days_kind check (kind in ('scheduled','worked','rest','day_off','vacation','leave','sick','absent')),
  constraint personnel_days_hours check (
    (starts_at is null and ends_at is null) or
    (kind in ('scheduled','worked') and starts_at is not null and ends_at is not null and ends_at > starts_at)
  )
);

create index personnel_days_day_idx on public.personnel_days (day);
alter table public.collaborators enable row level security;
alter table public.personnel_days enable row level security;
revoke all on public.collaborators, public.personnel_days from anon, authenticated, public;
