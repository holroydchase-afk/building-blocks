// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The /visibility layer is SQL: the template and the conformance kit ship as `./visibility/supabase.sql` and
// `./visibility/test.sql` (see docs/visibility/README.md). This entry only gives the exports map a TypeScript target.
export const VISIBILITY_SQL = ['supabase.sql', 'test.sql'] as const;
