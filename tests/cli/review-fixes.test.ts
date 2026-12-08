// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UX-R1, R3..R8 and PS-R1..R3 from docs/reviews/2026-12-04-ux-reviewer-copy-in-cli.md and
// docs/reviews/2026-12-04-privacy-security-copy-in-cli.md. Written first (red) by qa-tdd, 2026-12-04; no production code touched.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { entries, makeApp, makePkg, run, tmp } from './helpers';

const DIR = 'src/building-blocks';
const initApp = (opts: { src?: boolean } = {}) => {
  const app = makeApp(opts);
  expect(run(['init'], app).status).toBe(0);
  return app;
};
/** A raw Node stack or error code in the output means the error was not handled. */
const STACK = /\n\s+at\s.*[:(]|node:internal|\bENOENT\b|\bEPIPE\b|ERR_[A-Z_]+|Unhandled/;

describe('UX-R1 a mistyped command is not an app name', () => {
  it.each(['inti', 'ini', 'ad', 'lisst', 'creat'])('UX-R1 `%s` exits 1, says "Did you mean", creates no folder and shows building-blocks usage', (typo) => {
    const cwd = tmp('cli-typo-');
    const r = run([typo], cwd);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/Did you mean/);
    expect(r.out).toMatch(new RegExp(`create ${typo}`)); // how to really make an app with that name
    expect(r.out).toMatch(/Usage: building-blocks/);
    expect(r.out).not.toMatch(/Usage: create-app/);
    expect(entries(cwd)).toEqual([]);
  });
  it('UX-R1 the suggestion names the real command (inti -> init, lisst -> list)', () => {
    const cwd = tmp('cli-typo-');
    expect(run(['inti'], cwd).out).toMatch(/Did you mean:? init/);
    expect(run(['lisst'], cwd).out).toMatch(/Did you mean:? list/);
  });
  it('UX-R1 a name that is not close to a command still makes an app, and `create inti` still does', () => {
    const cwd = tmp('cli-typo-');
    const ok = run(['create', 'inti', '--out-dir', path.join(cwd, 'inti'), '--no-lockfile'], cwd);
    expect(ok.status).toBe(0);
    expect(fs.existsSync(path.join(cwd, 'inti', 'package.json'))).toBe(true);
    const far = run(['kitchen', '--out-dir', path.join(cwd, 'kitchen'), '--no-lockfile'], cwd);
    expect(far.status).toBe(0);
  });
  it('UX-R1 a bad option on the bare-name path shows building-blocks usage, not create-app usage', () => {
    const cwd = tmp('cli-typo-');
    const r = run(['bogus', '--flag'], cwd);
    expect(r.status).toBe(1);
    expect(r.out).not.toMatch(/Usage: create-app/);
    expect(entries(cwd)).toEqual([]);
  });
});

describe('UX-R3 list separates components from hooks, tokens and constants', () => {
  const split = (out: string) => {
    const lines = out.split('\n');
    const at = lines.findIndex((l) => /^\s*hooks and tokens/i.test(l));
    return { has: at >= 0, comps: at >= 0 ? lines.slice(0, at) : lines, rest: at >= 0 ? lines.slice(at) : [] };
  };
  const names = (lines: string[]) => lines.map((l) => l.trim().split(/\s+/)[0] ?? '').filter((w) => /^[A-Za-z_$][\w$]*$/.test(w) && !/^(Components|Hooks)$/i.test(w));
  // A component is a capitalized name. ALL-CAPS is allowed only when its source is a .tsx component file (FAB), so constants like BASE_TARGET stay out.
  const isComponent = (w: string) =>
    /^[A-Z][A-Za-z0-9]*$/.test(w) &&
    (!/^[A-Z0-9_]+$/.test(w) || fs.existsSync(path.join(__dirname, '..', '..', 'src', 'native', 'components', `${w}.tsx`)));
  it('UX-R3 list has a "Hooks and tokens" group; the component group holds only capitalized component names', () => {
    const r = run(['list'], tmp('cli-list-'));
    expect(r.status).toBe(0);
    const { has, comps } = split(r.out);
    expect(has).toBe(true);
    const n = names(comps).filter((w) => !/^\d+$/.test(w));
    expect(n).toEqual(expect.arrayContaining(['Button', 'Badge', 'Field']));
    expect(n.filter((w) => !isComponent(w))).toEqual([]);
    for (const w of ['BASE_TARGET', 'useWebFocusRing', 'MIN_TARGET']) expect(n).not.toContain(w);
  });
  it('UX-R3 the footer count equals the number of component lines shown', () => {
    const r = run(['list'], tmp('cli-list-'));
    const { comps } = split(r.out);
    const count = /(\d+) components/.exec(comps.join('\n'));
    expect(count).not.toBeNull();
    const shown = names(comps).filter(isComponent);
    expect(Number(count![1])).toBe(shown.length);
  });
  it.each(['BASE_TARGET', 'useWebFocusRing'])('UX-R3 add %s is refused, or clearly labelled as not a component', (name) => {
    const app = initApp();
    const r = run(['add', name], app);
    expect(r.status === 1 || /not a component|is a (hook|token|constant)/i.test(r.out)).toBe(true);
  });
});

describe('UX-R4 list into a closed pipe', () => {
  it('UX-R4 `list | true`: exit 0, no stack trace, nothing on stderr', () => {
    const cwd = tmp('cli-pipe-');
    const err = path.join(cwd, 'err.txt');
    const bin = path.join(__dirname, '..', '..', 'cli', 'bin.mjs');
    const r = spawnSync('bash', ['-c', `node "$0" list 2>"$1" | true; exit \${PIPESTATUS[0]}`, bin, err], { cwd, encoding: 'utf8' });
    const stderr = fs.readFileSync(err, 'utf8');
    expect({ status: r.status, stderr }).toEqual({ status: 0, stderr: '' });
    expect(stderr).not.toMatch(STACK);
  });
});

describe('UX-R5 the kit.tsx note is printed once per file', () => {
  it('UX-R5 add Button Field: one note, naming both components', () => {
    const r = run(['add', 'Button', 'Field'], initApp());
    expect(r.status).toBe(0);
    const notes = r.stdout.split('\n').filter((l) => /native\/kit\.tsx/.test(l));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/Button/);
    expect(notes[0]).toMatch(/Field/);
  });
});

describe('UX-R6 the import snippet says where it goes and which path', () => {
  const app2 = () => {
    const app = makeApp();
    fs.mkdirSync(path.join(app, 'app'));
    return app;
  };
  it('UX-R6 init names the root file (App.tsx, or app/_layout.tsx with Expo Router)', () => {
    const r = run(['init'], makeApp());
    expect(r.out).toMatch(/root file/i);
    expect(r.out).toMatch(/App\.tsx/);
    expect(r.out).toMatch(/app\/_layout\.tsx/);
  });
  it('UX-R6 with an app/ folder, init and add print the path that resolves from app/_layout.tsx (../src/building-blocks/...)', () => {
    const app = app2();
    const i = run(['init'], app);
    expect(i.out).toContain(`'../${DIR}/native/ThemeProvider'`);
    const a = run(['add', 'Badge'], app);
    expect(a.out).toContain(`'../${DIR}/native/kit'`);
    expect(a.out).not.toMatch(/adjust the path/i);
  });
});

describe('UX-R7 error texts say what to do', () => {
  it('UX-R7 an invalid building-blocks.json says to fix it or run init again', () => {
    const app = initApp();
    fs.writeFileSync(path.join(app, 'building-blocks.json'), '{ not json');
    const r = run(['add', 'Badge'], app);
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/run init again/i);
  });
  it('UX-R7 a missing package.json says to run it from the folder that holds package.json', () => {
    const r = run(['init'], tmp('cli-nopkg-'));
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/folder that holds your app's package\.json/i);
  });
});

describe('UX-R8 --help has examples', () => {
  it('UX-R8 --help has an Examples block with init, add and a dry run, and shows create <name> [--out-dir', () => {
    const r = run(['--help'], tmp('cli-help-'));
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/^Examples:/m);
    for (const ex of ['building-blocks init', 'building-blocks add Button Field', 'building-blocks add Select --dry-run']) expect(r.out).toContain(ex);
    expect(r.out).toContain('create <name> [--out-dir');
  });
});

describe('PS-R1 --overwrite does not write through a hard link', () => {
  it('PS-R1 a destination that is a hard link to a file outside the app: the outside file keeps its content', () => {
    const app = initApp();
    const outsideDir = tmp('cli-outside-');
    const outside = path.join(outsideDir, 'precious.txt');
    fs.writeFileSync(outside, 'PRECIOUS');
    const dest = path.join(app, DIR, 'native', 'theme.ts');
    fs.rmSync(dest);
    fs.linkSync(outside, dest);
    run(['init', '--overwrite'], app);
    expect(fs.readFileSync(outside, 'utf8')).toBe('PRECIOUS');
  });
});

describe('PS-R2 odd paths are a clean refusal, not a stack trace', () => {
  const clean = (r: ReturnType<typeof run>) => {
    expect(r.status).toBe(1);
    expect(r.out).not.toMatch(STACK);
  };
  it('PS-R2 the dir is a dangling symlink: exit 1, clean, nothing created through it', () => {
    const app = makeApp();
    const missing = path.join(tmp('cli-dangle-'), 'missing');
    fs.symlinkSync(missing, path.join(app, 'src', 'building-blocks'));
    clean(run(['init'], app));
    expect(fs.existsSync(missing)).toBe(false);
    expect(fs.existsSync(path.join(app, 'building-blocks.json'))).toBe(false);
  });
  it('PS-R2 a destination file that is a dangling symlink: exit 1, clean, target not created', () => {
    const app = initApp();
    const missing = path.join(tmp('cli-dangle-'), 'missing.ts');
    const dest = path.join(app, DIR, 'native', 'theme.ts');
    fs.rmSync(dest);
    fs.symlinkSync(missing, dest);
    clean(run(['init', '--overwrite'], app));
    expect(fs.existsSync(missing)).toBe(false);
  });
  it('PS-R2 building-blocks.json is a dangling symlink: exit 1, clean, target not created', () => {
    const app = makeApp();
    const missing = path.join(tmp('cli-dangle-'), 'cfg.json');
    fs.symlinkSync(missing, path.join(app, 'building-blocks.json'));
    clean(run(['init'], app));
    expect(fs.existsSync(missing)).toBe(false);
    expect(entries(path.join(app, 'src'))).toEqual([]);
  });
  it('PS-R2 a NUL byte in the config dir: exit 1, clean, nothing written (no half-done copy)', () => {
    const app = initApp();
    fs.writeFileSync(path.join(app, 'building-blocks.json'), JSON.stringify({ dir: 'src/bb\u0000x', version: '1' }));
    const before = entries(app);
    const r = run(['add', 'Badge'], app);
    clean(r);
    expect(r.out).not.toMatch(/^\s*(would )?write /m);
    expect(entries(app)).toEqual(before);
  });
});

describe('PS-R3 a closure import that escapes src/ is refused', () => {
  const planted = () => {
    const pkg = makePkg();
    const kit = path.join(pkg, 'src', 'native', 'kit.tsx');
    fs.appendFileSync(kit, "\nimport '../../package.json';\n");
    return path.join(pkg, 'cli', 'bin.mjs');
  };
  it('PS-R3 add Badge from a source that imports ../../package.json: exit 1, nothing written outside <dir>', () => {
    const bin = planted();
    const app = makeApp();
    expect(run(['init'], app, { bin }).status).toBe(0);
    const before = entries(app);
    const r = run(['add', 'Badge'], app, { bin });
    expect(r.status).toBe(1);
    expect(r.out).not.toMatch(STACK);
    expect(fs.existsSync(path.join(app, 'src', 'package.json'))).toBe(false);
    expect(entries(app)).toEqual(before);
  });
  it('PS-R3 init refuses the same escape in a foundation file', () => {
    const pkg = makePkg();
    fs.appendFileSync(path.join(pkg, 'src', 'native', 'tokens.ts'), "\nimport '../../package.json';\n");
    const app = makeApp();
    const r = run(['init'], app, { bin: path.join(pkg, 'cli', 'bin.mjs') });
    expect(r.status).toBe(1);
    expect(fs.existsSync(path.join(app, 'src', 'package.json'))).toBe(false);
    expect(fs.existsSync(path.join(app, 'building-blocks.json'))).toBe(false);
  });
});
