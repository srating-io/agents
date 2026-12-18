#!/usr/bin/env node
// Adds, removes and lists git worktrees for srating.io repos. Run from the repo's main checkout.
//   node worktree.mjs add <type>/<desc> [--submodule <path>]... [--no-setup]
//   node worktree.mjs remove <branch|path>
//   node worktree.mjs list
// add on an existing branch continues it rather than stacking a new branch on top. When another
// checkout holds the branch, the worktree is detached at its tip and remove fast-forwards it.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TYPES = ['feat', 'fix', 'perf', 'refactor', 'style', 'test', 'docs', 'chore', 'build', 'ci', 'revert'];
const CONFIG_FILE = /^(\.env(\..+)?|configuration\.(ts|js|py|json))$/;
const NEXT_MARKER = 'nextjs-agent-rules';
const AGENTS = '.agents';
// lives in the worktree's own git dir, so git deletes it with the worktree
const CONTINUES_FILE = 'srating-continues-branch';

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

const worktreeDir = (root, branch) => path.join(root, '.claude', 'worktrees', branch.replace('/', '-'));
const holderOf = (repo, branch) => listWorktrees(repo).find((w) => w.branch === branch) || null;
const gitDirOf = (dir) => git(dir, ['rev-parse', '--path-format=absolute', '--git-dir']);

// The branch a detached worktree continues, or null for one that is on its branch.
export function continuedBranch(dir) {
  const file = path.join(gitDirOf(dir), CONTINUES_FILE);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : null;
}

// Puts a new worktree on an existing branch. Git allows a branch in one checkout only, so when
// another holds it the worktree starts detached at its tip and records the branch to land on.
function attach(repo, dir, branch) {
  const holder = holderOf(repo, branch);
  if (!holder) {
    git(repo, ['worktree', 'add', '--quiet', dir, branch]);
    return null;
  }
  git(repo, ['worktree', 'add', '--quiet', '--detach', dir, branch]);
  fs.writeFileSync(path.join(gitDirOf(dir), CONTINUES_FILE), `${branch}\n`);
  return holder.path;
}

// Fast-forwards a detached worktree's branch to its commits, so removing it loses nothing. Where
// the branch is checked out it goes through merge --ff-only, which refuses to overwrite local edits.
export function land(repo, dir) {
  const branch = continuedBranch(dir);
  if (!branch) return null;
  if (!branchExists(repo, branch)) throw new Refusal(`branch ${branch} is gone; create it at this worktree's HEAD, then rerun remove`);
  const head = git(dir, ['rev-parse', 'HEAD']);
  const tip = git(repo, ['rev-parse', `refs/heads/${branch}`]);
  // nothing new here, including when the branch moved on without this worktree
  if (tryGit(repo, ['merge-base', '--is-ancestor', head, tip]).ok) return null;
  if (!tryGit(repo, ['merge-base', '--is-ancestor', tip, head]).ok) {
    throw new Refusal(`${branch} moved since this worktree started; in ${dir} run git rebase ${branch}, then rerun remove`);
  }
  const count = git(repo, ['rev-list', '--count', `${tip}..${head}`]);
  const holder = holderOf(repo, branch);
  if (holder) {
    const r = tryGit(holder.path, ['merge', '--ff-only', '--quiet', head]);
    if (!r.ok) throw new Refusal(`could not fast-forward ${branch} in ${holder.path}, whose local changes touch the same files: ${r.err || r.out}. Ask the user, then rerun remove`);
  } else {
    git(repo, ['update-ref', `refs/heads/${branch}`, head, tip]);
  }
  return `fast-forwarded ${branch} by ${count} commit(s)${holder ? ` in ${holder.path}` : ''}`;
}

export function submodulePaths(dir) {
  const file = path.join(dir, '.gitmodules');
  if (!fs.existsSync(file)) return [];
  return [...fs.readFileSync(file, 'utf8').matchAll(/^\s*path\s*=\s*(.+?)\s*$/gm)].map((m) => m[1]);
}

// A worktree's submodules start empty, so .agents becomes a detached worktree of the main checkout's
// copy. Not a junction: git resolves the submodule's relative gitdir without following it and fails.
export function mountAgents(root, dir) {
  const from = path.join(root, AGENTS);
  const to = path.join(dir, AGENTS);
  if (!submodulePaths(dir).includes(AGENTS) || !fs.existsSync(path.join(from, '.git'))) return false;
  if (fs.existsSync(to) && (fs.lstatSync(to).isSymbolicLink() || fs.readdirSync(to).length)) return false;
  const at = tryGit(from, ['rev-parse', '--verify', '--quiet', 'origin/master']).out || 'HEAD';
  return tryGit(from, ['worktree', 'add', '--quiet', '--detach', to, at]).ok;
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

// Submodule folders inside a worktree that hold a worktree of their own, from add --submodule.
function nestedWorktrees(dir) {
  return submodulePaths(dir).filter((sub) => {
    const dotGit = path.join(dir, sub, '.git');
    if (!fs.existsSync(dotGit) || !fs.statSync(dotGit).isFile()) return false;
    // a nested worktree's gitdir ends in /worktrees/<name>; a submodule initialized here ends in /modules/<sub>
    return /\/worktrees\/[^/]+$/.test(fs.readFileSync(dotGit, 'utf8').trim().replace(/\\/g, '/'));
  });
}

// Removes a worktree directory that is already known to be clean. Returns notes for the caller.
export function deleteWorktree(root, dir) {
  const notes = [];
  for (const sub of nestedWorktrees(dir)) {
    const subDir = path.join(dir, sub);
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

// A new branch is cut from local master; an existing one is continued, never stacked on.
function addOn(repo, dir, branch) {
  if (branchExists(repo, branch)) return { continued: true, holder: attach(repo, dir, branch) };
  git(repo, ['worktree', 'add', '--quiet', dir, '-b', branch, 'master']);
  return { continued: false, holder: null };
}

export function add(cwd, branch, { submodules = [], setup = true } = {}) {
  const root = mainCheckout(cwd);
  const m = /^([a-z]+)\/[a-z0-9]+(-[a-z0-9]+)*$/.exec(branch || '');
  if (!m || !TYPES.includes(m[1])) throw new Refusal(`branch must be <type>/<kebab-description> with a type from: ${TYPES.join(', ')}`);
  if (!branchExists(root, branch) && !branchExists(root, 'master')) throw new Refusal('no local branch master to base on');
  const dir = worktreeDir(root, branch);
  if (!tryGit(root, ['check-ignore', '-q', path.relative(root, dir).replace(/\\/g, '/')]).ok) {
    throw new Refusal('.claude/ is not gitignored in this repo; add it to .gitignore first');
  }
  if (fs.existsSync(dir)) throw new Refusal(`${dir} already exists; keep working in it`);
  for (const sub of submodules) {
    const subRoot = path.join(root, sub);
    if (!submodulePaths(root).includes(sub)) throw new Refusal(`${sub} is not a submodule of this repo`);
    if (!fs.existsSync(path.join(subRoot, '.git'))) throw new Refusal(`${sub} is not initialized in the main checkout`);
    if (!branchExists(subRoot, branch) && !branchExists(subRoot, 'master')) throw new Refusal(`no local branch master in ${sub}`);
  }

  const { continued, holder } = addOn(root, dir, branch);
  const report = { path: dir, branch, continued, holder, base: git(dir, ['log', '--oneline', '-1']), linked: [], copied: [], submodules: [], agents: [] };
  if (setup) Object.assign(report, setupWorktree(root, dir));
  for (const sub of submodules) {
    const subDir = path.join(dir, sub);
    const s = addOn(path.join(root, sub), subDir, branch);
    report.submodules.push(`${sub}${s.holder ? ` (detached, ${branch} is checked out at ${s.holder})` : ''}`);
    if (setup) {
      const done = setupWorktree(path.join(root, sub), subDir);
      report.linked.push(...done.linked.map((p) => `${sub}/${p}`));
      report.copied.push(...done.copied.map((p) => `${sub}/${p}`));
    }
  }
  // after the submodule worktrees, so an explicit --submodule .agents keeps its branch
  for (const [src, dst] of [[root, dir], ...submodules.map((sub) => [path.join(root, sub), path.join(dir, sub)])]) {
    if (mountAgents(src, dst)) report.agents.push(path.relative(dir, path.join(dst, AGENTS)).replace(/\\/g, '/'));
  }
  return report;
}

export function remove(cwd, target) {
  const root = mainCheckout(cwd);
  if (!target) throw new Refusal('name the worktree to remove, by branch or path');
  if (samePath(path.resolve(root, target), root)) throw new Refusal('that is the main checkout');
  const guess = worktreeDir(root, target);
  // never the main checkout, which may hold the very branch a detached worktree continues
  const tree = listWorktrees(root).find((w) => !w.main && (
    w.branch === target || samePath(w.path, path.resolve(root, target)) || samePath(w.path, guess)
  ));
  if (!tree) {
    const dir = fs.existsSync(path.resolve(root, target)) ? path.resolve(root, target) : guess;
    if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) {
      finishHalfRemoved(root, dir);
      return { path: dir, branch: target, notes: ['finished a half-removed worktree'] };
    }
    throw new Refusal(`no worktree for ${target}`);
  }

  const dirty = dropNextFiles(tree.path, dirtyFiles(tree.path, { ignoreSubmodules: true }));
  if (dirty.length) throw new Refusal(`uncommitted changes, commit them first:\n  ${dirty.join('\n  ')}`);
  const nested = nestedWorktrees(tree.path);
  for (const sub of nested) {
    const subDirty = dirtyFiles(path.join(tree.path, sub), { ignoreSubmodules: false });
    if (subDirty.length) throw new Refusal(`${sub} has uncommitted changes, commit them first:\n  ${subDirty.join('\n  ')}`);
  }

  // land every detached commit before anything is deleted, so a refusal leaves the worktree whole
  const notes = [];
  for (const sub of nested) {
    const note = land(path.join(root, sub), path.join(tree.path, sub));
    if (note) notes.push(`${sub}: ${note}`);
  }
  const branch = tree.branch || continuedBranch(tree.path);
  const landed = land(root, tree.path);
  if (landed) notes.push(landed);

  const mainBranch = git(root, ['branch', '--show-current']);
  notes.push(...deleteWorktree(root, tree.path));

  if (listWorktrees(root).some((w) => samePath(w.path, tree.path)) || fs.existsSync(tree.path)) {
    throw new Refusal(`${tree.path} is still there`);
  }
  if (branch && !branchExists(root, branch)) throw new Refusal(`branch ${branch} is gone`);
  const after = git(root, ['branch', '--show-current']);
  if (after !== mainBranch) notes.push(`WARNING the main checkout moved from ${mainBranch} to ${after}`);
  return { path: tree.path, branch, notes };
}

export function list(cwd) {
  const root = mainCheckout(cwd);
  return listWorktrees(root).map((w) => {
    const exists = fs.existsSync(w.path);
    const ahead = !w.main && exists ? tryGit(w.path, ['rev-list', '--count', 'master..HEAD']).out : '';
    const dirty = exists ? dirtyFiles(w.path, { ignoreSubmodules: true }).length : 0;
    const continues = !w.branch && exists ? continuedBranch(w.path) : null;
    return { ...w, ahead, dirty, continues };
  });
}

function main(argv) {
  const [command, ...rest] = argv;
  const opts = { submodules: [] };
  const positional = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--base') throw new Refusal('--base is gone: never stack a branch on another. Continue it instead: add <that branch>');
    else if (rest[i] === '--submodule') opts.submodules.push(rest[++i].replace(/[\\/]$/, ''));
    else if (rest[i] === '--no-setup') opts.setup = false;
    else positional.push(rest[i]);
  }
  if (command === 'add') {
    const r = add(process.cwd(), positional[0], opts);
    const state = !r.continued ? 'new, from master' : r.holder ?
      `continued, detached because ${r.holder} has it checked out; remove fast-forwards it` : 'continued';
    console.log(`created ${r.path}\nbranch  ${r.branch} (${state})\nat      ${r.base}`);
    if (r.linked.length) console.log(`linked  ${r.linked.join(', ')}`);
    if (r.copied.length) console.log(`copied  ${r.copied.join(', ')}`);
    if (r.submodules.length) console.log(`nested  ${r.submodules.join(', ')} on the same branch`);
    if (r.agents.length) console.log(`agents  ${r.agents.join(', ')} at origin/master`);
    if (r.holder) console.log(`note    commit freely; ${r.branch} only moves when remove fast-forwards it`);
    console.log(`next    Claude Code: EnterWorktree with path ${r.path}; other agents: work in that folder`);
  } else if (command === 'remove') {
    const r = remove(process.cwd(), positional[0]);
    for (const n of r.notes) console.log(n);
    console.log(`removed ${r.path}\nbranch  ${r.branch} kept, hand it off by name`);
  } else if (command === 'list') {
    for (const w of list(process.cwd())) {
      const state = w.main ? 'main checkout' : `${w.ahead || 0} ahead of master, ${w.dirty ? `${w.dirty} uncommitted` : 'clean'}`;
      const name = w.branch || (w.continues ? `(continuing ${w.continues})` : '(detached)');
      console.log(`${name}  ${state}  ${w.path}`);
    }
  } else {
    throw new Refusal('usage: worktree.mjs add <type>/<desc> [--submodule <path>] [--no-setup] | remove <branch|path> | list');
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
