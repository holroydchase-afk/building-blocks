// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// `building-blocks create <name> ...` runs the existing create-app script as is (no logic copied). The only file that starts a process.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CREATE_APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'create-app', 'bin', 'create-app.mjs');

/** Runs create-app with the given arguments and returns its exit code. */
export function runCreate(args) {
  const r = spawnSync(process.execPath, [CREATE_APP, ...args], { stdio: 'inherit' });
  return r.status ?? 1;
}
