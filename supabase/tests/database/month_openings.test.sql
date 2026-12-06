-- Balances anchored on month openings: shape and grants, the balance rule, set/undo,
-- the monthly balance sheet, and cross-user isolation.
begin;
select plan(37);

insert into auth.users (id, email) values
  ('d1000000-0000-4000-8000-000000000001', 'mo-a@test.local'),
  ('d2000000-0000-4000-8000-000000000002', 'mo-b@test.local');

-- A: Bank (opens at 1 000 000), Wallet, Spare and an archived account nobody used.
insert into public.accounts (id, user_id, name, type, opening_balance, created_at, archived_at) values
  ('da000000-0000-4000-8000-0000000000a1', 'd1000000-0000-4000-8000-000000000001', 'Bank',   'bank', 1000000, '2026-08-15', null),
  ('da000000-0000-4000-8000-0000000000a2', 'd1000000-0000-4000-8000-000000000001', 'Wallet', 'cash', 0,       '2026-08-15', null),
  ('da000000-0000-4000-8000-0000000000a3', 'd1000000-0000-4000-8000-000000000001', 'Spare',  'cash', 0,       '2026-08-15', null),
  ('da000000-0000-4000-8000-0000000000a4', 'd1000000-0000-4000-8000-000000000001', 'Old',    'cash', 0,       '2026-08-15', '2026-09-01');
insert into public.accounts (id, user_id, name, type) values
  ('db000000-0000-4000-8000-0000000000b1', 'd2000000-0000-4000-8000-000000000002', 'B bank', 'bank');
insert into public.people (id, user_id, name) values
  ('dc000000-0000-4000-8000-0000000000c1', 'd1000000-0000-4000-8000-000000000001', 'Budi');

-- Bank: +500 000 income (Sep), -200 000 expense, -100 000 transfer to Wallet with 2 500 fee,
-- -5 000 adjustment (Oct), -50 000 lent (Nov); a planned 999 000 expense that must never count.
insert into public.transactions
  (user_id, kind, status, amount, account_id, to_account_id, fee_amount, person_id, occurred_on, adjustment_direction)
values
  ('d1000000-0000-4000-8000-000000000001', 'income',     'posted',  500000, 'da000000-0000-4000-8000-0000000000a1', null, 0, null, '2026-09-05', null),
  ('d1000000-0000-4000-8000-000000000001', 'expense',    'posted',  200000, 'da000000-0000-4000-8000-0000000000a1', null, 0, null, '2026-10-02', null),
  ('d1000000-0000-4000-8000-000000000001', 'transfer',   'posted',  100000, 'da000000-0000-4000-8000-0000000000a1', 'da000000-0000-4000-8000-0000000000a2', 2500, null, '2026-10-10', null),
  ('d1000000-0000-4000-8000-000000000001', 'adjustment', 'posted',    5000, 'da000000-0000-4000-8000-0000000000a1', null, 0, null, '2026-10-11', 'out'),
  ('d1000000-0000-4000-8000-000000000001', 'lend',       'posted',   50000, 'da000000-0000-4000-8000-0000000000a1', null, 0, 'dc000000-0000-4000-8000-0000000000c1', '2026-11-03', null),
  ('d1000000-0000-4000-8000-000000000001', 'expense',    'planned', 999000, 'da000000-0000-4000-8000-0000000000a1', null, 0, null, '2026-11-15', null);

-- ------------------------------------------------------------------ grants (4)
select table_privs_are('public', 'account_month_openings', 'authenticated', array['SELECT', 'INSERT', 'UPDATE', 'DELETE']);
select table_privs_are('public', 'account_month_openings', 'anon', array[]::text[]);
select ok(
  not has_function_privilege('anon', 'public.set_month_balances(jsonb, date)', 'execute')
  and not has_function_privilege('anon', 'public.undo_month_balances(jsonb)', 'execute')
  and not has_function_privilege('anon', 'public.account_month_sheet(date, date)', 'execute')
  and not has_function_privilege('anon', 'public.transaction_effect(public.transactions, uuid)', 'execute'),
  'anon cannot execute the month-opening functions'
);
select is(
  (select count(*)::int from pg_proc
    where pronamespace = 'public'::regnamespace
      and proname in ('sync_account_balances', 'adjust_account_balance', 'match_account_balance')),
  0,
  'the three older ways to reconcile are gone'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

-- ------------------------------------------------------------------ constraints (3)
select throws_ok(
  $$ insert into public.account_month_openings (account_id, month_start, balance)
     values ('da000000-0000-4000-8000-0000000000a3', '2026-12-15', 0) $$,
  '23514', null, 'a month opening must be dated the first of a month'
);
insert into public.account_month_openings (account_id, month_start, balance)
  values ('da000000-0000-4000-8000-0000000000a3', '2026-11-01', 0);
select throws_ok(
  $$ insert into public.account_month_openings (account_id, month_start, balance)
     values ('da000000-0000-4000-8000-0000000000a3', '2026-11-01', 5) $$,
  '23505', null, 'one opening per account and month'
);
select throws_ok(
  $$ insert into public.account_month_openings (account_id, month_start, balance)
     values ('db000000-0000-4000-8000-0000000000b1', '2026-12-01', 5) $$,
  '23503', null, 'cannot open another user''s account'
);

-- ------------------------------------------------------------------ the balance rule (3 + 3)
-- With no opening set, an account counts from opening_balance over every row, as it always did.
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a1'),
  1142500::bigint,
  'no opening: opening_balance + every posted row (planned ignored)'
);
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a2'),
  100000::bigint,
  'no opening: a transfer counts for the receiver'
);
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a4'),
  0::bigint,
  'no opening: an unused account sits at its opening balance'
);

select is(
  (select public.transaction_effect(t, 'da000000-0000-4000-8000-0000000000a1') from public.transactions t where t.kind = 'transfer'),
  -102500::bigint,
  'transaction_effect: the sender of a transfer pays the amount and the fee'
);
select is(
  (select public.transaction_effect(t, 'da000000-0000-4000-8000-0000000000a2') from public.transactions t where t.kind = 'transfer'),
  100000::bigint,
  'transaction_effect: the receiver of a transfer gets the amount'
);
select is(
  (select public.transaction_effect(t, 'da000000-0000-4000-8000-0000000000a1') from public.transactions t where t.status = 'planned'),
  0::bigint,
  'transaction_effect: a planned row is 0'
);

-- ------------------------------------------------------------------ set_month_balances (14)
select is(
  jsonb_array_length(public.set_month_balances(
    jsonb_build_array(jsonb_build_object('account_id', 'da000000-0000-4000-8000-0000000000a1', 'real_balance', 1200000)),
    '2026-12-15'
  )),
  1,
  'setting a real balance reports one change'
);
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a1'),
  1200000::bigint,
  'the account then reads the real balance'
);
select is(
  (select balance from public.account_month_openings
    where account_id = 'da000000-0000-4000-8000-0000000000a1' and month_start = '2026-12-01'),
  1200000::bigint,
  'the opening for the month was written (nothing yet in December)'
);
select is(
  jsonb_array_length(public.set_month_balances(
    jsonb_build_array(jsonb_build_object('account_id', 'da000000-0000-4000-8000-0000000000a1', 'real_balance', 1200000)),
    '2026-12-15'
  )),
  0,
  'setting the same balance again is a no-op'
);

-- An older row no longer moves the balance; one in the month, or later, does.
insert into public.transactions (kind, status, amount, account_id, occurred_on) values
  ('expense', 'posted', 77000, 'da000000-0000-4000-8000-0000000000a1', '2026-11-20');
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a1'),
  1200000::bigint,
  'a row dated before the opening month does not move the balance'
);
insert into public.transactions (kind, status, amount, account_id, occurred_on) values
  ('expense', 'posted', 30000, 'da000000-0000-4000-8000-0000000000a1', '2026-12-03');
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a1'),
  1170000::bigint,
  'a row dated in the opening month does'
);
insert into public.transactions (kind, status, amount, account_id, occurred_on) values
  ('expense', 'posted', 10000, 'da000000-0000-4000-8000-0000000000a1', '2027-01-05');
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a1'),
  1160000::bigint,
  'a posted row dated later still counts, like it always did'
);

select set_config('mo.change', public.set_month_balances(
  jsonb_build_array(jsonb_build_object('account_id', 'da000000-0000-4000-8000-0000000000a1', 'real_balance', 1000000)),
  '2026-12-20'
)::text, true);
select is(
  current_setting('mo.change')::jsonb->0->>'previous',
  '1200000',
  'setting again in the same month reports the opening it replaced'
);
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a1'),
  1000000::bigint,
  'the balance follows the new real balance (December rows already counted)'
);
select lives_ok(
  $$ select public.undo_month_balances(current_setting('mo.change')::jsonb) $$,
  'undo puts the previous opening back'
);
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a1'),
  1160000::bigint,
  'the balance is what it was before'
);

select set_config('mo.first', public.set_month_balances(
  jsonb_build_array(jsonb_build_object('account_id', 'da000000-0000-4000-8000-0000000000a2', 'real_balance', 250000)),
  '2026-12-15'
)::text, true);
select is(
  current_setting('mo.first')::jsonb->0->>'previous',
  null,
  'a first opening reports nothing to restore'
);
select lives_ok(
  $$ select public.undo_month_balances(current_setting('mo.first')::jsonb) $$,
  'undoing a first opening removes it'
);
select is(
  (select balance from public.account_balances where account_id = 'da000000-0000-4000-8000-0000000000a2'),
  100000::bigint,
  'the account is back on its old chain'
);

-- ------------------------------------------------------------------ the balance sheet (4)
select is(
  (select count(*)::int from public.account_month_sheet('2026-08-01', '2026-12-31')),
  15,
  'three live accounts over five months; the unused archived one is left out'
);
select results_eq(
  $$ select month_start::text, opening, money_in, money_out, debts, transfers, adjustments, not_tracked, closing, tracked
       from public.account_month_sheet('2026-08-01', '2026-12-01')
      where account_id = 'da000000-0000-4000-8000-0000000000a1' order by month_start $$,
  $$ values
    ('2026-08-01', '1000000', '0',      '0',       '0',      '0',       '0',     '0',      '1000000', false),
    ('2026-09-01', '1000000', '500000', '0',       '0',      '0',       '0',     '0',      '1500000', true),
    ('2026-10-01', '1500000', '0',      '-200000', '0',      '-102500', '-5000', '0',      '1192500', true),
    ('2026-11-01', '1192500', '0',      '-77000',  '-50000', '0',       '0',     '0',      '1065500', true),
    ('2026-12-01', '1200000', '0',      '-30000',  '0',      '0',       '0',     '134500', '1170000', true) $$,
  'the Bank sheet chains month to month, and books the gap in the month the opening was set'
);
select results_eq(
  $$ select month_start::text, opening, transfers, closing, tracked
       from public.account_month_sheet('2026-08-01', '2026-12-01')
      where account_id = 'da000000-0000-4000-8000-0000000000a2' order by month_start $$,
  $$ values
    ('2026-08-01', '0',      '0',      '0',      false),
    ('2026-09-01', '0',      '0',      '0',      false),
    ('2026-10-01', '0',      '100000', '100000', true),
    ('2026-11-01', '100000', '0',      '100000', false),
    ('2026-12-01', '100000', '0',      '100000', false) $$,
  'a month with no rows and no opening is carried but not tracked'
);
select is(
  (select count(*)::int from public.account_month_sheet('2026-10-01', '2026-10-31') where account_id = 'da000000-0000-4000-8000-0000000000a4'),
  0,
  'an archived account with nothing in the month is not listed'
);

-- ------------------------------------------------------------------ another user sees none of it (3)
select set_config('request.jwt.claims', '{"sub":"d2000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.account_month_openings), 0, 'B sees none of A''s openings');
select throws_ok(
  $$ select public.set_month_balances(
       jsonb_build_array(jsonb_build_object('account_id', 'da000000-0000-4000-8000-0000000000a1', 'real_balance', 0)),
       '2026-12-15') $$,
  'P0002', null, 'B cannot set A''s account'
);
select is_empty(
  $$ select * from public.account_month_sheet('2026-08-01', '2026-12-31') where account_id = 'da000000-0000-4000-8000-0000000000a1' $$,
  'B''s sheet has none of A''s accounts'
);

-- ------------------------------------------------------------------ delete everything (3)
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.delete_all_finance_data() $$, 'delete_all_finance_data works with openings present');
select is((select count(*)::int from public.account_month_openings), 0, 'it removed the openings');
select is((select count(*)::int from public.accounts), 0, 'and the accounts');

reset role;
select * from finish();
rollback;
