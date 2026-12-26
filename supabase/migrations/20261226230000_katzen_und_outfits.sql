-- Katzen statt Obst: Die Figur ist jetzt eine Fellfarbe, dazu kommen Outfits und eigene Styles.

alter table public.profiles drop constraint profiles_mascot_check;
update public.profiles set mascot = case mascot when 'birne' then 'grau' else 'rot' end;
alter table public.profiles add constraint profiles_mascot_check
  check (mascot in ('rot', 'grau', 'schwarz', 'weiss', 'glueck', 'siam', 'smoking', 'creme'));

-- Erlaubt ist z. B. {"kopf": {"teil": "krone", "farbe": "sonne"}}. Welche Teile es gibt, weiß die App.
create function private.valid_outfit(o jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(o) is distinct from 'object' then false else not exists (
    select 1 from jsonb_each(o) e
    where e.key not in ('kopf', 'gesicht', 'hals', 'oberteil', 'ruecken')
       or jsonb_typeof(e.value) <> 'object'
       or coalesce(e.value ->> 'teil', '') !~ '^[a-z]{1,24}$'
       or coalesce(e.value ->> 'farbe', '') !~ '^[a-z]{1,24}$'
       or (e.value - 'teil' - 'farbe') <> '{}'::jsonb) end;
$$;

alter table public.profiles add column outfit jsonb not null default '{}'
  check (private.valid_outfit(outfit));

create table public.styles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  outfit jsonb not null check (private.valid_outfit(outfit)),
  created_at timestamptz not null default now()
);
create index on public.styles (user_id);
alter table public.styles enable row level security;
revoke all on public.styles from anon, authenticated;
grant select on public.styles to authenticated;
create policy "nur meine" on public.styles for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.save_profile(p_name text, p_mascot text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); n text := btrim(regexp_replace(p_name, '\s+', ' ', 'g'));
begin
  if n is null or char_length(n) not between 1 and 30 or p_mascot is null or p_mascot not in
     ('rot', 'grau', 'schwarz', 'weiss', 'glueck', 'siam', 'smoking', 'creme') then
    return jsonb_build_object('status', 'invalid');
  end if;
  -- Sperrt das Paar, falls beide im selben Moment dieselbe Katze wählen.
  perform 1 from public.couples where id = private.my_couple() for update;
  if exists (select 1 from public.couple_members m join public.profiles p on p.id = m.user_id
             where m.couple_id = private.my_couple() and p.id <> u and p.mascot = p_mascot) then
    return jsonb_build_object('status', 'taken');
  end if;
  insert into public.profiles (id, display_name, mascot) values (u, n, p_mascot)
    on conflict (id) do update set display_name = excluded.display_name, mascot = excluded.mascot;
  -- Doppelt getippt? Der zweite Aufruf wartet hier und legt kein zweites Paar an.
  perform 1 from public.profiles where id = u for update;
  if not exists (select 1 from public.couple_members where user_id = u) then
    perform private.new_couple(u);
  end if;
  return jsonb_build_object('status', 'ok');
end $$;

create function public.set_outfit(p_outfit jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.valid_outfit(p_outfit) then return jsonb_build_object('status', 'invalid'); end if;
  update public.profiles set outfit = p_outfit where id = auth.uid();
  return jsonb_build_object('status', 'ok');
end $$;

create function public.save_style(p_name text, p_outfit jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); n text := btrim(coalesce(p_name, ''));
begin
  if char_length(n) not between 1 and 24 or not private.valid_outfit(p_outfit) then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform 1 from public.profiles where id = u for update;
  if (select count(*) from public.styles where user_id = u) >= 24 then
    return jsonb_build_object('status', 'full');
  end if;
  insert into public.styles (user_id, name, outfit) values (u, n, p_outfit);
  return jsonb_build_object('status', 'ok');
end $$;

create function public.delete_style(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.styles where id = p_id and user_id = auth.uid();
  return jsonb_build_object('status', 'ok');
end $$;

create or replace function public.get_state() returns jsonb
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
                  'mascot', p.mascot, 'outfit', p.outfit) order by m.seat)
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
    'styles', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name,
                 'outfit', outfit) order by created_at, id), '[]')
               from public.styles where user_id = u),
    'joint_days', (select coalesce(jsonb_agg(day order by day), '[]') from (
                     select distinct day from (
                       select day, slot from public.checks
                       where couple_id = c and done group by day, slot having count(*) = 2) b) d)
  );
end $$;

create or replace function public.redeem_invite(p_code text) returns jsonb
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
  -- Gleiches Fell? Dann bekommt die neue Katze das nächste freie.
  update public.profiles p set mascot = case o.mascot when 'rot' then 'grau' else 'rot' end
    from public.couple_members m join public.profiles o on o.id = m.user_id
    where p.id = u and m.couple_id = i.couple_id and o.id <> u and o.mascot = p.mascot;
  delete from private.invite_attempts where user_id = u;
  return jsonb_build_object('status', 'ok');
end $$;

create or replace function public.export_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'exportiert_am', now(),
    'profil', (select to_jsonb(p) from public.profiles p where id = auth.uid()),
    'paar', (select to_jsonb(k) from public.couples k where id = private.my_couple()),
    'haken', (select coalesce(jsonb_agg(to_jsonb(h) order by day, slot), '[]')
              from public.checks h where couple_id = private.my_couple()),
    'lieder', (select coalesce(jsonb_agg(to_jsonb(l) order by created_at), '[]')
               from public.songs l where couple_id = private.my_couple() and removed_at is null),
    'styles', (select coalesce(jsonb_agg(to_jsonb(y) order by created_at), '[]')
               from public.styles y where user_id = auth.uid()),
    'getauscht', (select coalesce(jsonb_agg(to_jsonb(s) order by day, slot), '[]')
                  from public.swaps s where user_id = auth.uid()));
$$;

revoke execute on function private.valid_outfit(jsonb) from public, anon, authenticated;
revoke execute on function public.set_outfit(jsonb), public.save_style(text, jsonb),
  public.delete_style(uuid) from public, anon;
grant execute on function public.set_outfit(jsonb), public.save_style(text, jsonb),
  public.delete_style(uuid) to authenticated;
