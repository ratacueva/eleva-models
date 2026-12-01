begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values
 ('10000000-0000-4000-8002-000000000001','ops-client@example.org','{"adult":true}','{}'),
 ('10000000-0000-4000-8002-000000000002','ops-model@example.org','{"adult":true,"role":"creadora"}','{}'),
 ('10000000-0000-4000-8002-000000000003','ops-admin@example.org','{"adult":true}','{"eleva_role":"admin"}'),
 ('10000000-0000-4000-8002-000000000004','ops-admin2@example.org','{"adult":true}','{"eleva_role":"admin"}');
insert into reports(id,reporter,target,reason) values('10000000-0000-4000-8002-000000000005','10000000-0000-4000-8002-000000000001','10000000-0000-4000-8002-000000000002','Contenido dañino');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8002-000000000002';
select request_membership('Básico');
select is(jsonb_array_length(creator_analytics('7')->'days'),7,'Gráfico semanal');
select throws_ok($$select reserve_admin_seat(1::smallint,'any@example.org')$$,'42501',null,'Usuarios no pueden reservar acceso');
set local request.jwt.claim.sub='10000000-0000-4000-8002-000000000003';
select admin_change('10000000-0000-4000-8002-000000000002','asignar','Pago revisado','{"plan":"Básico","payment":"Ref-123"}');
select throws_ok($$select admin_change('10000000-0000-4000-8002-000000000002','renovar','Pago revisado','{"plan":"Básico","payment":"REF-123"}')$$,'P0001','Este pago ya se registró','Evita pagos duplicados');
select handle_report('10000000-0000-4000-8002-000000000005','tomar');
set local request.jwt.claim.sub='10000000-0000-4000-8002-000000000004';
select throws_ok($$select handle_report('10000000-0000-4000-8002-000000000005','tomar')$$,'P0001','Caso ya atendido o asignado a otra persona','Respeta asignación');
set local request.jwt.claim.sub='10000000-0000-4000-8002-000000000003';
select handle_report('10000000-0000-4000-8002-000000000005','suspender','Revisión del contenido',null,7);
set local request.jwt.claim.sub='10000000-0000-4000-8002-000000000002';
select open_appeal('Solicito revisión');
set local request.jwt.claim.sub='10000000-0000-4000-8002-000000000003';
select throws_ok($$select review_appeal((select id from appeals limit 1),true,'Revisado')$$,'P0001','La revisión corresponde al otro administrador','Separación de revisión');
set local request.jwt.claim.sub='10000000-0000-4000-8002-000000000004';
select review_appeal((select id from appeals limit 1),true,'Se acepta la revisión');
select is((select status from accounts where email='ops-model@example.org'),'activa','Apelación aceptada reactiva la cuenta');
select * from finish();
rollback;
