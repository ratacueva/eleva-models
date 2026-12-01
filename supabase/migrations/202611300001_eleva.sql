begin;
create table public.accounts (
 id uuid primary key references auth.users on delete cascade, email text not null, role text not null check(role in ('cliente','creadora','admin')),
 adult_at timestamptz not null default now(), created_at timestamptz not null default now(),
 status text not null default 'activa' check(status in ('activa','suspendida','bloqueada')),
 name text not null check(length(name) between 1 and 100), city text not null default '', specialty text not null default '', bio text not null default '', contact text not null default '',
 verification text not null default 'pendiente', plan text check(plan in ('Básico','Estándar','Premium')), starts_at timestamptz, expires_at timestamptz,
 extras text[] not null default '{}', published boolean not null default false, bumped_at timestamptz, last_reason text not null default ''
);
create table public.media(id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.accounts on delete cascade, kind text not null check(kind in ('foto','historia')), path text unique not null, created_at timestamptz not null default now(), ends_at timestamptz);
create table public.activity(id bigint generated always as identity primary key, owner_id uuid not null references public.accounts on delete cascade, kind text not null, at timestamptz not null default now());
create index activity_by_creator on public.activity(owner_id,kind,at);
create index media_by_creator on public.media(owner_id,kind);
create table public.favorites(user_id uuid not null default auth.uid() references public.accounts on delete cascade, target uuid not null references public.accounts on delete cascade, primary key(user_id,target), check(user_id<>target));
create table public.reports(id uuid primary key default gen_random_uuid(), reporter uuid not null default auth.uid() references public.accounts, target uuid not null references public.accounts, reason text not null check(length(trim(reason)) between 3 and 1000), status text not null default 'abierto', created_at timestamptz not null default now());
create table public.moderation_log(id bigint generated always as identity primary key, admin_id uuid not null references public.accounts, target uuid references public.accounts, action text not null, reason text not null, details jsonb not null default '{}', created_at timestamptz not null default now());
create function public.on_signup() returns trigger language plpgsql security definer set search_path='' as $$
declare m jsonb:=new.raw_user_meta_data; r text;
begin
 if (m->>'adult') is distinct from 'true' then raise exception 'Debes confirmar tu mayoría de edad'; end if;
 r:=case when new.raw_app_meta_data->>'eleva_role'='admin' then 'admin' when m->>'role'='creadora' then 'creadora' else 'cliente' end;
 insert into public.accounts(id,email,name,role) values(new.id,new.email,left(coalesce(nullif(trim(m->>'name'),''),'Cuenta'),100),r);
 return new;
end $$;
create trigger eleva_signup after insert on auth.users for each row execute function public.on_signup();
create function public.sync_email() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.accounts set email=new.email where id=new.id;
 return new;
end;
$$;
create trigger eleva_email after update of email on auth.users for each row when(old.email is distinct from new.email) execute function public.sync_email();
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.accounts where id=auth.uid() and role='admin' and status='activa')$$;
create function public.is_active() returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.accounts where id=auth.uid() and status='activa')$$;
create function public.is_creator() returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.accounts where id=auth.uid() and status='activa' and role='creadora')$$;
create function public.listed(target uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.accounts a where a.id=target and a.role='creadora' and a.status='activa' and a.published and a.verification='verificada' and a.expires_at>now() and exists(select from public.media m where m.owner_id=a.id and m.kind='foto'))$$;
alter table public.accounts enable row level security;
alter table public.media enable row level security;
alter table public.activity enable row level security;
alter table public.favorites enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_log enable row level security;
revoke all on public.accounts,public.media,public.activity,public.favorites,public.reports,public.moderation_log from public,anon,authenticated;
grant select on public.accounts,public.media,public.reports,public.moderation_log,public.favorites to authenticated;
grant insert(user_id,target),delete on public.favorites to authenticated;
grant insert(reporter,target,reason) on public.reports to authenticated;
create policy accounts_read on public.accounts for select to authenticated using(id=auth.uid() or public.is_admin());
create policy media_manage_read on public.media for select to authenticated using((owner_id=auth.uid() and public.is_active()) or public.is_admin());
create policy favorites_read on public.favorites for select to authenticated using(user_id=auth.uid() and public.is_active());
create policy favorites_add on public.favorites for insert to authenticated with check(user_id=auth.uid() and public.is_active() and public.listed(target));
create policy favorites_remove on public.favorites for delete to authenticated using(user_id=auth.uid() and public.is_active());
create policy reports_add on public.reports for insert to authenticated with check(reporter=auth.uid() and public.is_active() and public.listed(target));
create policy reports_read on public.reports for select to authenticated using(public.is_admin() or (reporter=auth.uid() and public.is_active()));
create policy log_read on public.moderation_log for select to authenticated using(public.is_admin());
create function public.directory() returns table(id uuid,name text,city text,specialty text,bio text,contact text,extras text[],gallery jsonb,stories jsonb) language sql stable security definer set search_path='' as $$
select a.id,a.name,a.city,a.specialty,a.bio,a.contact,a.extras,
(select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path) order by m.created_at) from public.media m where m.owner_id=a.id and m.kind='foto'),
coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path,'ends_at',m.ends_at) order by m.created_at) from public.media m where m.owner_id=a.id and m.kind='historia' and m.ends_at>now()),'[]'::jsonb)
from public.accounts a where public.listed(a.id) order by ('Destacada'=any(a.extras)) desc,a.bumped_at desc nulls last,a.name $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('portafolios','portafolios',false,25165824,array['image/jpeg','image/webp','image/png','video/mp4','video/webm']);
create function public.can_read_file(object_path text) returns boolean language sql stable security definer set search_path='' as $$select exists(select from public.media m where m.path=object_path and public.listed(m.owner_id) and (m.kind='foto' or m.ends_at>now()))$$;
create policy media_files_read on storage.objects for select to anon,authenticated using(bucket_id='portafolios' and (public.can_read_file(name) or public.is_admin() or (public.is_creator() and (storage.foldername(name))[1]=auth.uid()::text)));
create policy media_files_add on storage.objects for insert to authenticated with check(bucket_id='portafolios' and public.is_creator() and (storage.foldername(name))[1]=auth.uid()::text);
create function public.file_unused(object_path text) returns boolean language sql stable security definer set search_path='' as $$select not exists(select from public.media where path=object_path)$$;
create policy media_files_delete on storage.objects for delete to authenticated using(bucket_id='portafolios' and public.file_unused(name) and (public.is_admin() or (public.is_creator() and (storage.foldername(name))[1]=auth.uid()::text)));
create function public.creator_update(task text, payload jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$
declare a public.accounts; cap int; hours int; n int; k text; object_path text; replace_id uuid; today timestamptz:=date_trunc('day',now() at time zone 'America/Lima') at time zone 'America/Lima';
begin
 select * into a from public.accounts where id=auth.uid() for update;
 if a.role is distinct from 'creadora' or a.status<>'activa' then raise exception 'Se requiere una cuenta de creadora activa';end if;
 cap:=case a.plan when 'Premium' then 15 when 'Estándar' then 12 else 8 end;
 case task
 when 'perfil' then
 if length(trim(coalesce(payload->>'name',''))) not between 1 and 100 or coalesce(payload->>'contact','') !~ '^([a-zA-Z0-9_]{5,32})?$' then raise exception 'Revisa tu nombre y usuario de Telegram';end if;
 update public.accounts set name=trim(payload->>'name'),city=left(trim(payload->>'city'),90),specialty=left(trim(payload->>'specialty'),90),bio=left(trim(payload->>'bio'),900),contact=coalesce(payload->>'contact','') where id=a.id;
 when 'verificar' then if a.verification='verificada' then raise exception 'Tu identidad ya fue verificada';end if;update public.accounts set verification='en revisión' where id=a.id;
 when 'pausar' then update public.accounts set published=false where id=a.id;
 when 'activar','subir' then
 if a.expires_at is null or a.expires_at<=now() or a.verification<>'verificada' or not exists(select from public.media where owner_id=a.id and kind='foto') then raise exception 'Falta plan vigente, verificación o foto';end if;
 select count(*) into n from public.activity where owner_id=a.id and kind='subida' and at>=today;
 if n>=(case a.plan when 'Premium' then 24 when 'Estándar' then 12 else 6 end) then raise exception 'Límite de subidas alcanzado';end if;
 insert into public.activity(owner_id,kind) values(a.id,'subida');update public.accounts set published=true,bumped_at=now() where id=a.id;
 when 'media' then
 k:=payload->>'kind';object_path:=payload->>'path'; replace_id:=nullif(payload->>'replace','')::uuid;
 if split_part(object_path,'/',1)<>a.id::text or not exists(select from storage.objects where bucket_id='portafolios' and name=object_path and (case when k='foto' then metadata->>'mimetype' like 'image/%' else metadata->>'mimetype' like 'video/%' end)) then raise exception 'Archivo inválido';end if;
 if k='foto' then
 if replace_id is not null then delete from public.media where owner_id=a.id and id=replace_id and kind='foto'; if not found then raise exception 'Foto inexistente';end if;end if;
 if (select count(*) from public.media where owner_id=a.id and kind='foto')>=cap then raise exception 'Galería completa';end if;
 elsif k='historia' then
 if a.expires_at is null or a.expires_at<=now() or a.verification<>'verificada' or coalesce((payload->>'seconds')::numeric,0) not between 15 and 30 then raise exception 'Se requiere plan vigente, verificación y video de 15 a 30 segundos';end if;
 if (select count(*) from public.activity where owner_id=a.id and kind='historia' and at>=today)>=4 then raise exception 'Máximo cuatro historias al día';end if;
 hours:=case a.plan when 'Premium' then 9 when 'Estándar' then 7 else 3 end;insert into public.activity(owner_id,kind) values(a.id,'historia');
 else raise exception 'Tipo inválido';end if;
 insert into public.media(owner_id,kind,path,ends_at) values(a.id,k,object_path,case when k='historia' then now()+make_interval(hours=>hours) end);
 when 'retirar' then delete from public.media where owner_id=a.id and id=(payload->>'id')::uuid;
 else raise exception 'Acción desconocida';end case;
end $$;
create function public.track_profile(target uuid,kind text) returns void language plpgsql security definer set search_path='' as $$begin
 if kind not in ('visit','contact') or not public.listed(target) then return;end if;
 insert into public.activity(owner_id,kind) values(target,kind);end $$;
create function public.my_stats() returns jsonb language sql stable security definer set search_path='' as $$select jsonb_build_object('visits',count(*) filter(where kind='visit'),'contacts',count(*) filter(where kind='contact')) from public.activity where owner_id=auth.uid() and public.is_creator()$$;
create function public.admin_change(target uuid,task text,reason text,payload jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$
declare a public.accounts; p text:=payload->>'plan'; e text[]; cap int; v text; f text; media_path text; log_details jsonb:=payload;
begin
 if not public.is_admin() then raise exception 'Acceso administrativo requerido';end if;
 if length(trim(coalesce(reason,''))) not between 3 and 1000 then raise exception 'Indica el motivo de la acción';end if;
 select * into strict a from public.accounts where id=target for update;
 if task in ('asignar','renovar','quitar','verificada','rechazada','retirar medio') and a.role<>'creadora' then raise exception 'Selecciona una creadora';end if;
 case task
 when 'asignar','renovar' then
 if p is null or p not in ('Básico','Estándar','Premium') then raise exception 'Plan inválido';end if;
 select coalesce(array_agg(value),'{}') into e from jsonb_array_elements_text(coalesce(payload->'extras','[]')) as value;
 if not e <@ array['Fotos HD','Destacada','Historia TOP'] then raise exception 'Extra inválido';end if;
 cap:=case p when 'Premium' then 15 when 'Estándar' then 12 else 8 end;
 if (select count(*) from public.media where owner_id=target and kind='foto')>cap then raise exception 'Reduce la galería antes de cambiar de plan';end if;
 update public.accounts set plan=p,extras=e,starts_at=case when task='renovar' and expires_at>now() then starts_at else now() end,expires_at=(case when task='renovar' then greatest(expires_at,now()) else now() end)+interval '7 days',
 published=verification='verificada' and status='activa' and exists(select from public.media where owner_id=target and kind='foto'),bumped_at=now() where id=target;
 when 'quitar' then update public.accounts set plan=null,starts_at=null,expires_at=null,extras='{}',published=false where id=target;
 when 'verificada','rechazada' then update public.accounts set verification=task,published=case when task='rechazada' then false else published end where id=target;
 when 'activa','suspendida','bloqueada' then
 if target=auth.uid() then raise exception 'No puedes cambiar tu propio acceso';end if;
 update public.accounts set status=task,published=case when task='activa' then published else false end where id=target;
 when 'editar texto' then
 f:=payload->>'field';v:=trim(coalesce(payload->>'value',''));
 if f is null or f not in ('name','city','bio','specialty','contact') then raise exception 'Campo inválido';end if;
 if f='name' and v='' then v:='Perfil moderado';end if;
 if length(v)>(case when f='bio' then 900 else 100 end) or (f='contact' and v !~ '^([a-zA-Z0-9_]{5,32})?$') then raise exception 'Texto inválido';end if;
 execute format('update public.accounts set %I=$1 where id=$2',f) using v,target;
 when 'retirar medio' then delete from public.media where owner_id=target and id=(payload->>'id')::uuid returning path into media_path;if not found then raise exception 'Archivo inexistente';end if;log_details:=payload||jsonb_build_object('path',media_path);
 when 'resolver reporte' then update public.reports set status='resuelto' where id=(payload->>'id')::uuid and reports.target=a.id and status='abierto';if not found then raise exception 'Reporte ya procesado';end if;
 else raise exception 'Acción desconocida';end case;
 update public.accounts set last_reason=reason where id=a.id;
 insert into public.moderation_log(admin_id,target,action,reason,details) values(auth.uid(),a.id,task,reason,log_details);
end $$;
revoke execute on all functions in schema public from public,anon,authenticated;
grant execute on function public.is_admin(),public.is_active(),public.is_creator(),public.can_read_file(text),public.directory(),public.track_profile(uuid,text) to anon,authenticated;
grant execute on function public.listed(uuid),public.file_unused(text),public.creator_update(text,jsonb),public.my_stats(),public.admin_change(uuid,text,text,jsonb) to authenticated;
alter publication supabase_realtime add table public.accounts, public.reports, public.moderation_log;
commit;

