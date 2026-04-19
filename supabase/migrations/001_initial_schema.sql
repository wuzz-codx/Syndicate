-- ============================================================
-- Syndicate Supply Co. — Initial Schema Migration
-- ============================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================
create type user_role as enum ('admin', 'staff', 'customer');
create type order_status as enum ('pending', 'processing', 'shipped', 'delivered', 'cancelled');
create type product_category as enum ('apparel', 'skateboard', 'accessories');
create type asset_type as enum ('image', '3d-model');
create type preview_type as enum ('outfit', 'skateboard');

-- ============================================================
-- PROFILES
-- ============================================================
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  phone       text,
  role        user_role not null default 'customer',
  avatar_url  text,
  address     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Auto-create profile on signup
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'customer')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- Auto-update updated_at
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on profiles
  for each row execute procedure set_updated_at();

-- ============================================================
-- CATEGORIES
-- ============================================================
create table categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  type        product_category not null,
  description text,
  created_at  timestamptz not null default now()
);

insert into categories (name, slug, type, description) values
  ('T-Shirts',       'tshirts',       'apparel',     'Short-sleeve graphic tees'),
  ('Hoodies',        'hoodies',       'apparel',     'Pullover and zip-up hoodies'),
  ('Pants',          'pants',         'apparel',     'Skate pants and joggers'),
  ('Hats & Caps',    'hats',          'apparel',     'Snapbacks, beanies, and dad hats'),
  ('Decks',          'decks',         'skateboard',  'Skateboard decks'),
  ('Trucks',         'trucks',        'skateboard',  'Skateboard trucks'),
  ('Wheels',         'wheels',        'skateboard',  'Skateboard wheels'),
  ('Complete Skate', 'complete',      'skateboard',  'Pre-assembled complete skateboards'),
  ('Accessories',    'accessories',   'accessories', 'Bearings, grip tape, hardware');

-- ============================================================
-- PRODUCTS
-- ============================================================
create table products (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  slug            text not null unique,
  description     text,
  category_id     uuid not null references categories(id) on delete restrict,
  base_price      numeric(10,2) not null check (base_price >= 0),
  is_active       boolean not null default true,
  has_3d_preview  boolean not null default false,
  preview_type    preview_type,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger products_updated_at
  before update on products
  for each row execute procedure set_updated_at();

create index products_category_idx on products(category_id);
create index products_active_idx   on products(is_active);

-- ============================================================
-- PRODUCT VARIANTS
-- ============================================================
create table product_variants (
  id                   uuid primary key default gen_random_uuid(),
  product_id           uuid not null references products(id) on delete cascade,
  sku                  text not null unique,
  size                 text,
  color                text,
  color_hex            text,
  additional_price     numeric(10,2) not null default 0 check (additional_price >= 0),
  stock_qty            integer not null default 0 check (stock_qty >= 0),
  low_stock_threshold  integer not null default 5,
  created_at           timestamptz not null default now()
);

create index variants_product_idx on product_variants(product_id);

-- ============================================================
-- PRODUCT ASSETS
-- ============================================================
create table product_assets (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products(id) on delete cascade,
  type        asset_type not null default 'image',
  url         text not null,
  alt_text    text,
  layer_slot  text,   -- e.g. 'top', 'bottom', 'shoes', 'deck', 'trucks', 'wheels'
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create index assets_product_idx on product_assets(product_id);

-- ============================================================
-- ORDERS
-- ============================================================
create table orders (
  id                uuid primary key default gen_random_uuid(),
  customer_id       uuid not null references profiles(id) on delete restrict,
  status            order_status not null default 'pending',
  subtotal          numeric(10,2) not null check (subtotal >= 0),
  shipping_fee      numeric(10,2) not null default 0 check (shipping_fee >= 0),
  total             numeric(10,2) not null check (total >= 0),
  payment_ref       text,
  payment_method    text,
  shipping_address  text not null,
  shipping_city     text not null,
  shipping_province text not null,
  shipping_zip      text not null,
  contact_name      text not null,
  contact_phone     text not null,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger orders_updated_at
  before update on orders
  for each row execute procedure set_updated_at();

create index orders_customer_idx on orders(customer_id);
create index orders_status_idx   on orders(status);
create index orders_created_idx  on orders(created_at desc);

-- ============================================================
-- ORDER ITEMS
-- ============================================================
create table order_items (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references orders(id) on delete cascade,
  variant_id     uuid not null references product_variants(id) on delete restrict,
  product_id     uuid not null references products(id) on delete restrict,
  product_name   text not null,
  variant_label  text not null,
  qty            integer not null check (qty > 0),
  unit_price     numeric(10,2) not null check (unit_price >= 0),
  subtotal       numeric(10,2) not null check (subtotal >= 0),
  created_at     timestamptz not null default now()
);

create index order_items_order_idx on order_items(order_id);

-- ============================================================
-- STOCK LOGS
-- ============================================================
create table stock_logs (
  id          uuid primary key default gen_random_uuid(),
  variant_id  uuid not null references product_variants(id) on delete cascade,
  change_qty  integer not null,   -- negative = stock out, positive = stock in
  reason      text not null,
  order_id    uuid references orders(id) on delete set null,
  staff_id    uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index stock_logs_variant_idx on stock_logs(variant_id);
create index stock_logs_created_idx on stock_logs(created_at desc);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

-- Helper: get current user role
create or replace function get_my_role()
returns user_role
language sql
stable
security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- PROFILES
alter table profiles enable row level security;
create policy "profiles_select_own" on profiles for select using (auth.uid() = id);
create policy "profiles_select_admin" on profiles for select using (get_my_role() in ('admin', 'staff'));
create policy "profiles_update_own" on profiles for update using (auth.uid() = id);
create policy "profiles_update_admin" on profiles for update using (get_my_role() = 'admin');

-- CATEGORIES (public read, admin write)
alter table categories enable row level security;
create policy "categories_select_all" on categories for select using (true);
create policy "categories_modify_admin" on categories for all using (get_my_role() = 'admin');

-- PRODUCTS (public read active, admin/staff write)
alter table products enable row level security;
create policy "products_select_active" on products for select using (is_active = true);
create policy "products_select_admin"  on products for select using (get_my_role() in ('admin', 'staff'));
create policy "products_modify_admin"  on products for all using (get_my_role() in ('admin', 'staff'));

-- PRODUCT VARIANTS (public read, admin/staff write)
alter table product_variants enable row level security;
create policy "variants_select_all"   on product_variants for select using (true);
create policy "variants_modify_admin" on product_variants for all using (get_my_role() in ('admin', 'staff'));

-- PRODUCT ASSETS (public read, admin/staff write)
alter table product_assets enable row level security;
create policy "assets_select_all"   on product_assets for select using (true);
create policy "assets_modify_admin" on product_assets for all using (get_my_role() in ('admin', 'staff'));

-- ORDERS (customer sees own, staff/admin sees all)
alter table orders enable row level security;
create policy "orders_select_own"   on orders for select using (auth.uid() = customer_id);
create policy "orders_select_admin" on orders for select using (get_my_role() in ('admin', 'staff'));
create policy "orders_insert_own"   on orders for insert with check (auth.uid() = customer_id);
create policy "orders_update_admin" on orders for update using (get_my_role() in ('admin', 'staff'));

-- ORDER ITEMS (customer sees own via order, staff/admin sees all)
alter table order_items enable row level security;
create policy "order_items_select_own" on order_items for select
  using (
    exists (select 1 from orders where orders.id = order_items.order_id and orders.customer_id = auth.uid())
  );
create policy "order_items_select_admin" on order_items for select using (get_my_role() in ('admin', 'staff'));
create policy "order_items_insert" on order_items for insert with check (
  exists (select 1 from orders where orders.id = order_items.order_id and orders.customer_id = auth.uid())
  or get_my_role() in ('admin', 'staff')
);

-- STOCK LOGS (admin/staff only)
alter table stock_logs enable row level security;
create policy "stock_logs_admin" on stock_logs for all using (get_my_role() in ('admin', 'staff'));
