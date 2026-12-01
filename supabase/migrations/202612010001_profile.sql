begin;
alter table public.accounts add column website text not null default '' check(website='' or (length(website)<=2048 and website ~* '^https?://[^[:space:]/]+')),
 add column banner_photo uuid references public.media(id) on delete set null;
create table public.follows (
 follower uuid not null default auth.uid() references public.accounts on delete cascade,
 model uuid not null references public.accounts on delete cascade,
 primary key(follower,model),check(follower<>model)
);
create index follows_by_model on public.follows(model);
alter table public.follows enable row level security;
revoke all on public.follows from public,anon,authenticated;
grant select,delete,insert(model) on public.follows to authenticated;
create policy follow_read on public.follows for select to authenticated using(follower=auth.uid() and public.is_active());
create policy follow_add on public.follows for insert to authenticated with check(follower=auth.uid() and public.is_active() and public.listed(model));
create policy follow_remove on public.follows for delete to authenticated using(follower=auth.uid() and public.is_active());

create function public.profile_summary(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('website',a.website,'banner_photo',a.banner_photo,'joined',a.created_at,
 'visits',(select count(*) from public.activity e where e.owner_id=a.id and e.kind='visit'),
 'followers',(select count(*) from public.follows f join public.accounts u on u.id=f.follower where f.model=a.id and u.status='activa'),
 'following',(select count(*) from public.follows f where f.follower=a.id and public.listed(f.model)),
 'is_following',exists(select from public.follows f where f.follower=auth.uid() and f.model=a.id))
 from public.accounts a where a.id=target and public.listed(a.id)
$$;
create function public.profile_following(target uuid) returns table(id uuid,name text) language sql stable security definer set search_path='' as $$
 select a.id,a.name from public.follows f join public.accounts a on a.id=f.model where f.follower=target and public.listed(target) and public.listed(a.id) order by a.name,a.id
$$;
create function public.edit_profile_details(payload jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.creator_update('perfil',payload);
 update public.accounts set website=trim(coalesce(payload->>'website','')) where id=auth.uid();
end $$;
create function public.set_profile_banner(photo uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_creator() then raise exception 'Cuenta de creadora requerida';end if;
 if not exists(select from public.media where id=photo and owner_id=auth.uid() and kind='foto') then raise exception 'Selecciona una foto de tu galería';end if;
 update public.accounts set banner_photo=photo where id=auth.uid();
end $$;
alter table public.reports add column description text not null default '' check(char_length(description)<=200);
grant insert(description) on public.reports to authenticated;
create policy report_category on public.reports as restrictive for insert to authenticated with check(reason in ('Contenido Sexual Infantil','Contenido dañino','Autolesión o daño físico inminente','Infracción de derechos de autor o marcas comerciales','Publicación de información privada','Contenido sospechoso, estafa o spam','Información engañosa','Contenido ilegal según la legislación local'));
revoke all on function public.profile_summary(uuid),public.profile_following(uuid),public.edit_profile_details(jsonb),public.set_profile_banner(uuid) from public;
grant execute on function public.profile_summary(uuid),public.profile_following(uuid) to authenticated,anon;
grant execute on function public.edit_profile_details(jsonb),public.set_profile_banner(uuid) to authenticated;
commit;
