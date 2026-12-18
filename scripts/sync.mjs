#!/usr/bin/env node
// Moves every checkout of this repo mounted at .agents/ under <root> to origin/master, and mounts
// .agents into worktrees that have an empty one. Repos ignore the pointer, so nothing is committed.
//   node sync.mjs [<root>]      <root> holds the repos; default the cwd
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tryGit, listWorktrees, submodulePaths, mountAgents } from '../skills/worktree/scripts/worktree.mjs';

const MOUNT = '.agents';
const TARGET = 'origin/master';
const FETCH_TIMEOUT_MS = 15000;
// a session-start hook has no terminal, so a credential or host-key prompt must fail instead of hang
const ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o BatchMode=yes' };

const isCheckout = (dir) => fs.existsSync(path.join(dir, '.git'));

function fetch(cwd) {
  return new Promise((resolve) => {
    const child = spawn('git', ['fetch', '--quiet', 'origin'], { cwd, env: ENV, timeout: FETCH_TIMEOUT_MS, windowsHide: true, stdio: 'ignore' });
    child.on('error', () => resolve(false));
    child.on('close', (code) => resolve(code === 0));
  });
}

// Repos that mount .agents: each top-level repo under root, and every checked-out submodule inside one.
export function findRepos(root) {
  const found = [];
  const visit = (dir, top) => {
    const subs = submodulePaths(dir);
    if (subs.includes(MOUNT)) found.push({ dir, top });
    for (const sub of subs) {
      if (sub !== MOUNT && isCheckout(path.join(dir, sub))) visit(path.join(dir, sub), false);
    }
  };
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    const dir = path.join(root, e.name);
    if (e.isDirectory() && isCheckout(dir)) visit(dir, true);
  }
  return found;
}

// Inits .agents where a top-level repo never did and mounts it into empty worktrees. Returns the
// repo's .agents checkouts, its worktrees' included.
function prepare(repo, notes) {
  const mount = path.join(repo.dir, MOUNT);
  // local config also covers branches cut before .gitmodules said ignore = all, worktrees included
  const ignoreKey = `submodule.${MOUNT}.ignore`;
  if (tryGit(repo.dir, ['config', '--local', '--get', ignoreKey]).out !== 'all') tryGit(repo.dir, ['config', '--local', ignoreKey, 'all']);
  if (!isCheckout(mount)) {
    // a nested copy stays empty on purpose; the outer repo's copy is the one in use
    if (!repo.top) return [];
    const r = tryGit(repo.dir, ['submodule', 'update', '--init', '--remote', MOUNT]);
    notes.push(`${mount}: ${r.ok ? 'initialized' : `init failed: ${r.err}`}`);
    if (!r.ok) return [];
  }
  const checkouts = [mount];
  let trees = [];
  try { trees = listWorktrees(repo.dir); } catch { return checkouts; }
  for (const w of trees) {
    if (w.main || !fs.existsSync(w.path)) continue;
    const wm = path.join(w.path, MOUNT);
    if (isCheckout(wm)) checkouts.push(wm);
    else if (mountAgents(repo.dir, w.path)) {
      notes.push(`${wm}: mounted`);
      // mounted at the last fetched origin/master; the fetch below may move it on
      checkouts.push(wm);
    }
  }
  return checkouts;
}

// Fast-forwards one already-fetched checkout. Returns a line for the report, or null when nothing changed.
export function update(dir) {
  const target = tryGit(dir, ['rev-parse', '--verify', '--quiet', TARGET]).out;
  const head = tryGit(dir, ['rev-parse', 'HEAD']).out;
  if (!target || head === target) return null;
  if (tryGit(dir, ['merge-base', '--is-ancestor', target, head]).ok) return null;
  // someone may be writing docs right here, on a branch or with local commits; leave them alone
  const branch = tryGit(dir, ['branch', '--show-current']).out;
  if (branch && branch !== 'master') return `skipped, on branch ${branch}`;
  if (tryGit(dir, ['status', '--porcelain']).out) return 'skipped, uncommitted changes';
  if (!tryGit(dir, ['merge-base', '--is-ancestor', head, target]).ok) return `skipped, has commits not on ${TARGET}`;
  const r = branch ? tryGit(dir, ['merge', '--ff-only', '--quiet', target]) : tryGit(dir, ['checkout', '--quiet', '--detach', target]);
  return r.ok ? `${head.slice(0, 7)} -> ${target.slice(0, 7)}` : `failed: ${r.err}`;
}

async function main(root) {
  if (!fs.existsSync(root)) {
    console.error(`sync: ${root} does not exist`);
    process.exit(1);
  }
  const notes = [];
  // worktrees of one module share its refs, so each module is fetched once
  const modules = new Map();
  for (const dir of findRepos(root).flatMap((repo) => prepare(repo, notes))) {
    const common = tryGit(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']).out || dir;
    modules.set(common, [...(modules.get(common) || []), dir]);
  }
  await Promise.all([...modules.values()].map(async (dirs) => {
    // offline or slow: the next session tries again
    if (!(await fetch(dirs[0]))) return;
    for (const dir of dirs) {
      const line = update(dir);
      if (line) notes.push(`${dir}: ${line}`);
    }
  }));
  if (notes.length) console.log(`agents sync\n${notes.map((n) => `  ${n}`).join('\n')}`);
}

const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
if (process.argv[1] && norm(process.argv[1]) === norm(fileURLToPath(import.meta.url))) {
  await main(path.resolve(process.argv[2] || process.cwd()));
}
