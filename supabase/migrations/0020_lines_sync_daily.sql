-- The games check runs once a day: the Vercel cron in vercel.json calls /api/lines/sync at 13:00 UTC (8 AM Eastern
-- in winter, 9 AM in summer). The 30-minute Supabase timer from 0009 is retired.
select cron.unschedule('lines-sync');
