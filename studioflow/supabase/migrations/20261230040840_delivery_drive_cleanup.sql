-- Record the team's confirmation, independently of the member's access period.
alter table private.booking_deliveries
  add column drive_deleted_at timestamptz,
  add column drive_deleted_by uuid references public.profiles(id) on delete set null,
  add column drive_deleted_by_name text,
  add constraint booking_delivery_deletion_window check (
    (drive_deleted_at is null and drive_deleted_by is null and drive_deleted_by_name is null)
    or (drive_deleted_at is not null and drive_deleted_at >= expires_at + interval '720 hours'
        and drive_deleted_by_name is not null)
  );

-- The same folder can be shared with or without a resource key. Do not let
-- the team delete one booking's folder while another booking relies on it.
create unique index booking_deliveries_one_folder
  on private.booking_deliveries (split_part(folder_url, '?', 1));

create index booking_deliveries_drive_pending
  on private.booking_deliveries (expires_at) where drive_deleted_at is null;
create index booking_deliveries_drive_history
  on private.booking_deliveries (drive_deleted_at desc) where drive_deleted_at is not null;
