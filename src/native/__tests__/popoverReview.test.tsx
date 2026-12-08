// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// ux-reviewer findings on Popover (docs/runs/2026-12-01-ux-reviewer-p8-popover.md), written first (red) by qa-tdd, 2026-12-01.
// UX-R1 (P1): the visible title is a heading (role header, level 2) so a screen reader's heading list and rotor find it.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { Popover } from '..';

describe('UX-R1 the title is a heading', () => {
  it('UX-R1 the title has role header and level 2 inside the sheet', () => {
    render(<Popover trigger={{ label: 'Details' }} title="About this" testID="popover"><Text>words</Text></Popover>);
    fireEvent.press(screen.getByTestId('popover'));
    const h = screen.getByText('About this');
    expect(h.props.accessibilityRole).toBe('header');
    expect(h.props['aria-level']).toBe(2);
  });
});
