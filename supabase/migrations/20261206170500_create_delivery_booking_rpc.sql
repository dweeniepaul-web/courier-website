create table if not exists public.delivery_bookings (
  id uuid primary key default gen_random_uuid(),
  tracking_number text not null unique
    default ('DSW-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  sender_name text not null
    check (char_length(btrim(sender_name)) between 1 and 120),
  phone text not null
    check (char_length(btrim(phone)) between 1 and 40),
  pickup_location text not null
    check (char_length(btrim(pickup_location)) between 1 and 300),
  destination text not null
    check (char_length(btrim(destination)) between 1 and 300),
  parcel_description text not null
    check (char_length(btrim(parcel_description)) between 1 and 500),
  status text not null default 'received'
    check (status in ('received', 'in_transit', 'out_for_delivery', 'delivered', 'exception')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.delivery_bookings enable row level security;
revoke all on table public.delivery_bookings from anon, authenticated;

create or replace function public.update_delivery_booking_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists delivery_bookings_updated_at
  on public.delivery_bookings;

create trigger delivery_bookings_updated_at
before update on public.delivery_bookings
for each row
execute function public.update_delivery_booking_timestamp();

create or replace function public.create_delivery_booking(
  p_sender_name text,
  p_phone text,
  p_pickup_location text,
  p_destination text,
  p_parcel_description text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tracking_number text;
begin
  insert into public.delivery_bookings (
    sender_name,
    phone,
    pickup_location,
    destination,
    parcel_description
  )
  values (
    pg_catalog.btrim(p_sender_name),
    pg_catalog.btrim(p_phone),
    pg_catalog.btrim(p_pickup_location),
    pg_catalog.btrim(p_destination),
    pg_catalog.btrim(p_parcel_description)
  )
  returning tracking_number into v_tracking_number;

  return pg_catalog.jsonb_build_object(
    'tracking_number', v_tracking_number
  );
end;
$$;

create or replace function public.track_delivery(p_tracking_number text)
returns table (status text, status_updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select booking.status, booking.updated_at
  from public.delivery_bookings as booking
  where booking.tracking_number = pg_catalog.upper(
    pg_catalog.btrim(p_tracking_number)
  )
  limit 1;
$$;

revoke all on function public.update_delivery_booking_timestamp()
  from public, anon, authenticated;
revoke all on function public.create_delivery_booking(text, text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.track_delivery(text)
  from public, anon, authenticated;

grant execute on function public.create_delivery_booking(text, text, text, text, text)
  to anon, authenticated;
grant execute on function public.track_delivery(text)
  to anon, authenticated;

notify pgrst, 'reload schema';
