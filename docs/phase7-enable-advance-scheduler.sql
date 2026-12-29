-- OPTIONAL. Run only after all database tests pass and your actual owner is provisioned.
-- Enable the pg_cron extension first using the Supabase dashboard's Cron integration.
-- Execute as the privileged database administrator, never with the frontend key.
-- Every 5 minutes: recover any unprocessed advance due by the Philippine calendar date.
-- Effective recognition is the actual installment due date (or receipt date if later),
-- while recognized_at preserves the execution timestamp.
select cron.schedule(
  'loan-pos-due-advance-recognition',
  '*/5 * * * *',
  'select loan_pos_private.run_due_advances_worker()'
);
-- Verify job is active using: select jobid, jobname, schedule, active from cron.job;
-- To disable: select cron.unschedule('loan-pos-due-advance-recognition');
