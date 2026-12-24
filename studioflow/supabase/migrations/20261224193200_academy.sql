-- Education is served only through the authenticated application.
alter type public.role add value if not exists 'student';

-- Existing policies may allow any active profile to read studio resources.
-- Use text so the new enum label is not used before this transaction commits.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','members','member_plans','plans','spaces','space_availability_rules',
    'space_blocks','bookings','booking_status_history','renewals','system_settings',
    'audit_logs','notification_deliveries'
  ] loop
    execute format($policy$create policy studio_accounts_only on public.%I as restrictive
      for all to authenticated using ((select private.current_profile_role()::text) <> 'student')
      with check ((select private.current_profile_role()::text) <> 'student')$policy$,t);
  end loop;
end $$;

create table private.students (
  id uuid primary key references public.profiles(id) on delete cascade,
  plan text not null default 'Plan estudiantil',
  starts_on date not null,
  ends_on date check (ends_on >= starts_on),
  all_courses boolean not null default true
);
create table private.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null default '',
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table private.enrollments (
  student_id uuid not null references private.students(id) on delete cascade,
  course_id uuid not null references private.courses(id) on delete cascade,
  primary key(student_id,course_id)
);
create index enrollments_course on private.enrollments(course_id);
create table private.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references private.courses(id) on delete cascade,
  title text not null,
  details text not null default '',
  position integer not null check(position > 0),
  video text not null check(video ~ '^[A-Za-z0-9_-]{11}$'),
  available_at timestamptz,
  published boolean not null default false,
  questions jsonb not null default '[]' check(jsonb_typeof(questions)='array'),
  revision uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index lessons_order on private.lessons(course_id,position,created_at);

-- Each submission keeps its question snapshot and original maximum score.
create table private.submissions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references private.lessons(id) on delete cascade,
  student_id uuid not null references private.students(id) on delete cascade,
  submitted_at timestamptz not null default now(),
  answers jsonb not null check(jsonb_typeof(answers)='array'),
  maximum integer not null check(maximum >= 0),
  score integer check(score between 0 and maximum),
  feedback text not null default '',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  retry boolean not null default false
);
create unique index submissions_current on private.submissions(student_id,lesson_id) where not retry;
create index submissions_lesson on private.submissions(lesson_id);
create index submissions_queue on private.submissions((score is null),submitted_at desc);

create table private.internships (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client text not null default '',
  location text not null,
  details text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  capacity integer not null check(capacity between 1 and 1000),
  published boolean not null default false
);
create index internships_by_date on private.internships(starts_at);
create table private.placements (
  internship_id uuid not null references private.internships(id) on delete cascade,
  student_id uuid not null references private.students(id) on delete cascade,
  registered_at timestamptz not null default clock_timestamp(),
  primary key(internship_id,student_id)
);
create index placements_student on private.placements(student_id);
do $$
declare t text;
begin
  foreach t in array array['students','courses','enrollments','lessons','submissions','internships','placements'] loop
    execute format('alter table private.%I enable row level security',t);
    execute format('revoke all on private.%I from public,anon,authenticated',t);
  end loop;
end $$;
