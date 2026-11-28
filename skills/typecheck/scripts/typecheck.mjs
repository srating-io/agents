#!/usr/bin/env node
// Typechecks the current checkout and reports only the errors its changes introduced.
//   node typecheck.mjs [--base master] [--no-baseline]
// Run from inside the worktree being checked.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Refusal, git, tryGit, repoInfo } from '../../worktree/scripts/worktree.mjs';

const SOURCE = /\.(c|m)?[jt]sx?$/;

// Nearest typescript up the tree; gui is the sibling that reliably has one installed.
export function findTsc(top) {
  for (let d = top; ; d = path.dirname(d)) {
    for (const pkg of [path.join(d, 'node_modules', 'typescript'), path.join(d, 'gui', 'node_modules', 'typescript')]) {
      const manifest = path.join(pkg, 'package.json');
      if (!fs.existsSync(manifest)) continue;
      const { bin, version } = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      const rel = typeof bin === 'string' ? bin : bin?.tsc;
      if (rel) return { bin: path.join(pkg, rel), version, from: pkg };
    }
    if (path.dirname(d) === d) break;
  }
  // bare `npx tsc` installs an unrelated package named tsc
  throw new Refusal('no typescript found nearby; run: npx -y -p typescript tsc --noEmit --pretty false');
}

export function parseErrors(output) {
  const errors = [];
  for (const line of output.split(/\r?\n/)) {
    const m = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(line) || /^()()()error (TS\d+): (.*)$/.exec(line);
    if (m) errors.push({ file: m[1].replace(/\\/g, '/'), code: m[4], text: m[5], raw: line });
    else if (errors.length && /^\s+\S/.test(line)) {
      const last = errors[errors.length - 1];
      last.text += ` ${line.trim()}`;
      last.raw += `\n${line}`;
    }
  }
  return errors;
}

// Line and column move with every edit, so an error is identified by file, code and message.
const keyOf = (e) => `${e.file}|${e.code}|${e.text}`;

export function newErrors(current, baseline) {
  const remaining = new Map();
  for (const e of baseline) remaining.set(keyOf(e), (remaining.get(keyOf(e)) || 0) + 1);
  return current.filter((e) => {
    const n = remaining.get(keyOf(e)) || 0;
    if (n > 0) { remaining.set(keyOf(e), n - 1); return false; }
    return true;
  });
}

function changedFiles(top, mergeBase) {
  const lists = [
    git(top, ['diff', '--name-only', '--no-renames', mergeBase, 'HEAD']),
    git(top, ['diff', '--name-only', '--no-renames', 'HEAD']),
    git(top, ['ls-files', '--others', '--exclude-standard']),
  ];
  const files = new Set(lists.join('\n').split('\n').filter((f) => f && SOURCE.test(f) && !f.includes('node_modules/')));
  return [...files];
}

function nearestTsconfig(dir) {
  for (let d = path.dirname(dir); path.dirname(d) !== d; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'tsconfig.json'))) return path.join(d, 'tsconfig.json');
  }
  return null;
}

// A submodule without a tsconfig is checked under the embedding repo's settings.
function writeTempConfig(top, files) {
  const file = path.join(top, `tsconfig.typecheck-${process.pid}.json`);
  const parent = nearestTsconfig(top);
  const config = parent
    ? { extends: parent.replace(/\\/g, '/'), include: [], files }
    : { compilerOptions: { module: 'NodeNext', moduleResolution: 'NodeNext', target: 'ES2022', strict: true, allowImportingTsExtensions: true, skipLibCheck: true }, files };
  config.compilerOptions = { ...config.compilerOptions, noEmit: true };
  fs.writeFileSync(file, JSON.stringify(config, null, 2));
  return file;
}

function runTsc(tsc, top, files) {
  const own = fs.existsSync(path.join(top, 'tsconfig.json'));
  if (!own && !files.length) return [];
  const config = own ? path.join(top, 'tsconfig.json') : writeTempConfig(top, files);
  try {
    const r = spawnSync(process.execPath, [tsc.bin, '--noEmit', '--pretty', 'false', '-p', config], { cwd: top, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (r.error) throw r.error;
    const out = `${r.stdout}${r.stderr}`;
    if (r.status !== 0 && !/error TS\d+/.test(out)) throw new Refusal(`tsc failed without reporting errors:\n${out.trim()}`);
    return parseErrors(out);
  } finally {
    if (!own) fs.rmSync(config, { force: true });
  }
}

// Puts the merge-base version of each changed file in place, runs tsc, and always restores.
function baselineErrors(tsc, top, mergeBase, files) {
  const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'typecheck-'));
  const saved = files.map((rel, i) => {
    const abs = path.join(top, rel);
    const existed = fs.existsSync(abs);
    if (existed) fs.copyFileSync(abs, path.join(backupDir, String(i)));
    return { rel, abs, existed, backup: path.join(backupDir, String(i)) };
  });
  const restore = () => {
    for (const s of saved) {
      if (s.existed) fs.copyFileSync(s.backup, s.abs);
      else fs.rmSync(s.abs, { force: true });
    }
  };
  const onSignal = () => { restore(); process.exit(130); };
  process.once('SIGINT', onSignal);
  try {
    const atBase = [];
    for (const s of saved) {
      if (tryGit(top, ['cat-file', '-e', `${mergeBase}:${s.rel}`]).ok) {
        const blob = spawnSync('git', ['show', `${mergeBase}:${s.rel}`], { cwd: top, maxBuffer: 1 << 28 });
        fs.mkdirSync(path.dirname(s.abs), { recursive: true });
        fs.writeFileSync(s.abs, blob.stdout);
        atBase.push(s.rel);
      } else {
        fs.rmSync(s.abs, { force: true });
      }
    }
    return runTsc(tsc, top, atBase);
  } catch (e) {
    e.message += `\nchanged files were restored; backups are in ${backupDir}`;
    throw e;
  } finally {
    restore();
    process.removeListener('SIGINT', onSignal);
  }
}

export function typecheck(cwd, { base = 'master', baseline = true } = {}) {
  const { top } = repoInfo(cwd);
  if (!tryGit(top, ['rev-parse', '--verify', '--quiet', `refs/heads/${base}`]).ok) throw new Refusal(`no local branch ${base} to compare with`);
  const mergeBase = git(top, ['merge-base', base, 'HEAD']);
  const tsc = findTsc(top);
  const files = changedFiles(top, mergeBase);
  const report = { tsc, files, mergeBase: mergeBase.slice(0, 7), current: [], baseline: [], fresh: [] };
  if (!files.length) return report;
  const existing = files.filter((f) => fs.existsSync(path.join(top, f)));
  report.current = runTsc(tsc, top, existing);
  if (baseline) {
    report.baseline = baselineErrors(tsc, top, mergeBase, files);
    report.fresh = newErrors(report.current, report.baseline);
  } else {
    const touched = new Set(files);
    report.fresh = report.current.filter((e) => touched.has(e.file));
  }
  return report;
}

function main(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base') opts.base = argv[++i];
    else if (argv[i] === '--no-baseline') opts.baseline = false;
    else throw new Refusal('usage: typecheck.mjs [--base <branch>] [--no-baseline]');
  }
  const r = typecheck(process.cwd(), opts);
  console.log(`typescript ${r.tsc.version} from ${r.tsc.from}`);
  if (!r.files.length) {
    console.log(`no changed source files since ${opts.base || 'master'} (${r.mergeBase}); nothing to check`);
    return 0;
  }
  console.log(`${r.files.length} changed source files since ${opts.base || 'master'} (${r.mergeBase})`);
  if (opts.baseline === false) console.log(`${r.current.length} errors in total, ${r.fresh.length} in changed files`);
  else console.log(`${r.current.length} errors now, ${r.baseline.length} before the changes, ${r.fresh.length} new`);
  for (const e of r.fresh) console.log(e.raw);
  return r.fresh.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    console.error(`typecheck: ${e.message}`);
    process.exitCode = 2;
  }
}
