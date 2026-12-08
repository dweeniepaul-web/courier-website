create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  dashboard jsonb;
begin
  if auth.uid() is null
    or (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception using
      errcode = '42501',
      message = 'admin access required';
  end if;

  select pg_catalog.jsonb_build_object(
    'total_bookings', pg_catalog.count(*),
    'received', pg_catalog.count(*) filter (where status = 'received'),
    'in_transit', pg_catalog.count(*) filter (where status = 'in_transit'),
    'out_for_delivery', pg_catalog.count(*) filter (where status = 'out_for_delivery'),
    'delivered', pg_catalog.count(*) filter (where status = 'delivered'),
    'exception', pg_catalog.count(*) filter (where status = 'exception'),
    'recent_bookings', (
      select coalesce(
        pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'tracking_number', recent.tracking_number,
            'sender_name', recent.sender_name,
            'pickup_location', recent.pickup_location,
            'destination', recent.destination,
            'status', recent.status,
            'created_at', recent.created_at
          )
          order by recent.created_at desc
        ),
        '[]'::jsonb
      )
      from (
        select tracking_number, sender_name, pickup_location, destination, status, created_at
        from public.delivery_bookings
        order by created_at desc
        limit 25
      ) as recent
    )
  )
  into dashboard
  from public.delivery_bookings;

  return dashboard;
end;
$$;

revoke all on function public.admin_dashboard()
  from public, anon, authenticated;
grant execute on function public.admin_dashboard()
  to authenticated;

notify pgrst, 'reload schema';
