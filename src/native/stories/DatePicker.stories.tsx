// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Card, DatePicker, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/DatePicker', component: DatePicker };

// Stories use the in-kit picker only (no native module in Storybook). "Today" is fixed so the pictures do not drift.
const NOW = new Date(2026, 2, 3, 9, 30);

function Demo() {
  const [day, setDay] = useState<Date | null>(new Date(2026, 2, 10, 12, 0));
  const [time, setTime] = useState<Date | null>(null);
  const [both, setBoth] = useState<Date | null>(null);
  return (
    <Card>
      <DatePicker label="Due date" value={day} onChange={setDay} now={NOW} min={new Date(2026, 2, 1)} max={new Date(2026, 3, 30)} />
      <DatePicker label="Reminder time" mode="time" value={time} onChange={setTime} now={NOW} />
      <DatePicker label="Starts" mode="datetime" value={both} onChange={setBoth} now={NOW} error="Pick when it starts." />
      <Txt tone="muted">Nothing changes until Done. Cancel leaves the value as it was.</Txt>
    </Card>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
