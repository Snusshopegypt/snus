-- Run ONCE in Supabase > SQL Editor. Safe to run again.
-- Adds the "Under construction" switch you control from admin.html.
-- While it's on: the shop shows a construction page, products are hidden
-- from visitors and no orders can be placed. You (admin) still see everything.

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),     -- only one row
  under_construction boolean not null default false
);
insert into public.settings (id) values (1) on conflict do nothing;

alter table public.settings enable row level security;
drop policy if exists "anyone reads settings" on public.settings;
create policy "anyone reads settings" on public.settings for select using (true);
drop policy if exists "admin changes settings" on public.settings;
create policy "admin changes settings" on public.settings
  for update using (public.is_admin()) with check (public.is_admin());
grant select on public.settings to anon, authenticated;
grant update on public.settings to authenticated;

create or replace function public.store_open() returns boolean
language sql stable security definer set search_path = public as $$
  select not coalesce((select under_construction from public.settings where id = 1), false);
$$;
grant execute on function public.store_open() to anon, authenticated;

-- Products: visitors only see them while the store is open
drop policy if exists "shop reads active products" on public.products;
create policy "shop reads active products" on public.products
  for select using ((active and public.store_open()) or public.is_admin());

-- Orders: can only be placed while the store is open
drop policy if exists "anyone places an order" on public.orders;
create policy "anyone places an order" on public.orders
  for insert with check (public.store_open()
                     and subtotal >= 0 and jsonb_array_length(items) between 1 and 50
                     and payment_status = 'pending' and payment_method in ('cod','instapay'));
