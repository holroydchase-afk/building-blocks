// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QA-R4 of the Select/Menu PR (docs/runs/2026-12-01-qa-tdd-p3-select-menu-green.md): Menu's separator was a local hairline until Divider
// existed. Contract: a 'separator' item is drawn by the Divider component with testID `${id}-separator-${index}`, still hidden from screen readers.
// Written first (red) by qa-tdd, 2026-12-01.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Menu } from '..';
import * as dividerModule from '../components/Divider';

describe('QA-R4 Menu separator is the Divider component', () => {
  afterEach(() => jest.restoreAllMocks());
  it('QA-R4 the separator is drawn by Divider with the separator testID, still hidden from screen readers', () => {
    const spy = jest.spyOn(dividerModule, 'Divider');
    render(<Menu trigger={{ label: 'More' }} items={[{ label: 'Edit', onPress: jest.fn() }, 'separator', { label: 'Delete', onPress: jest.fn() }]} testID="menu" />);
    fireEvent.press(screen.getByTestId('menu'));
    expect(spy).toHaveBeenCalled();
    expect(spy.mock.calls[0]?.[0]).toMatchObject({ testID: 'menu-separator-1' });
    const sep = screen.getByTestId('menu-separator-1', { includeHiddenElements: true });
    expect(sep.props.accessibilityElementsHidden).toBe(true);
    expect(sep.props.accessibilityRole).toBeUndefined();
  });
});
