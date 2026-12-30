-- Preserve existing manual enrollments. Only new, opted-in subscriptions generate payments.
alter table private.students
  add column billing_mode text not null default 'manual' check (billing_mode in ('manual','subscription')),
  add column paid_tier text check (paid_tier in ('base','full')),
  add column paid_until timestamptz,
  add constraint student_paid_period check (
    (paid_tier is null and paid_until is null)
    or (billing_mode = 'subscription' and paid_tier is not null and paid_until is not null)
  );

alter table private.internships
  add column kind text not null default 'internship' check (kind in ('internship','masterclass'));

create table private.student_subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references private.students(id) on delete restrict,
  tier text not null check (tier in ('base','full')),
  amount integer not null check (amount > 0),
  status text not null default 'creating' check (status in ('creating','pending','authorized','paused','cancelled','error')),
  preapproval_id text unique,
  next_payment_at timestamptz,
  provider_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index student_single_renewal on private.student_subscriptions (student_id)
  where status <> 'cancelled';
create index student_subscription_history on private.student_subscriptions(student_id, created_at desc);

create table private.student_charges (
  payment_id text primary key,
  subscription_id uuid not null references private.student_subscriptions(id) on delete restrict,
  invoice_id text not null,
  amount integer not null check (amount > 0),
  status text not null,
  paid_at timestamptz,
  paid_until timestamptz,
  provider_updated_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (status <> 'approved' or (paid_at is not null and paid_until > paid_at and paid_until is not null))
);

create index student_charge_history on private.student_charges(subscription_id, created_at desc);
alter table private.student_subscriptions enable row level security;
alter table private.student_charges enable row level security;
revoke all on private.student_subscriptions, private.student_charges from public, anon, authenticated;
