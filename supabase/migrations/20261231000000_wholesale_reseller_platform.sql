-- Plug Market wholesale reseller foundation.
-- This migration is intentionally committed to the feature branch only; it is not applied to production.
alter table public.products
  add column if not exists wholesale_price numeric(12,2),
  add column if not exists recommended_retail_price numeric(12,2);

update public.products
set recommended_retail_price = coalesce(recommended_retail_price, price)
where recommended_retail_price is null;

alter table public.products
  add constraint products_wholesale_price_nonnegative
    check (wholesale_price is null or wholesale_price >= 0),
  add constraint products_retail_price_nonnegative
    check (recommended_retail_price is null or recommended_retail_price >= 0);

create table if not exists public.reseller_stores (
  reseller_id uuid primary key references public.reseller_accounts(user_id) on delete cascade,
  store_name text not null,
  slug text not null unique,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reseller_store_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$')
);
alter table public.reseller_stores enable row level security;
create policy "Owners read their store" on public.reseller_stores
  for select to authenticated using (reseller_id = (select auth.uid()));
create policy "Owners create their store" on public.reseller_stores
  for insert to authenticated with check (
    reseller_id = (select auth.uid()) and exists (
      select 1 from public.reseller_accounts a
      where a.user_id = (select auth.uid()) and a.status = 'approved'
    )
  );
create policy "Owners update their store" on public.reseller_stores
  for update to authenticated using (reseller_id = (select auth.uid()))
  with check (reseller_id = (select auth.uid()));
create policy "Public can view published reseller stores" on public.reseller_stores
  for select to anon, authenticated using (is_published);
create policy "Admins manage reseller stores" on public.reseller_stores
  for all to authenticated using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));

create table if not exists public.reseller_inventory (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.reseller_accounts(user_id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null default 0 check (quantity >= 0),
  average_cost numeric(12,2) not null default 0 check (average_cost >= 0),
  retail_price numeric(12,2),
  updated_at timestamptz not null default now(),
  unique (reseller_id, product_id),
  check (retail_price is null or retail_price >= 0)
);
alter table public.reseller_inventory enable row level security;
create policy "Resellers read own inventory" on public.reseller_inventory
  for select to authenticated using (reseller_id = (select auth.uid()));
create policy "Admins manage reseller inventory" on public.reseller_inventory
  for all to authenticated using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));
create policy "Public can view stock in published reseller stores" on public.reseller_inventory
  for select to anon, authenticated using (exists (
    select 1 from public.reseller_stores s
    where s.reseller_id = reseller_inventory.reseller_id and s.is_published
  ));


create table if not exists public.reseller_stock_orders (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.reseller_accounts(user_id) on delete restrict,
  order_number text not null unique default ('PMR-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  status text not null default 'pending' check (status in ('pending','payment_submitted','approved','rejected','cancelled')),
  payment_reference text,
  receipt_url text,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reseller_stock_orders enable row level security;
create policy "Resellers read own stock orders" on public.reseller_stock_orders
  for select to authenticated using (reseller_id = (select auth.uid()));
create policy "Approved resellers create stock orders" on public.reseller_stock_orders
  for insert to authenticated with check (
    reseller_id = (select auth.uid()) and status = 'pending' and exists (
      select 1 from public.reseller_accounts a
      where a.user_id = (select auth.uid()) and a.status = 'approved'
    )
  );
create policy "Resellers submit payment reference" on public.reseller_stock_orders
  for update to authenticated using (reseller_id = (select auth.uid()) and status = 'pending')
  with check (reseller_id = (select auth.uid()) and status = 'payment_submitted' and length(trim(coalesce(payment_reference, ''))) between 3 and 120);
create policy "Admins manage reseller stock orders" on public.reseller_stock_orders
  for all to authenticated using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));

create table if not exists public.reseller_stock_order_items (
  id uuid primary key default gen_random_uuid(),
  stock_order_id uuid not null references public.reseller_stock_orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null,
  unit_wholesale_price numeric(12,2) not null check (unit_wholesale_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);
alter table public.reseller_stock_order_items enable row level security;
create policy "Resellers read own stock order items" on public.reseller_stock_order_items
  for select to authenticated using (exists (
    select 1 from public.reseller_stock_orders o
    where o.id = stock_order_id and o.reseller_id = (select auth.uid())
  ));
create policy "Resellers add items to own pending orders" on public.reseller_stock_order_items
  for insert to authenticated with check (exists (
    select 1 from public.reseller_stock_orders o
    where o.id = stock_order_id and o.reseller_id = (select auth.uid()) and o.status = 'pending'
  ));
create policy "Admins manage reseller stock order items" on public.reseller_stock_order_items
  for all to authenticated using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));

create or replace function public.create_reseller_stock_order(p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_reseller_id uuid := auth.uid();
  v_order_id uuid;
  v_line jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_product record;
  v_total numeric(12,2) := 0;
begin
  if v_reseller_id is null then
    raise exception 'Sign in before placing a wholesale stock order.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then
    raise exception 'Choose between 1 and 100 product lines.';
  end if;
  if not exists (select 1 from public.reseller_accounts a where a.user_id = v_reseller_id and a.status = 'approved') then
    raise exception 'Only approved resellers can purchase stock.';
  end if;
  insert into public.reseller_stock_orders (reseller_id, total_amount, status)
  values (v_reseller_id, 0, 'pending') returning id into v_order_id;

  for v_line in select value from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_line->>'product_id')::uuid;
    v_quantity := (v_line->>'quantity')::integer;
    if v_quantity is null or v_quantity < 1 or v_quantity > 500 then
      raise exception 'Each product quantity must be between 1 and 500.';
    end if;
    select id, name, wholesale_price, stock_quantity, status
      into v_product
      from public.products
      where id = v_product_id
      for share;
    if not found or v_product.status <> 'active' or v_product.wholesale_price is null then
      raise exception 'One or more products are not available for wholesale purchase.';
    end if;
    if v_product.stock_quantity is not null and v_product.stock_quantity < v_quantity then
      raise exception 'Requested quantity exceeds available Plug Market stock.';
    end if;
    insert into public.reseller_stock_order_items
      (stock_order_id, product_id, product_name, unit_wholesale_price, quantity, line_total)
    values
      (v_order_id, v_product.id, v_product.name, v_product.wholesale_price,
       v_quantity, v_product.wholesale_price * v_quantity);
    v_total := v_total + v_product.wholesale_price * v_quantity;
  end loop;
  update public.reseller_stock_orders set total_amount = v_total, updated_at = now() where id = v_order_id;
  return v_order_id;
end;
$function$;

revoke all on function public.create_reseller_stock_order(jsonb) from public, anon;
grant execute on function public.create_reseller_stock_order(jsonb) to authenticated;

create or replace function public.apply_reseller_stock_order()
returns trigger language plpgsql security invoker set search_path = ''
as $function$
declare item record;
declare changed_product uuid;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    for item in
      select i.product_id, i.quantity, i.unit_wholesale_price, p.recommended_retail_price
      from public.reseller_stock_order_items i
      join public.products p on p.id = i.product_id
      where i.stock_order_id = new.id
    loop
      changed_product := null;
      update public.products
        set stock_quantity = case when stock_quantity is null then null else stock_quantity - item.quantity end,
            updated_at = now()
        where id = item.product_id and status = 'active'
          and (stock_quantity is null or stock_quantity >= item.quantity)
        returning id into changed_product;
      if changed_product is null then
        raise exception 'Insufficient Plug Market stock for one or more reseller products.';
      end if;
      insert into public.reseller_inventory (reseller_id, product_id, quantity, average_cost, retail_price, updated_at)
      values (new.reseller_id, item.product_id, item.quantity, item.unit_wholesale_price,
              item.recommended_retail_price, now())
      on conflict (reseller_id, product_id) do update
        set quantity = public.reseller_inventory.quantity + excluded.quantity,
            average_cost = case
              when public.reseller_inventory.quantity + excluded.quantity = 0 then excluded.average_cost
              else ((public.reseller_inventory.quantity * public.reseller_inventory.average_cost)
                + (excluded.quantity * excluded.average_cost))
                / (public.reseller_inventory.quantity + excluded.quantity)
            end,
            updated_at = now();
    end loop;
  end if;
  return new;
end;
$function$;
drop trigger if exists reseller_stock_order_approved on public.reseller_stock_orders;
create trigger reseller_stock_order_approved
after update of status on public.reseller_stock_orders
for each row execute function public.apply_reseller_stock_order();

-- Keep the legacy commission ledger limited to explicit referral-code orders.
create or replace function public.record_reseller_commissions()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  if new.reseller_id is null or new.referral_code is null then
    return new;
  end if;
  if new.payment_status = 'verified' and old.payment_status is distinct from 'verified' then
    insert into public.reseller_commissions (reseller_id, order_id, order_item_id, product_id, commission_ngn, status)
    select new.reseller_id, oi.order_id, oi.id, oi.product_id, rp.commission_ngn, 'available'
    from public.order_items oi
    join public.reseller_products rp on rp.product_id = oi.product_id and rp.is_available
    where oi.order_id = new.id
    on conflict (order_item_id) do nothing;
  end if;
  if new.status in ('cancelled','refunded') then
    update public.reseller_commissions set status = 'void', updated_at = now()
    where order_id = new.id and status in ('pending','available');
  end if;
  return new;
end;
$function$;

-- Reseller customer orders consume reseller-owned stock, not Plug Market warehouse stock.
create or replace function public.sync_order_inventory()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  item record;
  changed_id uuid;
begin
  if new.payment_status = 'verified'
     and old.payment_status is distinct from 'verified'
     and (new.inventory_consumed_at is null or new.inventory_released_at is not null) then
    for item in
      select product_id, sub_product_id, quantity from public.order_items where order_id = new.id
    loop
      changed_id := null;
      if new.reseller_id is not null then
        update public.reseller_inventory
        set quantity = quantity - item.quantity, updated_at = now()
        where reseller_id = new.reseller_id and product_id = item.product_id
          and quantity >= item.quantity
        returning id into changed_id;
      elsif item.sub_product_id is not null then
        update public.sub_products
        set stock_quantity = case when stock_quantity is null then null else stock_quantity - item.quantity end,
            available_slots = case when available_slots is null then null else available_slots - item.quantity end,
            updated_at = now()
        where id = item.sub_product_id and status = 'active'
          and (stock_quantity is null or stock_quantity >= item.quantity)
          and (available_slots is null or available_slots >= item.quantity)
        returning id into changed_id;
      else
        update public.products
        set stock_quantity = case when stock_quantity is null then null else stock_quantity - item.quantity end,
            slots_available = case when slots_available is null then null else slots_available - item.quantity end,
            updated_at = now()
        where id = item.product_id and status = 'active'
          and (stock_quantity is null or stock_quantity >= item.quantity)
          and (slots_available is null or slots_available >= item.quantity)
        returning id into changed_id;
      end if;
      if changed_id is null then
        raise exception 'Insufficient reseller stock or available product stock for one or more order items.';
      end if;
    end loop;
    new.inventory_consumed_at := now();
    new.inventory_released_at := null;
  elsif new.inventory_consumed_at is not null and new.inventory_released_at is null
    and (new.payment_status = 'rejected' or new.status in ('cancelled','refunded')) then
    for item in
      select product_id, sub_product_id, quantity from public.order_items where order_id = new.id
    loop
      if new.reseller_id is not null then
        update public.reseller_inventory
        set quantity = quantity + item.quantity, updated_at = now()
        where reseller_id = new.reseller_id and product_id = item.product_id;
      elsif item.sub_product_id is not null then
        update public.sub_products
        set stock_quantity = case when stock_quantity is null then null else stock_quantity + item.quantity end,
            available_slots = case when available_slots is null then null else available_slots + item.quantity end,
            updated_at = now()
        where id = item.sub_product_id;
      else
        update public.products
        set stock_quantity = case when stock_quantity is null then null else stock_quantity + item.quantity end,
            slots_available = case when slots_available is null then null else slots_available + item.quantity end,
            updated_at = now()
        where id = item.product_id;
      end if;
    end loop;
    new.inventory_released_at := now();
  end if;
  return new;
end;
$function$;

create index if not exists reseller_inventory_owner_idx on public.reseller_inventory(reseller_id, updated_at desc);
create index if not exists reseller_stock_orders_owner_idx on public.reseller_stock_orders(reseller_id, created_at desc);

create policy "Resellers update own retail prices" on public.reseller_inventory
  for update to authenticated using (reseller_id = (select auth.uid()))
  with check (reseller_id = (select auth.uid()));

grant select on public.reseller_stores, public.reseller_inventory, public.reseller_stock_orders, public.reseller_stock_order_items to authenticated;
grant select on public.reseller_inventory to anon;
grant update (retail_price) on public.reseller_inventory to authenticated;
grant select on public.reseller_stores to anon;
grant insert, update on public.reseller_stores to authenticated;
grant select on public.reseller_stock_orders to authenticated;
grant update (payment_reference, status) on public.reseller_stock_orders to authenticated;
grant select on public.reseller_stock_order_items to authenticated;
