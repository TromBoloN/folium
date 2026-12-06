-- Balances anchored on month openings, and a monthly balance sheet.
--
-- Before: a balance was accounts.opening_balance plus EVERY posted row ever, so a gap in
-- using the app, a backfill, a CSV import or an edit to old history moved today's balance,
-- and fixing a drift meant a fake "adjustment" row dated today or rewriting the one opening.
-- Now: a balance is the account's latest MONTH OPENING (a real balance the user set for the
-- first of a month) plus the posted rows dated from that month on. Setting a real balance
-- writes that opening; the difference from what was tracked shows on the balance sheet as
-- "not tracked". Older months keep their own sheet and can't move today's balance.
-- accounts.opening_balance stays: it is the anchor only for an account with no month opening.
--
-- This migration pins every account at the current month so nothing is left unanchored, and
-- every balance stays exactly what it was.

-- ---------------------------------------------------------------------------
-- 1. How one transaction moves one account (the one copy of the CASE)
-- ---------------------------------------------------------------------------

create or replace function public.transaction_effect(t public.transactions, p_account uuid)
returns bigint
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when t.status <> 'posted' then 0::bigint
    when t.kind = 'income'  and t.account_id = p_account then t.amount
    when t.kind = 'expense' and t.account_id = p_account then -t.amount
    when t.kind in ('repay', 'borrow') and t.account_id = p_account then t.amount
    when t.kind in ('lend', 'payback') and t.account_id = p_account then -t.amount
    when t.kind = 'adjustment' and t.account_id = p_account and t.adjustment_direction = 'in' then t.amount
    when t.kind = 'adjustment' and t.account_id = p_account and t.adjustment_direction = 'out' then -t.amount
    when t.kind = 'transfer' and t.to_account_id = p_account then t.amount
    when t.kind = 'transfer' and t.account_id = p_account then -(t.amount + t.fee_amount)
    else 0::bigint
  end;
$$;

comment on function public.transaction_effect(public.transactions, uuid) is
  'What one transaction adds to (or takes from) one account: income and expenses, debt kinds, adjustments, and transfers (the sender also pays the fee). Planned rows are 0. The TypeScript twin is effectOn in lib/balance-series.ts.';

revoke execute on function public.transaction_effect(public.transactions, uuid) from public, anon;
grant execute on function public.transaction_effect(public.transactions, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Month openings
-- ---------------------------------------------------------------------------

create table public.account_month_openings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  account_id  uuid not null,
  -- The first day of the month this balance is for.
  month_start date not null,
  -- Integer rupiah, may be negative (an overdrawn account).
  balance     bigint not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint account_month_openings_account_month_key unique (account_id, month_start),
  constraint account_month_openings_first_of_month check (extract(day from month_start) = 1),
  -- Never another user's account. RESTRICT, like transactions: a used account is archived, not deleted.
  constraint account_month_openings_account_fk
    foreign key (account_id, user_id) references public.accounts (id, user_id) on delete restrict
);

comment on table public.account_month_openings is
  'A balance the user set for the first of a month: the anchor balances count from. Rows dated before that month stop affecting the balance (they stay as history on that month''s sheet).';

create index account_month_openings_user_idx
  on public.account_month_openings (user_id, account_id, month_start desc);

create trigger account_month_openings_set_updated_at
  before update on public.account_month_openings
  for each row execute function public.set_updated_at();

alter table public.account_month_openings enable row level security;

revoke all on public.account_month_openings from anon, authenticated;
grant select, insert, update, delete on public.account_month_openings to authenticated;

create policy "account_month_openings: owner can read"
  on public.account_month_openings for select to authenticated using ((select auth.uid()) = user_id);
create policy "account_month_openings: owner can insert"
  on public.account_month_openings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "account_month_openings: owner can update"
  on public.account_month_openings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "account_month_openings: owner can delete"
  on public.account_month_openings for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. Balances: the latest month opening plus the posted rows dated from that month on
-- ---------------------------------------------------------------------------
-- Same columns as before, still security_invoker. An account with no month opening counts
-- from accounts.opening_balance over every row, exactly as it did.

create or replace view public.account_balances
with (security_invoker = true) as
select
  a.id as account_id,
  a.user_id,
  (coalesce(o.balance, a.opening_balance) + coalesce(sum(public.transaction_effect(t, a.id)), 0))::bigint as balance
from public.accounts a
left join lateral (
  select ao.month_start, ao.balance
    from public.account_month_openings ao
   where ao.account_id = a.id
   order by ao.month_start desc
   limit 1
) o on true
left join public.transactions t
  on t.status = 'posted'
  and t.user_id = a.user_id
  and (t.account_id = a.id or t.to_account_id = a.id)
  and (o.month_start is null or t.occurred_on >= o.month_start)
group by a.id, a.user_id, a.opening_balance, o.balance;

comment on view public.account_balances is
  'The account''s latest month opening (else its opening_balance) plus the posted rows dated from that month on, future-dated ones included. Planned rows are ignored.';

-- ---------------------------------------------------------------------------
-- 4. Pin every account at the current month, so balances are unchanged and old history
--    can't move them from now on
-- ---------------------------------------------------------------------------

insert into public.account_month_openings (user_id, account_id, month_start, balance)
select
  ab.user_id,
  ab.account_id,
  m.month_start,
  ab.balance - coalesce((
    select sum(public.transaction_effect(t, ab.account_id))
      from public.transactions t
     where t.user_id = ab.user_id
       and t.status = 'posted'
       and (t.account_id = ab.account_id or t.to_account_id = ab.account_id)
       and t.occurred_on >= m.month_start
  ), 0)
from public.account_balances ab
cross join (select current_date - (extract(day from current_date)::int - 1) as month_start) m
on conflict (account_id, month_start) do nothing;

-- ---------------------------------------------------------------------------
-- 5. Setting a real balance writes the month's opening (replaces sync/adjust/match)
-- ---------------------------------------------------------------------------
-- Client sends real_balance (never the diff). For each account the opening for the month of
-- p_today becomes real_balance minus what the posted rows dated from that month on add, so
-- the account then reads exactly the real balance. An account already at the target is
-- skipped, so a double tap is harmless. Returns what changed (with the opening it replaced,
-- as text) for Undo. Locks accounts in sorted order with the same 'account:' advisory key.

create or replace function public.set_month_balances(
  p_items jsonb,
  p_today date
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_month date := p_today - (extract(day from p_today)::int - 1);
  v_item record;
  v_balance bigint;
  v_effect bigint;
  v_previous bigint;
  v_changes jsonb := '[]'::jsonb;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return v_changes;
  end if;

  for v_item in
    select
      (elem->>'account_id')::uuid as account_id,
      (elem->>'real_balance')::bigint as real_balance
    from jsonb_array_elements(p_items) as elem
    order by (elem->>'account_id')::uuid::text
  loop
    perform pg_advisory_xact_lock(hashtext('account:' || v_item.account_id::text));

    select ab.balance into v_balance
      from public.account_balances ab
     where ab.account_id = v_item.account_id and ab.user_id = v_user;

    if not found then
      raise exception 'account not found' using errcode = 'P0002';
    end if;

    if v_item.real_balance = v_balance then
      continue;
    end if;

    select coalesce(sum(public.transaction_effect(t, v_item.account_id)), 0)::bigint into v_effect
      from public.transactions t
     where t.user_id = v_user
       and t.status = 'posted'
       and (t.account_id = v_item.account_id or t.to_account_id = v_item.account_id)
       and t.occurred_on >= v_month;

    select o.balance into v_previous
      from public.account_month_openings o
     where o.account_id = v_item.account_id and o.month_start = v_month;

    insert into public.account_month_openings (user_id, account_id, month_start, balance)
    values (v_user, v_item.account_id, v_month, v_item.real_balance - v_effect)
    on conflict (account_id, month_start) do update set balance = excluded.balance;

    v_changes := v_changes || jsonb_build_array(jsonb_build_object(
      'account_id', v_item.account_id,
      'month_start', v_month,
      'previous', v_previous::text
    ));
  end loop;

  return v_changes;
end;
$$;

revoke execute on function public.set_month_balances(jsonb, date) from public, anon;
grant execute on function public.set_month_balances(jsonb, date) to authenticated;

-- Undo for set_month_balances: put each opening back (or remove the one that wasn't there).
create or replace function public.undo_month_balances(p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_item record;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return;
  end if;

  for v_item in
    select
      (elem->>'account_id')::uuid as account_id,
      (elem->>'month_start')::date as month_start,
      nullif(elem->>'previous', '')::bigint as previous
    from jsonb_array_elements(p_items) as elem
    order by (elem->>'account_id')::uuid::text
  loop
    perform pg_advisory_xact_lock(hashtext('account:' || v_item.account_id::text));

    if v_item.previous is null then
      delete from public.account_month_openings
       where account_id = v_item.account_id and month_start = v_item.month_start and user_id = v_user;
    else
      update public.account_month_openings
         set balance = v_item.previous
       where account_id = v_item.account_id and month_start = v_item.month_start and user_id = v_user;
    end if;
  end loop;
end;
$$;

revoke execute on function public.undo_month_balances(jsonb) from public, anon;
grant execute on function public.undo_month_balances(jsonb) to authenticated;

-- The three older ways to reconcile are gone: one mechanism now.
drop function public.sync_account_balances(jsonb, date);
drop function public.adjust_account_balance(uuid, bigint, date, text);
drop function public.match_account_balance(uuid, bigint);

-- ---------------------------------------------------------------------------
-- 6. The monthly balance sheet
-- ---------------------------------------------------------------------------
-- One row per account and month between p_from and p_to (their months), from the account's
-- first month it has anything (created, a row, or an opening). Amounts are text (exact).
--   opening      the opening set for that month, else the previous month's closing carried
--                from the nearest earlier opening (or opening_balance)
--   money_in / money_out / debts / transfers / adjustments   signed movements within the month
--   not_tracked  opening set for the month minus the carried closing: what happened outside the app
--   closing      opening plus the movements
--   tracked      the month has an opening or at least one posted row
-- Archived accounts only appear when they had something in the month.

create or replace function public.account_month_sheet(p_from date, p_to date)
returns table (
  account_id  uuid,
  month_start date,
  opening     text,
  money_in    text,
  money_out   text,
  debts       text,
  transfers   text,
  adjustments text,
  not_tracked text,
  closing     text,
  tracked     boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with first_months as (
    select
      a.id as account_id,
      a.user_id,
      a.opening_balance,
      a.archived_at is not null as archived,
      least(
        a.created_at::date - (extract(day from a.created_at::date)::int - 1),
        (select min(t.occurred_on) - (extract(day from min(t.occurred_on))::int - 1)
           from public.transactions t
          where t.user_id = a.user_id and (t.account_id = a.id or t.to_account_id = a.id)),
        (select min(o.month_start) from public.account_month_openings o where o.account_id = a.id)
      ) as first_month
    from public.accounts a
    where a.user_id = (select auth.uid())
  ),
  months as (
    select g.m::date as month_start
      from generate_series(
        p_from - (extract(day from p_from)::int - 1),
        p_to - (extract(day from p_to)::int - 1),
        interval '1 month'
      ) as g(m)
  ),
  cells as (
    select f.account_id, f.user_id, f.opening_balance, f.archived, m.month_start
      from first_months f
      join months m on m.month_start >= f.first_month
  ),
  anchored as (
    select
      c.*,
      cur.balance as explicit_balance,
      prev.month_start as prev_month,
      prev.balance as prev_balance
    from cells c
    left join public.account_month_openings cur
      on cur.account_id = c.account_id and cur.month_start = c.month_start
    left join lateral (
      select o.month_start, o.balance
        from public.account_month_openings o
       where o.account_id = c.account_id and o.month_start < c.month_start
       order by o.month_start desc
       limit 1
    ) prev on true
  ),
  moved as (
    select
      a.*,
      coalesce(a.prev_balance, a.opening_balance) + coalesce((
        select sum(public.transaction_effect(t, a.account_id))
          from public.transactions t
         where t.user_id = a.user_id
           and t.status = 'posted'
           and (t.account_id = a.account_id or t.to_account_id = a.account_id)
           and t.occurred_on < a.month_start
           and (a.prev_month is null or t.occurred_on >= a.prev_month)
      ), 0) as carried_opening,
      mv.money_in, mv.money_out, mv.debts, mv.transfers, mv.adjustments, mv.row_count
    from anchored a
    cross join lateral (
      select
        coalesce(sum(public.transaction_effect(t, a.account_id)) filter (where t.kind = 'income'), 0) as money_in,
        coalesce(sum(public.transaction_effect(t, a.account_id)) filter (where t.kind = 'expense'), 0) as money_out,
        coalesce(sum(public.transaction_effect(t, a.account_id))
          filter (where t.kind in ('lend', 'repay', 'borrow', 'payback')), 0) as debts,
        coalesce(sum(public.transaction_effect(t, a.account_id)) filter (where t.kind = 'transfer'), 0) as transfers,
        coalesce(sum(public.transaction_effect(t, a.account_id)) filter (where t.kind = 'adjustment'), 0) as adjustments,
        count(*) as row_count
      from public.transactions t
      where t.user_id = a.user_id
        and t.status = 'posted'
        and (t.account_id = a.account_id or t.to_account_id = a.account_id)
        and t.occurred_on >= a.month_start
        and t.occurred_on < (a.month_start + interval '1 month')::date
    ) mv
  ),
  sheet as (
    select
      m.account_id,
      m.month_start,
      m.archived,
      coalesce(m.explicit_balance, m.carried_opening) as opening,
      m.money_in, m.money_out, m.debts, m.transfers, m.adjustments,
      coalesce(m.explicit_balance - m.carried_opening, 0) as not_tracked,
      (m.explicit_balance is not null or m.row_count > 0) as tracked
    from moved m
  )
  select
    s.account_id,
    s.month_start,
    s.opening::bigint::text,
    s.money_in::bigint::text,
    s.money_out::bigint::text,
    s.debts::bigint::text,
    s.transfers::bigint::text,
    s.adjustments::bigint::text,
    s.not_tracked::bigint::text,
    (s.opening + s.money_in + s.money_out + s.debts + s.transfers + s.adjustments)::bigint::text,
    s.tracked
  from sheet s
  where not s.archived
     or s.tracked
     or (s.opening + s.money_in + s.money_out + s.debts + s.transfers + s.adjustments) <> 0
  order by s.month_start, s.account_id;
$$;

revoke execute on function public.account_month_sheet(date, date) from public, anon;
grant execute on function public.account_month_sheet(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. "Delete all my finance data" also removes the openings (before the accounts they reference)
-- ---------------------------------------------------------------------------

create or replace function public.delete_all_finance_data()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  -- Children before parents (foreign keys are RESTRICT).
  delete from public.transactions where user_id = v_user;
  delete from public.import_batches where user_id = v_user;
  delete from public.recurring_rules where user_id = v_user;
  delete from public.budgets where user_id = v_user;
  delete from public.goals where user_id = v_user;
  delete from public.people where user_id = v_user;
  delete from public.categories where user_id = v_user and parent_id is not null;
  delete from public.categories where user_id = v_user;
  delete from public.account_month_openings where user_id = v_user;
  delete from public.accounts where user_id = v_user;
end;
$$;

revoke execute on function public.delete_all_finance_data() from public, anon;
grant execute on function public.delete_all_finance_data() to authenticated;
