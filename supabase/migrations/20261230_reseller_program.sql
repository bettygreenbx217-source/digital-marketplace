-- PlugMarket reseller programme
-- Adds isolated reseller accounts, fixed per-product commissions and payout requests.
alter table public.growth_applications
  add column if not exists user_id uuid references auth.users(id) on delete set null;

drop policy if exists "Anyone can submit growth applications" on public.growth_applications;
create policy "Anyone can submit growth applications" on public.growth_applications
  for insert to anon, authenticated
  with check (
    application_type = any (array['seller','affiliate','partner','advertiser','logistics','reseller'])
    and status = 'pending'
    and (user_id is null or user_id = (select auth.uid()))
    and char_length(trim(full_name)) between 2 and 100
    and char_length(trim(phone)) between 6 and 30
    and char_length(trim(details)) between 10 and 2000
  );

create table if not exists public.reseller_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  application_id uuid unique references public.growth_applications(id) on delete set null,
  reseller_code text not null unique,
  display_name text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reseller_accounts enable row level security;
create policy "Resellers can read own account" on public.reseller_accounts
  for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.reseller_products (
  product_id uuid primary key references public.products(id) on delete cascade,
  commission_ngn numeric(12,2) not null check (commission_ngn >= 0),
  is_available boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.reseller_products enable row level security;
create policy "Approved resellers can view available resale products" on public.reseller_products
  for select to authenticated
  using (is_available and exists (
    select 1 from public.reseller_accounts ra
    where ra.user_id = (select auth.uid()) and ra.status = 'approved'
  ));

alter table public.orders
  add column if not exists reseller_id uuid references public.reseller_accounts(user_id) on delete set null,
  add column if not exists referral_code text;

create index if not exists orders_reseller_id_created_at_idx
  on public.orders (reseller_id, created_at desc);

create table if not exists public.reseller_commissions (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.reseller_accounts(user_id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  product_id uuid references public.products(id) on delete set null,
  commission_ngn numeric(12,2) not null check (commission_ngn >= 0),
  status text not null default 'pending' check (status in ('pending','available','paid','void')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_item_id)
);
alter table public.reseller_commissions enable row level security;
create policy "Resellers can read own commissions" on public.reseller_commissions
  for select to authenticated using ((select auth.uid()) = reseller_id);

create table if not exists public.reseller_payout_requests (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.reseller_accounts(user_id) on delete restrict,
  amount_ngn numeric(12,2) not null check (amount_ngn > 0),
  bank_name text not null,
  account_name text not null,
  account_number text not null,
  status text not null default 'pending' check (status in ('pending','approved','paid','rejected')),
  commission_ids uuid[] not null default '{}'::uuid[],
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reseller_payout_requests enable row level security;
create policy "Resellers can read own payout requests" on public.reseller_payout_requests
  for select to authenticated using ((select auth.uid()) = reseller_id);
create policy "Approved resellers can request payouts" on public.reseller_payout_requests
  for insert to authenticated
  with check (
    (select auth.uid()) = reseller_id
    and exists (select 1 from public.reseller_accounts ra where ra.user_id = reseller_id and ra.status = 'approved')
  );

create or replace function public.create_reseller_account_on_approval()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.application_type = 'reseller' and new.status = 'approved' and new.user_id is not null then
    insert into public.reseller_accounts (user_id, application_id, reseller_code, display_name, status, approved_at)
    values (
      new.user_id,
      new.id,
      'PLUG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
      coalesce(nullif(trim(new.business_name), ''), trim(new.full_name)),
      'approved',
      now()
    )
    on conflict (user_id) do update
      set application_id = excluded.application_id,
          display_name = excluded.display_name,
          status = 'approved',
          approved_at = coalesce(public.reseller_accounts.approved_at, now()),
          updated_at = now();
  elsif new.application_type = 'reseller' and new.status = 'rejected' and new.user_id is not null then
    update public.reseller_accounts
      set status = 'rejected', updated_at = now()
      where user_id = new.user_id and status <> 'approved';
  end if;
  return new;
end;
$$;

drop trigger if exists growth_application_reseller_approval on public.growth_applications;
create trigger growth_application_reseller_approval
after insert or update of status on public.growth_applications
for each row execute function public.create_reseller_account_on_approval();

create or replace function public.attach_reseller_to_order()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare matched_user uuid;
begin
  if new.referral_code is not null and length(trim(new.referral_code)) > 0 then
    select user_id into matched_user
      from public.reseller_accounts
      where reseller_code = upper(trim(new.referral_code)) and status = 'approved'
      limit 1;
    if matched_user is not null and new.user_id is not null and matched_user = new.user_id then
      matched_user := null;
    end if;
    new.reseller_id := matched_user;
  end if;
  return new;
end;
$$;
drop trigger if exists orders_attach_reseller on public.orders;
create trigger orders_attach_reseller
before insert on public.orders
for each row execute function public.attach_reseller_to_order();

create or replace function public.record_reseller_commissions()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.reseller_id is null then return new; end if;

  -- A verified payment is the commission-earning event for this marketplace.
  -- Orders are marked "paid" by the existing admin receipt-verification flow.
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
$$;
drop trigger if exists orders_record_reseller_commissions on public.orders;
create trigger orders_record_reseller_commissions
after update of payment_status, status on public.orders
for each row execute function public.record_reseller_commissions();

create index if not exists reseller_commissions_owner_status_idx
  on public.reseller_commissions (reseller_id, status, created_at desc);
create index if not exists reseller_payout_requests_owner_created_idx
  on public.reseller_payout_requests (reseller_id, created_at desc);

grant select on public.reseller_accounts, public.reseller_products, public.reseller_commissions, public.reseller_payout_requests to authenticated;
grant insert on public.reseller_payout_requests to authenticated;

-- Admins manage reseller programme configuration and payout decisions.
create policy "Admins manage reseller accounts" on public.reseller_accounts
  for all to authenticated
  using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));
create policy "Admins manage reseller products" on public.reseller_products
  for all to authenticated
  using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));
create policy "Admins manage reseller commissions" on public.reseller_commissions
  for all to authenticated
  using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));
create policy "Admins manage reseller payout requests" on public.reseller_payout_requests
  for all to authenticated
  using ((select private.is_plugmarket_admin()))
  with check ((select private.is_plugmarket_admin()));
create policy "Applicants can read own reseller application" on public.growth_applications
  for select to authenticated
  using (application_type = 'reseller' and user_id = (select auth.uid()));

create or replace function public.validate_reseller_payout_request()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare available_total numeric(12,2);
declare selected_ids uuid[];
begin
  if auth.uid() is distinct from new.reseller_id then
    raise exception 'You can only request a payout from your own reseller account.';
  end if;

  -- Serialize requests for one reseller, then reserve the exact commission rows.
  perform 1 from public.reseller_accounts
    where user_id = new.reseller_id and status = 'approved'
    for update;
  if not found then
    raise exception 'Only approved resellers can request a payout.';
  end if;

  select coalesce(array_agg(c.id order by c.created_at, c.id), '{}'::uuid[]),
         coalesce(sum(c.commission_ngn), 0)
    into selected_ids, available_total
    from public.reseller_commissions c
   where c.reseller_id = new.reseller_id
     and c.status = 'available'
     and not exists (
       select 1 from public.reseller_payout_requests p
        where p.reseller_id = new.reseller_id
          and p.status in ('pending','approved')
          and c.id = any(p.commission_ids)
     );

  if available_total <= 0 or new.amount_ngn <> available_total then
    raise exception 'Payout amount must equal your unreserved available commission balance.';
  end if;

  new.commission_ids := selected_ids;
  return new;
end;
$$;
drop trigger if exists validate_reseller_payout_request_before_insert on public.reseller_payout_requests;
create trigger validate_reseller_payout_request_before_insert
before insert on public.reseller_payout_requests
for each row execute function public.validate_reseller_payout_request();

create or replace function public.settle_reseller_commissions_on_payout()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    update public.reseller_commissions
      set status = 'paid', updated_at = now()
      where reseller_id = new.reseller_id
        and id = any(new.commission_ids)
        and status = 'available';
  end if;
  return new;
end;
$$;
drop trigger if exists settle_reseller_commissions_after_payout on public.reseller_payout_requests;
create trigger settle_reseller_commissions_after_payout
after update of status on public.reseller_payout_requests
for each row execute function public.settle_reseller_commissions_on_payout();
