#!/usr/bin/env node
// Adds, removes and lists git worktrees for srating.io repos. Run from the repo's main checkout.
//   node worktree.mjs add <type>/<desc> [--base <branch>] [--submodule <path>]... [--no-setup]
//   node worktree.mjs remove <branch|path>
//   node worktree.mjs list
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TYPES = ['feat', 'fix', 'perf', 'refactor', 'style', 'test', 'docs', 'chore', 'build', 'ci', 'revert'];
const CONFIG_FILE = /^(\.env(\..+)?|configuration\.(ts|js|py|json))$/;
const NEXT_MARKER = 'nextjs-agent-rules';

export class Refusal extends Error {}

export function tryGit(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}

export function git(cwd, args) {
  const r = tryGit(cwd, args);
  if (!r.ok) throw new Refusal(`git ${args.join(' ')} failed: ${r.err || r.out}`);
  return r.out;
}

// Windows paths compare case-insensitively and git prints forward slashes.
const norm = (p) => {
  const r = path.resolve(p);
  return process.platform === 'win32' ? r.toLowerCase() : r;
};
const samePath = (a, b) => norm(a) === norm(b);

export function repoInfo(cwd) {
  const r = tryGit(cwd, ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir']);
  if (!r.ok) throw new Refusal('not inside a git repository');
  const [top, gitDir, commonDir] = r.out.split('\n');
  return { top: path.resolve(top), linked: !samePath(gitDir, commonDir) };
}

export function mainCheckout(cwd) {
  const info = repoInfo(cwd);
  if (info.linked) throw new Refusal('run this from the main checkout, not from a linked worktree');
  return info.top;
}

const branchExists = (cwd, branch) => tryGit(cwd, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).ok;

export function listWorktrees(root) {
  const blocks = git(root, ['worktree', 'list', '--porcelain']).split(/\n\s*\n/);
  return blocks.filter(Boolean).map((block, i) => {
    const entry = { main: i === 0 };
    for (const line of block.split('\n')) {
      const [key, ...rest] = line.split(' ');
      const value = rest.join(' ');
      if (key === 'worktree') entry.path = path.resolve(value);
      else if (key === 'branch') entry.branch = value.replace(/^refs\/heads\//, '');
      else if (key === 'locked') entry.locked = true;
    }
    return entry;
  });
}

function submodulePaths(dir) {
  const file = path.join(dir, '.gitmodules');
  if (!fs.existsSync(file)) return [];
  return [...fs.readFileSync(file, 'utf8').matchAll(/^\s*path\s*=\s*(.+?)\s*$/gm)].map((m) => m[1]);
}

// Gives a fresh worktree what it cannot get from git: dependencies and gitignored config.
export function setupWorktree(src, dst) {
  const done = { linked: [], copied: [] };
  const entries = git(src, ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory']).split('\n').filter(Boolean);
  for (const entry of entries) {
    const rel = entry.replace(/\/$/, '');
    const from = path.join(src, rel);
    const to = path.join(dst, rel);
    if (fs.existsSync(to)) continue;
    if (entry.endsWith('/') && path.basename(rel) === 'node_modules') {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      // a junction needs no admin rights or Developer Mode, unlike a symlink
      fs.symlinkSync(from, to, 'junction');
      done.linked.push(rel);
    } else if (!entry.endsWith('/') && CONFIG_FILE.test(path.basename(rel))) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
      done.copied.push(rel);
    }
  }
  return done;
}

// Drops every link without following it, so a later delete cannot reach the real target.
export function unlinkLinks(dir) {
  const removed = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === '.git') continue;
      const p = path.join(d, e.name);
      if (fs.lstatSync(p).isSymbolicLink()) {
        try { fs.unlinkSync(p); } catch { fs.rmdirSync(p); }
        removed.push(path.relative(dir, p));
      } else if (e.isDirectory()) walk(p);
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return removed;
}

function dirtyFiles(dir, { ignoreSubmodules }) {
  const args = ['status', '--porcelain'];
  if (ignoreSubmodules) args.push('--ignore-submodules=all');
  return git(dir, args).split('\n').filter(Boolean);
}

// next dev writes these into any checkout it runs in, so they are regenerated rather than work.
function dropNextFiles(dir, lines) {
  return lines.filter((line) => {
    const m = /^\?\? (AGENTS|CLAUDE)\.md$/.exec(line);
    if (!m) return true;
    const file = path.join(dir, `${m[1]}.md`);
    if (!fs.readFileSync(file, 'utf8').includes(NEXT_MARKER)) return true;
    fs.rmSync(file);
    return false;
  });
}

// Removes a worktree directory that is already known to be clean. Returns notes for the caller.
export function deleteWorktree(root, dir) {
  const notes = [];
  for (const sub of submodulePaths(dir)) {
    const subDir = path.join(dir, sub);
    const dotGit = path.join(subDir, '.git');
    if (!fs.existsSync(dotGit) || !fs.statSync(dotGit).isFile()) continue;
    // a nested worktree's gitdir ends in /worktrees/<name>; a submodule initialized here ends in /modules/<sub>
    if (!/\/worktrees\/[^/]+$/.test(fs.readFileSync(dotGit, 'utf8').trim().replace(/\\/g, '/'))) continue;
    const dirty = dirtyFiles(subDir, { ignoreSubmodules: false });
    if (dirty.length) throw new Refusal(`${sub} has uncommitted changes, commit them first:\n  ${dirty.join('\n  ')}`);
    unlinkLinks(subDir);
    git(path.join(root, sub), ['worktree', 'remove', '--force', subDir]);
    notes.push(`removed nested ${sub} worktree`);
  }
  const links = unlinkLinks(dir);
  if (links.length) notes.push(`unlinked ${links.join(', ')}`);
  tryGit(root, ['worktree', 'unlock', dir]);
  let r = tryGit(root, ['worktree', 'remove', dir]);
  // the caller proved the tree clean, so this refusal is only about submodule state
  if (!r.ok && /submodule|modified or untracked/.test(r.err)) r = tryGit(root, ['worktree', 'remove', '--force', dir]);
  if (!r.ok) {
    const registered = listWorktrees(root).some((w) => samePath(w.path, dir));
    if (registered) throw new Refusal(`git worktree remove failed: ${r.err}`);
    notes.push('git deregistered it but could not delete the folder');
  }
  finishHalfRemoved(root, dir);
  return notes;
}

// A remove that hits "Permission denied" still deregisters the worktree and leaves an empty folder.
function finishHalfRemoved(root, dir) {
  if (fs.existsSync(dir)) {
    try {
      fs.rmdirSync(dir);
    } catch {
      throw new Refusal(`${dir} is still held: a shell or process has its cwd inside it. Move it out (Claude Code: ExitWorktree keep), then rerun remove.`);
    }
  }
  tryGit(root, ['worktree', 'prune']);
}

export function add(cwd, branch, { base = 'master', submodules = [], setup = true } = {}) {
  const root = mainCheckout(cwd);
  const m = /^([a-z]+)\/[a-z0-9]+(-[a-z0-9]+)*$/.exec(branch || '');
  if (!m || !TYPES.includes(m[1])) throw new Refusal(`branch must be <type>/<kebab-description> with a type from: ${TYPES.join(', ')}`);
  if (branchExists(root, branch)) throw new Refusal(`branch ${branch} already exists; pick another name or append -2`);
  if (!branchExists(root, base)) throw new Refusal(`no local branch ${base} to base on`);
  const dir = path.join(root, '.claude', 'worktrees', branch.replace('/', '-'));
  if (!tryGit(root, ['check-ignore', '-q', path.relative(root, dir).replace(/\\/g, '/')]).ok) {
    throw new Refusal('.claude/ is not gitignored in this repo; add it to .gitignore first');
  }
  if (fs.existsSync(dir)) throw new Refusal(`${dir} already exists`);
  for (const sub of submodules) {
    if (!submodulePaths(root).includes(sub)) throw new Refusal(`${sub} is not a submodule of this repo`);
    if (!fs.existsSync(path.join(root, sub, '.git'))) throw new Refusal(`${sub} is not initialized in the main checkout`);
    if (branchExists(path.join(root, sub), branch)) throw new Refusal(`branch ${branch} already exists in ${sub}`);
    if (!branchExists(path.join(root, sub), base)) throw new Refusal(`no local branch ${base} in ${sub}`);
  }

  git(root, ['worktree', 'add', '--quiet', dir, '-b', branch, base]);
  const report = { path: dir, branch, base: git(dir, ['log', '--oneline', '-1']), linked: [], copied: [], submodules: [] };
  if (setup) Object.assign(report, setupWorktree(root, dir));
  for (const sub of submodules) {
    const subDir = path.join(dir, sub);
    git(path.join(root, sub), ['worktree', 'add', '--quiet', subDir, '-b', branch, base]);
    report.submodules.push(sub);
    if (setup) {
      const s = setupWorktree(path.join(root, sub), subDir);
      report.linked.push(...s.linked.map((p) => `${sub}/${p}`));
      report.copied.push(...s.copied.map((p) => `${sub}/${p}`));
    }
  }
  return report;
}

export function remove(cwd, target) {
  const root = mainCheckout(cwd);
  if (!target) throw new Refusal('name the worktree to remove, by branch or path');
  const trees = listWorktrees(root);
  const tree = trees.find((w) => w.branch === target || samePath(w.path, path.resolve(root, target)));
  if (!tree) {
    const guess = path.join(root, '.claude', 'worktrees', target.replace('/', '-'));
    const dir = fs.existsSync(path.resolve(root, target)) ? path.resolve(root, target) : guess;
    if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) {
      finishHalfRemoved(root, dir);
      return { path: dir, branch: target, notes: ['finished a half-removed worktree'] };
    }
    throw new Refusal(`no worktree for ${target}`);
  }
  if (tree.main) throw new Refusal('that is the main checkout');

  const mainBranch = git(root, ['branch', '--show-current']);
  const dirty = dropNextFiles(tree.path, dirtyFiles(tree.path, { ignoreSubmodules: true }));
  if (dirty.length) throw new Refusal(`uncommitted changes, commit them first:\n  ${dirty.join('\n  ')}`);
  const notes = deleteWorktree(root, tree.path);

  if (listWorktrees(root).some((w) => samePath(w.path, tree.path)) || fs.existsSync(tree.path)) {
    throw new Refusal(`${tree.path} is still there`);
  }
  if (tree.branch && !branchExists(root, tree.branch)) throw new Refusal(`branch ${tree.branch} is gone`);
  const after = git(root, ['branch', '--show-current']);
  if (after !== mainBranch) notes.push(`WARNING the main checkout moved from ${mainBranch} to ${after}`);
  return { path: tree.path, branch: tree.branch, notes };
}

export function list(cwd) {
  const root = mainCheckout(cwd);
  return listWorktrees(root).map((w) => {
    const ahead = w.branch && !w.main ? tryGit(root, ['rev-list', '--count', `master..${w.branch}`]).out : '';
    const dirty = fs.existsSync(w.path) ? dirtyFiles(w.path, { ignoreSubmodules: true }).length : 0;
    return { ...w, ahead, dirty };
  });
}

function main(argv) {
  const [command, ...rest] = argv;
  const opts = { submodules: [] };
  const positional = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--base') opts.base = rest[++i];
    else if (rest[i] === '--submodule') opts.submodules.push(rest[++i].replace(/[\\/]$/, ''));
    else if (rest[i] === '--no-setup') opts.setup = false;
    else positional.push(rest[i]);
  }
  if (command === 'add') {
    const r = add(process.cwd(), positional[0], opts);
    console.log(`created ${r.path}\nbranch  ${r.branch}\nbase    ${r.base}`);
    if (r.linked.length) console.log(`linked  ${r.linked.join(', ')}`);
    if (r.copied.length) console.log(`copied  ${r.copied.join(', ')}`);
    if (r.submodules.length) console.log(`nested  ${r.submodules.join(', ')} on the same branch`);
    console.log(`next    Claude Code: EnterWorktree with path ${r.path}; other agents: work in that folder`);
  } else if (command === 'remove') {
    const r = remove(process.cwd(), positional[0]);
    for (const n of r.notes) console.log(n);
    console.log(`removed ${r.path}\nbranch  ${r.branch} kept, hand it off by name`);
  } else if (command === 'list') {
    for (const w of list(process.cwd())) {
      const state = w.main ? 'main checkout' : `${w.ahead || 0} ahead of master, ${w.dirty ? `${w.dirty} uncommitted` : 'clean'}`;
      console.log(`${w.branch || '(detached)'}  ${state}  ${w.path}`);
    }
  } else {
    throw new Refusal('usage: worktree.mjs add <type>/<desc> [--base <branch>] [--submodule <path>] [--no-setup] | remove <branch|path> | list');
  }
}

if (process.argv[1] && samePath(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    console.error(`worktree: ${e.message}`);
    process.exit(1);
  }
}
