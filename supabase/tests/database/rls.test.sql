-- Database rules: RLS, column grants, triggers and RPCs. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ---------------------------------------------------------------- fixtures (as postgres)

create function pg_temp.login(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.rs', '{"display_name":"Ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.rs', '{"display_name":"Boris"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.rs', '{"display_name":"Cveta"}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@test.rs', '{}');
update public.profiles set approved = true where email <> 'd@test.rs';

select is((select display_name from public.profiles where email = 'a@test.rs'), 'Ana',
  'profile is created from auth metadata');
select is((select display_name from public.profiles where email = 'd@test.rs'), 'd',
  'display_name falls back to the email name');
select is((select approved from public.profiles where email = 'd@test.rs'), false,
  'new profiles start unapproved');

-- A owns list LA (shared with B); C owns list LC.
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.create_list('10000000-0000-0000-0000-0000000000aa', 'Nedeljna') $$,
  'approved user creates a list');
select is((select count(*)::int from public.create_list('10000000-0000-0000-0000-0000000000aa', 'Nedeljna')), 1,
  'create_list is idempotent on its id');
select is((select count(*)::int from public.list_members where list_id = '10000000-0000-0000-0000-0000000000aa'), 1,
  'creator is the only member');
select matches((select invite_code from public.lists where id = '10000000-0000-0000-0000-0000000000aa'),
  '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$', 'invite code: 8 unambiguous characters');
insert into public.list_items (id, list_id, name, normalized_name, category_id)
  values ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000aa', 'Mleko', 'mleko', 'mlecni');

select pg_temp.login('00000000-0000-0000-0000-00000000000c');
select public.create_list('10000000-0000-0000-0000-0000000000cc', 'Cvetina');
insert into public.list_items (id, list_id, name, normalized_name, category_id)
  values ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000cc', 'Hleb', 'hleb', 'hleb');

reset role;
create temp table codes as select id, invite_code from public.lists;
grant select on codes to authenticated;
create function pg_temp.code_of(p uuid) returns text language sql as $$ select invite_code from codes where id = p $$;

-- ---------------------------------------------------------------- joining

select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select is(public.join_list(lower(pg_temp.code_of('10000000-0000-0000-0000-0000000000aa'))),
  jsonb_build_object('list_id', '10000000-0000-0000-0000-0000000000aa'::uuid),
  'join with a valid code works (case-insensitive)');
select is(public.join_list(pg_temp.code_of('10000000-0000-0000-0000-0000000000aa')),
  '{"error":"already_member"}', 'joining twice reports already_member');
select is(public.join_list('XXXXXXXX'), '{"error":"invalid_code"}', 'invalid code fails');
select is(public.join_list('YYYYYYYY'), '{"error":"invalid_code"}', 'invalid code fails again');
select is(public.join_list('ZZZZZZZZ'), '{"error":"invalid_code"}', 'fifth attempt is still answered');
select is(public.join_list(pg_temp.code_of('10000000-0000-0000-0000-0000000000cc')),
  '{"error":"rate_limited"}', 'sixth attempt in an hour is rate limited, even with a valid code');
reset role;
select is((select count(*)::int from public.join_attempts where user_id = '00000000-0000-0000-0000-00000000000b'), 5,
  'failed attempts are recorded (no exception rolls them back)');

-- ---------------------------------------------------------------- isolation

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.lists), 1, 'A sees only her own list');
select is((select count(*)::int from public.list_items), 1, 'A sees only her own items');
select is((select count(*)::int from public.list_items where list_id = '10000000-0000-0000-0000-0000000000cc'), 0,
  'A cannot read C''s items');
select throws_ok($$ insert into public.list_items (id, list_id, name, normalized_name, category_id)
  values (gen_random_uuid(), '10000000-0000-0000-0000-0000000000cc', 'X', 'x', 'ostalo') $$,
  '42501', null, 'A cannot insert into C''s list');
update public.list_items set name = 'Tuđe' where id = '20000000-0000-0000-0000-0000000000c1';
update public.lists set name = 'Tuđa' where id = '10000000-0000-0000-0000-0000000000cc';
select throws_ok($$ select public.rotate_invite_code('10000000-0000-0000-0000-0000000000cc') $$,
  '42501', 'forbidden', 'A cannot rotate C''s code');
select throws_ok($$ select public.remove_member('10000000-0000-0000-0000-0000000000cc', '00000000-0000-0000-0000-00000000000c') $$,
  '42501', 'forbidden', 'A cannot remove members of C''s list');
reset role;
select is((select name from public.list_items where id = '20000000-0000-0000-0000-0000000000c1'), 'Hleb',
  'A''s update of C''s item changed nothing');
select is((select name from public.lists where id = '10000000-0000-0000-0000-0000000000cc'), 'Cvetina',
  'A''s rename of C''s list changed nothing');

-- ---------------------------------------------------------------- profiles

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select set_eq($$ select display_name from public.profiles $$, array['Ana', 'Boris'],
  'members see each other''s display_name, not other users''');
select throws_ok($$ select email from public.profiles $$, '42501', null, 'co-members'' emails are not readable');
select throws_ok($$ update public.profiles set approved = true $$, '42501', null, 'nobody can approve themselves');
select lives_ok($$ update public.profiles set display_name = 'Ana M.' where id = '00000000-0000-0000-0000-00000000000a' $$,
  'own display_name can be changed');
update public.profiles set display_name = 'Hakovan' where id = '00000000-0000-0000-0000-00000000000b';
reset role;
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000b'), 'Boris',
  'another user''s display_name cannot be changed');

-- ---------------------------------------------------------------- unapproved user

select pg_temp.login('00000000-0000-0000-0000-00000000000d');
select results_eq($$ select id from public.profiles $$, array['00000000-0000-0000-0000-00000000000d'::uuid],
  'unapproved user reads only their own profile');
select is((select count(*)::int from public.lists), 0, 'unapproved user sees no lists');
select is((select count(*)::int from public.list_items), 0, 'unapproved user sees no items');
select is((select count(*)::int from public.purchases), 0, 'unapproved user sees no purchases');
select throws_ok($$ select public.create_list(gen_random_uuid(), 'X') $$, '42501', 'forbidden',
  'unapproved user cannot create a list');
select is(public.join_list(pg_temp.code_of('10000000-0000-0000-0000-0000000000aa')), '{"error":"forbidden"}',
  'unapproved user cannot join');
reset role;
select is((select count(*)::int from public.list_members where user_id = '00000000-0000-0000-0000-00000000000d'), 0,
  'unapproved user did not become a member');

-- ---------------------------------------------------------------- triggers

select pg_temp.login('00000000-0000-0000-0000-00000000000b');
update public.list_items set checked = true where id = '20000000-0000-0000-0000-0000000000a1';
select is((select last_activity_by from public.lists where id = '10000000-0000-0000-0000-0000000000aa'),
  '00000000-0000-0000-0000-00000000000b'::uuid, 'changing an item sets the list''s last_activity_by');
select ok((select last_activity_at = now() from public.lists where id = '10000000-0000-0000-0000-0000000000aa'),
  'changing an item sets the list''s last_activity_at');
select is((select updated_by from public.list_items where id = '20000000-0000-0000-0000-0000000000a1'),
  '00000000-0000-0000-0000-00000000000b'::uuid, 'updated_by comes from the session');
select ok((select checked_at is not null from public.list_items where id = '20000000-0000-0000-0000-0000000000a1'),
  'checking stamps checked_at');
select is((select count(*)::int from public.purchases where list_item_id = '20000000-0000-0000-0000-0000000000a1'), 1,
  'checking an item records a purchase');
update public.list_items set checked = false where id = '20000000-0000-0000-0000-0000000000a1';
select is((select count(*)::int from public.purchases where list_item_id = '20000000-0000-0000-0000-0000000000a1'), 0,
  'unchecking within 10 minutes takes the purchase back');
select throws_ok($$ insert into public.purchases (list_id, normalized_name, name)
  values ('10000000-0000-0000-0000-0000000000aa', 'x', 'x') $$, '42501', null, 'clients cannot write purchases');

-- soft delete and undo
update public.list_items set deleted_at = now() where id = '20000000-0000-0000-0000-0000000000a1';
update public.list_items set deleted_at = null where id = '20000000-0000-0000-0000-0000000000a1';
select is((select deleted_at from public.list_items where id = '20000000-0000-0000-0000-0000000000a1'), null,
  'a member can restore a soft-deleted item');
select throws_ok($$ delete from public.list_items $$, '42501', null, 'clients cannot hard-delete');
select throws_ok($$ update public.list_items set list_id = '10000000-0000-0000-0000-0000000000cc' $$, '42501', null,
  'items cannot be moved between lists');

-- ---------------------------------------------------------------- codes and members

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select isnt(public.rotate_invite_code('10000000-0000-0000-0000-0000000000aa'),
  pg_temp.code_of('10000000-0000-0000-0000-0000000000aa'), 'rotating gives a new code');
select pg_temp.login('00000000-0000-0000-0000-00000000000c');
select is(public.join_list(pg_temp.code_of('10000000-0000-0000-0000-0000000000aa')), '{"error":"invalid_code"}',
  'the old code stops working after rotation');

select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.remove_member('10000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-00000000000b') $$,
  'any member can remove another member');
select throws_ok($$ select public.remove_member('10000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-00000000000a') $$,
  'P0001', 'last_member', 'the last member cannot leave');

select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.lists), 0, 'a removed member loses access');

-- ---------------------------------------------------------------- anon

reset role;
set local role anon;
select is(public.keepalive(), true, 'anon can call keepalive');
select throws_ok($$ select count(*) from public.lists $$, '42501', null, 'anon cannot read lists');
select throws_ok($$ select public.join_list('ABCDEFGH') $$, '42501', null, 'anon cannot call RPCs');
reset role;

select * from finish();
rollback;
