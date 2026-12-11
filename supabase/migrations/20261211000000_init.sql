-- ===========================================================================
-- Vibe Check — initial schema
--
-- Who can see what:
--   * You can read your own rows.
--   * You can read the profile and needs of people who are your accepted friends.
--   * Everything that changes a friendship goes through the SQL functions below.
--
-- Live sync:
--   * Every signed-in app joins ONE private realtime channel: "user:<own id>".
--   * Triggers send small broadcast messages to the right people's channels.
--   * Broadcasts are best effort (realtime.send never fails the write), so the
--     app also refetches on connect, on foreground and on a slow timer.
--
-- Errors raised for the app use SQLSTATE P0001 with a machine-readable message
-- such as 'username_taken'. The app maps those to human text.
-- ===========================================================================

create schema if not exists private;
revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  username          text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name      text not null check (char_length(display_name) between 1 and 30),
  avatar_emoji      text not null,
  avatar_color      text not null check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  friend_code       text not null unique check (friend_code ~ '^[A-Z2-9]{8}$'),
  age_confirmed_at  timestamptz not null default now(),
  terms_accepted_at timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.needs (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  hunger      smallint not null default 50 check (hunger between 0 and 100),
  energy      smallint not null default 50 check (energy between 0 and 100),
  fun         smallint not null default 50 check (fun between 0 and 100),
  social      smallint not null default 50 check (social between 0 and 100),
  hygiene     smallint not null default 50 check (hygiene between 0 and 100),
  bladder     smallint not null default 50 check (bladder between 0 and 100),
  comfort     smallint not null default 50 check (comfort between 0 and 100),
  environment smallint not null default 50 check (environment between 0 and 100),
  updated_at  timestamptz not null default now()
);

create table public.friend_requests (
  id         uuid primary key default gen_random_uuid(),
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (from_user, to_user),
  check (from_user <> to_user)
);
create index friend_requests_to_user_idx on public.friend_requests (to_user);

-- Two rows per friendship (a -> b and b -> a) keeps every lookup a simple
-- "where user_id = me".
create table public.friendships (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  friend_id  uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index friendships_friend_id_idx on public.friendships (friend_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_id_idx on public.blocks (blocked_id);

-- Reports keep a copy of the reported names, so a report still makes sense
-- after the reported person renames or deletes their account.
create table public.reports (
  id                    uuid primary key default gen_random_uuid(),
  reporter_id           uuid references public.profiles (id) on delete set null,
  reported_id           uuid references public.profiles (id) on delete set null,
  reported_username     text not null,
  reported_display_name text not null,
  reason                text not null check (reason in ('offensive_name', 'harassment', 'impersonation', 'spam', 'other')),
  details               text check (details is null or char_length(details) <= 500),
  created_at            timestamptz not null default now(),
  resolved_at           timestamptz,
  resolution            text
);
create index reports_unresolved_idx on public.reports (created_at) where resolved_at is null;

-- Words that may not appear in usernames or display names.
--   match_exact = false: blocked anywhere inside the name
--   match_exact = true : blocked only when it is the whole name (reserved names)
create table private.banned_terms (
  term        text primary key check (term = lower(term) and char_length(term) >= 2),
  match_exact boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Private helpers (not reachable from the API)
-- ---------------------------------------------------------------------------

create function private.friend_limit() returns integer
language sql immutable set search_path = ''
as $$ select 100 $$;

create function private.pending_request_limit() returns integer
language sql immutable set search_path = ''
as $$ select 50 $$;

-- The avatar choices. The app shows exactly this list
-- (src/features/profile/avatars.ts); a test keeps the two in sync.
create function private.avatar_emojis() returns text[]
language sql immutable set search_path = ''
as $$
  select array[
    '🙂','😎','🤓','🥳','😴','🤠','👻','🤖','👽','🐱',
    '🐶','🦊','🐼','🐸','🐵','🦄','🐙','🐝','🦋','🐢',
    '🐧','🦉','🐨','🐯','🦁','🐰','🐹','🐷','🌵','🌻',
    '🍄','🌈','⭐','🔥','🍕','🍩','🥑','🎧','🎮','⚡'
  ]
$$;

create function private.fail(p_code text) returns void
language plpgsql set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = p_code;
end
$$;

-- Lowercase, undo common letter swaps, and drop everything that is not a
-- letter or digit, so "B.a.d W0rd" is checked as "badword".
create function private.normalize_name(p_name text) returns text
language sql immutable set search_path = ''
as $$
  select regexp_replace(translate(lower(coalesce(p_name, '')), '013457@$!', 'oieastasi'), '[^[:alnum:]]', '', 'g')
$$;

create function private.assert_names_allowed(p_username text, p_display_name text) returns void
language plpgsql stable set search_path = ''
as $$
declare
  v_user_norm text := private.normalize_name(p_username);
  v_disp_norm text := private.normalize_name(p_display_name);
begin
  if p_username is null or p_username !~ '^[a-z0-9_]{3,20}$' then
    perform private.fail('invalid_username');
  end if;
  if p_display_name is null
     or char_length(p_display_name) not between 1 and 30
     or p_display_name ~ '[[:cntrl:]]' then
    perform private.fail('invalid_display_name');
  end if;
  if exists (
    select 1
    from private.banned_terms t
    where (t.match_exact and t.term in (p_username, v_user_norm, v_disp_norm))
       or (not t.match_exact and (position(t.term in v_user_norm) > 0 or position(t.term in v_disp_norm) > 0))
  ) then
    perform private.fail('name_not_allowed');
  end if;
end
$$;

create function private.assert_avatar_allowed(p_emoji text, p_color text) returns void
language plpgsql stable set search_path = ''
as $$
begin
  if p_emoji is null or not (p_emoji = any (private.avatar_emojis())) then
    perform private.fail('invalid_avatar');
  end if;
  if p_color is null or p_color !~ '^#[0-9A-Fa-f]{6}$' then
    perform private.fail('invalid_avatar');
  end if;
end
$$;

-- 8 characters from an alphabet without look-alikes (no 0/O, 1/I).
-- Randomness comes from gen_random_uuid(); the bytes used skip the fixed
-- version/variant bits.
create function private.generate_friend_code() returns text
language plpgsql volatile set search_path = ''
as $$
declare
  c_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := uuid_send(gen_random_uuid());
  v_positions constant integer[] := array[0, 1, 2, 3, 4, 5, 10, 11];
  v_code text := '';
  v_pos integer;
begin
  foreach v_pos in array v_positions loop
    v_code := v_code || substr(c_alphabet, (get_byte(v_bytes, v_pos) % 32) + 1, 1);
  end loop;
  return v_code;
end
$$;

-- Broadcast to one person's private channel. realtime.send swallows its own
-- errors; callers add one guard around their whole fan-out (not one per
-- message) so a realtime problem can never fail the write that triggered it.
create function private.notify_user(p_user uuid, p_event text, p_payload jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(p_payload, p_event, 'user:' || p_user::text, true);
end
$$;

-- Makes p_me and p_other friends, enforcing the friend limit on both sides.
create function private.make_friends(p_me uuid, p_other uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- Lock both profiles in a fixed order so two simultaneous accepts cannot
  -- both slip under the limit.
  perform 1 from public.profiles p where p.id in (p_me, p_other) order by p.id for update;

  if exists (select 1 from public.friendships f where f.user_id = p_me and f.friend_id = p_other) then
    delete from public.friend_requests r
    where (r.from_user = p_me and r.to_user = p_other) or (r.from_user = p_other and r.to_user = p_me);
    return;
  end if;

  if (select count(*) from public.friendships f where f.user_id = p_me) >= private.friend_limit() then
    perform private.fail('friend_limit_reached');
  end if;
  if (select count(*) from public.friendships f where f.user_id = p_other) >= private.friend_limit() then
    perform private.fail('their_friend_limit_reached');
  end if;

  insert into public.friendships (user_id, friend_id)
  values (p_me, p_other), (p_other, p_me)
  on conflict do nothing;

  delete from public.friend_requests r
  where (r.from_user = p_me and r.to_user = p_other) or (r.from_user = p_other and r.to_user = p_me);
end
$$;

-- The signed-in user's id, or an error when called without a session or
-- before onboarding finished.
create function private.require_profile() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform private.fail('not_authenticated');
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    perform private.fail('no_profile');
  end if;
  return v_uid;
end
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- needs: stamp updated_at, ignore no-op saves, and refuse bursts.
create function private.tg_needs_before_update() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.user_id := old.user_id;

  if (new.hunger, new.energy, new.fun, new.social, new.hygiene, new.bladder, new.comfort, new.environment)
     is not distinct from
     (old.hunger, old.energy, old.fun, old.social, old.hygiene, old.bladder, old.comfort, old.environment) then
    new.updated_at := old.updated_at;
    return new;
  end if;

  -- The app saves at most once a second. This only stops a broken or hostile
  -- client from flooding every friend's channel.
  if old.updated_at > clock_timestamp() - interval '400 milliseconds' then
    perform private.fail('rate_limited');
  end if;

  new.updated_at := clock_timestamp();
  return new;
end
$$;

create trigger needs_before_update
before update on public.needs
for each row execute function private.tg_needs_before_update();

-- needs: send the new levels to the owner's other devices and to every friend.
create function private.tg_needs_fanout() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_payload jsonb := to_jsonb(new);
  v_friend uuid;
begin
  begin
    perform private.notify_user(new.user_id, 'needs', v_payload);
    for v_friend in
      select f.friend_id from public.friendships f where f.user_id = new.user_id
    loop
      perform private.notify_user(v_friend, 'needs', v_payload);
    end loop;
  exception when others then
    raise warning 'vibecheck needs fan-out failed: %', sqlerrm;
  end;
  return null;
end
$$;

create trigger needs_fanout
after update on public.needs
for each row
when (old.updated_at is distinct from new.updated_at)
execute function private.tg_needs_fanout();

-- profiles: stamp updated_at and tell friends when the visible parts change.
create function private.tg_profiles_before_update() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.id := old.id;
  new.friend_code := old.friend_code;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end
$$;

create trigger profiles_before_update
before update on public.profiles
for each row execute function private.tg_profiles_before_update();

create function private.tg_profiles_fanout() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_payload jsonb := jsonb_build_object(
    'id', new.id,
    'username', new.username,
    'display_name', new.display_name,
    'avatar_emoji', new.avatar_emoji,
    'avatar_color', new.avatar_color
  );
  v_friend uuid;
begin
  begin
    perform private.notify_user(new.id, 'profile', v_payload);
    for v_friend in
      select f.friend_id from public.friendships f where f.user_id = new.id
    loop
      perform private.notify_user(v_friend, 'profile', v_payload);
    end loop;
  exception when others then
    raise warning 'vibecheck profile fan-out failed: %', sqlerrm;
  end;
  return null;
end
$$;

create trigger profiles_fanout
after update on public.profiles
for each row
when (
  (old.username, old.display_name, old.avatar_emoji, old.avatar_color)
  is distinct from
  (new.username, new.display_name, new.avatar_emoji, new.avatar_color)
)
execute function private.tg_profiles_fanout();

-- friendships / friend_requests: tell the people involved to refetch.
-- Covers the SQL functions below and cascades from account deletion alike.
create function private.tg_friendships_changed() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  begin
    if tg_op = 'DELETE' then
      perform private.notify_user(old.user_id, 'friends_changed', '{}'::jsonb);
    else
      perform private.notify_user(new.user_id, 'friends_changed', '{}'::jsonb);
    end if;
  exception when others then
    raise warning 'vibecheck friendships fan-out failed: %', sqlerrm;
  end;
  return null;
end
$$;

create trigger friendships_changed
after insert or delete on public.friendships
for each row execute function private.tg_friendships_changed();

create function private.tg_friend_requests_changed() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  begin
    if tg_op = 'DELETE' then
      perform private.notify_user(old.from_user, 'friends_changed', '{}'::jsonb);
      perform private.notify_user(old.to_user, 'friends_changed', '{}'::jsonb);
    else
      perform private.notify_user(new.from_user, 'friends_changed', '{}'::jsonb);
      perform private.notify_user(new.to_user, 'friends_changed', '{}'::jsonb);
    end if;
  exception when others then
    raise warning 'vibecheck friend_requests fan-out failed: %', sqlerrm;
  end;
  return null;
end
$$;

create trigger friend_requests_changed
after insert or delete on public.friend_requests
for each row execute function private.tg_friend_requests_changed();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.needs           enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships     enable row level security;
alter table public.blocks          enable row level security;
alter table public.reports         enable row level security;
alter table private.banned_terms   enable row level security;

create policy "friendships: read own"
on public.friendships for select to authenticated
using (user_id = (select auth.uid()));

create policy "friend_requests: read own"
on public.friend_requests for select to authenticated
using (from_user = (select auth.uid()) or to_user = (select auth.uid()));

create policy "blocks: read own"
on public.blocks for select to authenticated
using (blocker_id = (select auth.uid()));

create policy "profiles: read own, friends, request counterparts, people I blocked"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or exists (
    select 1 from public.friendships f
    where f.user_id = (select auth.uid()) and f.friend_id = profiles.id
  )
  or exists (
    select 1 from public.friend_requests r
    where (r.from_user = (select auth.uid()) and r.to_user = profiles.id)
       or (r.to_user = (select auth.uid()) and r.from_user = profiles.id)
  )
  or exists (
    select 1 from public.blocks b
    where b.blocker_id = (select auth.uid()) and b.blocked_id = profiles.id
  )
);

create policy "needs: read own and friends"
on public.needs for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.friendships f
    where f.user_id = (select auth.uid()) and f.friend_id = needs.user_id
  )
);

create policy "needs: update own"
on public.needs for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- reports and banned_terms have no policies: only the project owner
-- (dashboard / service role) can read or change them.

-- Realtime: a signed-in user may join and receive broadcasts on their own
-- channel only. (Row level security is already on for realtime.messages; never
-- "alter table" it from a migration.)
create policy "vibecheck: receive own inbox broadcasts"
on realtime.messages for select to authenticated
using (
  realtime.messages.extension in ('broadcast')
  and (select realtime.topic()) = 'user:' || (select auth.uid())::text
);

-- ---------------------------------------------------------------------------
-- API functions
-- ---------------------------------------------------------------------------

create function public.create_profile(
  p_username text,
  p_display_name text,
  p_avatar_emoji text,
  p_avatar_color text,
  p_age_confirmed boolean,
  p_terms_accepted boolean
) returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_display text := btrim(coalesce(p_display_name, ''));
  v_code text;
  v_profile public.profiles;
begin
  if v_uid is null then
    perform private.fail('not_authenticated');
  end if;
  if not coalesce(p_age_confirmed, false) then
    perform private.fail('age_not_confirmed');
  end if;
  if not coalesce(p_terms_accepted, false) then
    perform private.fail('terms_not_accepted');
  end if;
  if exists (select 1 from public.profiles p where p.id = v_uid) then
    perform private.fail('profile_exists');
  end if;

  perform private.assert_names_allowed(v_username, v_display);
  perform private.assert_avatar_allowed(p_avatar_emoji, p_avatar_color);

  if exists (select 1 from public.profiles p where p.username = v_username) then
    perform private.fail('username_taken');
  end if;

  loop
    v_code := private.generate_friend_code();
    exit when not exists (select 1 from public.profiles p where p.friend_code = v_code);
  end loop;

  begin
    insert into public.profiles (id, username, display_name, avatar_emoji, avatar_color, friend_code)
    values (v_uid, v_username, v_display, p_avatar_emoji, p_avatar_color, v_code)
    returning * into v_profile;
  exception when unique_violation then
    perform private.fail('username_taken');
  end;

  insert into public.needs (user_id) values (v_uid);
  return v_profile;
end
$$;

create function public.update_profile(
  p_username text,
  p_display_name text,
  p_avatar_emoji text,
  p_avatar_color text
) returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_display text := btrim(coalesce(p_display_name, ''));
  v_profile public.profiles;
begin
  perform private.assert_names_allowed(v_username, v_display);
  perform private.assert_avatar_allowed(p_avatar_emoji, p_avatar_color);

  if exists (select 1 from public.profiles p where p.username = v_username and p.id <> v_uid) then
    perform private.fail('username_taken');
  end if;

  begin
    update public.profiles p
    set username = v_username,
        display_name = v_display,
        avatar_emoji = p_avatar_emoji,
        avatar_color = p_avatar_color
    where p.id = v_uid
    returning * into v_profile;
  exception when unique_violation then
    perform private.fail('username_taken');
  end;

  return v_profile;
end
$$;

-- Exact lookup by username ("@name" or "name") or friend code ("ABCD-2345").
-- Returns nothing when there is no such person or they have blocked the caller.
create function public.find_user(p_query text)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_emoji text,
  avatar_color text,
  relation text
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
  v_q text := btrim(coalesce(p_query, ''));
  v_target public.profiles;
begin
  if left(v_q, 1) = '@' then
    v_q := substr(v_q, 2);
  end if;
  if v_q = '' then
    return;
  end if;

  select p.* into v_target
  from public.profiles p
  where p.username = lower(v_q)
     or p.friend_code = upper(regexp_replace(v_q, '[^A-Za-z0-9]', '', 'g'))
  order by (p.username = lower(v_q)) desc
  limit 1;

  if not found then
    return;
  end if;
  if exists (select 1 from public.blocks b where b.blocker_id = v_target.id and b.blocked_id = v_uid) then
    return;
  end if;

  return query
  select
    v_target.id,
    v_target.username,
    v_target.display_name,
    v_target.avatar_emoji,
    v_target.avatar_color,
    case
      when v_target.id = v_uid then 'self'
      when exists (select 1 from public.blocks b where b.blocker_id = v_uid and b.blocked_id = v_target.id) then 'blocked'
      when exists (select 1 from public.friendships f where f.user_id = v_uid and f.friend_id = v_target.id) then 'friend'
      when exists (select 1 from public.friend_requests r where r.from_user = v_uid and r.to_user = v_target.id) then 'request_sent'
      when exists (select 1 from public.friend_requests r where r.from_user = v_target.id and r.to_user = v_uid) then 'request_received'
      else 'none'
    end;
end
$$;

-- Returns 'requested', 'accepted' (they had already asked you) or 'already_friends'.
create function public.send_friend_request(p_target uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
begin
  if p_target is null or p_target = v_uid then
    perform private.fail('cannot_friend_self');
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_target) then
    perform private.fail('user_not_found');
  end if;
  -- Someone who blocked you looks exactly like someone who does not exist.
  if exists (select 1 from public.blocks b where b.blocker_id = p_target and b.blocked_id = v_uid) then
    perform private.fail('user_not_found');
  end if;
  if exists (select 1 from public.blocks b where b.blocker_id = v_uid and b.blocked_id = p_target) then
    perform private.fail('blocked_by_you');
  end if;
  if exists (select 1 from public.friendships f where f.user_id = v_uid and f.friend_id = p_target) then
    return 'already_friends';
  end if;

  if exists (select 1 from public.friend_requests r where r.from_user = p_target and r.to_user = v_uid) then
    perform private.make_friends(v_uid, p_target);
    return 'accepted';
  end if;

  if exists (select 1 from public.friend_requests r where r.from_user = v_uid and r.to_user = p_target) then
    return 'requested';
  end if;
  if (select count(*) from public.friendships f where f.user_id = v_uid) >= private.friend_limit() then
    perform private.fail('friend_limit_reached');
  end if;
  if (select count(*) from public.friend_requests r where r.from_user = v_uid) >= private.pending_request_limit() then
    perform private.fail('too_many_pending_requests');
  end if;

  insert into public.friend_requests (from_user, to_user)
  values (v_uid, p_target)
  on conflict do nothing;
  return 'requested';
end
$$;

-- Returns 'accepted' or 'declined'.
create function public.respond_friend_request(p_request_id uuid, p_accept boolean) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
  v_from uuid;
begin
  select r.from_user into v_from
  from public.friend_requests r
  where r.id = p_request_id and r.to_user = v_uid;
  if not found then
    perform private.fail('request_not_found');
  end if;

  if coalesce(p_accept, false) then
    perform private.make_friends(v_uid, v_from);
    return 'accepted';
  end if;

  delete from public.friend_requests r where r.id = p_request_id;
  return 'declined';
end
$$;

create function public.cancel_friend_request(p_request_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
begin
  delete from public.friend_requests r where r.id = p_request_id and r.from_user = v_uid;
  if not found then
    perform private.fail('request_not_found');
  end if;
end
$$;

create function public.remove_friend(p_friend uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
begin
  delete from public.friendships f
  where (f.user_id = v_uid and f.friend_id = p_friend)
     or (f.user_id = p_friend and f.friend_id = v_uid);
end
$$;

-- Blocking ends the friendship, clears requests in both directions, and makes
-- the blocker impossible to find or message for the blocked person.
create function public.block_user(p_target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
begin
  if p_target is null or p_target = v_uid then
    perform private.fail('cannot_block_self');
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_target) then
    perform private.fail('user_not_found');
  end if;

  delete from public.friendships f
  where (f.user_id = v_uid and f.friend_id = p_target)
     or (f.user_id = p_target and f.friend_id = v_uid);
  delete from public.friend_requests r
  where (r.from_user = v_uid and r.to_user = p_target)
     or (r.from_user = p_target and r.to_user = v_uid);

  insert into public.blocks (blocker_id, blocked_id)
  values (v_uid, p_target)
  on conflict do nothing;
end
$$;

create function public.unblock_user(p_target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
begin
  delete from public.blocks b where b.blocker_id = v_uid and b.blocked_id = p_target;
end
$$;

create function public.report_user(p_target uuid, p_reason text, p_details text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_profile();
  v_target public.profiles;
  v_details text := nullif(btrim(coalesce(p_details, '')), '');
begin
  if p_target is null or p_target = v_uid then
    perform private.fail('cannot_report_self');
  end if;
  select p.* into v_target from public.profiles p where p.id = p_target;
  if not found then
    perform private.fail('user_not_found');
  end if;
  if p_reason is null or p_reason not in ('offensive_name', 'harassment', 'impersonation', 'spam', 'other') then
    perform private.fail('invalid_report');
  end if;
  if v_details is not null and char_length(v_details) > 500 then
    perform private.fail('invalid_report');
  end if;
  if (select count(*) from public.reports r
      where r.reporter_id = v_uid and r.created_at > now() - interval '24 hours') >= 20 then
    perform private.fail('too_many_reports');
  end if;

  insert into public.reports (reporter_id, reported_id, reported_username, reported_display_name, reason, details)
  values (v_uid, v_target.id, v_target.username, v_target.display_name, p_reason, v_details);
end
$$;

-- Read helpers. These run with the caller's own rights, so row level security
-- still decides what comes back.

create function public.list_friends()
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_emoji text,
  avatar_color text,
  friends_since timestamptz,
  hunger smallint,
  energy smallint,
  fun smallint,
  social smallint,
  hygiene smallint,
  bladder smallint,
  comfort smallint,
  environment smallint,
  needs_updated_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  select
    p.id, p.username, p.display_name, p.avatar_emoji, p.avatar_color,
    f.created_at,
    n.hunger, n.energy, n.fun, n.social, n.hygiene, n.bladder, n.comfort, n.environment,
    n.updated_at
  from public.friendships f
  join public.profiles p on p.id = f.friend_id
  join public.needs n on n.user_id = f.friend_id
  where f.user_id = (select auth.uid())
  order by p.display_name, p.username
$$;

create function public.list_friend_requests()
returns table (
  id uuid,
  direction text,
  created_at timestamptz,
  user_id uuid,
  username text,
  display_name text,
  avatar_emoji text,
  avatar_color text
)
language sql stable security invoker set search_path = ''
as $$
  select
    r.id,
    case when r.to_user = (select auth.uid()) then 'incoming' else 'outgoing' end,
    r.created_at,
    p.id, p.username, p.display_name, p.avatar_emoji, p.avatar_color
  from public.friend_requests r
  join public.profiles p
    on p.id = case when r.to_user = (select auth.uid()) then r.from_user else r.to_user end
  where r.to_user = (select auth.uid()) or r.from_user = (select auth.uid())
  order by r.created_at desc
$$;

create function public.list_blocked()
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_emoji text,
  avatar_color text,
  blocked_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_emoji, p.avatar_color, b.created_at
  from public.blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc
$$;

-- ---------------------------------------------------------------------------
-- Privileges
--
-- New Supabase projects no longer expose new tables to the API automatically,
-- and functions are executable by everyone unless revoked. Start from nothing
-- and grant exactly what the app uses.
-- ---------------------------------------------------------------------------

revoke all on
  public.profiles, public.needs, public.friend_requests, public.friendships, public.blocks, public.reports
from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant select on public.profiles, public.friend_requests, public.friendships, public.blocks, public.needs to authenticated;
grant update (hunger, energy, fun, social, hygiene, bladder, comfort, environment) on public.needs to authenticated;

do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'public.create_profile(text, text, text, text, boolean, boolean)',
    'public.update_profile(text, text, text, text)',
    'public.find_user(text)',
    'public.send_friend_request(uuid)',
    'public.respond_friend_request(uuid, boolean)',
    'public.cancel_friend_request(uuid)',
    'public.remove_friend(uuid)',
    'public.block_user(uuid)',
    'public.unblock_user(uuid)',
    'public.report_user(uuid, text, text)',
    'public.list_friends()',
    'public.list_friend_requests()',
    'public.list_blocked()'
  ] loop
    execute format('revoke execute on function %s from public, anon', v_fn);
    execute format('grant execute on function %s to authenticated', v_fn);
  end loop;
end
$$;

-- The owner's tools (dashboard, admin scripts) use the service role.
grant usage on schema private to service_role;
grant all on all tables in schema public to service_role;
grant all on all tables in schema private to service_role;

-- ---------------------------------------------------------------------------
-- Starter word list. Extend it from the SQL editor at any time:
--   insert into private.banned_terms (term) values ('newword');
--   insert into private.banned_terms (term, match_exact) values ('reservedname', true);
-- Short words that appear inside innocent names are listed as exact matches.
-- ---------------------------------------------------------------------------

insert into private.banned_terms (term, match_exact) values
  -- reserved names
  ('admin', true), ('administrator', true), ('moderator', true), ('mod', true),
  ('support', true), ('help', true), ('staff', true), ('official', true),
  ('system', true), ('root', true), ('null', true), ('undefined', true),
  ('vibecheck', false), ('vibechek', false),
  -- profanity and slurs (English)
  ('fuck', false), ('shit', false), ('bitch', false), ('cunt', false),
  ('asshole', false), ('dickhead', false), ('motherfucker', false), ('bastard', false),
  ('wanker', false), ('whore', false), ('slut', false), ('pussy', false),
  ('nigger', false), ('nigga', false), ('faggot', false), ('retard', false),
  ('tranny', false), ('chink', false), ('spic', true), ('kike', true),
  ('rapist', false), ('pedophile', false), ('pedo', true), ('nazi', false),
  ('hitler', false), ('kkk', true),
  ('ass', true), ('dick', true), ('cock', true), ('cum', true), ('fag', true),
  ('sex', true), ('porn', false), ('penis', false), ('vagina', false),
  -- profanity (Portuguese)
  ('caralho', false), ('porra', false), ('foda', true), ('fodase', false),
  ('puta', true), ('putaquepariu', false), ('filhodaputa', false), ('merda', false),
  ('cabrao', false), ('viado', true), ('buceta', false), ('cona', true),
  ('paneleiro', false), ('arrombado', false), ('otario', true)
on conflict do nothing;
