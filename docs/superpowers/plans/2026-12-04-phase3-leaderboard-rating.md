# Phase 3: Gesture Rush leaderboard and 2-tap rating

**Spec:** [2026-12-03-product-test-launch.md](2026-12-03-product-test-launch.md), phase 3. The deliverables are a top 10
plus your rank on the results screen, preset names, and a 2-tap 😀😐🙁 rating. Exit condition: "A score saves through a function that checks it against the maximum possible score; a rating lands in the events table."

**Branch:** `feature/leaderboard-rating`, stacked on `feature/first-30s` (PR #8).
**Worktree:** `/Users/nguyenduy/Desktop/magicHands/.claude/worktrees/phase3`. Run every command there.

## Decisions

- **Scores** live in a Supabase `scores` table. Nobody, `anon` included, can read or write it directly. The page
  goes through two RPCs:
  - `submit_score` checks the preset name and the maximum possible score, inserts the row, and returns your rank.
  - `top_scores` returns the top 10.
  - Each row carries `env` (`production` | `preview` | `development`), so test rounds never mix with real ones.
- **Names** are preset: `<Adjective> <Noun> <1-99>`, e.g. "Jolly Elf 42". There's no free text, so nothing needs
  moderating. A name is made once per browser, kept in localStorage, and can be re-rolled with 🎲.
- **The maximum possible score** for `hits` hits is `hits × maxPerHit + min(hits, maxBonuses) × bonusExtra`,
  computed from the GAME rules. Hits are also capped at `LEADERBOARD.MAX_HITS`.
- **Keyboard-only players** see the board but don't post: keys are far faster than hands.
- **Challenge links** now carry the player's name (`n=`), so the friend sees "Jolly Elf 42 scored 840".
- **The rating** shows on the results screen until it's answered once per browser. One tap sends
  `rating_given {value}` to the events table and shows thanks.

## Global Constraints

- Follow `AGENTS.md` (repo root). The binding rules:
  - Files ≤ 200 lines, functions ≤ 40 lines.
  - Layer imports go one way. `game/` imports only `config`, `utils` and itself. `net/` imports only `config`.
    Only `main.js` touches DOM ids.
  - No magic numbers in logic: tuning goes in `config.js`, and shared tables use `Object.freeze`.
  - JSDoc on every export. `#private` fields.
  - Never swallow an error without a comment saying why.
  - User-facing text lives in `src/app/messages.js`.
  - Every pure module has a `*.test.js` next to it.
- **TDD:** write the failing test, run it, and see it fail for the right reason.
  - Commit the RED step as `test: …`, the GREEN step as `feat: …`, and any refactor as `refactor: …`.
  - End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- `npm run check` (tests + build) must pass at the end of every task.
- No new npm dependency. Don't push. Don't touch the Supabase project. SQL is only written to a file here.
- Existing style: see `src/net/createEventLog.js` (fetch injected, failures dropped with a comment),
  `src/app/practiceFlag.js` (localStorage helpers), and `src/app/createCoachFlow.js` (flows with fakes in tests).

## Task 1: Maximum possible score and leaderboard config

Files: `src/config.js`, `src/game/maxScore.js`, `src/game/maxScore.test.js`.

1. Append to `src/config.js`, after `GAME`:

```js
/** 🏆 Gesture Rush leaderboard: Supabase RPCs from supabase/migrations/20261204000000_leaderboard.sql. */
export const LEADERBOARD = Object.freeze({
  SUBMIT_PATH: '/rest/v1/rpc/submit_score',
  TOP_PATH: '/rest/v1/rpc/top_scores',
  TOP_COUNT: 10,     // names shown on the results screen
  MAX_HITS: 120,     // a held gesture fires after ~0.35 s; one hit per 0.5 s for 60 s is beyond any hand
});

/** Preset leaderboard names, "<Adjective> <Noun> <1..MAX_NUMBER>": no free text to moderate. */
export const PLAYER_NAMES = Object.freeze({
  ADJECTIVES: Object.freeze(['Jolly', 'Frosty', 'Merry', 'Snowy', 'Sparkly', 'Cosy',
    'Twinkly', 'Sleepy', 'Speedy', 'Giggly', 'Brave', 'Fuzzy']),
  NOUNS: Object.freeze(['Elf', 'Reindeer', 'Snowman', 'Penguin', 'Owl', 'Fox',
    'Gingerbread', 'Robin', 'Moose', 'Yeti', 'Otter', 'Pinecone']),
  MAX_NUMBER: 99,
});
```

2. `src/game/maxScore.js` (pure; imports `GAME`, `LEADERBOARD` from config). Export three functions:
   - `scoreBounds(rules = GAME)` returns `{ maxPerHit, maxBonuses, bonusExtra }`.
     - `maxPerHit = (rules.BASE_POINTS + rules.SPEED_POINTS) × the highest multiplier in rules.MULTIPLIERS`.
       With today's GAME that's 800.
     - `maxBonuses = Math.floor((rules.ROUND_S - rules.BONUS_MIN_START_S) / rules.BONUS_GAP_S) + 1`. Today: 7.
     - `bonusExtra = maxPerHit × (rules.BONUS_FACTOR - 1)`. Today: 1600.
   - `maxPossibleScore(hits, rules = GAME)` returns
     `hits × maxPerHit + Math.min(hits, maxBonuses) × bonusExtra`.
   - `isPlausibleScore({ score, hits }, rules = GAME, maxHits = LEADERBOARD.MAX_HITS)` is true only when:
     - `score` and `hits` are integers;
     - `0 ≤ hits ≤ maxHits`;
     - `0 ≤ score ≤ maxPossibleScore(hits, rules)`.

3. Tests (`maxScore.test.js`):
   - `scoreBounds()` equals `{ maxPerHit: 800, maxBonuses: 7, bonusExtra: 1600 }` with the real GAME.
   - `maxPossibleScore(0) === 0`, `maxPossibleScore(1) === 2400`, `maxPossibleScore(10) === 19200`.
   - `isPlausibleScore`:
     - true for `{score: 840, hits: 7}`;
     - false for a score one over the maximum, negative values, non-integers, and `hits: 121`.
   - **Sanity check against the real game.** Drive a `new RushGame()` (real rules, seeds 1..20). Hit every target
     instantly with `game.offerAction` built from `game.target`: `{type:'spawn', item, at}` for item targets,
     `{type: target.kind}` for bonuses. Run `update(0.05)` between hits until results.
     - Assert `score ≤ maxPossibleScore(hits)` for each seed.
     - Read the score from the `onEnd` hook's stats.

## Task 2: Preset player names

Files: `src/app/playerName.js`, `src/app/playerName.test.js`.

Exports (storage key `'magicHands.playerName'`, `names` defaults to `PLAYER_NAMES` from config):

- `randomName(rng = Math.random, names)` returns `"<Adjective> <Noun> <n>"`.
  - The adjective and noun are picked with `rng`.
  - `n` is in `1..names.MAX_NUMBER`.
- `isPresetName(name, names)` is true only when:
  - the string matches exactly `^([A-Za-z]+) ([A-Za-z]+) ([1-9][0-9]?)$`;
  - the adjective is in `ADJECTIVES` and the noun in `NOUNS`;
  - the number is ≤ `MAX_NUMBER`.
- `loadPlayerName(storage, rng = Math.random, names)` returns the stored name when it is a preset name.
  - Otherwise it makes a `randomName`, saves it, and returns it.
  - Storage that throws: return a fresh random name without saving. The catch needs a comment saying why.
- `savePlayerName(name, storage)`: a storage that throws is ignored, with a comment.

Tests:
- an injected rng gives a known name (rng always 0 → `"Jolly Elf 1"`);
- `isPresetName` rejects:
  - unknown words, `"Jolly Elf 0"`, `"Jolly Elf 100"`, `"Jolly Elf 07"`, extra spaces, and non-strings;
  - with a `names` table whose `MAX_NUMBER` is 9: `"Jolly Elf 10"`;
- load keeps a valid stored name, replaces junk (and saves it), and survives throwing storage;
- every name `randomName` makes passes `isPresetName`. Loop the rng over 0, 0.5 and 0.999.

## Task 3: Supabase migration and the config sync test

Files: `supabase/migrations/20261204000000_leaderboard.sql`, `supabase/leaderboardSql.test.js`.

1. Write the migration exactly in this shape. Fill the arrays from `PLAYER_NAMES` and the constants from Task 1's
   values. The order must match config.

```sql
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
  adjectives constant text[] := array['Jolly', ...];
  nouns constant text[] := array['Elf', ...];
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
```

2. `supabase/leaderboardSql.test.js` reads the SQL file with `node:fs` and a path from `import.meta.url`. It
   checks, with small regexes:
   - the `adjectives` and `nouns` arrays equal `PLAYER_NAMES.ADJECTIVES` and `PLAYER_NAMES.NOUNS`, in order;
   - `max_number`, `max_hits`, `max_per_hit`, `max_bonuses` and `bonus_extra` equal `PLAYER_NAMES.MAX_NUMBER`,
     `LEADERBOARD.MAX_HITS` and `scoreBounds()`;
   - the SQL name regex matches the JS regex from Task 2. Export the pattern string from `playerName.js` as
     `PRESET_NAME_PATTERN` (a refactor commit), then compare.

   RED for this task: write the test first, with the SQL file missing (`ENOENT`). Make sure Vitest picks up
   `supabase/*.test.js`: the default include does.

## Task 4: Leaderboard client

Files: `src/net/createLeaderboard.js`, `src/net/createLeaderboard.test.js`.

`createLeaderboard({ url, key, env, fetch })` returns `{ isEnabled, submit, top }`. It imports only `LEADERBOARD`
from config.

- `isEnabled`: `Boolean(url && key)`.
- Request base: `url` without trailing slashes, plus the path. Headers:
  `{ apikey: key, 'Content-Type': 'application/json' }`. Method `POST`.
- `submit({ name, score, hits })` POSTs `SUBMIT_PATH` with body
  `{ p_name: name, p_score: score, p_hits: hits, p_env: env }`.
  - The response JSON is `[{ player_rank, player_count }]`. Resolve `{ rank: Number(player_rank), total: Number(player_count) }`.
- `top()` POSTs `TOP_PATH` with body `{ p_env: env, p_limit: LEADERBOARD.TOP_COUNT }`.
  - Resolve the JSON array mapped to `{ name: String, score: Number }`.
- Both resolve `null` and never reject when any of these happens: disabled (no fetch made), a non-ok response, a
  network error, a synchronous throw from fetch, or a body that isn't the expected shape. Drop failures the way
  `createEventLog` does, with a comment saying why: the results screen just shows "Leaderboard unavailable".

Tests mirror `createEventLog.test.js`: endpoint, method, headers, body, trailing-slash url, disabled, non-ok (500),
rejecting fetch, bad JSON shape, and the mapping of the response.

## Task 5: Leaderboard flow, round-end hook, challenge name, keyboard-only flag

Files:
- `src/app/createLeaderboardFlow.js` and its test (new);
- `src/app/createGameHooks.js` and test;
- `src/app/createChallengeFlow.js` and test;
- `src/app/createStartup.js` and test;
- `src/app/messages.js`.

1. `createLeaderboardFlow({ leaderboard, results, getName, rerollName, isKeyboardOnly })` returns `{ onRoundEnd }`.
   - At creation it wires `results.onRerollName(() => results.setName(rerollName()))`.
   - `async onRoundEnd({ score, hits })`:
     - If `!leaderboard.isEnabled`: `results.hideLeaderboard()`, then return.
     - Otherwise `results.showLeaderboardLoading(getName())`.
     - Post with `leaderboard.submit({ name: getName(), score, hits })`, unless `isKeyboardOnly()` or
       `!isPlausibleScore({ score, hits })` (from `game/maxScore.js`). The server would refuse it anyway, so skip the
       request.
     - Then `const top = await leaderboard.top()`.
     - If `top === null`: `results.showLeaderboardError()`.
     - Otherwise `results.showLeaderboard({ top, name, score, rank: placed?.rank ?? null, total: placed?.total ?? null, isKeyboard })`.
       `score` lets the panel highlight your row.
     - **Stale guard:** if another `onRoundEnd` started while this one awaited, this one shows nothing. Use a
       round counter.
   - Tests use fakes for every case above, including the stale guard: two calls, the first one's promises
     resolve last.
2. `createGameHooks`: a new optional dep `onRoundEnd = () => {}`. `onEnd` calls it with `stats` after
   `results.show(...)`. Test it.
3. `createChallengeFlow`: a new optional dep `getName = () => null`. `describe()` builds the link with
   `challengeUrl(pageUrl, { score, seed, name: getName() })`. Read `src/game/challenge.js`: `challengeQuery` already
   writes `n=`. Test that the link carries the name.
4. `createStartup` returns `isKeyboardOnly: () => boolean`. It's true after the keyboard button, and false after a
   successful camera start. Test both.
5. `messages.js` gets these entries:
   - `leaderboardTitle: '🏆 Top 10'`
   - `leaderboardLoading: 'Loading the leaderboard…'`
   - `leaderboardError: 'Leaderboard unavailable right now'`
   - `leaderboardRank: (rank, total) => \`You're #${rank} of ${total}\``
   - `leaderboardKeyboard: 'Play with your hands to join the board ✋'`
   - `rerollName: '🎲'`

## Task 6: 2-tap rating

Files:
- `src/app/browserFlag.js` and test (new);
- `src/app/practiceFlag.js` (refactor onto `browserFlag`; keep its API and tests passing unchanged);
- `src/app/createRatingFlow.js` and test (new);
- `src/config.js` (`EVENTS.RATING_GIVEN`);
- `src/app/messages.js`.

1. `createBrowserFlag(storageKey, { whenBlocked })` returns `{ isSet(storage), set(storage) }`.
   - The value stored is `'1'`. `storage` defaults to `globalThis.localStorage`.
   - When storage throws, `isSet` returns `whenBlocked` (with a comment), and `set` ignores the error.
   - `practiceFlag` becomes `createBrowserFlag('magicHands.rushPracticed', { whenBlocked: true })`.
     - Same exported names, same behaviour, and its existing tests stay unmodified.
     - Do this as a `refactor:` commit after browserFlag's GREEN.
2. Add to `EVENTS`: `RATING_GIVEN: 'rating_given', // { value: 'good' | 'ok' | 'bad' }, once per browser`.
3. Add `src/app/ratingFlag.js`: `export const ratingFlag = createBrowserFlag('magicHands.rated', { whenBlocked: true });`.
   A blocked store counts as rated, so nobody gets asked every round. It's covered by browserFlag's tests; no test
   file of its own.
4. `createRatingFlow({ results, track, flag = ratingFlag })` returns `{ onRoundEnd }`.
   - At creation: `results.onRate((value) => { … })`.
     - It ignores values other than `'good' | 'ok' | 'bad'`.
     - Then `track(EVENTS.RATING_GIVEN, { value })`, `flag.set()`, `results.thankRating()`.
     - A second tap does nothing: guard with a local `answered` boolean.
   - `onRoundEnd()`: `flag.isSet() ? results.hideRating() : results.showRating()`.
   - Tests use a fake flag `{ isSet, set }` and a fake results that captures the `onRate` handler.
5. `messages.js` gets these entries:
   - `ratingQuestion: 'How was it?'`
   - `ratingThanks: 'Thanks! 💚'`
   - `ratingLabels: Object.freeze({ good: 'Loved it', ok: 'It was OK', bad: 'Not for me' })`, used as button
     aria-labels.

## Task 7: Results screen UI, wiring and docs

Files:
- `src/ui/GameResults.js`, `index.html`, a new `src/leaderboard.css` imported from `src/style.css`;
- `src/ui/index.js` (a new barrel), `src/main.js`, `AGENTS.md`.

1. `GameResults` gets new parts, found by `data-stat` like the existing ones, and these methods:
   - `showLeaderboardLoading(name)`, `showLeaderboard({ top, name, score, rank, total, isKeyboard })`,
     `showLeaderboardError()`, `hideLeaderboard()`.
   - `setName(name)` and `onRerollName(fn)`.
   - `showRating()`, `hideRating()`, `thankRating()`, and `onRate(fn)`, which calls `fn('good' | 'ok' | 'bad')`.
   - Text comes from `MESSAGES`, passed in as constructor `labels`. Rows are built with `textContent` (no innerHTML
     with names).
   - Your row is highlighted when its name and score match `name` and the round's score.
   - Keep the file ≤ 200 lines. If it would grow past that, put the leaderboard part in its own
     `ui/LeaderboardPanel.js` that GameResults owns.
2. Markup in `#game-results .card`, after the stats and before the share link:
   - a leaderboard section: title, a name row with a 🎲 button, a list `<ol>`, a rank line and a status line;
   - a rating row: question, three emoji buttons 😀 😐 🙁 with aria-labels, and a thanks line.
   - The card must still fit a 13" laptop screen (900 px tall). Make the list compact (two columns: name, score)
     and keep the card scrollable (`max-height: 92vh; overflow: auto`).
3. `src/ui/index.js` re-exports every `ui/` widget `main.js` uses. `main.js` imports them in one statement, which
   keeps it ≤ 200 lines. Barrel re-exports create nothing, so they don't break the "only main.js creates
   instances" rule.
4. Wiring in `main.js`:
   - `leaderboard = createLeaderboard({ url, key, env, fetch })`, with the same env values as the event log.
   - `getName` / `rerollName` through `loadPlayerName` / `randomName` + `savePlayerName`.
   - `createLeaderboardFlow` and `createRatingFlow`, with their `onRoundEnd` called from `createGameHooks`'
     `onRoundEnd`.
   - `getName` passed to `createChallengeFlow`.
   - The results' initial name set.
5. `AGENTS.md`:
   - the new files in the Architecture tree;
   - a "Leaderboard and rating" paragraph in Data flow;
   - the new tested modules in rule 20;
   - `supabase/` mentioned as the home of migrations.
6. `npm run check` passes. Check `main.js` ≤ 200 lines and `GameResults.js` ≤ 200 lines.
