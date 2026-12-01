-- Mind on Trial game: database setup for Supabase (free plan).
-- How to use: in Supabase, open "SQL Editor", paste this whole file, and press Run.
-- No personal data is stored: nicknames only, and random Passport codes.

-- 1. Rooms: room code, case, current step
create table if not exists rooms (
  code text primary key,
  case_id text not null,
  step int not null default -1,          -- -1 means the lobby
  phase text not null default 'show',    -- 'show' or 'results'
  created_at timestamptz not null default now()
);

-- Host keys are kept apart, so nobody can read them.
create table if not exists room_secrets (
  code text primary key references rooms(code) on delete cascade,
  host_key text not null
);

-- 2. Players: nickname, role, Passport code
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references rooms(code) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 20),
  role text not null,
  passport text not null,
  joined_at timestamptz not null default now()
);
create index if not exists players_room on players(room_code);

-- 3. Answers: player, step, vote or game result
create table if not exists answers (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references rooms(code) on delete cascade,
  player_id uuid not null references players(id) on delete cascade,
  step_id text not null,
  value text not null check (char_length(value) <= 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_id, step_id)
);
create index if not exists answers_room on answers(room_code);
-- Update for older databases: allow longer answers, for Write the Ruling (up to 1500 letters).
alter table answers drop constraint if exists answers_value_check;
alter table answers add constraint answers_value_check check (char_length(value) <= 1500);

-- 4. Feedback: answers to the three end questions (used in a later build)
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references rooms(code) on delete cascade,
  player_id uuid references players(id) on delete set null,
  question text not null,
  answer text not null check (char_length(answer) <= 1000),
  created_at timestamptz not null default now()
);

-- 5. Stamps: Passport stamps collected across events (used for certificates later)
create table if not exists stamps (
  id uuid primary key default gen_random_uuid(),
  passport text not null,
  stamp text not null,
  room_code text references rooms(code) on delete set null,
  created_at timestamptz not null default now(),
  unique (passport, stamp, room_code)
);
create index if not exists stamps_passport on stamps(passport);

-- Safety rules: the public may READ rooms, players (without Passport), and answers.
-- All changes go through the functions below, which check the host key or Passport.
alter table rooms enable row level security;
alter table room_secrets enable row level security;
alter table players enable row level security;
alter table answers enable row level security;
alter table feedback enable row level security;
alter table stamps enable row level security;

drop policy if exists "read rooms" on rooms;
create policy "read rooms" on rooms for select using (true);
drop policy if exists "read players" on players;
create policy "read players" on players for select using (true);
drop policy if exists "read answers" on answers;
create policy "read answers" on answers for select using (true);

revoke all on room_secrets from anon, authenticated;
revoke all on feedback from anon, authenticated;
revoke all on stamps from anon, authenticated;
revoke all on players from anon, authenticated;
grant select (id, room_code, nickname, role, joined_at) on players to anon, authenticated;
revoke insert, update, delete on rooms, answers from anon, authenticated;
grant select on rooms, answers to anon, authenticated;

-- Create a room. Returns the room code and a secret host key.
create or replace function create_room(p_case_id text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_key text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  i int;
begin
  loop
    v_code := '';
    for i in 1..5 loop
      v_code := v_code || substr(v_letters, 1 + floor(random() * length(v_letters))::int, 1);
    end loop;
    exit when not exists (select 1 from rooms where code = v_code);
  end loop;
  insert into rooms(code, case_id) values (v_code, p_case_id);
  insert into room_secrets(code, host_key) values (v_code, v_key);
  return json_build_object('code', v_code, 'host_key', v_key);
end $$;

-- Host moves to a step.
create or replace function set_step(p_code text, p_host_key text, p_step int, p_phase text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from room_secrets where code = p_code and host_key = p_host_key) then
    raise exception 'Only the host can change the step.';
  end if;
  update rooms set step = p_step, phase = p_phase where code = p_code;
end $$;

-- A player joins. The role is picked here, one player at a time, so roles stay fair.
-- Same rule as src/lib/roles.js. A returning player can bring their Passport code.
drop function if exists join_room(text, text, jsonb);
create or replace function join_room(p_code text, p_nickname text, p_roles jsonb, p_passport text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  v_round int := 1;
  v_r jsonb;
  v_have int;
  v_max int;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_passport text := '';
  v_player players;
  i int;
begin
  perform 1 from rooms where code = p_code for update;
  if not found then raise exception 'No game has this code. Please check the code.'; end if;
  if position('@' in p_nickname) > 0 then raise exception 'Please do not use an email address.'; end if;

  if p_passport is not null and p_passport <> '' then
    if not exists (select 1 from players where passport = p_passport)
       and not exists (select 1 from stamps where passport = p_passport) then
      raise exception 'We could not find this Passport code. Please check it, or leave it empty.';
    end if;
    v_passport := p_passport;
  else
    for i in 1..8 loop
      v_passport := v_passport || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
  end if;

  if jsonb_array_length(coalesce(p_roles, '[]'::jsonb)) = 0 then
    v_role := 'player';
  else
    while v_role is null and v_round < 10000 loop
      for v_r in select * from jsonb_array_elements(p_roles) loop
        select count(*) into v_have from players where room_code = p_code and role = v_r->>'id';
        v_max := coalesce((v_r->>'max')::int, 0);
        if v_have < v_round and (v_max = 0 or v_have < v_max) then
          v_role := v_r->>'id';
          exit;
        end if;
      end loop;
      v_round := v_round + 1;
    end loop;
  end if;

  insert into players(room_code, nickname, role, passport)
  values (p_code, trim(p_nickname), coalesce(v_role, 'player'), v_passport)
  returning * into v_player;
  return row_to_json(v_player);
end $$;

-- A player checks who they are after a page refresh.
create or replace function get_me(p_player_id uuid, p_passport text)
returns json language sql security definer set search_path = public as $$
  select row_to_json(p) from players p where p.id = p_player_id and p.passport = p_passport;
$$;

-- Host changes a player's role.
create or replace function set_role(p_code text, p_host_key text, p_player_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from room_secrets where code = p_code and host_key = p_host_key) then
    raise exception 'Only the host can change roles.';
  end if;
  update players set role = p_role where id = p_player_id and room_code = p_code;
end $$;

-- A player saves a vote. Voting again replaces the old vote.
create or replace function submit_answer(p_code text, p_player_id uuid, p_passport text, p_step_id text, p_value text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from players where id = p_player_id and passport = p_passport and room_code = p_code) then
    raise exception 'We could not find you in this game. Please join again.';
  end if;
  insert into answers(room_code, player_id, step_id, value)
  values (p_code, p_player_id, p_step_id, p_value)
  on conflict (player_id, step_id) do update set value = excluded.value, updated_at = now();
end $$;

-- The stamps on one Passport.
create or replace function get_stamps(p_passport text)
returns json language sql security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('stamp', stamp, 'room_code', room_code, 'created_at', created_at) order by created_at), '[]'::json)
  from stamps where passport = p_passport;
$$;

-- Give a player a stamp for this event. Giving the same stamp twice does nothing.
create or replace function add_stamp(p_code text, p_player_id uuid, p_passport text, p_stamp text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from players where id = p_player_id and passport = p_passport and room_code = p_code) then
    raise exception 'We could not find you in this game. Please join again.';
  end if;
  if char_length(p_stamp) > 60 then raise exception 'Stamp name is too long.'; end if;
  insert into stamps(passport, stamp, room_code) values (p_passport, p_stamp, p_code)
  on conflict (passport, stamp, room_code) do nothing;
  return get_stamps(p_passport);
end $$;

-- Save the feedback answers. Also marks the player as finished, so the host can count.
create or replace function submit_feedback(p_code text, p_player_id uuid, p_passport text, p_step_id text, p_answers jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_a jsonb;
begin
  if not exists (select 1 from players where id = p_player_id and passport = p_passport and room_code = p_code) then
    raise exception 'We could not find you in this game. Please join again.';
  end if;
  delete from feedback where player_id = p_player_id and room_code = p_code;
  for v_a in select * from jsonb_array_elements(p_answers) loop
    insert into feedback(room_code, player_id, question, answer)
    values (p_code, p_player_id, left(v_a->>'q', 300), left(coalesce(v_a->>'a', ''), 1000));
  end loop;
  insert into answers(room_code, player_id, step_id, value)
  values (p_code, p_player_id, p_step_id, 'done')
  on conflict (player_id, step_id) do update set value = 'done', updated_at = now();
end $$;

grant execute on function create_room(text), set_step(text, text, int, text),
  join_room(text, text, jsonb, text), get_stamps(text), add_stamp(text, uuid, text, text),
  submit_feedback(text, uuid, text, text, jsonb), get_me(uuid, text), set_role(text, text, uuid, text),
  submit_answer(text, uuid, text, text, text) to anon, authenticated;

-- Live updates: turn them on for these three lists.
do $$ begin
  begin alter publication supabase_realtime add table rooms; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table players; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table answers; exception when duplicate_object then null; end;
end $$;
