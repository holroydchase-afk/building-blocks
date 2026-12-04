// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-7 spike (b): the Button page as a static docs site. Chrome is plain HTML and CSS (as on Reusables); the preview
// is the real component through react-native-web. PR 4 replaces the hand-listed page data with generated data.
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, ThemeProvider } from '../src/native';
import './site.css';

const INSTALL = 'npm install github:holroydchase-afk/building-blocks#v0.2.0';
const USAGE = `import { Button } from '@holroyd/building-blocks/native';

<Button label="Save changes" text="Save" onPress={save} />`;
const GETTING_STARTED = ['Introduction', 'Installation'];
const BLOCKS = ['Settings list', 'Sign in form', 'User menu', 'Verify code'];
const COMPONENTS = ['Accordion', 'Badge', 'Button', 'Card', 'Checkbox', 'Toast'];
const SECTIONS = ['Preview', 'Installation', 'Usage'];

type Mode = 'light' | 'dark';
const initialMode = (): Mode => (new URLSearchParams(location.search).get('mode') === 'dark' ? 'dark' : 'light');

function Side() {
  const link = (name: string) => (
    <a key={name} className="item" href="#" aria-current={name === 'Button' ? 'page' : undefined}>{name}</a>
  );
  return (
    <nav className="side" aria-label="Site">
      <div className="brand">Building Blocks</div>
      <div className="group">Getting started</div>
      {GETTING_STARTED.map(link)}
      <div className="group">Blocks</div>
      {BLOCKS.map(link)}
      <div className="group">Components</div>
      {COMPONENTS.map(link)}
    </nav>
  );
}

function Rail() {
  const [active, setActive] = useState(SECTIONS[0]);
  useEffect(() => {
    const onScroll = () => {
      let cur = SECTIONS[0] ?? '';
      for (const s of SECTIONS) {
        const el = document.getElementById(s.toLowerCase());
        if (el && el.getBoundingClientRect().top <= 80) cur = s;
      }
      setActive(cur);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <aside className="rail" aria-label="On this page">
      <div className="t">On this page</div>
      <ol>
        {SECTIONS.map((s) => (
          <li key={s}><a href={`#${s.toLowerCase()}`} aria-current={s === active ? 'true' : undefined}>{s}</a></li>
        ))}
      </ol>
    </aside>
  );
}

function App() {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  useEffect(() => { document.documentElement.classList.toggle('dark', mode === 'dark'); }, [mode]);
  return (
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <Side />
      <header className="top">
        <button type="button" className="search" aria-label="Search">Search<kbd>Ctrl K</kbd></button>
        <div className="mode" role="group" aria-label="Light or dark">
          <button type="button" aria-label="Light" aria-pressed={mode === 'light'} onClick={() => setMode('light')}>☀</button>
          <button type="button" aria-label="Dark" aria-pressed={mode === 'dark'} onClick={() => setMode('dark')}>☾</button>
        </div>
      </header>
      <main className="main">
        <article className="col">
          <div className="head">
            <h1>Button</h1>
            <div className="arrows"><a href="#" aria-label="Previous: Badge">←</a><a href="#" aria-label="Next: Card">→</a></div>
          </div>
          <p className="lead">A labelled button for a deliberate action, with visible words and a 44 pt target.</p>
          <div className="chips"><span className="chip">Docs</span><span className="chip">API Reference</span></div>
          <div className="tabs" role="tablist" id="preview">
            <button type="button" role="tab" aria-selected={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
            <button type="button" role="tab" aria-selected={tab === 'code'} onClick={() => setTab('code')}>Code</button>
          </div>
          {tab === 'preview' ? (
            <div className="preview">
              <ThemeProvider dark={mode === 'dark'} os="web">
                <Button label="Button" onPress={() => undefined} />
              </ThemeProvider>
            </div>
          ) : (
            <pre><code>{USAGE}</code></pre>
          )}
          <h2 id="installation">Installation</h2>
          <pre><code>{INSTALL}</code></pre>
          <h2 id="usage">Usage</h2>
          <pre><code>{USAGE}</code></pre>
        </article>
      </main>
      <Rail />
    </SafeAreaProvider>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);
