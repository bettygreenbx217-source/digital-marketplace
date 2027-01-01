drop policy if exists "Resellers submit payment reference" on public.reseller_stock_orders;
create policy "Resellers submit payment reference"
on public.reseller_stock_orders
for update
to authenticated
using (
  reseller_id = (select auth.uid())
  and status in ('pending', 'rejected')
)
with check (
  reseller_id = (select auth.uid())
  and status = 'payment_submitted'
  and length(trim(coalesce(payment_reference, ''))) between 3 and 120
);
