begin;

alter table public.accounts
  add column district text not null default '' check (length(district)<=90),
  add column origin_country text not null default '' check (length(origin_country)<=80),
  add column profile_gender text not null default '' check (profile_gender in ('','mujer','hombre','otros')),
  add column profile_services text[] not null default '{}' check
    (profile_services <@ array['videollamadas','pack_album','presencial']::text[]
     and cardinality(profile_services)<=3 and array_position(profile_services,null) is null);

create or replace function public.edit_profile_details(payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  selection text[];
begin
  perform public.creator_update('perfil',payload);
  if payload ? 'profile_services' then
    if jsonb_typeof(payload->'profile_services') is distinct from 'array' then
      raise exception 'Selecciona los servicios de la lista';
    end if;
    select coalesce(array_agg(distinct value),'{}') into selection
      from jsonb_array_elements_text(payload->'profile_services');
    if not selection <@ array['videollamadas','pack_album','presencial']::text[] or array_position(selection,null) is not null then
      raise exception 'Selecciona los servicios de la lista';
    end if;
  end if;
  update public.accounts set
    website=case when payload ? 'website' then trim(coalesce(payload->>'website','')) else website end,
    district=trim(coalesce(payload->>'district',district)),
    origin_country=trim(coalesce(payload->>'origin_country',origin_country)),
    profile_gender=coalesce(payload->>'profile_gender',profile_gender),
    profile_services=coalesce(selection,profile_services)
  where id=auth.uid();
end;
$$;

-- Separate authenticated sessions keep one device signing out from hiding the other.
create table public.model_presence (
  owner_id uuid not null references public.accounts(id) on delete cascade,
  session_id uuid not null,
  touched_at timestamptz not null default now(),
  primary key(owner_id,session_id)
);
alter table public.model_presence enable row level security;
revoke all on public.model_presence from public,anon,authenticated;

create function public.set_model_presence(connected boolean) returns void
language plpgsql security definer set search_path='' as $$
declare
  owner uuid:=auth.uid();
  session_key uuid:=coalesce(nullif(auth.jwt()->>'session_id','')::uuid,owner);
begin
  if owner is null then raise exception 'Inicia sesión'; end if;
  if connected then
    if not public.is_creator() then raise exception 'Cuenta de modelo activa requerida'; end if;
    insert into public.model_presence(owner_id,session_id) values(owner,session_key)
    on conflict(owner_id,session_id) do update set touched_at=excluded.touched_at;
  else
    delete from public.model_presence where owner_id=owner and session_id=session_key;
  end if;
end;
$$;
revoke all on function public.set_model_presence(boolean) from public,anon,authenticated;
grant execute on function public.set_model_presence(boolean) to authenticated;

create function public.model_has_session(target uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.model_presence where owner_id=target and touched_at>now()-interval '90 seconds')
$$;
revoke all on function public.model_has_session(uuid) from public,anon,authenticated;

create function public.visible_model_presence(targets uuid[]) returns table(model_id uuid, online boolean)
language sql stable security definer set search_path='' as $$
  select a.id,public.model_has_session(a.id) from public.accounts a
  where a.id=any(targets[1:100]) and public.listed(a.id) and public.can_interact(a.id)
$$;
revoke all on function public.visible_model_presence(uuid[]) from public,anon,authenticated;
grant execute on function public.visible_model_presence(uuid[]) to anon,authenticated;
select cron.schedule('eleva-limpiar-presencia','16 * * * *',
  $$delete from public.model_presence where touched_at < now()-interval '1 day'$$);

create or replace function public.directory_discovery() returns setof jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(d)||jsonb_build_object('directory_cover',a.directory_cover,'pinned_photo',a.pinned_photo,
 'district',a.district,'origin_country',a.origin_country,'profile_gender',a.profile_gender,
 'profile_services',a.profile_services,'online',public.model_has_session(a.id),
 'first_publication',a.first_publication,'following',exists(select from public.follows f where f.follower=auth.uid() and f.model=a.id),
 'gallery',(select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path,'created_at',m.created_at) order by (m.id=a.pinned_photo) desc nulls last,m.created_at) from public.media m where m.owner_id=a.id and m.kind='foto'),
 'slots',coalesce((select jsonb_agg(jsonb_build_object('day',s.day,'period',s.period,'urgent',s.urgent) order by s.day,s.period) from public.open_slots s where s.owner_id=a.id and s.day>=(now() at time zone 'America/Lima')::date),'[]'::jsonb))
 from public.directory_social() d join public.accounts a on a.id=d.id where public.can_interact(a.id)
 order by ('Destacada'=any(a.extras)) desc,a.bumped_at desc nulls last,a.name
$$;

commit;
