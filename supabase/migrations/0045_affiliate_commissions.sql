alter table public.products add column affiliate_commission_bps integer check (affiliate_commission_bps between 1 and 10000);
alter table public.order_items add column affiliate_commission_bps integer check (affiliate_commission_bps between 1 and 10000);

create function public.snapshot_affiliate_commission() returns trigger
language plpgsql set search_path = '' as $$
begin
  select p.affiliate_commission_bps into new.affiliate_commission_bps
  from public.products p join public.orders o on o.id = new.order_id
  where p.id = new.product_id and o.affiliate_user_id is not null;
  return new;
end;
$$;
create trigger order_items_affiliate_commission before insert on public.order_items
for each row execute function public.snapshot_affiliate_commission();

create table public.affiliate_commissions (
  id bigint generated always as identity primary key,
  affiliate_user_id uuid references public.affiliates(user_id) on delete set null,
  affiliate_code text not null,
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id bigint not null unique references public.order_items(id) on delete cascade,
  product_title text not null,
  sale_at timestamptz not null,
  base_cents integer not null check (base_cents >= 0),
  rate_bps integer not null check (rate_bps between 1 and 10000),
  commission_cents integer not null check (commission_cents > 0),
  voided_at timestamptz
);
create index affiliate_commissions_user_idx on public.affiliate_commissions(affiliate_user_id,id desc);
create index affiliate_commissions_order_idx on public.affiliate_commissions(order_id);
create index affiliate_commissions_report_idx on public.affiliate_commissions(sale_at,id) where voided_at is null;
alter table public.affiliate_commissions enable row level security;
revoke all on public.affiliate_commissions from public, anon, authenticated;
grant select on public.affiliate_commissions to service_role;

create function public.record_affiliate_commission() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'refunded' then
    update public.affiliate_commissions set voided_at = now() where order_id = new.id and voided_at is null;
  elsif new.status = 'paid' and new.affiliate_user_id is not null and new.subtotal_cents > 0 then
    insert into public.affiliate_commissions(affiliate_user_id,affiliate_code,order_id,order_item_id,product_title,
      sale_at,base_cents,rate_bps,commission_cents)
    select a.user_id,a.code,new.id,credited.id,credited.title,new.paid_at,credited.base,credited.affiliate_commission_bps,credited.amount
    from public.affiliates a
    cross join lateral (
      select i.*, round(i.base::numeric * i.affiliate_commission_bps / 10000)::int as amount
      from (
        select lines.*,
          floor(lines.running * (new.subtotal_cents - new.discount_cents) / new.subtotal_cents)::int
          - floor((lines.running - lines.gross) * (new.subtotal_cents - new.discount_cents) / new.subtotal_cents)::int as base
        from (
          select x.id,x.title,x.affiliate_commission_bps,x.quantity::numeric * x.unit_price_cents as gross,
            sum(x.quantity::numeric * x.unit_price_cents) over (order by x.id) as running
          from public.order_items x where x.order_id = new.id
        ) lines
      ) i where i.affiliate_commission_bps is not null
    ) credited
    where a.user_id = new.affiliate_user_id and credited.amount > 0
    on conflict (order_item_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger orders_affiliate_commission after update of status on public.orders
for each row when (new.status is distinct from old.status) execute function public.record_affiliate_commission();

create function public.affiliate_commission_report(p_from timestamptz,p_before timestamptz,p_after bigint,p_through bigint)
returns table(id bigint, code text, email text, product text, sale_at timestamptz, base_cents integer, rate_bps integer, commission_cents integer)
language sql stable security definer set search_path = '' as $$
  select c.id,c.affiliate_code,u.email::text,c.product_title,c.sale_at,c.base_cents,c.rate_bps,c.commission_cents
  from public.affiliate_commissions c
  left join auth.users u on u.id = c.affiliate_user_id
  where c.id > p_after and c.id <= p_through and c.voided_at is null
    and c.sale_at >= p_from and c.sale_at < p_before
  order by c.id limit 500
$$;
revoke execute on function public.snapshot_affiliate_commission(),public.record_affiliate_commission(),
  public.affiliate_commission_report(timestamptz,timestamptz,bigint,bigint) from public, anon, authenticated;
grant execute on function public.affiliate_commission_report(timestamptz,timestamptz,bigint,bigint) to service_role;
