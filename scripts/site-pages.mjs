// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SITE-9..11 (docs/product/SPEC-SITE-REUSABLES.md, PR 4): the data behind the static docs site's generated component
// pages (site/, docs/eng/ADR-001-docs-site-base.md). Nothing here is hand-written per component: the lead sentence
// and props come from docs/components/<Name>.md, the install line from docs/GETTING-STARTED.md, the usage code and the
// live preview from the first story in src/**/<Name>.stories.tsx. site/vite.config.ts serves it as `virtual:site-pages`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGE_ENTRY = "@holroyd/building-blocks/native";

/**
 * The h2 sections of a component page: API Reference only when the component documents at least one prop (SITE-9),
 * then Accessibility last when its doc has accessibility prose (A11Y-2, docs/product/SPEC-SITE-A11Y-NOTES.md).
 */
export function sectionsFor({ props, accessibility }) {
  return ["Preview", "Installation", "Usage", ...(props?.length ? ["API Reference"] : []), ...(accessibility?.trim() ? ["Accessibility"] : [])];
}

/** The one shared install line: the first line of docs/GETTING-STARTED.md that starts with "npm install " (SITE-10). */
export function installLine(root = ROOT) {
  const line = fs.readFileSync(path.join(root, "docs", "GETTING-STARTED.md"), "utf8").split("\n").find((l) => /^npm install /.test(l.trim()));
  if (!line) throw new Error("docs/GETTING-STARTED.md has no line starting 'npm install '");
  return line.trim();
}

function storiesFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) storiesFiles(p, out);
    else if (/\.stories\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

/** The default export's title of a stories file, or null. */
export const storyTitle = (src) => src.match(/export default\s*\{[^}]*?title:\s*['"]([^'"]+)['"]/)?.[1] ?? null;

/** Every stories file with its title, under src/. */
export function allStories(root = ROOT) {
  return storiesFiles(path.join(root, "src")).map((file) => ({ file, title: storyTitle(fs.readFileSync(file, "utf8")) })).filter((s) => s.title);
}

/** The JSX the first exported story renders (same reading as the SITE-10 test): inline `render: () => (...)` or a named render const. */
export function firstStoryJsx(src) {
  const start = src.search(/export default/);
  const m = /export const (\w+)\s*(?::[^=]+)?=\s*\{/g;
  m.lastIndex = Math.max(0, start);
  const story = m.exec(src);
  if (!story) throw new Error("no exported story");
  const next = src.indexOf("export const", story.index + 1);
  const body = src.slice(story.index, next === -1 ? undefined : next);
  let at;
  const inline = body.match(/render\s*:\s*\(\s*\)\s*=>/);
  if (inline) at = story.index + inline.index + inline[0].length;
  else {
    const ref = body.match(/render\s*:\s*([A-Za-z_$][\w$]*)/) ?? body.match(/[{,]\s*(render)\s*[,}]/);
    if (!ref) throw new Error(`first story ${story[1]} has no render function`);
    const def = new RegExp(`const ${ref[1]}\\s*=\\s*\\(\\s*\\)\\s*=>`).exec(src);
    if (!def) throw new Error(`first story ${story[1]}: no "const ${ref[1]} = () =>" found`);
    at = def.index + def[0].length;
  }
  while (/\s/.test(src[at])) at++;
  if (src[at] === "(") {
    let depth = 0;
    for (let i = at; i < src.length; i++) {
      if (src[i] === "(") depth++;
      else if (src[i] === ")" && --depth === 0) return dedent(src.slice(at + 1, i));
    }
    throw new Error("unbalanced render");
  }
  return src.slice(at, src.indexOf(";", at)).trim();
}

function dedent(text) {
  const ls = text.replace(/^\s*\n/, "").replace(/\s+$/, "").split("\n");
  const pad = Math.min(...ls.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return ls.map((l) => l.slice(pad)).join("\n");
}

/** Top-level declarations of a stories file (function X / const x), with their source, in file order. */
function topLevel(src) {
  const out = [];
  const lines = src.split("\n");
  let cur = null;
  for (const line of lines) {
    const decl = line.match(/^(?:function\s+([A-Za-z_$][\w$]*)|const\s+([A-Za-z_$][\w$]*))/);
    const other = /^(export|import|\/\/|\S)/.test(line) && !/^[)}\]]/.test(line);
    if (decl || other) {
      if (cur) out.push(cur);
      cur = decl ? { name: decl[1] ?? decl[2], lines: [line] } : null;
    } else if (cur) cur.lines.push(line);
  }
  if (cur) out.push(cur);
  return out.map((d) => ({ name: d.name, code: d.lines.join("\n").replace(/\s+$/, "") }));
}

const escapeRe = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
const uses = (code, name) => new RegExp(`(^|[^\\w$.])${escapeRe(name)}(?![\\w$])`).test(code);

/**
 * The Usage code for a stories file: an import from the package entry for the library names the example uses, the
 * file's own helpers the example needs (in file order), then the first story's JSX unchanged (SITE-10).
 */
export function usageCode(src) {
  const jsx = firstStoryJsx(src);
  const decls = topLevel(src).filter((d) => !/^(render|default)$/.test(d.name));
  const picked = new Set();
  let grew = true;
  while (grew) {
    grew = false;
    const body = [jsx, ...decls.filter((d) => picked.has(d.name)).map((d) => d.code)].join("\n");
    for (const d of decls) if (!picked.has(d.name) && uses(body, d.name)) { picked.add(d.name); grew = true; }
  }
  const helpers = decls.filter((d) => picked.has(d.name)).map((d) => d.code);
  const all = [jsx, ...helpers].join("\n");
  const lib = [...src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]\.\.['"]/g)].flatMap((m) => m[1].split(",").map((s) => s.trim()).filter(Boolean))
    .filter((n) => uses(all, n));
  const react = [...src.matchAll(/import\s+React\s*,\s*\{([^}]*)\}\s*from\s*['"]react['"]/g)].flatMap((m) => m[1].split(",").map((s) => s.trim()).filter(Boolean))
    .filter((n) => uses(all, n));
  const imports = [
    ...(react.length ? [`import { ${react.join(", ")} } from 'react';`] : []),
    ...(lib.length ? [`import { ${lib.join(", ")} } from '${PACKAGE_ENTRY}';`] : []),
  ];
  return [imports.join("\n"), ...helpers, jsx].filter(Boolean).join("\n\n");
}

/** A markdown section's body (text between "## <name>" and the next "## "), or "". */
function section(md, ...names) {
  for (const name of names) {
    const m = md.match(new RegExp(`^## ${name}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
    if (m) return m[1];
  }
  return "";
}

/** The first sentence of "What it is for" in a component doc (the page's one-line lead; no new prose). */
export function leadOf(md) {
  const para = section(md, "What it is for").split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !p.startsWith("```")) ?? "";
  const flat = para.replace(/\s*\n\s*/g, " ");
  return flat.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? flat;
}

/** The Accessibility section's paragraphs, without its "Standards:" list and any "Stories:" line (A11Y-1). */
function accessibilityParts(md) {
  const prose = [];
  const standards = [];
  let inStandards = false;
  for (const line of section(md, "Accessibility").split("\n")) {
    const t = line.trim();
    if (/^Standards:\s*$/.test(t)) { inStandards = true; continue; }
    if (inStandards) {
      const m = t.match(/^- ([^:]+):\s*(.*)$/);
      if (m) { standards.push({ name: m[1].trim(), items: m[2].split(";").map((s) => s.trim()).filter(Boolean) }); continue; }
      if (t === "" && !standards.length) continue;
      inStandards = false;
    }
    if (/^Stories:/.test(t)) continue;
    prose.push(line);
  }
  const text = prose.join("\n").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).join("\n\n");
  return { text, standards };
}

/** The Accessibility prose of a component doc (paragraphs joined by a blank line), or "" (A11Y-1). */
export const accessibilityOf = (md) => accessibilityParts(md).text;

/** The doc's "Standards:" groups, `[{ name, items }]` in doc order, or [] (A11Y-1; checked by scripts/a11y-standards.mjs). */
export const standardsOf = (md) => accessibilityParts(md).standards;

/** The documented props: one row per bullet of the doc's "Props" (or "API") section. name is the part before ": ". */
export function propsOf(md) {
  return section(md, "Props", "API").split("\n").filter((l) => /^- /.test(l)).map((l) => {
    const t = l.slice(2).trim();
    let i = -1;
    for (let k = 0, code = false; k < t.length - 1 && i === -1; k++) {
      if (t[k] === "`") code = !code;
      else if (!code && t[k] === ":" && /\s/.test(t[k + 1])) i = k;
    }
    return i === -1 ? { name: t, description: "" } : { name: t.slice(0, i).trim(), description: t.slice(i + 1).trim() };
  });
}

const slugOf = (name) => name.toLowerCase();
/** Storybook's id for a title ("Native/Button" -> "native-button"). */
export const storyId = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** "SettingsList" -> "Settings list". */
export const words = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/ ([A-Z])(?=[a-z])/g, (_, c) => ` ${c.toLowerCase()}`);

/** Everything a component page shows, generated from the repo. */
export function pageData(name, root = ROOT) {
  const hits = allStories(root).filter((s) => s.title.split("/").pop().trim().toLowerCase() === name.toLowerCase());
  if (hits.length !== 1) throw new Error(`${name}: want exactly 1 stories file titled .../${name}, found ${hits.length}`);
  const { file, title } = hits[0];
  const src = fs.readFileSync(file, "utf8");
  const component = src.match(/export default\s*\{[^}]*?component:\s*([A-Za-z_$][\w$]*)/)?.[1];
  const docs = [name, component].filter(Boolean).map((n) => path.join(root, "docs", "components", `${n}.md`)).find((p) => fs.existsSync(p));
  if (!docs) throw new Error(`${name}: no docs/components/${name}.md${component ? ` or ${component}.md` : ""}`);
  const md = fs.readFileSync(docs, "utf8");
  const props = propsOf(md);
  const { text: accessibility, standards } = accessibilityParts(md);
  const firstStory = src.slice(Math.max(0, src.search(/export default/))).match(/export const (\w+)\s*(?::[^=]+)?=\s*\{/)?.[1];
  if (!firstStory) throw new Error(`${name}: no exported story`);
  return {
    name, slug: slugOf(name), firstStory, lead: leadOf(md), install: installLine(root), usage: usageCode(src), props,
    sections: sectionsFor({ props, accessibility }), storyFile: file, storybookId: `${storyId(title)}--docs`,
    doc: path.basename(docs, ".md"), accessibility, standards,
  };
}

/** The site's data: the component pages (in menu order) and the left menu. */
export function siteData(root = ROOT, names = pageNames(root)) {
  const pages = [...names].sort((a, b) => a.localeCompare(b)).map((n) => pageData(n, root));
  const blocks = allStories(root).filter((s) => /^Blocks\//.test(s.title)).map((s) => s.title)
    .sort().map((t) => ({ name: words(t.split("/").pop()), storybookId: `${storyId(t)}--docs` }));
  return { pages, blocks, install: installLine(root) };
}

/** Every component that has exactly one stories file and a docs/components page (the rollout set). */
export function pageNames(root = ROOT) {
  const all = [...new Set(allStories(root).map((s) => s.title.split("/").pop().trim()))].sort();
  return all.filter((n) => { try { pageData(n, root); return true; } catch { return false; } });
}

const REPO_BLOB = "https://github.com/holroydchase-afk/building-blocks/blob/main/";

/**
 * The agent files published at the site root: llms.txt (links made to resolve there: AGENT.md becomes AGENTS.md,
 * other repo paths become absolute GitHub URLs) and AGENTS.md (a copy of AGENT.md).
 */
export function agentFiles(root = ROOT) {
  const llms = fs.readFileSync(path.join(root, "llms.txt"), "utf8").replace(/\]\(([^)\s]+)\)/g, (m, l) => {
    if (/^[a-z]+:\/\//.test(l)) return m;
    return l === "AGENT.md" ? "](AGENTS.md)" : `](${REPO_BLOB}${l})`;
  });
  return { "llms.txt": llms, "AGENTS.md": fs.readFileSync(path.join(root, "AGENT.md"), "utf8") };
}
