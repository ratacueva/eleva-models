begin;
create extension if not exists pgtap with schema extensions;
set search_path=public,extensions;
select no_plan();
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values
 ('11000000-0000-4000-8000-000000000001','follower@notice.example','{"adult":true}','{}'),
 ('11000000-0000-4000-8000-000000000002','other@notice.example','{"adult":true}','{}'),
 ('11000000-0000-4000-8000-000000000003','model@notice.example','{"adult":true,"role":"creadora"}','{}');
update accounts set plan='Básico',expires_at=now()+interval '1 day',verification='verificada' where id='11000000-0000-4000-8000-000000000003';
insert into media(owner_id,kind,path) values ('11000000-0000-4000-8000-000000000003','foto','notice/first.jpg');
insert into follows(follower,model) values ('11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000003');
insert into media(owner_id,kind,path,ends_at) values
 ('11000000-0000-4000-8000-000000000003','foto','notice/new.jpg',null),
 ('11000000-0000-4000-8000-000000000003','historia','notice/story.mp4',now()+interval '1 hour'),
 ('11000000-0000-4000-8000-000000000003','historia','notice/old.mp4',now()-interval '1 hour');
select ok(exists(select from pg_publication_tables where pubname='supabase_realtime' and tablename='follow_notices'),'Realtime publica la tabla');
set local role authenticated;
set local request.jwt.claim.sub='11000000-0000-4000-8000-000000000002';
select is((select count(*) from follow_notices),0::bigint,'Otra cuenta no recibe ni lee avisos ajenos');
set local request.jwt.claim.sub='11000000-0000-4000-8000-000000000001';
select is((select count(*) from follow_notices where read_at is null),2::bigint,'Solo nuevas fotos e historias vigentes de la modelo seguida');
select read_follow_notices(array(select id from follow_notices where kind='foto'));
select is((select count(*) from follow_notices where read_at is not null),1::bigint,'Puede marcar su aviso como leído');
reset role;
insert into account_blocks(owner_id,target) values ('11000000-0000-4000-8000-000000000003','11000000-0000-4000-8000-000000000001');
insert into media(owner_id,kind,path) values ('11000000-0000-4000-8000-000000000003','foto','notice/blocked.jpg');
select is((select count(*) from follow_notices),2::bigint,'Un bloqueo impide nuevos avisos');
set local role authenticated;
select is((select count(*) from follow_notices),0::bigint,'El bloqueo oculta los avisos anteriores');
reset role;
delete from account_blocks;
update accounts set published=false where id='11000000-0000-4000-8000-000000000003';
insert into media(owner_id,kind,path) values ('11000000-0000-4000-8000-000000000003','foto','notice/paused.jpg');
select is((select count(*) from follow_notices),2::bigint,'Un perfil pausado no genera avisos');
set local role authenticated;
select is((select count(*) from follow_notices),0::bigint,'El perfil pausado queda oculto en el buzón');
delete from follows where model='11000000-0000-4000-8000-000000000003';
reset role;
select is((select count(*) from follow_notices),0::bigint,'Dejar de seguir retira también los avisos');
select * from finish();
rollback;
