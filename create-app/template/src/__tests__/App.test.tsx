// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { render, screen } from '@testing-library/react-native';
import { createElement, type ComponentType } from 'react';

import App from '../../App';
import { parseEnv } from '../env';

// Each provider is wrapped so it records when it renders. A parent renders before its children,
// so the record is the nesting order, outermost first.
const mockOrder: string[] = [];

function mockTracked<P extends object>(name: string, Inner: ComponentType<P>) {
  return function Tracked(props: P) {
    mockOrder.push(name);
    return createElement(Inner, props);
  };
}

jest.mock('@holroyd/building-blocks/native', () => {
  const actual = jest.requireActual<typeof import('@holroyd/building-blocks/native')>(
    '@holroyd/building-blocks/native',
  );
  return {
    ...actual,
    ThemeProvider: mockTracked('ThemeProvider', actual.ThemeProvider),
    IconProvider: mockTracked('IconProvider', actual.IconProvider),
  };
});

jest.mock('@holroyd/building-blocks/app-kit', () => {
  const actual = jest.requireActual<typeof import('@holroyd/building-blocks/app-kit')>(
    '@holroyd/building-blocks/app-kit',
  );
  return { ...actual, ErrorBoundary: mockTracked('ErrorBoundary', actual.ErrorBoundary) };
});

describe('App', () => {
  beforeEach(() => {
    mockOrder.length = 0;
  });

  it('nests ThemeProvider, IconProvider and ErrorBoundary, outermost first', () => {
    render(<App />);
    expect(mockOrder.slice(0, 3)).toEqual(['ThemeProvider', 'IconProvider', 'ErrorBoundary']);
  });

  it('shows the home screen with one Button', () => {
    render(<App />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('parseEnv', () => {
  it('returns defaults for an empty environment', () => {
    expect(parseEnv({}).EXPO_PUBLIC_API_URL).toMatch(/^http/);
  });

  it('names the key when a value is invalid', () => {
    expect(() => parseEnv({ EXPO_PUBLIC_API_URL: 'not a url' })).toThrow('EXPO_PUBLIC_API_URL');
  });
});
