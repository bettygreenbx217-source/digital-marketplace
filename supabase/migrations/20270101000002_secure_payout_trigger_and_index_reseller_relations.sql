revoke all on function public.validate_reseller_payout_request() from public, anon, authenticated;

create index if not exists growth_applications_user_id_idx
  on public.growth_applications(user_id);
create index if not exists reseller_commissions_order_id_idx
  on public.reseller_commissions(order_id);
create index if not exists reseller_commissions_product_id_idx
  on public.reseller_commissions(product_id);
create index if not exists reseller_inventory_product_id_idx
  on public.reseller_inventory(product_id);
create index if not exists reseller_stock_order_items_product_id_idx
  on public.reseller_stock_order_items(product_id);
create index if not exists reseller_stock_order_items_stock_order_id_idx
  on public.reseller_stock_order_items(stock_order_id);
