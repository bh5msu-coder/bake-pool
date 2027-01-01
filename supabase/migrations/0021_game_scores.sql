-- Final scores, saved with each game when it is graded. Before this the app asked ESPN for them on every visit,
-- so a finished game lost its score whenever ESPN's day window or team names stopped matching.
alter table public.games add column away_score int, add column home_score int;
