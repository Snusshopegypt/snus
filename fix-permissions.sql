-- Run ONCE in Supabase > SQL Editor if the shop shows no products
-- ("permission denied for table products"). Safe to run again.
-- It lets the website reach the tables. The security rules in setup.sql
-- still decide what each visitor may do (customers can't edit products or read orders).
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant insert on public.orders to anon, authenticated;
grant select, update on public.orders to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
