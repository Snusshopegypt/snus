-- Run this ONLY if you already ran setup.sql before payments were added.
-- Supabase > SQL Editor > New query > paste > Run
alter table public.orders add column if not exists ref text;
alter table public.orders add column if not exists delivery_fee int not null default 0;
alter table public.orders add column if not exists total int;
alter table public.orders add column if not exists payment_method text not null default 'cod'
  check (payment_method in ('cod','instapay','card'));
alter table public.orders add column if not exists payment_status text not null default 'pending'
  check (payment_status in ('pending','paid','refunded'));

drop policy if exists "anyone places an order" on public.orders;
create policy "anyone places an order" on public.orders
  for insert with check (subtotal >= 0 and jsonb_array_length(items) between 1 and 50
                     and payment_status = 'pending' and payment_method in ('cod','instapay'));
