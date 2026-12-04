-- Gesture Rush leaderboard (docs/superpowers/plans/2026-12-04-phase3-leaderboard-rating.md).
-- Nobody, anon included, reads or writes public.scores directly; the page calls the two functions below.
create table public.scores (
  id bigint generated always as identity primary key,
  name text not null,
  score integer not null check (score >= 0),
  hits integer not null check (hits >= 0),
  env text not null check (env in ('production', 'preview', 'development')),
  created_at timestamptz not null default now()
);
create index scores_env_score_idx on public.scores (env, score desc, created_at);
alter table public.scores enable row level security;
revoke all on public.scores from anon, authenticated;

create or replace function public.submit_score(p_name text, p_score integer, p_hits integer, p_env text)
returns table (player_rank bigint, player_count bigint)
language plpgsql
security definer
set search_path = public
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
  parts text[];
begin
  parts := regexp_match(p_name, '^([A-Za-z]+) ([A-Za-z]+) ([1-9][0-9]?)$');
  if parts is null or not (parts[1] = any (adjectives)) or not (parts[2] = any (nouns))
     or parts[3]::integer > max_number then
    raise exception 'not a preset name' using errcode = '22023';
  end if;
  if p_env is null or p_env not in ('production', 'preview', 'development') then
    raise exception 'unknown env' using errcode = '22023';
  end if;
  if p_hits is null or p_score is null or p_hits < 0 or p_hits > max_hits or p_score < 0
     or p_score > p_hits * max_per_hit + least(p_hits, max_bonuses) * bonus_extra then
    raise exception 'impossible score' using errcode = '22023';
  end if;
  insert into public.scores (name, score, hits, env) values (p_name, p_score, p_hits, p_env);
  return query
    select (select count(*) from public.scores s where s.env = p_env and s.score > p_score) + 1,
           (select count(*) from public.scores s where s.env = p_env);
end;
$$;

create or replace function public.top_scores(p_env text, p_limit integer default 10)
returns table (name text, score integer)
language sql
stable
security definer
set search_path = public
as $$
  select s.name, s.score from public.scores s
  where s.env = p_env
  order by s.score desc, s.created_at asc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

revoke all on function public.submit_score(text, integer, integer, text) from public;
grant execute on function public.submit_score(text, integer, integer, text) to anon;
revoke all on function public.top_scores(text, integer) from public;
grant execute on function public.top_scores(text, integer) to anon;
