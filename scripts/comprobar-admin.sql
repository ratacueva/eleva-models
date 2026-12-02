-- Validar la migración instalada y pedir a PostgREST que publique sus funciones.
do $$
begin
 if to_regprocedure('public.claim_admin_seat()') is null then
  raise exception 'Falta la función de administración en esta base. Revisa la migración 202612010004_operations.sql.';
 end if;
 if not has_function_privilege('authenticated','public.claim_admin_seat()','execute') then
  raise exception 'Falta el permiso de ejecución de claim_admin_seat para usuarios autenticados.';
 end if;
end $$;
notify pgrst, 'reload schema';
