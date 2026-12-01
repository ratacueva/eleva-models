begin;
create function public.directory_social() returns table(id uuid,name text,city text,specialty text,bio text,contact text,extras text[],plan text,gallery jsonb,stories jsonb) language sql stable security definer set search_path='' as $$
select a.id,a.name,a.city,a.specialty,a.bio,a.contact,a.extras,a.plan,
(select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path) order by m.created_at) from public.media m where m.owner_id=a.id and m.kind='foto'),
coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.path,'ends_at',m.ends_at) order by m.created_at) from public.media m where m.owner_id=a.id and m.kind='historia' and m.ends_at>now()),'[]'::jsonb)
from public.accounts a where public.listed(a.id) order by ('Destacada'=any(a.extras)) desc,a.bumped_at desc nulls last,a.name $$;
create table public.photo_reactions (
 photo uuid references public.media on delete cascade,
 actor uuid references public.accounts on delete cascade,
 kind text check(kind in ('like','repost')),
 created_at timestamptz not null default now(),
 primary key(photo,actor,kind)
);
create table public.photo_comments (
 photo uuid references public.media on delete cascade,
 actor uuid references public.accounts on delete cascade,
 body text not null check(char_length(trim(body)) between 1 and 200 and body !~ '[[:digit:]]'),
 created_at timestamptz not null default now(),
 primary key(photo,actor)
);
alter table public.photo_reactions enable row level security;
alter table public.photo_comments enable row level security;
revoke all on public.photo_reactions, public.photo_comments from public,anon,authenticated;
create function public.photo_visible(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.media m where m.id=target and m.kind='foto' and public.listed(m.owner_id))
$$;
create function public.photo_detail(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'likes',count(*) filter(where kind='like'),'reposts',count(*) filter(where kind='repost'),
 'liked',coalesce(bool_or(actor=auth.uid() and kind='like'),false),
 'reposted',coalesce(bool_or(actor=auth.uid() and kind='repost'),false),
 'commented',exists(select from public.photo_comments where photo=target and actor=auth.uid()),
 'comments',coalesce((select jsonb_agg(jsonb_build_object('name',a.name,'body',c.body) order by c.created_at)
 from public.photo_comments c join public.accounts a on a.id=c.actor where c.photo=target and a.status='activa'),'[]'::jsonb))
 from public.photo_reactions where photo=target having public.photo_visible(target)
$$;
create function public.react_photo(target uuid, reaction text, enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_active() or not public.photo_visible(target) or reaction not in ('like','repost') then raise exception 'Acción no disponible'; end if;
 if enabled then insert into public.photo_reactions values(target,auth.uid(),reaction,now()) on conflict do nothing;
 else delete from public.photo_reactions where photo=target and actor=auth.uid() and kind=reaction; end if;
end $$;
create function public.recent_reposts() returns table(photo uuid) language sql stable security definer set search_path='' as $$
 select r.photo from public.photo_reactions r join public.accounts a on a.id=r.actor
 where r.kind='repost' and a.status='activa' and public.photo_visible(r.photo)
 group by r.photo order by max(r.created_at) desc limit 12
$$;
create function public.approved_photo_comment(target uuid, author_id uuid, message text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.photo_visible(target) or not exists(select from public.accounts where id=author_id and status='activa') then raise exception 'Publicación o cuenta inactiva'; end if;
 insert into public.photo_comments(photo,actor,body) values(target,author_id,trim(message));
end $$;
revoke all on function public.approved_photo_comment(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.approved_photo_comment(uuid,uuid,text) to service_role;
revoke all on function public.react_photo(uuid,text,boolean) from public,anon;
grant execute on function public.react_photo(uuid,text,boolean) to authenticated;
grant execute on function public.directory_social(),public.photo_detail(uuid),public.recent_reposts() to anon,authenticated;
commit;
