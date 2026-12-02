begin;

create table public.follow_notices (
  id uuid primary key default gen_random_uuid(),
  recipient uuid not null,
  model_id uuid not null,
  media_id uuid not null references public.media(id) on delete cascade,
  model_name text not null,
  kind text not null check (kind in ('foto','historia')),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  foreign key (recipient,model_id) references public.follows(follower,model) on delete cascade,
  unique (recipient,media_id)
);
create index notices_inbox on public.follow_notices(recipient,created_at desc,id desc);
create index notices_media on public.follow_notices(media_id);
alter table public.follow_notices enable row level security;
revoke all on public.follow_notices from public, anon, authenticated;
grant select on public.follow_notices to authenticated;
create policy own_visible_notices on public.follow_notices for select to authenticated
using (recipient=auth.uid() and public.is_active() and public.listed(model_id)
       and public.can_interact(model_id) and (kind='foto' or ends_at>now()));

create function public.notify_model_followers() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not public.listed(new.owner_id) or (new.kind='historia' and not coalesce(new.ends_at>now(),false)) then
    return null;
  end if;
  insert into public.follow_notices(recipient,model_id,media_id,model_name,kind,ends_at)
    select f.follower,f.model,new.id,model.name,new.kind,new.ends_at
    from public.follows f
    join public.accounts model on model.id=f.model
    join public.accounts viewer on viewer.id=f.follower and viewer.status='activa'
    where f.model=new.owner_id and not public.blocked_pair(f.follower,f.model)
    on conflict (recipient,media_id) do nothing;
  return null;
end;
$$;
revoke all on function public.notify_model_followers() from public,anon,authenticated;
-- Sort after the trigger that publishes a newly eligible gallery.
create trigger notify_followers_after_media after insert on public.media
for each row execute function public.notify_model_followers();

create function public.read_follow_notices(notice_ids uuid[]) returns void
language sql security definer set search_path='' as $$
  update public.follow_notices set read_at=now()
  where recipient=auth.uid() and public.is_active() and read_at is null and id=any(notice_ids)
    and public.listed(model_id) and public.can_interact(model_id)
    and (kind='foto' or ends_at>now())
$$;
revoke all on function public.read_follow_notices(uuid[]) from public,anon,authenticated;
grant execute on function public.read_follow_notices(uuid[]) to authenticated;
alter publication supabase_realtime add table public.follow_notices;
commit;
