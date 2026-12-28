create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id),
  seller_id uuid references auth.users(id) on delete set null,
  title text not null,
  description text not null default '',
  price_ngn integer not null check (price_ngn >= 0),
  status text not null default 'draft' check (status in ('draft','active','paused','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references auth.users(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null default 1 check (quantity > 0),
  unit_price_ngn integer not null check (unit_price_ngn >= 0),
  status text not null default 'pending' check (status in ('pending','paid','processing','completed','cancelled','refunded')),
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

create policy "Categories readable by everyone" on public.categories
  for select to anon, authenticated using (true);

create policy "Active products publicly readable" on public.products
  for select to anon, authenticated
  using (status = 'active' or (select auth.uid()) = seller_id);

create policy "Sellers create own products" on public.products
  for insert to authenticated with check ((select auth.uid()) = seller_id);

create policy "Sellers update own products" on public.products
  for update to authenticated
  using ((select auth.uid()) = seller_id)
  with check ((select auth.uid()) = seller_id);

create policy "Buyers read own orders" on public.orders
  for select to authenticated using ((select auth.uid()) = buyer_id);

create policy "Buyers create own pending orders" on public.orders
  for insert to authenticated
  with check ((select auth.uid()) = buyer_id and status = 'pending');

insert into public.categories (name, slug) values
  ('Email services','email-services'),
  ('Business leads','business-leads'),
  ('Gift cards','gift-cards')
on conflict (slug) do nothing;

-- Never let the browser set an order to paid. Confirm payments only in a
-- trusted server-side webhook after verifying the payment provider response.
-- Never expose a Supabase service-role or secret key in frontend code.
