create function public.admin_bulk_edit_products(p_ids uuid[],p_field text,p_value text)
returns table(product_id uuid, product_slug text)
language plpgsql security definer set search_path = '' as $$
declare
  new_price integer;
  selected_count integer;
begin
  if not public.is_admin() then raise exception using errcode = '42501', message = 'Acesso negado'; end if;
  if p_ids is null or cardinality(p_ids) not between 1 and 24 or array_position(p_ids,null) is not null then
    raise exception using errcode = '22023', message = 'Seleção inválida';
  end if;
  perform 1 from public.products p where p.id = any(p_ids) order by p.id for update;
  get diagnostics selected_count = row_count;
  if selected_count <> cardinality(p_ids) then raise exception using errcode = 'P0041', message = 'Produtos alterados'; end if;

  case p_field
    when 'price' then
      if p_value is null or not pg_input_is_valid(p_value,'integer') or p_value::integer <= 0 then
        raise exception using errcode = '22023', message = 'Preço inválido';
      end if;
      new_price := p_value::integer;
      if exists (select 1 from public.products p where p.id = any(p_ids) and p.promo_price_cents >= new_price) then
        raise exception using errcode = 'P0042', message = 'O preço base deve superar o preço promocional';
      end if;
      return query update public.products p set price_cents = new_price,
        compare_at_cents = case when p.compare_at_cents > new_price then p.compare_at_cents end
        where p.id = any(p_ids) returning p.id,p.slug;
    when 'status' then
      if p_value is null or p_value not in ('active','draft','archived') then
        raise exception using errcode = '22023', message = 'Situação inválida';
      end if;
      return query update public.products p set status = p_value, active = p_value = 'active'
        where p.id = any(p_ids) returning p.id,p.slug;
    when 'category' then
      if not exists(select 1 from public.categories c where c.slug = p_value) then
        raise exception using errcode = '22023', message = 'Categoria inválida';
      end if;
      return query update public.products p set category_slug = p_value
        where p.id = any(p_ids) returning p.id,p.slug;
    else raise exception using errcode = '22023', message = 'Alteração inválida';
  end case;
end;
$$;
revoke execute on function public.admin_bulk_edit_products(uuid[],text,text) from public, anon, authenticated;
grant execute on function public.admin_bulk_edit_products(uuid[],text,text) to authenticated;
