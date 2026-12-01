// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A scripted chat on the fake adapter (never for real use). The second reply asks a question with ChoiceButtons.
import React, { useState } from 'react';
import { ChatScreen, createChat, createComponentRegistry, createFakeChatAdapter, registerBuiltIns } from '..';

const LIGHT = { mode: 'light', easy: 'off' } as const;
const DARK = { mode: 'dark', easy: 'off' } as const;
const EASY = { mode: 'light', easy: 'on' } as const;
const HIGH = { mode: 'light', easy: 'off', contrast: 'more' } as const;

export default { title: 'Chat/ChatScreen', component: ChatScreen };

const TALL = { height: 560 };

function makeChat(start: 'chat' | 'error' = 'chat') {
  let n = 0;
  return createChat({
    adapter: createFakeChatAdapter({
      delayMs: 60,
      script: start === 'error' ? [{ error: 'The scripted reply failed on purpose. Tap Retry.' }] : [
        { text: 'Hello. This is a scripted reply from the fake adapter, so nothing here talks to a model.' },
        { component: { kind: 'ChoiceButtons', payload: { prompt: 'Which would you like next?', choices: [{ id: 'a', label: 'A short answer' }, { id: 'b', label: 'A longer answer' }] } } },
        { component: { kind: 'InfoCard', payload: { title: 'Heads up', body: 'Cards, buttons and forms come from the registry; anything invalid shows as plain text.', tone: 'warning' } } },
        { component: { kind: 'SimpleForm', payload: { title: 'A short form', submitLabel: 'Send answers', fields: [{ id: 'name', label: 'Name', type: 'text' }, { id: 'size', label: 'Size', type: 'choice', options: ['Small', 'Large'] }] } } },
        { error: 'The scripted reply failed on purpose. Tap Retry.' },
      ],
    }),
    now: () => Date.now(),
    newId: () => { n += 1; return `story-${n}`; },
  });
}
function makeRegistry() { const r = createComponentRegistry(); registerBuiltIns(r); return r; }

function Demo({ start }: { start?: 'chat' | 'error' }) {
  const [chat] = useState(() => makeChat(start));
  const [registry] = useState(makeRegistry);
  return <ChatScreen chat={chat} registry={registry} />;
}
const render = () => <div style={{ height: 560 }}><Demo /></div>;
// The first reply fails on purpose: send anything to see the error and Retry.
const renderError = () => <div style={TALL}><Demo start="error" /></div>; // eslint-disable-line react-native/no-inline-styles

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const EasyView = { render, globals: EASY };
export const HighContrast = { render, globals: HIGH };
export const ErrorStart = { render: renderError, globals: LIGHT };
