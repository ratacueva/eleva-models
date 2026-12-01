begin;
alter table public.accounts
 add column directory_cover uuid references public.media on delete set null,
 add column pinned_photo uuid references public.media on delete set null,
 add column first_publication timestamptz;
update public.accounts set first_publication=coalesce(starts_at,created_at) where published;
create function public.mark_first_publication() returns trigger language plpgsql set search_path='' as $$
begin
 if new.published and new.first_publication is null then new.first_publication:=now(); end if;
 return new;
end $$;
create trigger eleva_first_publication before update of published on public.accounts for each row execute function public.mark_first_publication();

create table public.open_slots(
 owner_id uuid references public.accounts on delete cascade default auth.uid(), day date not null,
 period text check(period in ('Día completo','Mañana','Tarde','Noche')), urgent boolean not null default false,
 primary key(owner_id,day,period)
);
create table public.account_blocks(
 owner_id uuid references public.accounts on delete cascade default auth.uid(), target uuid references public.accounts on delete cascade,
 primary key(owner_id,target), check(owner_id<>target)
);
create table public.photo_drafts(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.accounts on delete cascade default auth.uid(),
 path text unique not null, created_at timestamptz not null default now()
);
alter table public.media add column opens bigint not null default 0;
alter table public.photo_comments add column appreciated boolean not null default false;
alter table public.photo_reactions drop constraint photo_reactions_kind_check;
alter table public.photo_reactions add check(kind in ('like','repost','style','shot','save'));
alter table public.open_slots enable row level security;
revoke all on public.open_slots from public,anon,authenticated;
grant select,delete on public.open_slots to authenticated;
create policy own_rows on public.open_slots for all to authenticated using(owner_id=auth.uid() and public.is_creator()) with check(owner_id=auth.uid() and public.is_creator());
alter table public.account_blocks enable row level security;
revoke all on public.account_blocks from public,anon,authenticated;
grant select,delete on public.account_blocks to authenticated;
create policy own_rows on public.account_blocks for all to authenticated using(owner_id=auth.uid() and public.is_active()) with check(owner_id=auth.uid() and public.is_active());
alter table public.photo_drafts enable row level security;
revoke all on public.photo_drafts from public,anon,authenticated;
grant select,delete on public.photo_drafts to authenticated;
create policy own_rows on public.photo_drafts for all to authenticated using(owner_id=auth.uid() and public.is_creator()) with check(owner_id=auth.uid() and public.is_creator());
grant insert(day,period,urgent) on public.open_slots to authenticated;
grant insert(target) on public.account_blocks to authenticated;
create function public.blocked_pair(first_id uuid,second_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.account_blocks where (owner_id=first_id and target=second_id) or (owner_id=second_id and target=first_id))
$$;
revoke all on function public.blocked_pair(uuid,uuid) from public,anon,authenticated;
create function public.can_interact(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select not public.blocked_pair(auth.uid(),target)
$$;
create policy follow_unblocked on public.follows as restrictive for insert to authenticated with check(public.can_interact(model));
create policy favorite_unblocked on public.favorites as restrictive for insert to authenticated with check(public.can_interact(target));
create function public.prevent_blocked_comment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.media m where m.id=new.photo and public.blocked_pair(m.owner_id,new.actor)) then raise exception 'Esta interacción no está disponible'; end if;
 return new;
end $$;
create trigger check_comment_block before insert on public.photo_comments for each row execute function public.prevent_blocked_comment();

create function public.directory_discovery() returns setof jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(d)||jsonb_build_object('directory_cover',a.directory_cover,'pinned_photo',a.pinned_photo,
 'first_publication',a.first_publication,'following',exists(select from public.follows f where f.follower=auth.uid() and f.model=a.id),
 'gallery',(select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path,'created_at',m.created_at) order by (m.id=a.pinned_photo) desc nulls last,m.created_at) from public.media m where m.owner_id=a.id and m.kind='foto'),
 'slots',coalesce((select jsonb_agg(jsonb_build_object('day',s.day,'period',s.period,'urgent',s.urgent) order by s.day,s.period) from public.open_slots s where s.owner_id=a.id and s.day>=(now() at time zone 'America/Lima')::date),'[]'::jsonb))
 from public.directory_social() d join public.accounts a on a.id=d.id where public.can_interact(a.id)
 order by ('Destacada'=any(a.extras)) desc,a.bumped_at desc nulls last,a.name
$$;
create function public.choose_photo(target uuid, purpose text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_creator() or (target is not null and not exists(select from public.media where id=target and owner_id=auth.uid() and kind='foto')) then raise exception 'Selecciona una foto propia';end if;
 if purpose='cover' then update public.accounts set directory_cover=target where id=auth.uid();
 elsif purpose='pin' then update public.accounts set pinned_photo=target where id=auth.uid();
 else raise exception 'Acción inválida';end if;
end $$;
create function public.save_draft(object_path text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_creator() or split_part(object_path,'/',1)<>auth.uid()::text or not exists(select from storage.objects where bucket_id='portafolios' and name=object_path and metadata->>'mimetype' like 'image/%') or exists(select from public.media where path=object_path) then raise exception 'Archivo inválido';end if;
 perform id from public.accounts where id=auth.uid() for update;
 insert into public.photo_drafts(path) values(object_path);
end $$;
create function public.publish_draft(target uuid) returns void language plpgsql security definer set search_path='' as $$
declare draft public.photo_drafts;
begin
 select * into strict draft from public.photo_drafts where id=target and owner_id=auth.uid() for update;
 perform public.creator_update('media',jsonb_build_object('kind','foto','path',draft.path));
 delete from public.photo_drafts where id=draft.id;
end $$;
create or replace function public.file_unused(object_path text) returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from public.media where path=object_path) and not exists(select from public.photo_drafts where path=object_path)
$$;
create or replace function public.react_photo(target uuid,reaction text,enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_active() or not public.photo_visible(target) or reaction not in ('like','repost','style','shot','save') or not exists(select from public.media where id=target and public.can_interact(owner_id)) then raise exception 'Acción no disponible';end if;
 if enabled then insert into public.photo_reactions(photo,actor,kind) values(target,auth.uid(),reaction) on conflict do nothing;
 else delete from public.photo_reactions where photo=target and actor=auth.uid() and kind=reaction;end if;
end $$;
create function public.photo_social(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select public.photo_detail(target)||jsonb_build_object(
 'comments',coalesce((select jsonb_agg(jsonb_build_object('actor',a.id,'name',a.name,'body',c.body,'appreciated',c.appreciated) order by c.created_at)
 from public.photo_comments c join public.accounts a on a.id=c.actor where c.photo=target and a.status='activa' and public.can_interact(c.actor)),'[]'::jsonb),
 'mine',coalesce((select jsonb_agg(kind) from public.photo_reactions where photo=target and actor=auth.uid()),'[]'::jsonb),
 'counts',(select jsonb_object_agg(kind,n) from (select kind,count(*) n from public.photo_reactions where photo=target group by kind) counts))
 from public.media where id=target and public.can_interact(owner_id)
$$;
create function public.heart_comment(target uuid,author_id uuid,enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_creator() or not public.can_interact(author_id) or not exists(select from public.media where id=target and owner_id=auth.uid()) then raise exception 'Acción no disponible';end if;
 update public.photo_comments set appreciated=enabled where photo=target and actor=author_id;
end $$;
create function public.open_photo(target uuid) returns void language sql security definer set search_path='' as $$
 update public.media set opens=opens+1 where id=target and public.photo_visible(target) and public.can_interact(owner_id) and owner_id is distinct from auth.uid()
$$;
create function public.publication_stats() returns table(photo uuid,opens bigint,likes bigint,saves bigint) language sql stable security definer set search_path='' as $$
 select m.id,m.opens,count(r.actor) filter(where r.kind='like'),count(r.actor) filter(where r.kind='save')
 from public.media m left join public.photo_reactions r on r.photo=m.id where m.owner_id=auth.uid() and m.kind='foto' and public.is_creator() group by m.id
$$;
create function public.block_list() returns table(id uuid,name text) language sql stable security definer set search_path='' as $$
 select a.id,a.name from public.account_blocks b join public.accounts a on a.id=b.target where b.owner_id=auth.uid() order by a.name
$$;
revoke all on function public.choose_photo(uuid,text) from public,anon;
grant execute on function public.choose_photo(uuid,text) to authenticated;
revoke all on function public.save_draft(text) from public,anon;
grant execute on function public.save_draft(text) to authenticated;
revoke all on function public.publish_draft(uuid) from public,anon;
grant execute on function public.publish_draft(uuid) to authenticated;
revoke all on function public.heart_comment(uuid,uuid,boolean) from public,anon;
grant execute on function public.heart_comment(uuid,uuid,boolean) to authenticated;
revoke all on function public.publication_stats() from public,anon;
grant execute on function public.publication_stats() to authenticated;
revoke all on function public.block_list() from public,anon;
grant execute on function public.block_list() to authenticated;
grant execute on function public.directory_discovery(),public.photo_social(uuid),public.open_photo(uuid),public.can_interact(uuid) to anon,authenticated;
create table public.profile_sessions(
 token uuid primary key, owner_id uuid not null references public.accounts on delete cascade, contacted boolean not null default false
);
alter table public.profile_sessions enable row level security;
revoke all on public.profile_sessions from public,anon,authenticated;
create function public.visit_session(target uuid,visit_id uuid,contact boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.listed(target) or not public.can_interact(target) or target=auth.uid() then return;end if;
 insert into public.profile_sessions(token,owner_id,contacted) values(visit_id,target,contact)
 on conflict(token) do update set contacted=public.profile_sessions.contacted or excluded.contacted where public.profile_sessions.owner_id=excluded.owner_id;
end $$;
create function public.contact_funnel() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('visits',count(*),'contacts',count(*) filter(where contacted)) from public.profile_sessions where owner_id=auth.uid()
$$;
grant execute on function public.visit_session(uuid,uuid,boolean) to anon,authenticated;
revoke all on function public.contact_funnel() from public,anon;
grant execute on function public.contact_funnel() to authenticated;
commit;
