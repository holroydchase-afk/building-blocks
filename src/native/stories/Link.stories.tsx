// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Link } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/Link', component: Link };

const render = () => (
  <>
    <Link onPress={() => {}}>Read the details</Link>
    <Link href="https://example.com" external>Visit our site</Link>
  </>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
