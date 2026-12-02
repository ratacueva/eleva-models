begin;

-- Assigning a plan already publishes a ready portfolio. Complete the same
-- first publication when verification or the first gallery photo comes last.
create function public.finish_first_listing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  model_id uuid;
begin
  if tg_table_name = 'media' then
    model_id := new.owner_id;
  else
    model_id := new.id;
  end if;

  update public.accounts a
     set published = true, bumped_at = now()
   where a.id = model_id and a.role = 'creadora' and a.status = 'activa'
     and a.first_publication is null and not a.published
     and a.plan is not null and a.expires_at > now() and a.verification = 'verificada'
     and exists (select from public.media m where m.owner_id = model_id and m.kind = 'foto');
  return null;
end;
$$;
revoke all on function public.finish_first_listing() from public, anon, authenticated;

create trigger eleva_publish_after_gallery_photo
after insert on public.media for each row when (new.kind = 'foto')
execute function public.finish_first_listing();

create trigger eleva_publish_after_verification
after update of verification on public.accounts for each row
when (old.verification is distinct from new.verification and new.verification = 'verificada')
execute function public.finish_first_listing();

-- A new payment must respect the pause on a previously published profile.
create function public.keep_listing_paused() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.published := false;
  return new;
end;
$$;
revoke all on function public.keep_listing_paused() from public, anon, authenticated;
create trigger eleva_preserve_listing_pause
before update of expires_at on public.accounts for each row
when (old.first_publication is not null and not old.published and new.published
      and old.expires_at is distinct from new.expires_at)
execute function public.keep_listing_paused();

commit;
