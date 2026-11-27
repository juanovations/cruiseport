-- Cruiseport database (Supabase / Postgres)
-- Run this once in the Supabase dashboard: SQL Editor > New query > paste > Run.

-- ---------- Profiles ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 24),
  age         int  not null check (age between 18 and 99),
  gender      text not null check (gender in ('m','w')),   -- a cruise is always one woman and one man
  city        text default '' check (char_length(city) <= 40),
  bio         text default '' check (char_length(bio) <= 200),
  job         text default '' check (char_length(job) <= 50),
  edu         text default '' check (char_length(edu) <= 50),
  tags        text default '' check (char_length(tags) <= 80),
  photo_path  text,             -- storage: photos/<uid>/...
  video_path  text,             -- storage: videos/<uid>/...
  voice_path  text,             -- storage: voices/<uid>/...
  socials     jsonb not null default '{}'::jsonb,   -- {ig, fb, tt, sc} usernames
  is_public   boolean not null default true,
  min_age     int not null default 18,
  max_age     int not null default 99,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "members read public profiles" on public.profiles for select to authenticated using (is_public or id = auth.uid());
create policy "insert own profile"  on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "update own profile"  on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "delete own profile"  on public.profiles for delete to authenticated using (id = auth.uid());

-- ---------- Votes (each person's votes stay private; only totals are shared) ----------
create table if not exists public.votes (
  voter   uuid not null references auth.users(id) on delete cascade,
  man     uuid not null references public.profiles(id) on delete cascade,
  woman   uuid not null references public.profiles(id) on delete cascade,
  value   smallint not null check (value in (-1, 1)),   -- -1 Heartbreak, 1 Happiness
  created_at timestamptz not null default now(),
  primary key (voter, man, woman),
  check (voter <> man and voter <> woman)                -- nobody votes on their own couples
);
alter table public.votes enable row level security;
create policy "read own votes"   on public.votes for select to authenticated using (voter = auth.uid());
create policy "cast own votes"   on public.votes for insert to authenticated with check (voter = auth.uid());
create policy "change own votes" on public.votes for update to authenticated using (voter = auth.uid()) with check (voter = auth.uid());
create policy "undo own votes"   on public.votes for delete to authenticated using (voter = auth.uid());

-- Only a real woman + man pair can be voted on
create or replace function public.check_pair() returns trigger language plpgsql as $$
begin
  if (select gender from public.profiles where id = new.man) <> 'm'
     or (select gender from public.profiles where id = new.woman) <> 'w' then
    raise exception 'A cruise is always one woman and one man';
  end if;
  return new;
end $$;
drop trigger if exists votes_pair_check on public.votes;
create trigger votes_pair_check before insert or update on public.votes for each row execute function public.check_pair();

-- Shared totals per couple (no voter identities exposed)
create or replace function public.couple_tallies()
returns table (man uuid, woman uuid, yes bigint, total bigint)
language sql security definer set search_path = public stable as $$
  select man, woman, count(*) filter (where value = 1), count(*) from public.votes group by man, woman
$$;
grant execute on function public.couple_tallies() to authenticated;

-- A couple is a "cruise" once 3+ people vote and 60%+ choose Happiness
create or replace function public.is_cruise(a uuid, b uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select coalesce((
    select count(*) >= 3 and (count(*) filter (where value = 1))::float / count(*) >= 0.6
    from public.votes
    where (man = a and woman = b) or (man = b and woman = a)
  ), false)
$$;
grant execute on function public.is_cruise(uuid, uuid) to authenticated;

-- ---------- Suggestions ("Make a cruise" / Dancing CruiseMates Game) ----------
create table if not exists public.suggestions (
  id          bigint generated always as identity primary key,
  by_user     uuid not null references auth.users(id) on delete cascade,
  man         uuid not null references public.profiles(id) on delete cascade,
  woman       uuid not null references public.profiles(id) on delete cascade,
  to_all      boolean not null default true,
  recipients  uuid[] not null default '{}',
  created_at  timestamptz not null default now()
);
alter table public.suggestions enable row level security;
create policy "see suggestions sent to me" on public.suggestions for select to authenticated
  using (by_user = auth.uid() or to_all or auth.uid() = any(recipients));
create policy "send suggestions" on public.suggestions for insert to authenticated with check (by_user = auth.uid());
drop trigger if exists suggestions_pair_check on public.suggestions;
create trigger suggestions_pair_check before insert on public.suggestions for each row execute function public.check_pair();

-- ---------- Blocks, unmatches and reports ----------
create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  kind    text not null default 'block' check (kind in ('block','uncruise')),
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
create policy "manage my blocks" on public.blocks for all to authenticated using (blocker = auth.uid()) with check (blocker = auth.uid());

-- ---------- Private messages (only between two people the crowd cruised) ----------
create table if not exists public.messages (
  id          bigint generated always as identity primary key,
  sender      uuid not null references auth.users(id) on delete cascade,
  recipient   uuid not null references auth.users(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
alter table public.messages enable row level security;
create policy "read my conversations" on public.messages for select to authenticated using (auth.uid() in (sender, recipient));
create policy "message my cruises" on public.messages for insert to authenticated
  with check (sender = auth.uid() and public.is_cruise(sender, recipient)
              and not exists (select 1 from public.blocks where (blocker = recipient and blocked = sender) or (blocker = sender and blocked = recipient)));

create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  reporter   uuid not null references auth.users(id) on delete cascade,
  reported   uuid not null references auth.users(id) on delete cascade,
  reason     text default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "file reports" on public.reports for insert to authenticated with check (reporter = auth.uid());
-- (Reports are read by ClubBooks staff in the Supabase dashboard; members can't read them.)

-- Realtime for chat
alter publication supabase_realtime add table public.messages;

-- ---------- Storage: photos, dance videos, voice greetings ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', true, 5242880,  array['image/jpeg','image/png','image/heic','image/webp']),
  ('videos', 'videos', true, 20971520, array['video/mp4','video/quicktime']),
  ('voices', 'voices', true, 2097152,  array['audio/mp4','audio/m4a','audio/x-m4a','audio/aac','audio/mpeg'])
on conflict (id) do nothing;

-- Each member may only write inside their own folder: <bucket>/<their user id>/...
create policy "upload own media" on storage.objects for insert to authenticated
  with check (bucket_id in ('photos','videos','voices') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "replace own media" on storage.objects for update to authenticated
  using (bucket_id in ('photos','videos','voices') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own media" on storage.objects for delete to authenticated
  using (bucket_id in ('photos','videos','voices') and (storage.foldername(name))[1] = auth.uid()::text);
