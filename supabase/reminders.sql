-- Runs the reminder emails every morning at about 8 AM Central (13:00 UTC).
-- Before running: replace PASTE_CRON_SECRET_HERE with the same CRON_SECRET you saved in Edge Function secrets.
-- Paste into Supabase > SQL Editor > New query, then Run.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('daily-permit-reminders')
where exists (select 1 from cron.job where jobname = 'daily-permit-reminders');

select cron.schedule(
  'daily-permit-reminders',
  '0 13 * * *',
  $$
  select net.http_post(
    url := 'https://xklctyfdwzpuksqkehsf.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhrbGN0eWZkd3pwdWtzcWtlaHNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzUyMzMsImV4cCI6MjExMTU1MTIzM30.ZpDws2kjRDPROcVYHFWtq7V8nJJHFY5mld2S_tJF-UI',
      'x-cron-secret', 'PASTE_CRON_SECRET_HERE'
    ),
    body := '{}'::jsonb
  );
  $$
);
