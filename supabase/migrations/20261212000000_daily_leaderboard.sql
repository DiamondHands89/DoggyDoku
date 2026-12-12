-- DoggyDoku daily leaderboard.
--
-- One row per player per day: the first finish counts, later ones are ignored.
-- The table is closed to the public (row-level security with no policies);
-- the app only talks to the three SECURITY DEFINER functions below, which
-- validate input, compute the score on the server and never return player ids.
--
-- Run this once in the Supabase SQL editor (or with `supabase db push`), then
-- put the project URL and anon key in src/config.js → LEADERBOARD.

create table if not exists public.daily_scores (
  day          date        not null,
  player_id    uuid        not null,
  player_name  text        not null,
  ms           integer     not null,
  mistakes     smallint    not null default 0,
  dogs         smallint    not null default 0,
  hints        smallint    not null default 0,
  blanks       smallint    not null default 0,
  score        integer     not null,
  submitted_at timestamptz not null default clock_timestamp(),
  primary key (day, player_id)
);

create index if not exists daily_scores_rank on public.daily_scores (day, score, submitted_at);

alter table public.daily_scores enable row level security;
revoke all on public.daily_scores from anon, authenticated;

-- Seconds added per use. Keep in step with LEADERBOARD.penalties in src/config.js.
create or replace function public.doggydoku_score(p_ms int, p_mistakes int, p_dogs int, p_hints int, p_blanks int)
returns integer language sql immutable as $$
  select p_ms + 1000 * (p_mistakes * 30 + p_dogs * 60 + p_hints * 20 + p_blanks * 25)
$$;

create or replace function public.daily_standing(p_day date, p_player uuid)
returns table (rank bigint, total bigint, score integer)
language sql stable security definer set search_path = public as $$
  with mine as (select s.score, s.submitted_at from daily_scores s where s.day = p_day and s.player_id = p_player)
  select
    (select count(*) from daily_scores s, mine m
      where s.day = p_day and (s.score < m.score or (s.score = m.score and s.submitted_at < m.submitted_at))) + 1,
    (select count(*) from daily_scores s where s.day = p_day),
    m.score
  from mine m
$$;

create or replace function public.submit_daily_score(
  p_day date, p_player uuid, p_name text,
  p_ms int, p_mistakes int, p_dogs int, p_hints int, p_blanks int
)
returns table (rank bigint, total bigint, score integer)
language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'utc')::date;
  clean text := left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>]', '', 'g')), 24);
begin
  -- Today's puzzle, or yesterday's if it was finished just after midnight UTC.
  if p_day not in (today, today - 1) then raise exception 'wrong day'; end if;
  if p_ms < 5000 or p_ms > 86400000 then raise exception 'bad time'; end if;
  if least(p_mistakes, p_dogs, p_hints, p_blanks) < 0 or greatest(p_mistakes, p_dogs, p_hints, p_blanks) > 50 then
    raise exception 'bad counts';
  end if;
  if clean = '' then clean := 'Good Dog'; end if;

  insert into daily_scores (day, player_id, player_name, ms, mistakes, dogs, hints, blanks, score)
  values (p_day, p_player, clean, p_ms, p_mistakes, p_dogs, p_hints, p_blanks,
          doggydoku_score(p_ms, p_mistakes, p_dogs, p_hints, p_blanks))
  on conflict (day, player_id) do nothing;

  return query select * from daily_standing(p_day, p_player);
end
$$;

create or replace function public.daily_top(p_day date, p_limit int default 50)
returns table (rank bigint, player_name text, ms integer, mistakes smallint, dogs smallint, hints smallint, blanks smallint, score integer, total bigint)
language sql stable security definer set search_path = public as $$
  select
    row_number() over (order by s.score, s.submitted_at),
    s.player_name, s.ms, s.mistakes, s.dogs, s.hints, s.blanks, s.score,
    count(*) over ()
  from daily_scores s
  where s.day = p_day
  order by s.score, s.submitted_at
  limit least(greatest(p_limit, 1), 100)
$$;

revoke all on function public.daily_standing(date, uuid) from public;
revoke all on function public.submit_daily_score(date, uuid, text, int, int, int, int, int) from public;
revoke all on function public.daily_top(date, int) from public;
grant execute on function public.daily_standing(date, uuid) to anon, authenticated;
grant execute on function public.submit_daily_score(date, uuid, text, int, int, int, int, int) to anon, authenticated;
grant execute on function public.daily_top(date, int) to anon, authenticated;

-- Optional housekeeping: keep 60 days of boards.
-- select cron.schedule('doggydoku-prune', '17 3 * * *', $$delete from public.daily_scores where day < current_date - 60$$);
