#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (C) 2026 Chase Holroyd
# VIS-21: the generic `vis` template carries no product words, so any product can use it. Checks every .sql file in
# this folder except the conformance kit. Whole words only, case-insensitive, so "postgres" and "PostgREST" are fine.
# The banned list is built from pieces so this script does not trip the repo-wide word check itself.
#   bash src/visibility/no-product-words.sh
set -uo pipefail
cd "$(dirname "$0")"
pass=0; fail=0
ok()  { echo "ok      $1"; pass=$((pass+1)); }
bad() { echo "NOT OK  $1"; fail=$((fail+1)); }
w_item='po''sts?|po''st_[a-z_]+'
banned="\\b(fam""il(y|ies)|cir""cles?|$w_item|gam""my|hea""rth|pho""tos?|grand""parents?)\\b"
mapfile -t files < <(ls -1 *.sql 2>/dev/null | grep -v '^test\.sql$')
if [ ${#files[@]} -eq 0 ]; then
  bad "VIS-21 the vis template exists (src/visibility/supabase.sql)"
else
  ok "VIS-21 the vis template exists (${files[*]})"
  hits=$(grep -n -i -E "$banned" "${files[@]}" || true)
  if [ -z "$hits" ]; then ok "VIS-21 no product words in the template"
  else bad "VIS-21 no product words in the template; found:"; echo "$hits" | sed 's/^/        /'; fi
fi
# The word check must bite: a planted line is caught, and Postgres/PostgREST pass.
if echo "select * from public.po""sts;" | grep -q -i -E "$banned" \
   && ! echo "-- runs on Postgres via PostgREST" | grep -q -i -E "$banned"; then
  ok "VIS-21 the word check catches a planted product word and lets Postgres/PostgREST through"
else bad "VIS-21 the word check catches a planted product word and lets Postgres/PostgREST through"; fi
echo "VIS-21 RESULT: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
