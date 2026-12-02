begin;
alter table public.accounts add column suspended_until timestamptz,add column sanction_id uuid,add column sanction_reason text,add column sanction_admin uuid references public.accounts,add column requested_plan text check(requested_plan in ('Básico','Estándar','Premium'));
update public.accounts set sanction_id=gen_random_uuid(),sanction_reason=last_reason where status<>'activa';
alter table public.reports add column assigned_to uuid references public.accounts,add column outcome text,add column resolved_at timestamptz;
create table public.appeals(id uuid primary key default gen_random_uuid(),target uuid not null references public.accounts,sanction uuid not null unique,message text not null,decision text,response text,created_at timestamptz not null default now());
alter table public.appeals enable row level security;
revoke all on public.appeals from public,anon,authenticated;
grant select on public.appeals to authenticated;
create policy appeals_read on public.appeals for select to authenticated using(target=auth.uid() or public.is_admin());
create unique index unique_payment_reference on public.moderation_log ((details->>'payment')) where details?'payment';
create function public.request_membership(chosen text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_creator() or chosen not in ('Básico','Estándar','Premium') then raise exception 'Elige un plan desde una cuenta de creadora activa';end if;
 update public.accounts set requested_plan=chosen where id=auth.uid();
end $$;
alter function public.admin_change(uuid,text,text,jsonb) rename to admin_change_core;
revoke all on function public.admin_change_core(uuid,text,text,jsonb) from public,anon,authenticated;
create function public.admin_change(target uuid,task text,reason text,payload jsonb default '{}') returns void language plpgsql security definer set search_path='' as $$
declare old public.accounts; fresh public.accounts; audit bigint; prior text;
begin
 if not public.is_admin() then raise exception 'Acceso administrativo requerido';end if;
 select * into strict old from public.accounts where id=target for update;
 if old.role='admin' and task in ('bloqueada','suspendida') then raise exception 'Elige una cuenta de cliente o modelo';end if;
 if task='suspendida' and coalesce((payload->>'days')::integer,0) not between 1 and 365 then raise exception 'Elige una duración entre uno y 365 días';end if;
 if task='resolver reporte' then raise exception 'Resuelve el caso desde la bandeja';end if;
 if task in ('asignar','renovar') and payload?'payment' then
  if length(trim(payload->>'payment')) not between 3 and 120 then raise exception 'Introduce la referencia del pago';end if;
  payload:=jsonb_set(payload,'{payment}',to_jsonb(lower(trim(payload->>'payment'))));
  if exists(select from public.moderation_log l where l.details->>'payment'=payload->>'payment') then raise exception 'Este pago ya se registró';end if;
 end if;
 if task='editar texto' then prior:=to_jsonb(old)->>(payload->>'field');end if;
 if task='asignar' and old.expires_at>now() then task:='renovar';end if;
 perform public.admin_change_core(target,task,reason,payload);
 if task in ('asignar','renovar') then update public.accounts set requested_plan=null where id=target;end if;
 if task in ('activa','suspendida','bloqueada') then
 update public.accounts set suspended_until=case when task='suspendida' then now()+make_interval(days=>(payload->>'days')::int) end,
 sanction_id=case when task<>'activa' then gen_random_uuid() end,sanction_reason=case when task<>'activa' then reason end,sanction_admin=case when task<>'activa' then auth.uid() end where id=target;
 end if;
 select * into fresh from public.accounts where id=target;
 select max(id) into audit from public.moderation_log l where l.target=old.id and l.admin_id=auth.uid();
 update public.moderation_log set details=details||jsonb_build_object('antes',jsonb_build_object('estado',old.status,'plan',old.plan,'vence',old.expires_at,'identidad',old.verification,'texto',prior,'extras',old.extras),'después',jsonb_build_object('estado',fresh.status,'plan',fresh.plan,'vence',fresh.expires_at,'identidad',fresh.verification,'extras',fresh.extras)) where id=audit;
end $$;
create function public.release_suspensions() returns void language sql security definer set search_path='' as $$
 update public.accounts set status='activa',suspended_until=null,sanction_id=null,sanction_reason=null,sanction_admin=null where status='suspendida' and suspended_until<=now()
$$;
revoke all on function public.release_suspensions() from public,anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('eleva-fin-suspensiones','* * * * *','select public.release_suspensions()');
create function public.open_appeal(message text) returns void language plpgsql security definer set search_path='' as $$
begin
 if length(trim(coalesce(message,''))) not between 3 and 1000 then raise exception 'Explica el motivo de la revisión';end if;
 insert into public.appeals(target,sanction,message) select id,sanction_id,trim(message) from public.accounts where id=auth.uid() and status<>'activa' and sanction_id is not null;
 if not found then raise exception 'No hay sanción vigente';end if;
end $$;
create function public.review_appeal(ticket uuid,accept boolean,note text) returns void language plpgsql security definer set search_path='' as $$
declare a public.appeals; u public.accounts;
begin
 if not public.is_admin() or length(trim(coalesce(note,''))) not between 3 and 1000 then raise exception 'Se requiere revisión motivada';end if;
 select * into strict a from public.appeals where id=ticket and decision is null for update;
 select * into strict u from public.accounts where id=a.target for update;
 if u.sanction_id=a.sanction and u.sanction_admin=auth.uid() and exists(select from public.accounts where role='admin' and status='activa' and id<>auth.uid()) then raise exception 'La revisión corresponde al otro administrador';end if;
 if accept and u.sanction_id=a.sanction then perform public.admin_change(a.target,'activa',note);end if;
 update public.appeals set decision=case when accept then 'aceptada' else 'rechazada' end,response=note where id=ticket;
 insert into public.moderation_log(admin_id,target,action,reason,details) values(auth.uid(),a.target,'revisar apelación',note,jsonb_build_object('aceptada',accept,'apelación',ticket));
end $$;
create function public.handle_report(ticket uuid,action text,note text default '',media_id uuid default null,days integer default null) returns void language plpgsql security definer set search_path='' as $$
declare r public.reports; path_removed text;
begin
 if not public.is_admin() then raise exception 'Acceso administrativo requerido';end if;
 select * into strict r from public.reports where id=ticket for update;
 if r.status='resuelto' or (r.assigned_to is not null and r.assigned_to<>auth.uid()) then raise exception 'Caso ya atendido o asignado a otra persona';end if;
 if action='tomar' then
 update public.reports set assigned_to=auth.uid(),status='en revisión' where id=ticket;
 else
 if r.assigned_to is distinct from auth.uid() or length(trim(coalesce(note,''))) not between 3 and 1000 then raise exception 'Toma el caso e indica el motivo';end if;
 case action
 when 'descartar' then null;
 when 'advertir' then update public.accounts set last_reason=note where id=r.target;
 when 'retirar' then perform public.admin_change(r.target,'retirar medio',note,jsonb_build_object('id',media_id));
 when 'suspender','bloquear' then perform public.admin_change(r.target,case when action='suspender' then 'suspendida' else 'bloqueada' end,note,jsonb_build_object('days',days));
 else raise exception 'Resolución inválida';end case;
 update public.reports set status='resuelto',outcome=action,resolved_at=now() where id=ticket;
 end if;
 insert into public.moderation_log(admin_id,target,action,reason,details) values(auth.uid(),r.target,'denuncia · '||action,coalesce(nullif(note,''),'Asignación'),jsonb_build_object('caso',ticket,'antes',r.status,'después',case when action='tomar' then 'en revisión' else 'resuelto' end));
end $$;
alter table public.profile_sessions add column started_at timestamptz;
alter table public.profile_sessions alter column started_at set default now();
create index profile_sessions_by_date on public.profile_sessions(owner_id,started_at);
create table public.daily_photo_opens(photo uuid references public.media on delete cascade,day date,opens bigint not null,primary key(photo,day));
alter table public.daily_photo_opens enable row level security;
revoke all on public.daily_photo_opens from public,anon,authenticated;
create function public.count_daily_open() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.daily_photo_opens values(new.id,(now() at time zone 'America/Lima')::date,new.opens-old.opens) on conflict(photo,day) do update set opens=public.daily_photo_opens.opens+excluded.opens;
 return new;
end $$;
create trigger daily_opens after update of opens on public.media for each row when(new.opens>old.opens) execute function public.count_daily_open();
create function public.creator_analytics(period text) returns jsonb language sql stable security definer set search_path='' as $$
 with today as (select (now() at time zone 'America/Lima')::date d),bounds as (select d,case period when 'mes' then date_trunc('month',d)::date when '30' then d-29 else d-6 end first from today),
 series as (select first+i as day from bounds,generate_series(0,d-first) i),
 counts as(select (s.started_at at time zone 'America/Lima')::date as day,count(*) visits,count(*) filter(where contacted) contacts from public.profile_sessions s,bounds where owner_id=auth.uid() and started_at>=((first-(d-first+1))::timestamp at time zone 'America/Lima') group by 1),
 photos as(select m.id,coalesce((select sum(o.opens) from public.daily_photo_opens o where o.photo=m.id and o.day>=b.first),0) opens,
 (select count(*) from public.photo_reactions r where r.photo=m.id and r.kind='like' and r.created_at>=(b.first::timestamp at time zone 'America/Lima')) likes,
 (select count(*) from public.photo_reactions r where r.photo=m.id and r.kind='save' and r.created_at>=(b.first::timestamp at time zone 'America/Lima')) saves from public.media m,bounds b where m.owner_id=auth.uid() and m.kind='foto')
 select jsonb_build_object('days',(select jsonb_agg(jsonb_build_object('day',s.day,'visits',coalesce(c.visits,0),'contacts',coalesce(c.contacts,0)) order by s.day) from series s left join counts c using(day)),
 'previous',(select coalesce(sum(visits),0) from counts,bounds where day<first),
 'photos',coalesce((select jsonb_agg(to_jsonb(p)) from photos p),'[]'::jsonb)) where public.is_creator()
$$;
revoke all on function public.admin_change(uuid,text,text,jsonb) from public,anon;
grant execute on function public.admin_change(uuid,text,text,jsonb) to authenticated;
revoke all on function public.request_membership(text) from public,anon;
grant execute on function public.request_membership(text) to authenticated;
revoke all on function public.open_appeal(text) from public,anon;
grant execute on function public.open_appeal(text) to authenticated;
revoke all on function public.review_appeal(uuid,boolean,text) from public,anon;
grant execute on function public.review_appeal(uuid,boolean,text) to authenticated;
revoke all on function public.handle_report(uuid,text,text,uuid,integer) from public,anon;
grant execute on function public.handle_report(uuid,text,text,uuid,integer) to authenticated;
revoke all on function public.creator_analytics(text) from public,anon;
grant execute on function public.creator_analytics(text) to authenticated;
create table public.admin_seats(slot smallint primary key check(slot in (1,2)),email text not null unique,account uuid unique references auth.users on delete set null);
alter table public.admin_seats enable row level security;
revoke all on public.admin_seats from public,anon,authenticated;
create function public.bind_admin_seat(uid uuid) returns void language plpgsql security definer set search_path='' as $$
declare seat public.admin_seats;
begin
 select s.* into seat from public.admin_seats s join auth.users u on lower(u.email)=s.email where u.id=uid and u.email_confirmed_at is not null and s.account is null for update of s;
 if found then
 update public.accounts set role='admin' where id=uid;
 if found then update public.admin_seats set account=uid where slot=seat.slot;end if;
 end if;
end $$;
revoke all on function public.bind_admin_seat(uuid) from public,anon,authenticated;
create function public.claim_admin_seat() returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) item where item->>'method' in ('otp','magiclink') and to_timestamp((item->>'timestamp')::bigint)>now()-interval '1 hour') then perform public.bind_admin_seat(auth.uid());end if;
end $$;
revoke all on function public.claim_admin_seat() from public,anon;
grant execute on function public.claim_admin_seat() to authenticated;
create function public.reserve_admin_seat(seat_number smallint,address text) returns text language plpgsql security definer set search_path='' as $$
declare mail text:=lower(trim(address)); uid uuid;
begin
 if seat_number not in (1,2) or mail !~ '^[^ @]+@[^ @]+[.][^ @]+$' then raise exception 'Revisa el correo y el puesto';end if;
 insert into public.admin_seats(slot,email) values(seat_number,mail) on conflict(slot) do nothing;
 if not exists(select from public.admin_seats where slot=seat_number and email=mail) then raise exception 'Puesto ya reservado';end if;
 return case when exists(select from public.admin_seats where slot=seat_number and account is not null) then 'Activo' else 'Pendiente de registro y confirmación de correo' end;
end $$;
revoke all on function public.reserve_admin_seat(smallint,text) from public,anon,authenticated;
grant execute on function public.reserve_admin_seat(smallint,text) to service_role;
commit;
