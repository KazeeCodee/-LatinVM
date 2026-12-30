-- Keep Drive URLs out of the Data API, booking lists and notification payloads.
create table private.booking_deliveries (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  folder_url text not null check (
    length(folder_url) <= 2048
    and folder_url ~ '^https://drive[.]google[.]com/drive/folders/[A-Za-z0-9_-]{10,256}([?]resourcekey=[A-Za-z0-9_-]{1,256})?$'
  ),
  published_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '720 hours'),
  recovery_requested_at timestamptz,
  revision uuid not null default gen_random_uuid(),
  constraint booking_delivery_term check (expires_at = published_at + interval '720 hours'),
  constraint booking_delivery_request_period check (
    recovery_requested_at is null or (
      recovery_requested_at >= expires_at and recovery_requested_at < expires_at + interval '720 hours'
    )
  )
);

alter table private.booking_deliveries enable row level security;
revoke all on private.booking_deliveries from public, anon, authenticated;
create index booking_deliveries_expiry on private.booking_deliveries(expires_at);
create index booking_deliveries_requests on private.booking_deliveries(recovery_requested_at)
  where recovery_requested_at is not null;
