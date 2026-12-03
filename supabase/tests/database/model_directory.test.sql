begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values
 ('17000000-0000-4000-8000-000000000001','model@directory.example','{"adult":true,"role":"creadora"}','{}'),
 ('17000000-0000-4000-8000-000000000002','reader@directory.example','{"adult":true}','{}'),
 ('17000000-0000-4000-8000-000000000003','hidden@directory.example','{"adult":true,"role":"creadora"}','{}');
update accounts set verification='verificada',plan='Básico',expires_at=now()+interval '1 day'
 where id='17000000-0000-4000-8000-000000000001';
insert into media(owner_id,kind,path) values('17000000-0000-4000-8000-000000000001','foto','directory/one.jpg');

set local role authenticated;
set local request.jwt.claim.sub='17000000-0000-4000-8000-000000000001';
set local request.jwt.claims='{"sub":"17000000-0000-4000-8000-000000000001","session_id":"17000000-0000-4000-8000-000000000011"}';
select is((select d->>'profile_gender' from directory_discovery() d where d->>'id'='17000000-0000-4000-8000-000000000001'),'','Una cuenta anterior conserva su perfil sin género asignado');
select edit_profile_details('{"name":"Luz","city":"Lima","specialty":"","bio":"","district":"Miraflores","origin_country":"Colombia","profile_gender":"mujer","profile_services":["videollamadas","presencial","pack_album"]}');
select edit_profile_details('{"name":"Luz","city":"Lima","bio":"","specialty":""}');
select ok(exists(select from directory_discovery() d where d->>'district'='Miraflores' and d->>'city'='Lima' and d->>'origin_country'='Colombia' and d->>'profile_gender'='mujer' and d->'profile_services' @> '["videollamadas","pack_album","presencial"]'::jsonb),'La edición anterior preserva los datos públicos y los tres servicios');
select throws_ok($$select edit_profile_details('{"name":"Luz","city":"Lima","specialty":"","bio":"","profile_services":["otro"]}')$$,'P0001',null,'Solo acepta servicios admitidos');
select throws_ok($$select edit_profile_details('{"name":"Luz","city":"Lima","specialty":"","bio":"","profile_gender":"x"}')$$,'23514',null,'Valida género en la base');
select edit_profile_details('{"name":"Luz","city":"Lima","specialty":"","bio":"","profile_gender":"otros","profile_services":[]}');
select is((select profile_services from accounts where id=auth.uid()),'{}'::text[],'Se pueden desmarcar todos los servicios');
select set_model_presence(true);
set local request.jwt.claims='{"sub":"17000000-0000-4000-8000-000000000001","session_id":"17000000-0000-4000-8000-000000000012"}';
select set_model_presence(true);
select set_model_presence(false);
select ok((select online from visible_model_presence(array[auth.uid()])),'Cerrar una sesión conserva la otra sesión activa');

reset role;
set local role anon;
set local request.jwt.claim.sub='';
set local request.jwt.claims='{}';
select ok((select online from visible_model_presence(array['17000000-0000-4000-8000-000000000001']::uuid[])),'Visitante puede ver conexión del perfil publicado');
select is((select count(*) from visible_model_presence(array['17000000-0000-4000-8000-000000000003']::uuid[])),0::bigint,'Un perfil privado no revela su presencia');
select throws_ok($$select * from public.model_presence$$,'42501',null,'La tabla de sesiones es privada');
select throws_ok($$select public.set_model_presence(true)$$,'42501',null,'Visitante no puede registrar presencia');

reset role;
update model_presence set touched_at=now()-interval '2 minutes';
set local role authenticated;
set local request.jwt.claim.sub='17000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"17000000-0000-4000-8000-000000000002"}';
select is((select online from visible_model_presence(array['17000000-0000-4000-8000-000000000001']::uuid[])),false,'La presencia caduca al cerrar el navegador');
select throws_ok($$select set_model_presence(true)$$,'P0001',null,'El cliente no anuncia presencia de modelo');
select throws_ok($$select edit_profile_details('{"name":"Cliente"}')$$,'P0001',null,'Solo modelos pueden editar estos datos');
insert into account_blocks(target) values('17000000-0000-4000-8000-000000000001');
select is((select count(*) from visible_model_presence(array['17000000-0000-4000-8000-000000000001']::uuid[])),0::bigint,'El bloqueo también oculta el estado de conexión');
select * from finish();
rollback;
