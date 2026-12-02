-- Serpantina — initial schema (stage 4)
-- Run once in Supabase → SQL Editor. Safe to read top to bottom:
--   profiles · bikes · rides (PostGIS) · likes · comments · follows
-- Every table has Row Level Security: anyone signed in can READ what is
-- visible to them, but each user can only CHANGE their own rows.

create extension if not exists postgis with schema extensions;

-- ─────────────────────────────────────────────────────────────
-- Profiles: one per account, created automatically on sign-up
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text unique check (username ~ '^[a-z0-9_.]{3,24}$'),
  display_name text not null default '' check (char_length(display_name) <= 50),
  city         text check (char_length(city) <= 60),
  created_at   timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'Rider'), 50)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- Bikes (the garage)
-- ─────────────────────────────────────────────────────────────
create table public.bikes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  year       smallint check (year between 1900 and 2100),
  note       text check (char_length(note) <= 120),
  is_main    boolean not null default false,
  created_at timestamptz not null default now()
);
create index bikes_user_idx on public.bikes (user_id);

-- ─────────────────────────────────────────────────────────────
-- Rides
--   local_id  = the id the ride has on the phone, so uploading the same
--               ride twice updates it instead of making a duplicate
--   path      = the GPS line, split at pauses (MultiLineString)
--   start_point = where it starts, for "rides near me" in Discover
-- ─────────────────────────────────────────────────────────────
create table public.rides (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  local_id      text not null,
  title         text not null check (char_length(title) between 1 and 80),
  bike_id       uuid references public.bikes (id) on delete set null,
  bike_name     text,
  started_at    timestamptz not null,
  ended_at      timestamptz,
  distance_m    real not null default 0,
  moving_sec    real not null default 0,
  elapsed_sec   real not null default 0,
  max_speed_kmh real not null default 0,
  climb_m       real not null default 0,
  max_lean_deg  real not null default 0,
  curviness     smallint check (curviness between 1 and 5),
  tags          text[] not null default '{}',
  visibility    text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  path          extensions.geography(MultiLineString, 4326),
  start_point   extensions.geography(Point, 4326),
  preview       jsonb,
  elevation     jsonb,
  created_at    timestamptz not null default now(),
  unique (user_id, local_id)
);
create index rides_user_started_idx on public.rides (user_id, started_at desc);
create index rides_started_idx on public.rides (started_at desc);
create index rides_start_point_idx on public.rides using gist (start_point);

-- ─────────────────────────────────────────────────────────────
-- Social
-- ─────────────────────────────────────────────────────────────
create table public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);

create table public.likes (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  ride_id    uuid not null references public.rides (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, ride_id)
);
create index likes_ride_idx on public.likes (ride_id);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  ride_id    uuid not null references public.rides (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_ride_idx on public.comments (ride_id, created_at);

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- (already switched on for new tables by the project setting;
--  turned on here too so the file works on any project)
-- ─────────────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.bikes    enable row level security;
alter table public.rides    enable row level security;
alter table public.follows  enable row level security;
alter table public.likes    enable row level security;
alter table public.comments enable row level security;

-- Profiles: everyone signed in can see riders; you edit only yourself.
-- (Rows are created by the sign-up trigger, so there is no insert policy.)
create policy "profiles: read" on public.profiles
  for select to authenticated using (true);
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Bikes: visible to everyone signed in (shown on profiles); edit only yours.
create policy "bikes: read" on public.bikes
  for select to authenticated using (true);
create policy "bikes: insert own" on public.bikes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "bikes: update own" on public.bikes
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "bikes: delete own" on public.bikes
  for delete to authenticated using (user_id = (select auth.uid()));

-- Rides: yours always; others' if public, or "followers" and you follow them.
create policy "rides: read visible" on public.rides
  for select to authenticated using (
    user_id = (select auth.uid())
    or visibility = 'public'
    or (
      visibility = 'followers'
      and exists (
        select 1 from public.follows f
        where f.follower_id = (select auth.uid()) and f.following_id = rides.user_id
      )
    )
  );
create policy "rides: insert own" on public.rides
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "rides: update own" on public.rides
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "rides: delete own" on public.rides
  for delete to authenticated using (user_id = (select auth.uid()));

-- Follows: public lists; you can only follow / unfollow as yourself.
create policy "follows: read" on public.follows
  for select to authenticated using (true);
create policy "follows: follow" on public.follows
  for insert to authenticated with check (follower_id = (select auth.uid()));
create policy "follows: unfollow" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

-- Likes & comments: only on rides you are allowed to see
-- (the sub-select on rides is itself filtered by the rides policy above).
create policy "likes: read" on public.likes
  for select to authenticated using (exists (select 1 from public.rides r where r.id = ride_id));
create policy "likes: like" on public.likes
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.rides r where r.id = ride_id)
  );
create policy "likes: unlike" on public.likes
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "comments: read" on public.comments
  for select to authenticated using (exists (select 1 from public.rides r where r.id = ride_id));
create policy "comments: write" on public.comments
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.rides r where r.id = ride_id)
  );
create policy "comments: edit own" on public.comments
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- You can delete your own comments, and any comment on your own ride.
create policy "comments: delete" on public.comments
  for delete to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.rides r where r.id = ride_id and r.user_id = (select auth.uid()))
  );
