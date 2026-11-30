-- OPTION A: delete only the pretend games made by the load test (npm run loadtest).
-- Safe to use any time.
delete from rooms where case_id = 'loadtest';

-- OPTION B: delete ALL games, players, votes, feedback, and stamps.
-- Use it only before the first real event. To use it, remove the two dashes
-- at the start of the next two lines, then press Run.
-- delete from stamps;
-- delete from rooms;
