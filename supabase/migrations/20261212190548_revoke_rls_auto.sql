-- rls_auto_enable() (event trigger `ensure_rls`) se creó fuera de las
-- migraciones. Nadie necesita llamarla por la API; el trigger sigue disparándose.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable()
      from public, anon, authenticated;
  end if;
end;
$$;
