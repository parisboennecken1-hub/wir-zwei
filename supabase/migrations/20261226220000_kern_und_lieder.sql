-- Etappe 1: Profile, Paare, Einladungen, Tagesplan, Haken. Dazu Lieblingslieder.
-- Grundsatz: Gelesen wird mit Row Level Security, geschrieben nur über die Funktionen unten.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------- Tabellen

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  mascot text not null check (mascot in ('pfirsich', 'birne')),
  created_at timestamptz not null default now()
);

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  timezone text not null default 'Europe/Berlin',
  -- Damit Offline-Haken nach einem Zeitzonenwechsel nicht verfallen.
  previous_timezone text,
  -- Zählt bei jeder Änderung hoch. So fällt auf, wenn beide gleichzeitig ändern.
  version integer not null default 1,
  created_at timestamptz not null default now()
);

create table public.couple_members (
  couple_id uuid not null references public.couples (id) on delete cascade,
  seat smallint not null check (seat in (1, 2)),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, seat) -- zwei Plätze, mehr geht nicht
);

create table public.invites (
  code text primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz
);
create index on public.invites (couple_id);
create index on public.invites (created_by);

create table private.invite_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index on private.invite_attempts (user_id, attempted_at);
alter table private.invite_attempts enable row level security;

-- Nur Kennungen. Texte und Bilder der Übungen liegen in der App (auch offline verfügbar).
create table public.exercises (
  id text primary key,
  slot smallint not null check (slot in (1, 2, 3)), -- 1 Atmen, 2 Yoga/Dehnen, 3 Mini-Workout
  daily_order smallint, -- Platz im täglichen Wechsel, leer = nie automatisch
  gentle boolean not null default false,
  unique (slot, daily_order)
);

insert into public.exercises (id, slot, daily_order, gentle) values
  ('box-atmung', 1, 0, false),
  ('kohaerentes-atmen', 1, 1, false),
  ('vier-sieben-acht', 1, 2, false),
  ('seufzer-atmung', 1, 3, false),
  ('ruhiges-bauchatmen', 1, null, true),
  ('katze-kuh', 2, 0, false),
  ('sitzende-vorbeuge', 2, 1, false),
  ('sphinx', 2, 2, false),
  ('kindhaltung', 2, 3, false),
  ('nacken-schultern', 2, null, true),
  ('beine-und-po', 3, 0, false),
  ('starke-mitte', 3, 1, false),
  ('kreislauf-leise', 3, 2, false),
  ('ganzer-koerper', 3, 3, false),
  ('workout-im-sitzen', 3, null, true);

create table public.daily_plan (
  couple_id uuid not null references public.couples (id) on delete cascade,
  day date not null,
  slot smallint not null check (slot in (1, 2, 3)),
  exercise_id text not null references public.exercises (id),
  primary key (couple_id, day, slot)
);

create table public.checks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  slot smallint not null check (slot in (1, 2, 3)),
  couple_id uuid not null references public.couples (id) on delete cascade,
  exercise_id text not null references public.exercises (id),
  done boolean not null,
  acted_at timestamptz not null,
  primary key (user_id, day, slot) -- ein Haken pro Person, Tag und Übung
);
create index on public.checks (couple_id, day);

create table public.swaps (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  slot smallint not null check (slot in (1, 2, 3)),
  couple_id uuid not null references public.couples (id) on delete cascade,
  exercise_id text references public.exercises (id), -- leer = Tausch zurückgenommen
  acted_at timestamptz not null,
  primary key (user_id, day, slot)
);
create index on public.swaps (couple_id, day);

create table public.songs (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  added_by uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  artist text not null check (char_length(artist) <= 200),
  spotify_id text check (spotify_id ~ '^[A-Za-z0-9]{22}$'),
  created_at timestamptz not null default now(),
  -- Entfernte Lieder bleiben gemerkt, damit sie auch aus der Playlist verschwinden.
  removed_at timestamptz,
  unique (couple_id, spotify_id)
);
create index on public.songs (added_by);

-- Die Playlist gehört dem Spotify-Konto einer Person. Zugangsdaten stehen hier nie.
create table public.playlists (
  couple_id uuid primary key references public.couples (id) on delete cascade,
  created_by uuid not null unique references public.profiles (id) on delete cascade,
  spotify_id text not null check (spotify_id ~ '^[A-Za-z0-9]{22}$')
);

-- ---------------------------------------------------------------- Hilfen

create function private.my_couple() returns uuid
language sql stable security definer set search_path = '' as $$
  select couple_id from public.couple_members where user_id = (select auth.uid());
$$;

create function private.require_couple() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare c uuid := private.my_couple();
begin
  if c is null then raise exception 'no_profile' using errcode = 'P0001'; end if;
  return c;
end $$;

create function private.today(c uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone timezone)::date from public.couples where id = c;
$$;

-- Gehört der Zeitpunkt in der Paar-Zeitzone (oder der vorherigen) zu diesem Tag?
create function private.falls_on(c uuid, at timestamptz, d date) returns boolean
language sql stable security definer set search_path = '' as $$
  select (at at time zone timezone)::date = d
      or coalesce((at at time zone previous_timezone)::date = d, false)
  from public.couples where id = c;
$$;

create function private.ensure_plan(c uuid, from_day date, to_day date) returns void
language sql security definer set search_path = '' as $$
  insert into public.daily_plan (couple_id, day, slot, exercise_id)
  select c, g.day, e.slot, e.id
  from (select from_day + i as day, (from_day + i) - date '2026-01-01' as n
        from generate_series(0, to_day - from_day) i) g
  join public.exercises e on e.daily_order is not null
  join (select slot, count(*)::int as size from public.exercises
        where daily_order is not null group by slot) s on s.slot = e.slot
  -- Pro Durchlauf verschoben, damit nicht immer dieselben drei zusammenfallen.
  where e.daily_order = (((g.n + (g.n / s.size) * (e.slot - 1)) % s.size) + s.size) % s.size
  on conflict do nothing;
$$;

create function private.move_songs(u uuid, target uuid) returns void
language sql security definer set search_path = '' as $$
  -- Haben beide dasselbe Lied, bleibt eins. War es dort entfernt, ist es wieder da.
  update public.songs t set removed_at = null from public.songs s
    where t.couple_id = target and s.added_by = u and s.couple_id <> target
      and s.spotify_id = t.spotify_id and s.removed_at is null;
  delete from public.songs s using public.songs t
    where t.couple_id = target and s.added_by = u and s.couple_id <> target
      and s.spotify_id = t.spotify_id;
  update public.songs set couple_id = target where added_by = u;
$$;

create function private.new_couple(u uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  insert into public.couples default values returning id into c;
  insert into public.couple_members (couple_id, seat, user_id) values (c, 1, u);
  return c;
end $$;

-- ---------------------------------------------------------------- Leserechte

alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.invites enable row level security;
alter table public.exercises enable row level security;
alter table public.daily_plan enable row level security;
alter table public.checks enable row level security;
alter table public.swaps enable row level security;
alter table public.songs enable row level security;
alter table public.playlists enable row level security;

revoke all on public.profiles, public.couples, public.couple_members, public.invites,
  public.exercises, public.daily_plan, public.checks, public.swaps, public.songs, public.playlists from anon, authenticated;
grant select on public.profiles, public.couples, public.couple_members, public.invites,
  public.exercises, public.daily_plan, public.checks, public.swaps, public.songs, public.playlists to authenticated;

create policy "eigenes Paar" on public.couples for select to authenticated
  using (id = (select private.my_couple()));
create policy "eigenes Paar" on public.couple_members for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "ich und Partner" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (
    select m.user_id from public.couple_members m where m.couple_id = (select private.my_couple())));
create policy "eigenes Paar" on public.invites for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "alle Angemeldeten" on public.exercises for select to authenticated using (true);
create policy "eigenes Paar" on public.daily_plan for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "eigenes Paar" on public.checks for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "eigenes Paar" on public.swaps for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "eigenes Paar" on public.songs for select to authenticated
  using (couple_id = (select private.my_couple()));
create policy "eigenes Paar" on public.playlists for select to authenticated
  using (couple_id = (select private.my_couple()));

-- ---------------------------------------------------------------- Live-Hinweise
-- Es wird nur "etwas ist neu" gesendet, nie Inhalte. Die App lädt dann selbst nach.

create function private.notify_couple() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb; c uuid;
begin
  foreach r in array array[to_jsonb(old), to_jsonb(new)] loop
    if r is null then continue; end if;
    if tg_table_name = 'couples' then c := (r ->> 'id')::uuid;
    elsif tg_table_name = 'profiles' then
      select couple_id into c from public.couple_members where user_id = (r ->> 'id')::uuid;
    else c := (r ->> 'couple_id')::uuid;
    end if;
    if c is not null then
      perform realtime.send('{}'::jsonb, 'changed', 'couple:' || c::text, true);
    end if;
  end loop;
  return null;
end $$;

create trigger notify after insert or update on public.checks
  for each row execute function private.notify_couple();
create trigger notify after insert or update on public.swaps
  for each row execute function private.notify_couple();
create trigger notify after insert or update or delete on public.songs
  for each row execute function private.notify_couple();
create trigger notify after insert or update or delete on public.playlists
  for each row execute function private.notify_couple();
create trigger notify after insert or delete on public.couple_members
  for each row execute function private.notify_couple();
create trigger notify after update on public.couples
  for each row execute function private.notify_couple();
create trigger notify after update on public.profiles
  for each row execute function private.notify_couple();

create policy "nur eigener Paar-Kanal" on realtime.messages for select to authenticated
  using (extension = 'broadcast'
         and (select realtime.topic()) = 'couple:' || (select private.my_couple())::text);

-- ---------------------------------------------------------------- Funktionen für die App

-- Alles, was die Oberfläche braucht, in einem Aufruf.
create function public.get_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c uuid := private.my_couple(); t date;
begin
  if not exists (select 1 from auth.users where id = u) then
    return jsonb_build_object('status', 'account_gone');
  end if;
  if c is null then
    return jsonb_build_object('status', 'needs_profile', 'server_now', now());
  end if;
  t := private.today(c);
  perform private.ensure_plan(c, t - 1, t + 7);
  return jsonb_build_object(
    'status', 'ok',
    'server_now', now(),
    'user_id', u,
    'couple', (select jsonb_build_object('id', id, 'timezone', timezone, 'version', version)
               from public.couples where id = c),
    'members', (select jsonb_agg(jsonb_build_object('user_id', p.id, 'name', p.display_name,
                  'mascot', p.mascot) order by m.seat)
                from public.couple_members m join public.profiles p on p.id = m.user_id
                where m.couple_id = c),
    'invite', (select jsonb_build_object('code', code, 'expires_at', expires_at)
               from public.invites where couple_id = c and used_at is null and revoked_at is null
                 and expires_at > now() order by created_at desc limit 1),
    'plan', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'slot', slot,
               'exercise_id', exercise_id) order by day, slot), '[]')
             from public.daily_plan where couple_id = c and day >= t - 1),
    'checks', (select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'day', day,
                 'slot', slot, 'exercise_id', exercise_id, 'done', done, 'acted_at', acted_at)
                 order by day, slot, user_id), '[]')
               from public.checks where couple_id = c and day >= t - 14),
    'swaps', (select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'day', day,
                'slot', slot, 'exercise_id', exercise_id, 'acted_at', acted_at)
                order by day, slot, user_id), '[]')
              from public.swaps where couple_id = c and day >= t - 1),
    'songs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title,
                'artist', artist, 'spotify_id', spotify_id, 'added_by', added_by,
                'removed', removed_at is not null) order by created_at, id), '[]')
              from public.songs where couple_id = c),
    'playlist', (select jsonb_build_object('spotify_id', spotify_id, 'created_by', created_by)
                 from public.playlists where couple_id = c),
    'joint_days', (select coalesce(jsonb_agg(day order by day), '[]') from (
                     select distinct day from (
                       select day, slot from public.checks
                       where couple_id = c and done group by day, slot having count(*) = 2) b) d)
  );
end $$;

create function public.save_profile(p_name text, p_mascot text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); n text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  if n is null or char_length(n) not between 1 and 30 or p_mascot not in ('pfirsich', 'birne') then
    return jsonb_build_object('status', 'invalid');
  end if;
  insert into public.profiles (id, display_name, mascot) values (u, n, p_mascot)
    on conflict (id) do update set display_name = excluded.display_name, mascot = excluded.mascot;
  -- Doppelt getippt? Der zweite Aufruf wartet hier und legt kein zweites Paar an.
  perform 1 from public.profiles where id = u for update;
  if not exists (select 1 from public.couple_members where user_id = u) then
    perform private.new_couple(u);
  end if;
  -- Jede Figur gibt es im Paar nur einmal.
  update public.profiles p set mascot = case p_mascot when 'birne' then 'pfirsich' else 'birne' end
    from public.couple_members m
    where m.couple_id = private.my_couple() and m.user_id = p.id and p.id <> u and p.mascot = p_mascot;
  return jsonb_build_object('status', 'ok');
end $$;

create function public.create_invite() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c uuid := private.require_couple(); v_code text; e timestamptz := now() + interval '48 hours';
  -- ohne leicht verwechselbare Zeichen (0/O, 1/I/L)
  abc constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  b bytea;
begin
  perform 1 from public.couples where id = c for update;
  if (select count(*) from public.couple_members where couple_id = c) = 2 then
    return jsonb_build_object('status', 'already_coupled');
  end if;
  update public.invites set revoked_at = now()
    where couple_id = c and used_at is null and revoked_at is null;
  loop
    b := extensions.gen_random_bytes(8);
    select string_agg(substr(abc, get_byte(b, i) % 31 + 1, 1), '' order by i)
      into v_code from generate_series(0, 7) i;
    begin
      insert into public.invites (code, couple_id, created_by, expires_at)
        values (v_code, c, auth.uid(), e);
      exit;
    exception when unique_violation then null; -- neuer Versuch
    end;
  end loop;
  return jsonb_build_object('status', 'ok', 'code', v_code, 'expires_at', e);
end $$;

create function public.redeem_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); mine uuid := private.require_couple(); i public.invites;
  v_seat smallint; norm text := upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
begin
  delete from private.invite_attempts where user_id = u and attempted_at < now() - interval '1 hour';
  if (select count(*) from private.invite_attempts where user_id = u) >= 10 then
    return jsonb_build_object('status', 'too_many');
  end if;
  insert into private.invite_attempts (user_id) values (u);

  select * into i from public.invites where code = norm;
  if not found then return jsonb_build_object('status', 'invalid'); end if;

  -- Beide Paare in fester Reihenfolge sperren, damit gleichzeitiges Einlösen sich nicht verklemmt.
  perform 1 from public.couples where id in (mine, i.couple_id) order by id for update;
  mine := private.my_couple();
  select * into i from public.invites where code = norm for update;
  if not found then return jsonb_build_object('status', 'invalid'); end if;

  if i.created_by = u then return jsonb_build_object('status', 'own'); end if;
  if i.used_at is not null then return jsonb_build_object('status', 'used'); end if;
  if i.revoked_at is not null or i.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  if (select count(*) from public.couple_members where couple_id = mine) = 2 then
    return jsonb_build_object('status', 'already_coupled');
  end if;
  select s into v_seat from generate_series(1, 2) s
    where not exists (select 1 from public.couple_members where couple_id = i.couple_id and seat = s)
    order by s limit 1;
  if v_seat is null then return jsonb_build_object('status', 'used'); end if;

  -- Eigene Haken aus der Zeit allein kommen mit.
  update public.checks set couple_id = i.couple_id where user_id = u;
  update public.swaps set couple_id = i.couple_id where user_id = u;
  perform private.move_songs(u, i.couple_id);
  if exists (select 1 from public.playlists where couple_id = i.couple_id) then
    delete from public.playlists where created_by = u; -- eine gemeinsame genügt
  else
    update public.playlists set couple_id = i.couple_id where created_by = u;
  end if;
  delete from public.couples where id = mine;
  insert into public.couple_members (couple_id, seat, user_id) values (i.couple_id, v_seat, u);
  update public.invites set used_at = now() where code = norm;
  update public.profiles p set mascot = case o.mascot when 'birne' then 'pfirsich' else 'birne' end
    from public.profiles o where p.id = u and o.id = i.created_by;
  delete from private.invite_attempts where user_id = u;
  return jsonb_build_object('status', 'ok');
end $$;

-- Setzt den Zustand, statt umzuschalten: Doppelt gesendet ändert nichts,
-- und bei mehreren Geräten gewinnt die zuletzt ausgeführte Aktion.
create function public.set_check(p_day date, p_slot smallint, p_done boolean,
  p_started_at timestamptz, p_acted_at timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c uuid := private.require_couple(); ex text;
  acted timestamptz := least(p_acted_at, now()); started timestamptz := least(p_started_at, now());
begin
  -- least() übergeht null, deshalb die Eingaben selbst prüfen
  if p_day is null or p_done is null or p_acted_at is null or p_started_at is null
     or p_slot is null or p_slot not in (1, 2, 3)
     or p_day < private.today(c) - 14 or p_day > private.today(c) + 1 then
    return jsonb_build_object('status', 'rejected');
  end if;
  if p_done then
    -- Es zählt der Tag des Starts, auch wenn sie nach Mitternacht endet.
    if not private.falls_on(c, started, p_day) or acted < started
       or acted - started > interval '3 hours' then
      return jsonb_build_object('status', 'rejected');
    end if;
  elsif not private.falls_on(c, acted, p_day) then
    return jsonb_build_object('status', 'rejected'); -- Zurücknehmen nur am selben Tag
  end if;

  perform private.ensure_plan(c, p_day, p_day);
  select coalesce(
    (select exercise_id from public.swaps where user_id = u and day = p_day and slot = p_slot),
    (select exercise_id from public.daily_plan where couple_id = c and day = p_day and slot = p_slot))
    into ex;
  insert into public.checks as k (user_id, day, slot, couple_id, exercise_id, done, acted_at)
    values (u, p_day, p_slot, c, ex, p_done, acted)
    on conflict (user_id, day, slot) do update
      set done = excluded.done, acted_at = excluded.acted_at, exercise_id = excluded.exercise_id
      where excluded.acted_at >= k.acted_at and k.done <> excluded.done;
  return jsonb_build_object('status', 'ok');
end $$;

create function public.set_swap(p_day date, p_slot smallint, p_exercise text,
  p_acted_at timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c uuid := private.require_couple();
  acted timestamptz := least(p_acted_at, now());
begin
  if p_acted_at is null or p_day is null or p_slot is null or not private.falls_on(c, acted, p_day)
     or p_day < private.today(c) - 14
     or (p_exercise is not null and not exists (
       select 1 from public.exercises where id = p_exercise and slot = p_slot and gentle)) then
    return jsonb_build_object('status', 'rejected');
  end if;
  insert into public.swaps as s (user_id, day, slot, couple_id, exercise_id, acted_at)
    values (u, p_day, p_slot, c, p_exercise, acted)
    on conflict (user_id, day, slot) do update
      set exercise_id = excluded.exercise_id, acted_at = excluded.acted_at
      where excluded.acted_at >= s.acted_at;
  return jsonb_build_object('status', 'ok');
end $$;

create function public.set_timezone(p_timezone text, p_version integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c uuid := private.require_couple(); cur public.couples;
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    return jsonb_build_object('status', 'invalid');
  end if;
  select * into cur from public.couples where id = c for update;
  if cur.timezone = p_timezone then return jsonb_build_object('status', 'ok'); end if;
  if cur.version <> p_version then
    return jsonb_build_object('status', 'conflict', 'timezone', cur.timezone);
  end if;
  update public.couples set timezone = p_timezone, previous_timezone = cur.timezone,
    version = version + 1 where id = c;
  return jsonb_build_object('status', 'ok');
end $$;

-- Wer geht, nimmt nur die eigenen Haken und Lieder mit und startet wieder allein.
create function public.leave_couple() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c uuid := private.require_couple(); fresh uuid; tz text;
begin
  select timezone into tz from public.couples where id = c for update;
  if (select count(*) from public.couple_members where couple_id = c) < 2 then
    return jsonb_build_object('status', 'not_coupled');
  end if;
  delete from public.couple_members where user_id = u;
  update public.invites set revoked_at = now()
    where couple_id = c and used_at is null and revoked_at is null;
  fresh := private.new_couple(u);
  update public.couples set timezone = tz where id = fresh;
  update public.checks set couple_id = fresh where user_id = u;
  update public.swaps set couple_id = fresh where user_id = u;
  perform private.move_songs(u, fresh);
  update public.playlists set couple_id = fresh where created_by = u;
  return jsonb_build_object('status', 'ok');
end $$;

create function public.add_song(p_title text, p_artist text, p_spotify_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c uuid := private.require_couple();
  t text := btrim(coalesce(p_title, '')); a text := btrim(coalesce(p_artist, ''));
begin
  if char_length(t) not between 1 and 200 or char_length(a) > 200
     or p_spotify_id !~ '^[A-Za-z0-9]{22}$' then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform 1 from public.couples where id = c for update;
  if (select count(*) from public.songs where couple_id = c and removed_at is null) >= 500 then
    return jsonb_build_object('status', 'full');
  end if;
  if exists (select 1 from public.songs where couple_id = c and removed_at is null
             and (spotify_id = p_spotify_id
                  or (lower(title) = lower(t) and lower(artist) = lower(a)))) then
    return jsonb_build_object('status', 'exists');
  end if;
  insert into public.songs (couple_id, added_by, title, artist, spotify_id)
    values (c, u, t, a, p_spotify_id)
    on conflict (couple_id, spotify_id) do update
      set removed_at = null, added_by = u, created_at = now();
  return jsonb_build_object('status', 'ok');
end $$;

create function public.remove_song(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c uuid := private.require_couple();
begin
  delete from public.songs where id = p_id and couple_id = c and spotify_id is null;
  update public.songs set removed_at = now()
    where id = p_id and couple_id = c and removed_at is null;
  return jsonb_build_object('status', 'ok');
end $$;

-- Ordnet einem von Hand eingetragenen Lied das passende Stück bei Spotify zu.
create function public.match_song(p_id uuid, p_title text, p_artist text, p_spotify_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c uuid := private.require_couple(); result jsonb;
begin
  delete from public.songs where id = p_id and couple_id = c and spotify_id is null;
  if not found then return jsonb_build_object('status', 'gone'); end if;
  result := public.add_song(p_title, p_artist, p_spotify_id);
  if result ->> 'status' not in ('ok', 'exists') then raise exception 'match_failed'; end if;
  return result;
end $$;

-- Die erste gespeicherte Playlist gilt. p_replaces erlaubt nur den bewussten Austausch.
create function public.save_playlist(p_spotify_id text, p_replaces text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c uuid := private.require_couple(); cur text;
begin
  if p_spotify_id is null or p_spotify_id !~ '^[A-Za-z0-9]{22}$' then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform 1 from public.couples where id = c for update;
  select spotify_id into cur from public.playlists where couple_id = c;
  if cur is not null and cur is distinct from p_replaces then
    return jsonb_build_object('status', 'exists', 'spotify_id', cur);
  end if;
  delete from public.playlists where couple_id = c;
  insert into public.playlists (couple_id, created_by, spotify_id) values (c, u, p_spotify_id);
  return jsonb_build_object('status', 'ok', 'spotify_id', p_spotify_id);
end $$;

create function public.delete_account() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c uuid := private.my_couple();
begin
  if u is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.couples where id = c for update;
  delete from auth.users where id = u; -- löscht Profil, Haken und Platz im Paar mit
  delete from public.couples where id = c
    and not exists (select 1 from public.couple_members where couple_id = c);
  return jsonb_build_object('status', 'ok');
end $$;

create function public.export_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'exportiert_am', now(),
    'profil', (select to_jsonb(p) from public.profiles p where id = auth.uid()),
    'paar', (select to_jsonb(k) from public.couples k where id = private.my_couple()),
    'haken', (select coalesce(jsonb_agg(to_jsonb(h) order by day, slot), '[]')
              from public.checks h where couple_id = private.my_couple()),
    'lieder', (select coalesce(jsonb_agg(to_jsonb(l) order by created_at), '[]')
               from public.songs l where couple_id = private.my_couple() and removed_at is null),
    'getauscht', (select coalesce(jsonb_agg(to_jsonb(s) order by day, slot), '[]')
                  from public.swaps s where user_id = auth.uid()));
$$;

-- ---------------------------------------------------------------- Ausführrechte

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_couple() to authenticated;

revoke execute on function public.get_state(), public.save_profile(text, text),
  public.create_invite(), public.redeem_invite(text),
  public.set_check(date, smallint, boolean, timestamptz, timestamptz),
  public.set_swap(date, smallint, text, timestamptz), public.set_timezone(text, integer),
  public.add_song(text, text, text), public.remove_song(uuid),
  public.match_song(uuid, text, text, text), public.save_playlist(text, text),
  public.leave_couple(), public.delete_account(), public.export_data() from public, anon;
grant execute on function public.get_state(), public.save_profile(text, text),
  public.create_invite(), public.redeem_invite(text),
  public.set_check(date, smallint, boolean, timestamptz, timestamptz),
  public.set_swap(date, smallint, text, timestamptz), public.set_timezone(text, integer),
  public.add_song(text, text, text), public.remove_song(uuid),
  public.match_song(uuid, text, text, text), public.save_playlist(text, text),
  public.leave_couple(), public.delete_account(), public.export_data() to authenticated;
