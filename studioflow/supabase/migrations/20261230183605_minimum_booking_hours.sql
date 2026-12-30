alter table public.spaces alter column min_booking_hours set default 2;

update public.spaces set min_booking_hours = 2 where min_booking_hours < 2;

alter table public.spaces
  add constraint spaces_booking_hours_check
  check (min_booking_hours >= 2 and max_booking_hours >= min_booking_hours);

-- Validate new and rescheduled sessions without preventing status changes
-- (including cancellation) on bookings made before the minimum changed.
create function public.validate_booking_duration() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.duration_hours < 2
     or new.ends_at - new.starts_at <> new.duration_hours * interval '1 hour' then
    raise exception 'La reserva debe durar al menos 2 horas y ser de horas enteras.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.validate_booking_duration() from public, anon, authenticated;

create trigger bookings_validate_duration
before insert or update of starts_at, ends_at, duration_hours on public.bookings
for each row execute function public.validate_booking_duration();
