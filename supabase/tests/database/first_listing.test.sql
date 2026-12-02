begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id,email,raw_user_meta_data,raw_app_meta_data) values
 ('10000000-0000-4000-8003-000000000001','admin@listing.example','{"adult":true}','{"eleva_role":"admin"}'),
 ('10000000-0000-4000-8003-000000000002','verification-last@listing.example','{"adult":true,"role":"creadora"}','{}'),
 ('10000000-0000-4000-8003-000000000003','photo-last@listing.example','{"adult":true,"role":"creadora"}','{}'),
 ('10000000-0000-4000-8003-000000000004','inactive@listing.example','{"adult":true,"role":"creadora"}','{}');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8003-000000000001';
select admin_change('10000000-0000-4000-8003-000000000002','asignar','Plan primero','{"plan":"Básico","payment":"listing-one"}');
select admin_change('10000000-0000-4000-8003-000000000003','asignar','Plan primero','{"plan":"Básico","payment":"listing-two"}');
select admin_change('10000000-0000-4000-8003-000000000003','verificada','Identidad revisada');
reset role;
insert into media(owner_id,kind,path) values
 ('10000000-0000-4000-8003-000000000002','foto','listing/one.jpg'),
 ('10000000-0000-4000-8003-000000000003','historia','listing/story.mp4');
select ok(not listed('10000000-0000-4000-8003-000000000002'),'Foto con plan espera la aprobación de identidad');
select ok(not listed('10000000-0000-4000-8003-000000000003'),'Una historia no sustituye a la foto de galería');
set local role authenticated;
select admin_change('10000000-0000-4000-8003-000000000002','verificada','Revisión posterior al pago');
reset role;
insert into media(owner_id,kind,path) values ('10000000-0000-4000-8003-000000000003','foto','listing/two.jpg');
set local role anon;
set local request.jwt.claim.sub='';
select is((select count(*) from directory_discovery() d where d->>'id' in
 ('10000000-0000-4000-8003-000000000002','10000000-0000-4000-8003-000000000003')
 and d->>'plan'='Básico' and jsonb_array_length(d->'gallery')=1),2::bigint,'Un visitante ve ambos perfiles y sus fotos en el feed');
reset role;
select ok((select first_publication is not null from accounts where id='10000000-0000-4000-8003-000000000003'),'Se conserva la fecha de primera publicación');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8003-000000000003';
select creator_update('pausar');
reset role;
insert into media(owner_id,kind,path) values ('10000000-0000-4000-8003-000000000003','foto','listing/three.jpg');
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8003-000000000001';
select admin_change('10000000-0000-4000-8003-000000000003','renovar','Renovación de prueba','{"plan":"Básico","payment":"listing-renew"}');
select ok(not listed('10000000-0000-4000-8003-000000000003'),'Ni una foto ni una renovación reactivan el perfil pausado');
set local request.jwt.claim.sub='10000000-0000-4000-8003-000000000003';
select creator_update('activar');
select ok(listed('10000000-0000-4000-8003-000000000003'),'La modelo puede volver a activar el anuncio con su plan');
reset role;
update accounts set verification='verificada',plan='Básico',expires_at=now()-interval '1 hour'
 where id='10000000-0000-4000-8003-000000000004';
insert into media(owner_id,kind,path) values ('10000000-0000-4000-8003-000000000004','foto','listing/expired.jpg');
select ok((select not published from accounts where id='10000000-0000-4000-8003-000000000004'),'Un plan vencido impide la primera publicación');
update accounts set status='suspendida',expires_at=now()+interval '1 day' where id='10000000-0000-4000-8003-000000000004';
insert into media(owner_id,kind,path) values ('10000000-0000-4000-8003-000000000004','foto','listing/suspended.jpg');
select ok((select not published from accounts where id='10000000-0000-4000-8003-000000000004'),'Una cuenta suspendida sigue oculta');
select * from finish();
rollback;
