// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The docs site (docs/eng/ADR-001-docs-site-base.md, docs/product/SPEC-SITE-REUSABLES.md PR 4). Chrome is plain HTML
// and CSS, as on React Native Reusables; each preview is the component's first story, rendered through
// react-native-web in the black and white palette. Every word on a component page comes from the repo
// (scripts/site-pages.mjs): no prose is written here per component. No network calls.
import React, { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { SafeAreaFrameContext, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { MONO_PALETTE, ThemeProvider } from '../src/native';
import { site, stories, type SitePage } from 'virtual:site-pages';
import './site.css';

const BASE = '/building-blocks/';
const STORAGE_KEY = 'building-blocks-site-mode';
const STORYBOOK = `${BASE}storybook/`;
const PORTFOLIO = 'https://chaseholroyd.com/';
const INTRO_LEAD = 'Accessible React Native components and screen blocks, with a Storybook catalog. Built by Chase Holroyd.';
const FRAME = { x: 0, y: 0, width: 390, height: 844 };
const NO_INSETS = { top: 0, left: 0, right: 0, bottom: 0 };
/** Previews whose popup is a window-anchored layer that opens above or below its trigger: the box is tall enough for either. */
const ANCHORED = new Set(['menu', 'select', 'combobox', 'popover']);
const anchor = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

type Mode = 'light' | 'dark';

/** ?mode= wins (side-by-side shots), then the saved choice, then the system setting (UXR-R5). Storage can throw (private mode, QA-R3). */
function initialMode(): Mode {
  const q = new URLSearchParams(location.search).get('mode');
  if (q === 'dark' || q === 'light') return q;
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* storage off: fall through to the system setting */ }
  if (saved === 'dark' || saved === 'light') return saved;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function saveMode(mode: Mode) {
  try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* storage off: the choice lasts this page only */ }
}

/** The component page this URL names, or null for the introduction. */
function currentPage(): SitePage | null {
  const rest = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : location.pathname;
  const slug = rest.match(/^components\/([^/]+)/)?.[1];
  return site.pages.find((p) => p.slug === slug) ?? null;
}

/** `code` spans of a doc line as <code>; the rest as text. */
function Inline({ text }: { text: string }) {
  return <>{text.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</>;
}

const Icon = ({ d, size = 16 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const SUN = 'M12 3v1M12 20v1M4.2 4.2l.7.7M19.1 19.1l.7.7M3 12h1M20 12h1M4.2 19.8l.7-.7M19.1 4.9l.7-.7M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z';
const MOON = 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z';
const LEFT = 'M19 12H5M11 18l-6-6 6-6';
const RIGHT = 'M5 12h14M13 6l6 6-6 6';
const OUT = 'M7 17 17 7M8 7h9v9';
const SEARCH = 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5';
const LINES = 'M4 6h16M4 12h10M4 18h13';

function Side({ page, query, onNavigate }: { page: SitePage | null; query: string; onNavigate: () => void }) {
  const q = query.trim().toLowerCase();
  const show = (name: string) => !q || name.toLowerCase().includes(q);
  const link = (name: string, href: string, current = false) => show(name) && (
    <a key={name} className="item" href={href} aria-current={current ? 'page' : undefined}>{name}</a>
  );
  return (
    <nav className="side" id="site-nav" aria-label="Site" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) onNavigate(); }}>
      <a className="brand" href={BASE}>Building Blocks</a>
      <div className="group">Getting started</div>
      {link('Introduction', BASE, page === null)}
      {link('Installation', `${BASE}#installation`)}
      {link('Front door', `${BASE}front-door/`)}
      <div className="group">Blocks</div>
      {site.blocks.map((b) => link(b.name, `${STORYBOOK}?path=/docs/${b.storybookId}`))}
      <div className="group">Components</div>
      {site.pages.map((p) => link(p.name, `${BASE}components/${p.slug}/`, p.slug === page?.slug))}
      <a className="item portfolio-in" href={PORTFOLIO}>chaseholroyd.com</a>
    </nav>
  );
}

function Top({ mode, setMode, query, setQuery, menuOpen, setMenuOpen }: { mode: Mode; setMode: (m: Mode) => void; query: string; setQuery: (q: string) => void; menuOpen: boolean; setMenuOpen: (o: boolean) => void }) {
  return (
    <header className="top">
      <button type="button" className="menu-btn" aria-expanded={menuOpen} aria-controls="site-nav" aria-label={menuOpen ? 'Close menu' : undefined} onClick={() => setMenuOpen(!menuOpen)}>
        <Icon d={LINES} size={20} /><span>{menuOpen ? 'Close' : 'Menu'}</span>
      </button>
      <a className="top-brand" href={BASE}>Building Blocks</a>
      <label className="search">
        <Icon d={SEARCH} size={15} />
        <input type="search" placeholder="Search components" aria-label="Search the menu" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <a className="portfolio" href={PORTFOLIO}>chaseholroyd.com</a>
      <div className="mode" role="group" aria-label="Light or dark">
        <button type="button" aria-label="Light" aria-pressed={mode === 'light'} onClick={() => setMode('light')}><Icon d={SUN} /></button>
        <button type="button" aria-label="Dark" aria-pressed={mode === 'dark'} onClick={() => setMode('dark')}><Icon d={MOON} /></button>
      </div>
    </header>
  );
}

/** "On this page": one link per h2, the one nearest the top (under the bar) marked current. */
function Rail({ sections }: { sections: string[] }) {
  const [active, setActive] = useState(sections[0] ?? '');
  useEffect(() => {
    const onScroll = () => {
      let cur = sections[0] ?? '';
      for (const s of sections) {
        const el = document.getElementById(anchor(s));
        if (el && el.getBoundingClientRect().top <= 80) cur = s;
      }
      setActive(cur);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [sections]);
  return (
    <aside className="rail" aria-label="On this page">
      <div className="t"><Icon d={LINES} size={14} />On this page</div>
      <ol>
        {sections.map((s) => (
          <li key={s}><a href={`#${anchor(s)}`} aria-current={s === active ? 'true' : undefined}>{s}</a></li>
        ))}
      </ol>
    </aside>
  );
}

/** The live example: the first story's render, in the site's mode and the black and white palette. */
function Preview({ page, mode }: { page: SitePage; mode: Mode }) {
  const story = stories[page.slug]?.[page.firstStory];
  const render = story?.render && (story.decorators ?? []).reduce<() => ReactNode>((inner, d) => () => d(inner), story.render);
  // Storybook's `layout: 'fullscreen'`: the story fills the whole preview box (a toast needs the box's width, UXR-R1).
  const fill = story?.parameters?.layout === 'fullscreen';
  return (
    <div className={fill ? 'preview fill' : ANCHORED.has(page.slug) ? 'preview tall' : 'preview'} data-preview={page.slug}>
      <div className="stage">
        <ThemeProvider palette={MONO_PALETTE} dark={mode === 'dark'} os="web">
          {render ? render() : null}
        </ThemeProvider>
      </div>
    </div>
  );
}

function Arrows({ page }: { page: SitePage }) {
  const i = site.pages.indexOf(page);
  const prev = site.pages[i - 1];
  const next = site.pages[i + 1];
  const arrow = (p: SitePage | undefined, label: string, d: string) => (p
    ? <a href={`${BASE}components/${p.slug}/`} aria-label={`${label}: ${p.name}`}><Icon d={d} /></a>
    : <span aria-hidden="true" className="off"><Icon d={d} /></span>);
  return <div className="arrows">{arrow(prev, 'Previous', LEFT)}{arrow(next, 'Next', RIGHT)}</div>;
}

function ComponentPage({ page, mode }: { page: SitePage; mode: Mode }) {
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const hasApi = page.sections.includes('API Reference');
  return (
    <>
      <div className="head">
        <h1>{page.name}</h1>
        <Arrows page={page} />
      </div>
      <p className="lead"><Inline text={page.lead} /></p>
      <div className="chips">
        <a className="chip" href={`${STORYBOOK}?path=/docs/${page.storybookId}`}>Docs <Icon d={OUT} size={12} /></a>
        {hasApi && <a className="chip" href="#api-reference">API Reference <Icon d={OUT} size={12} /></a>}
      </div>
      <div className="block">
        <h2 id="preview" className="sr-only">Preview</h2>
        <div className="tabs" role="tablist" aria-label="Preview or code">
          <button type="button" role="tab" aria-selected={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button>
          <button type="button" role="tab" aria-selected={tab === 'code'} onClick={() => setTab('code')}>Code</button>
        </div>
        {tab === 'preview' ? <Preview page={page} mode={mode} /> : <pre className="code-tab"><code>{page.usage}</code></pre>}
      </div>
      <h2 id="installation">Installation</h2>
      <pre><code>{page.install}</code></pre>
      <h2 id="usage">Usage</h2>
      <pre><code>{page.usage}</code></pre>
      {hasApi && (
        <>
          <h2 id="api-reference">API Reference</h2>
          <div className="table">
            <table>
              <thead><tr><th scope="col">Prop</th><th scope="col">Description</th></tr></thead>
              <tbody>
                {page.props.map((p) => (
                  <tr key={p.name}><td><Inline text={p.name} /></td><td><Inline text={p.description} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {page.sections.includes('Accessibility') && <Accessibility page={page} />}
    </>
  );
}

/** The doc's Accessibility prose and the WCAG 2.2, Apple HIG and Material 3 guidance it names (A11Y-1, A11Y-6). */
function Accessibility({ page }: { page: SitePage }) {
  return (
    <>
      <h2 id="accessibility">Accessibility</h2>
      <div className="a11y">
        {page.accessibility.split('\n\n').map((para, i) => {
          const lines = para.split('\n');
          return lines.every((l) => l.startsWith('- '))
            ? <ul key={i} className="list">{lines.map((l, k) => <li key={k}><Inline text={l.slice(2)} /></li>)}</ul>
            : <p key={i}><Inline text={lines.join(' ')} /></p>;
        })}
        {page.standards.length > 0 && (
          <ul className="standards" aria-label="Standards">
            {page.standards.map((g) => <li key={g.name}><strong>{g.name}:</strong> {g.items.join('; ')}</li>)}
          </ul>
        )}
      </div>
    </>
  );
}

const INTRO_SECTIONS = ['Installation', 'Components'];

function Introduction() {
  return (
    <>
      <div className="head"><h1>Introduction</h1></div>
      <p className="lead">{INTRO_LEAD}</p>
      <h2 id="installation">Installation</h2>
      <pre><code>{site.install}</code></pre>
      <h2 id="components">Components</h2>
      <ul className="list">
        {site.pages.map((p) => <li key={p.slug}><a href={`${BASE}components/${p.slug}/`}>{p.name}</a></li>)}
      </ul>
    </>
  );
}

function App() {
  const [mode, setModeState] = useState<Mode>(initialMode);
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const page = currentPage();
  const setMode = (m: Mode) => { setModeState(m); saveMode(m); };
  useEffect(() => { document.documentElement.classList.toggle('dark', mode === 'dark'); }, [mode]);
  useEffect(() => { document.documentElement.classList.toggle('menu-open', menuOpen); }, [menuOpen]);
  // UXR-R6: the active sidebar link is scrolled into view in the nav box on load, page change and Menu open.
  const slug = page?.slug;
  useEffect(() => {
    // Phone sheet (SITE-53): the list starts below the search field, so it is not scrolled under it.
    if (window.matchMedia('(max-width: 900px)').matches) return;
    document.querySelector<HTMLElement>('#site-nav [aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }, [slug, menuOpen]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      document.querySelector<HTMLElement>('.menu-btn')?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  let body: ReactNode = <Introduction />;
  if (page) body = <ComponentPage page={page} mode={mode} />;
  return (
    // Fixed metrics, not SafeAreaProvider: on the web it measures its own box, and a page taller than the window reads as
    // a bottom inset of that overflow (QA-R7: the toast layer got ~1105 px of padding and drew above the window).
    <SafeAreaFrameContext.Provider value={FRAME}><SafeAreaInsetsContext.Provider value={NO_INSETS}>
      <Side page={page} query={query} onNavigate={() => setMenuOpen(false)} />
      <Top mode={mode} setMode={setMode} query={query} setQuery={setQuery} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
      <main className="main">
        <article className="col">{body}</article>
      </main>
      <Rail sections={page ? page.sections : INTRO_SECTIONS} />
    </SafeAreaInsetsContext.Provider></SafeAreaFrameContext.Provider>
  );
}

document.documentElement.classList.toggle('dark', initialMode() === 'dark');
const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);
