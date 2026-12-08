#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// building-blocks <init|add|list|create> ... (docs/product/SPEC-COPY-IN-CLI.md). Plain JavaScript: Node refuses TypeScript under node_modules.
import { main } from './index.mjs';

process.exitCode = await main(process.argv.slice(2));
