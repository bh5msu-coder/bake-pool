-- Kickoff time, saved with the final score, so a finished week is shown in game order without asking ESPN.
alter table public.games add column kickoff timestamptz;
