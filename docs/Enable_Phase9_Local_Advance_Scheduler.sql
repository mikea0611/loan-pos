-- OPTIONAL LOCAL TEST ONLY. Run in the new Phase 9 local Studio SQL editor after all tests pass,
-- and after a fictional verified owner is provisioned. Do not execute in a hosted project.
-- Supabase must have pg_cron available and configured. If extension creation fails, do not proceed.
begin;
create extension if not exists pg_cron;
select cron.schedule('loan-pos-due-advance-recognition','*/5 * * * *',
 'select loan_pos_private.run_due_advances_worker()');
commit;
-- Check: select jobid,jobname,schedule,active from cron.job where jobname='loan-pos-due-advance-recognition';
-- Disable: select cron.unschedule('loan-pos-due-advance-recognition');
-- Uses existing worker: only active loans, pending settlement excluded, original due-date recognition,
-- no additional cash, serialized with other financial commands. Cron is not enabled by migrations.
