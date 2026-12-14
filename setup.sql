-- =============================================================
-- Snus Egypt — database setup
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste all > Run
-- Before running: change the email on the line marked  <<< YOUR EMAIL
-- =============================================================

-- 1) Products (pouches, bundles, accessories all live here)
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  category    text not null default 'pouch' check (category in ('pouch','bundle','accessory')),
  brand       text not null default '',
  name        text not null,
  flavour     text default '',
  strength    text default '',          -- e.g. "12 mg / pouch"
  level       int  default 0 check (level between 0 and 5),  -- strength dots, 0 = hide
  format      text default '',          -- e.g. "Slim"
  pouches     int,                       -- pouches per tin (empty for accessories)
  price       int  not null,             -- EGP
  old_price   int,                       -- set to show a crossed-out price (offer)
  badge       text default '',           -- e.g. "Best seller", "-20%", "New"
  description text default '',
  image_url   text default '',
  in_stock    boolean not null default true,
  active      boolean not null default true,   -- false = hidden from the shop
  sort        int not null default 100,        -- lower number shows first
  created_at  timestamptz not null default now()
);

-- 2) Orders
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  customer_name text not null,
  phone         text not null,
  area          text not null,
  address       text not null,
  notes         text default '',
  items         jsonb not null,
  subtotal      int not null,
  ref            text,
  delivery_fee   int not null default 0,
  total          int,
  payment_method text not null default 'cod' check (payment_method in ('cod','instapay','card')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','refunded')),
  status        text not null default 'new' check (status in ('new','confirmed','delivered','cancelled'))
);

-- 3) Admins (only emails in this table can edit the store)
create table if not exists public.admins (email text primary key);
insert into public.admins (email) values ('aymanmohamed932@icloud.com')   -- <<< YOUR EMAIL
on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where email = auth.jwt() ->> 'email');
$$;

-- 4) Security rules (Row Level Security)
alter table public.products enable row level security;
alter table public.orders   enable row level security;
alter table public.admins   enable row level security;

drop policy if exists "shop reads active products" on public.products;
create policy "shop reads active products" on public.products
  for select using (active or public.is_admin());

drop policy if exists "admin manages products" on public.products;
create policy "admin manages products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "anyone places an order" on public.orders;
create policy "anyone places an order" on public.orders
  for insert with check (subtotal >= 0 and jsonb_array_length(items) between 1 and 50
                     and payment_status = 'pending' and payment_method in ('cod','instapay'));

drop policy if exists "admin reads and updates orders" on public.orders;
create policy "admin reads and updates orders" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());

-- 4b) Let the website talk to the tables (newer Supabase projects need this).
--     The security rules above still decide what each visitor may do.
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant insert on public.orders to anon, authenticated;
grant select, update on public.orders to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- 5) Photo storage
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "admin uploads photos" on storage.objects;
create policy "admin uploads photos" on storage.objects
  for all to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- 6) Starter products (edit later in admin.html)
insert into public.products (category, brand, name, flavour, strength, level, format, pouches, price, old_price, badge, description, image_url, sort, active) values
('pouch','SWAG','XS Minto','Mint','',5,'Slim',20,550,null,'',
 'Tobacco-free, all-white slim pouches with a clean mint taste and a hint of sweetness. Soft plant-fibre pouches, drip-free.',
 'images/swag-xs-minto.webp',10,true),
('pouch','CAMO','Wild Mint','Mint','12 mg / pouch',3,'Slim',20,500,null,'',
 'Fresh wild-mint flavour, 12 mg per pouch. Tobacco-free and discreet.',
 'images/camo-wild-mint.webp',20,true),
('pouch','VELO','Freezing Peppermint','Peppermint','',4,'Slim',20,550,null,'Best seller',
 'Icy peppermint from VELO. Tobacco-free, all-white pouches.',
 'images/velo-freezing-peppermint.webp',30,true),
('pouch','KLINT','Avalanche Mint','Mint & Menthol','17.5 mg / pouch',5,'Slim',20,600,null,'',
 'One of the strongest in the KLINT range. Icy menthol and peppermint, made in Sweden. For experienced users only.',
 '',40,false),
('pouch','KLINT','Alaskan Mint','Mint','',4,'Slim',20,550,null,'',
 'Crisp, cold peppermint from Sweden in a slim, all-white pouch.',
 '',50,false),
('bundle','','Mint Trio','Mixed','',0,'',null,1450,1600,'Save 150 EGP',
 'One tin each: SWAG XS Minto, CAMO Wild Mint and VELO Freezing Peppermint. Find your favourite.',
 '',5,true);
