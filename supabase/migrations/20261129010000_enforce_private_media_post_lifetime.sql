-- FORWARD REVIEW MIGRATION. Never apply to a hosted project without approval.
-- Preserve the five independently reviewed media migrations and their artifacts.
-- Database time limits recipients, not authors, Archive or existing Keep rights.
begin;
do $$ begin
 if not exists(select 1 from public.__flicd_staging_marker where label='SYNTHETIC_STAGING_ONLY') then
  raise exception 'Synthetic staging marker required';
 end if;
end $$;
create or replace function private.media_post_visible(p_user uuid,p_dump uuid) returns boolean
language sql stable security definer set search_path=pg_catalog set row_security=off as $$
 select p_user is not null and exists(select 1 from auth.users where id=p_user)
 and exists(select 1 from public.dumps d join public.profiles p on p.id=d.user_id
 where d.id=p_dump and not private.media_blocked(p_user,d.user_id)
 and (d.user_id=p_user or d.expiry not in ('24h','once')
      or d.created_at>clock_timestamp()-interval '24 hours')
 and (d.user_id=p_user or not p.is_private or exists(select 1 from public.follows f
 where f.follower_id=p_user and f.following_id=d.user_id and f.status='accepted')))
$$;

create or replace function public.media_claim_view_once(p jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog set row_security=off as $$
declare
 u uuid=(p->>'viewer_id')::uuid; s uuid=(p->>'auth_session_id')::uuid;
 d uuid=(p->>'dump_id')::uuid; attempt uuid=(p->>'attempt_id')::uuid;
 binding text=p->>'binding_hash'; expiry_mode text; c private.view_once_claims%rowtype;
 fresh boolean=false; frames jsonb; frame record;
begin
 if not private.media_actor_valid(u,s) or not private.media_post_visible(u,d) then
   raise exception using errcode='42501',message='media_forbidden'; end if;
 if attempt is null or binding is null or binding !~ '^[0-9a-f]{64}$' then
   raise exception using errcode='22023',message='invalid_page_binding'; end if;
 select expiry into expiry_mode from public.dumps where id=d for key share;
 if expiry_mode is distinct from 'once' then raise exception 'not_view_once'; end if;
 if not exists(select 1 from public.dump_items where dump_id=d) then raise exception 'media_unavailable';end if;
 for frame in select id from public.dump_items where dump_id=d loop
  perform private.media_source_location(frame.id);
 end loop;
 insert into private.view_once_claims(dump_id,viewer_user_id,auth_session_id,attempt_id,binding_hash,lease_until)
 values(d,u,s,attempt,binding,clock_timestamp()+interval '120 seconds')
 on conflict(dump_id,viewer_user_id) do nothing returning * into c;
 fresh=found;
 if not fresh then
   select * into c from private.view_once_claims where dump_id=d and viewer_user_id=u for update;
   if c.closed_at is not null or c.lease_until<=clock_timestamp()
      or c.auth_session_id is distinct from s or c.attempt_id is distinct from attempt
      or c.binding_hash is distinct from binding then
     raise exception using errcode='42501',message='media_consumed'; end if;
 end if;
 -- Read-only compatibility status; no global archiving trigger remains.
 insert into public.dump_views(dump_id,user_id) values(d,u) on conflict do nothing;
 select jsonb_agg(jsonb_build_object('id',id,'position',position,'note',note) order by position)
 into frames from public.dump_items where dump_id=d;
 -- Recheck AFTER possible post/claim/compatibility-row lock waits. A denial
 -- rolls back this statement's new claim/view row; never delete/refund old claims.
 if not private.media_actor_valid(u,s) or not private.media_post_visible(u,d) then
   raise exception using errcode='42501',message='media_forbidden'; end if;
 return jsonb_build_object('status',case when fresh then 'claimed' else 'recovered' end,
   'dump_id',d,'claim_id',c.claim_id,'lease_until',c.lease_until,'items',frames);
end $$;
-- CREATE OR REPLACE preserves the existing private/service-only function ACLs.
commit;
