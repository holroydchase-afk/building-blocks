# /visibility

Who can see what, written once. A Postgres (Supabase) core that every kind of data in a product goes through: one registry of kinds, one rule per reach, one dispatch, and a catalog gate for CI that fails the build when a table, function or edge function is not registered. MIT, copyright Chase Holroyd. Like the relay template in `/messenger`, it is SQL you copy into your own migrations, not code you import at run time.

## What is here

| File | What it is |
|---|---|
| `src/visibility/supabase.sql` | The `vis` schema template: the registry of kinds (`vis.kinds`), `vis.functions`, `vis.edge_functions`, `vis.sees_item`, `vis.viewer_sees_item`, `vis.can_see`, `vis.attach`, and four placeholder adapter views. |
| `src/visibility/test.sql` | The conformance kit: a toy product (guilds, squads, scrolls) proves a throwaway kind follows its item's audience with one `vis.attach` call, a yes-to-everyone narrowing hook cannot widen, and a hook that returns null or raises fails closed. One transaction, ends with `rollback`. |
| `src/visibility/no-product-words.sh` | Fails if the template mentions a product word. |
| `src/visibility/index.ts` | A tiny entry so the package exports map has a target. |

Package exports: `@holroyd/building-blocks/visibility`, `@holroyd/building-blocks/visibility/supabase.sql`, `@holroyd/building-blocks/visibility/test.sql`.

## Words

A tenant is one walled space of members. A member has a role in it (owner, admin, member). A container is a named set of members inside a tenant. An item is the one thing with an audience (a list of containers). A kind is a type of row, registered with exactly one reach: `item`, `person`, `container`, `self`, `admin` or `server`.

## Registry of kinds

Every relation an app user can touch is a row in `vis.kinds`. Every security definer function app users can call is in `vis.functions`, and every edge function in `vis.edge_functions`. Your CI gate reads the catalog and fails on anything unregistered.

## can_see

`vis.can_see(user, kind, id)` is the one dispatch for server-side code (tests, download signing, notices, export). `vis.sees_item(user, item)` is the item rule; `vis.viewer_sees_item(item)` is the same rule for RLS policies, using `auth.uid()` so a policy never trusts a user id from the request.

## Narrowing hooks

A kind may name a narrowing hook, `narrow_fn(user uuid, id uuid) returns boolean`. A hook can only narrow what the reach already allows: a hook that says yes to everyone cannot widen, and a hook that returns null or raises fails closed.

## Use it

1. Copy `supabase.sql` into a migration, verbatim.
2. In a later migration, replace `vis.item_v`, `vis.audience_v`, `vis.membership_v` and `vis.role_v` with `create or replace view` over your own tables (same columns; see the file header).
3. Register every table an app user can touch in `vis.kinds`, or call `vis.attach` for anything that hangs off an item:

```sql
select vis.attach('public.item_note', 'item_note', item_column => 'item_id');
-- with a narrowing hook:
select vis.attach('public.item_reply', 'item_reply', item_column => 'item_id', narrow_fn => 'public.reply_ok(uuid,uuid)');
```

`vis.attach` turns on and forces RLS, writes the one select policy, grants select to signed-in users only and registers the kind.

4. Add a catalog gate to your CI that reads `vis.kinds`, `vis.functions` and `vis.edge_functions`.

## Conformance kit

The conformance kit runs on any scratch database: plain Postgres 15+ (an auth stub is made if missing) or a local Supabase stack. It exits non-zero on any failure.

```
psql "$DB_URL" -v ON_ERROR_STOP=1 -X -q -f src/visibility/test.sql
bash src/visibility/no-product-words.sh
```

## Scope

Not externally audited. The template does not know your tables: the adapter views are yours, and a wrong view is a wrong audience. Licence: MIT.
