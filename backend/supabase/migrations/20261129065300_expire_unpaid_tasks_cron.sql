-- ALREADY APPLIED to MicroEarn (gtnrlxzpcjbzwvjqlifv). Every 5 minutes, close expired unpaid jobs and log it.
create extension if not exists pg_cron;
create or replace function public.expire_unpaid_tasks() returns void language sql security definer set search_path = public as $$
  with done as (
    update public.tasks set status = 'refunded' where status = 'open' and expires_at < now() returning id, bounty_usdc
  )
  insert into public.agent_log (message, data)
  select 'Job #' || id || ' expired unpaid; ' || bounty_usdc || ' USDC returned to the budget', jsonb_build_object('task_id', id, 'refund', true) from done;
$$;
revoke all on function public.expire_unpaid_tasks() from public, anon, authenticated;
select cron.schedule('expire-unpaid-tasks', '*/5 * * * *', 'select public.expire_unpaid_tasks()');
