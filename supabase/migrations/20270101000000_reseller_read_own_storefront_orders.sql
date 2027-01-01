grant select on table public.orders to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'orders'
      and policyname = 'Resellers can read orders from their storefront'
  ) then
    create policy "Resellers can read orders from their storefront"
      on public.orders
      for select
      to authenticated
      using ((select auth.uid()) = reseller_id);
  end if;
end
$$;
