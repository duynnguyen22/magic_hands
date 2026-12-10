-- Gesture Rush Daily challenge board. Everyone playing a UTC day's daily gets the same seed (src/game/dailyChallenge.js);
-- a round submitted with p_day also counts on that day's board. Rounds without p_day work exactly as before, so a page
-- built before this migration keeps working against it.
alter table public.scores add column day date;
create index scores_env_day_score_idx on public.scores (env, day, score desc, created_at) where day is not null;

-- The return type changes (two more columns), so the old function is replaced, not overloaded: a 4-argument call
-- still resolves here through p_day's default.
drop function public.submit_score(text, integer, integer, text);

create function public.submit_score(p_name text, p_score integer, p_hits integer, p_env text, p_day date default null)
returns table (player_rank bigint, player_count bigint, day_rank bigint, day_count bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Mirrors src/config.js (PLAYER_NAMES, LEADERBOARD.MAX_HITS) and src/game/maxScore.js (scoreBounds);
  -- supabase/leaderboardSql.test.js fails when they drift apart.
  adjectives constant text[] := array['Jolly', 'Frosty', 'Merry', 'Snowy', 'Sparkly', 'Cosy', 'Twinkly', 'Sleepy', 'Speedy', 'Giggly', 'Brave', 'Fuzzy'];
  nouns constant text[] := array['Elf', 'Reindeer', 'Snowman', 'Penguin', 'Owl', 'Fox', 'Gingerbread', 'Robin', 'Moose', 'Yeti', 'Otter', 'Pinecone'];
  max_number constant integer := 99;
  max_hits constant integer := 120;
  max_per_hit constant integer := 800;
  max_bonuses constant integer := 7;
  bonus_extra constant integer := 1600;
  -- Server-only cap on all players together: a round takes over a minute, so this is 60 players finishing in
  -- the same minute. A script looping the publishable key can't flood the board or grow the table unbounded.
  max_per_minute constant integer := 60;
  utc_today constant date := (now() at time zone 'utc')::date;
  parts text[];
  my_best integer;
  my_day_best integer;
begin
  parts := regexp_match(p_name, '^([A-Za-z]+) ([A-Za-z]+) ([1-9][0-9]?)$');
  if parts is null or not (parts[1] = any (adjectives)) or not (parts[2] = any (nouns))
     or parts[3]::integer > max_number then
    raise exception 'not a preset name' using errcode = '22023';
  end if;
  if p_env is null or p_env not in ('production', 'preview', 'development') then
    raise exception 'unknown env' using errcode = '22023';
  end if;
  -- Hits first, in their own IF: OR has no promised order, and the bound below must never see a huge p_hits.
  if p_hits is null or p_hits < 0 or p_hits > max_hits then
    raise exception 'impossible score' using errcode = '22023';
  end if;
  if p_score is null or p_score < 0
     or p_score > p_hits * max_per_hit + least(p_hits, max_bonuses) * bonus_extra then
    raise exception 'impossible score' using errcode = '22023';
  end if;
  -- Only today's daily, or yesterday's for a round that started before midnight UTC: no posting to old boards.
  if p_day is not null and p_day not between utc_today - 1 and utc_today then
    raise exception 'not a current daily' using errcode = '22023';
  end if;
  if (select count(*) from public.scores s where s.created_at > now() - interval '1 minute') >= max_per_minute then
    raise exception 'too many scores' using errcode = '54000';
  end if;
  insert into public.scores (name, score, hits, env, day) values (p_name, p_score, p_hits, p_env, p_day);
  select max(s.score) into my_best from public.scores s where s.env = p_env and s.name = p_name;
  if p_day is not null then
    select max(s.score) into my_day_best from public.scores s where s.env = p_env and s.day = p_day and s.name = p_name;
  end if;
  -- Rank among players: 1 + the names whose best beats this player's best; count: the names in this env (or that day).
  return query
    select (select count(*) from (
              select s.name from public.scores s where s.env = p_env group by s.name having max(s.score) > my_best
            ) better) + 1,
           (select count(distinct s.name) from public.scores s where s.env = p_env),
           case when p_day is null then null else (select count(*) from (
              select s.name from public.scores s where s.env = p_env and s.day = p_day
              group by s.name having max(s.score) > my_day_best
            ) day_better) + 1 end,
           case when p_day is null then null
                else (select count(distinct s.name) from public.scores s where s.env = p_env and s.day = p_day) end;
end;
$$;

create or replace function public.top_daily_scores(p_env text, p_day date, p_limit integer default 10)
returns table (name text, score integer)
language sql
stable
security definer
set search_path = ''
as $$
  -- Each name's best round that day (ties: the earliest), then the best of those.
  select b.name, b.score from (
    select distinct on (s.name) s.name, s.score, s.created_at from public.scores s
    where s.env = p_env and s.day = p_day
    order by s.name, s.score desc, s.created_at asc
  ) b
  order by b.score desc, b.created_at asc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

revoke all on function public.submit_score(text, integer, integer, text, date) from public;
grant execute on function public.submit_score(text, integer, integer, text, date) to anon;
revoke all on function public.top_daily_scores(text, date, integer) from public;
grant execute on function public.top_daily_scores(text, date, integer) to anon;
