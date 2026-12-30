-- PostgreSQL's counted repetitions are limited to 255. Match the first
-- character separately so both the folder ID and key may contain 256.
alter table private.booking_deliveries
  drop constraint booking_deliveries_folder_url_check,
  add constraint booking_deliveries_folder_url_check check (
    length(folder_url) <= 2048
    and folder_url ~ '^https://drive[.]google[.]com/drive/folders/[A-Za-z0-9_-][A-Za-z0-9_-]{9,255}([?]resourcekey=[A-Za-z0-9_-][A-Za-z0-9_-]{0,255})?$'
  );
