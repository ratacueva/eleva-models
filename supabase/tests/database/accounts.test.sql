begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select plan(16);
insert into auth.users (id,email,raw_user_meta_data,raw_app_meta_data) values
 ('10000000-0000-4000-8000-000000000001','test-client@eleva.example','{"adult":true,"role":"admin","name":"Cliente"}','{}'),
 ('10000000-0000-4000-8000-000000000002','test-creator@eleva.example','{"adult":true,"role":"creadora","name":"Creadora"}','{}'),
 ('10000000-0000-4000-8000-000000000003','test-admin@eleva.example','{"adult":true,"name":"Admin"}','{"eleva_role":"admin"}');
select is((select role from accounts where email='test-client@eleva.example'),'cliente','Los metadatos públicos no elevan el rol');
select is((select role from accounts where email='test-admin@eleva.example'),'admin','El seed de confianza crea un administrador');
insert into media(owner_id,kind,path) values ('10000000-0000-4000-8000-000000000002','foto','prueba/portada.jpg');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
select is((select count(*) from accounts),1::bigint,'Cliente solo ve su fila privada');
select throws_ok($$select public.admin_change('10000000-0000-4000-8000-000000000002','verificada','Prueba')$$,'P0001','Acceso administrativo requerido','Cliente no verifica perfiles');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
select public.admin_change('10000000-0000-4000-8000-000000000002','verificada','Identidad revisada');
select public.admin_change('10000000-0000-4000-8000-000000000002','asignar','Plan coordinado','{"plan":"Estándar","extras":["Destacada"]}');
select ok(public.listed('10000000-0000-4000-8000-000000000002'),'Plan y verificación activan la ficha con foto');
select public.admin_change('10000000-0000-4000-8000-000000000002','renovar','Renovación anticipada','{"plan":"Estándar"}');
select is((select expires_at-starts_at from accounts where role='creadora' and id='10000000-0000-4000-8000-000000000002'),interval '14 days','La renovación suma siete días');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
insert into follows(model) values('10000000-0000-4000-8000-000000000002');
select is((public.profile_summary('10000000-0000-4000-8000-000000000002')->>'followers')::integer,1,'Seguimiento contado');
delete from follows where model='10000000-0000-4000-8000-000000000002';
select is((public.profile_summary('10000000-0000-4000-8000-000000000002')->>'followers')::integer,0,'Dejar de seguir actualiza el total');
select lives_ok($$insert into reports(target,reason,description) values('10000000-0000-4000-8000-000000000002','Contenido dañino',repeat('x',200))$$,'Acepta 200 caracteres');
select throws_ok($$insert into reports(target,reason,description) values('10000000-0000-4000-8000-000000000002','Contenido dañino',repeat('x',201))$$,'23514',null,'Rechaza 201 caracteres');
insert into favorites(target) values('10000000-0000-4000-8000-000000000002');
select is((select count(*) from favorites),1::bigint,'Favorito persistido');
insert into reports(target,reason) values('10000000-0000-4000-8000-000000000002','Información engañosa');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
select is((select count(*) from favorites),0::bigint,'Favoritos privados');
select is((select count(*) from reports),0::bigint,'Reportes privados');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
select public.admin_change('10000000-0000-4000-8000-000000000002','quitar','Fin de prueba');
select ok(not public.listed('10000000-0000-4000-8000-000000000002'),'Quitar plan pausa el anuncio');
select is((select count(*) from moderation_log where target='10000000-0000-4000-8000-000000000002'),4::bigint,'Cada decisión tiene una entrada de auditoría');
reset role;
update accounts set plan='Premium',published=true,expires_at=now()-interval '1 minute' where id='10000000-0000-4000-8000-000000000002';
select ok(not public.listed('10000000-0000-4000-8000-000000000002'),'Un anuncio vencido sale del directorio');
select * from finish();
rollback;


