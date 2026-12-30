-- A single Auth identity can have two independent portal memberships.
alter table private.students add column status public.user_status not null default 'active';
update private.students s set status=p.status from public.profiles p
 where p.id=s.id and p.status<>'active';

alter table public.profiles
  add column must_change_password boolean not null default false,
  add column password_expires_at timestamptz,
  add constraint profiles_first_password check (must_change_password = (password_expires_at is not null));

-- A public checkout is NOT a student. Only a settled first charge can bind an account.
-- Existing subscriptions and charges continue using the same immutable local reference.
alter table private.student_subscriptions
  alter column student_id drop not null,
  add column signup_email text,
  add column welcome_kind text check (welcome_kind in ('new','existing')),
  add column welcome_sent_at timestamptz,
  add constraint student_checkout_owner check (student_id is not null or signup_email is not null),
  add constraint student_checkout_email check (
    signup_email is null or (signup_email=lower(btrim(signup_email)) and length(signup_email) between 3 and 254)
  );

create unique index student_one_public_checkout
  on private.student_subscriptions (signup_email)
  where signup_email is not null and status <> 'cancelled';
create index student_welcome_pending
  on private.student_subscriptions (created_at)
  where signup_email is not null and welcome_sent_at is null;
