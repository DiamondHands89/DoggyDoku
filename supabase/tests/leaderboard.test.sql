-- Leaderboard tests. Each block raises an exception on failure.
\set ON_ERROR_STOP 1

set role anon;

do $$
declare
  today date := (now() at time zone 'utc')::date;
  a uuid := '00000000-0000-0000-0000-00000000000a';
  b uuid := '00000000-0000-0000-0000-00000000000b';
  c uuid := '00000000-0000-0000-0000-00000000000c';
  r record;
  n int;
begin
  -- The public can't touch the table directly.
  begin
    perform 1 from public.daily_scores;
    raise exception 'anon could read daily_scores';
  exception when insufficient_privilege then null;
  end;

  -- Submitting computes the score on the server.
  select * into r from public.submit_daily_score(today, a, 'Zoomy Pug 12', 90000, 1, 0, 2, 0);
  if r.score <> 90000 + 1000 * (30 + 40) then raise exception 'score %', r.score; end if;
  if r.rank <> 1 or r.total <> 1 then raise exception 'rank % total %', r.rank, r.total; end if;

  -- A faster finish ranks above; ties go to whoever finished first.
  select * into r from public.submit_daily_score(today, b, '  Brave <b>Beagle</b>  ', 60000, 0, 0, 0, 0);
  if r.rank <> 1 or r.total <> 2 then raise exception 'b rank %', r.rank; end if;
  select * into r from public.submit_daily_score(today, c, '', 160000, 0, 0, 0, 0);
  if r.rank <> 3 then raise exception 'c rank %', r.rank; end if;

  -- Only the first finish counts.
  select * into r from public.submit_daily_score(today, a, 'Cheater', 5000, 0, 0, 0, 0);
  if r.score <> 160000 then raise exception 'resubmit changed the score: %', r.score; end if;

  -- Standing.
  select * into r from public.daily_standing(today, a);
  if r.rank <> 2 or r.total <> 3 then raise exception 'standing % %', r.rank, r.total; end if;

  -- Top list: ordered, names cleaned, no ids exposed.
  select count(*) into n from public.daily_top(today, 50);
  if n <> 3 then raise exception 'top count %', n; end if;
  select * into r from public.daily_top(today, 50) limit 1;
  if r.player_name <> 'Brave bBeagle/b' then raise exception 'name not cleaned: %', r.player_name; end if;
  if r.total <> 3 or r.rank <> 1 then raise exception 'top row % %', r.rank, r.total; end if;
  select player_name into r from public.daily_top(today, 50) offset 2 limit 1;
  if r.player_name <> 'Good Dog' then raise exception 'empty name fallback: %', r.player_name; end if;

  -- Validation.
  begin
    perform public.submit_daily_score(today - 5, gen_random_uuid(), 'Old', 60000, 0, 0, 0, 0);
    raise exception 'accepted an old day';
  exception when raise_exception then
    if sqlerrm <> 'wrong day' then raise; end if;
  end;
  begin
    perform public.submit_daily_score(today, gen_random_uuid(), 'Flash', 1000, 0, 0, 0, 0);
    raise exception 'accepted a 1s time';
  exception when raise_exception then
    if sqlerrm <> 'bad time' then raise; end if;
  end;
  begin
    perform public.submit_daily_score(today, gen_random_uuid(), 'Neg', 60000, -1, 0, 0, 0);
    raise exception 'accepted negative counts';
  exception when raise_exception then
    if sqlerrm <> 'bad counts' then raise; end if;
  end;
  -- Yesterday is still accepted (finished just after midnight).
  perform public.submit_daily_score(today - 1, a, 'Late', 70000, 0, 0, 0, 0);
  select * into r from public.daily_standing(today - 1, a);
  if r.rank <> 1 then raise exception 'yesterday standing'; end if;
  -- A player with no finish has no standing.
  select count(*) into n from public.daily_standing(today, gen_random_uuid());
  if n <> 0 then raise exception 'phantom standing'; end if;
end $$;
