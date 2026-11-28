# Row-level security tests

Every table needs an RLS test before merge. For each table, add a test here that proves:

- a signed-out caller reads and writes nothing;
- a signed-in caller reads and writes only their own rows;
- a row you cannot see behaves as "not found".

Never bypass RLS with a service key in app code, and never commit keys or project references.
