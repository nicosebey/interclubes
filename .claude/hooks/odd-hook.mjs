#!/usr/bin/env node
// ODD hooks for Claude Code (Interclubes). One portable script, no dependencies (Node >= 18).
// Adaptado del harness de Paily: misma lógica, un solo paquete en la raíz y sin los checks del MCP.
// Usage from .claude/settings.json or agent frontmatter:
//   node "$CLAUDE_PROJECT_DIR/.claude/hooks/odd-hook.mjs" <check> [arg]
// Checks: session-status | protect-paths | guard-bash | require-pre-pr-audit | fast-feedback
// Exit 0 = allow, exit 2 = block (stderr goes back to Claude).
// Path lists: ./odd-paths.json. These are guardrails, not a sandbox: docs/odd.md §7.
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const [check] = process.argv.slice(2);
const INPUT = (() => {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
})();
function toplevel(dir) {
  if (!dir) return '';
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
}
// The checkout the agent is working in (a worktree has its own toplevel), else the project dir.
const ROOT = toplevel(INPUT.cwd) || process.env.CLAUDE_PROJECT_DIR || toplevel(process.cwd()) || process.cwd();
function readInput() { return INPUT; }
function block(msg) { process.stderr.write(`${msg}\n`); process.exit(2); }
function allow() { process.exit(0); }
// Realpath of the deepest existing ancestor, plus the part that doesn't exist yet (new files).
function real(p) {
  let head = p;
  const rest = [];
  while (!existsSync(head) && dirname(head) !== head) { rest.unshift(basename(head)); head = dirname(head); }
  try { head = realpathSync(head); } catch { /* keep as is */ }
  return join(head, ...rest);
}
// Path relative to the checkout that contains it (symlinks resolved; a sibling worktree is its own checkout).
function rel(p) {
  if (!p) return '';
  const abs = real(resolve(INPUT.cwd || ROOT, p));
  let dir = dirname(abs);
  while (!existsSync(dir) && dirname(dir) !== dir) dir = dirname(dir);
  const top = toplevel(dir) || ROOT;
  return relative(real(top), abs).replace(/\\/g, '/');
}
function sh(cmd, args, opts = {}) {
  const shell = process.platform === 'win32'; // npm and npx are .cmd files there
  const quoted = shell ? args.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)) : args;
  const r = spawnSync(cmd, quoted, { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, shell, ...opts });
  // Only a command that isn't installed counts as skipped. A timeout or any other error is a failure.
  if (r.error?.code === 'ENOENT') return { code: null, out: `could not run ${cmd}: not installed`, skipped: true };
  if (r.error) return { code: 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}\n${cmd} failed: ${r.error.message}`, skipped: false };
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}`, skipped: false };
}
function tail(text, n) { return text.trim().split('\n').slice(-n).join('\n'); }
function filePath(input) { return input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? ''; }

// humanOwned (only the human changes them) and highRisk (a PR touching them needs /pre-pr-audit): one file for
// this hook and for CI (.github/workflows/odd-pr-guards.yml), read next to this script so it doesn't depend on
// which checkout the agent is in. null = missing, invalid or empty, and every check that uses a list fails closed.
const PATHS = (() => {
  try {
    const data = JSON.parse(readFileSync(fileURLToPath(new URL('./odd-paths.json', import.meta.url)), 'utf8'));
    const lower = (list) => (Array.isArray(list) && list.length > 0 && list.every((p) => typeof p === 'string') ? list.map((p) => p.toLowerCase()) : null);
    return { humanOwned: lower(data.humanOwned), highRisk: lower(data.highRisk) };
  } catch {
    return { humanOwned: null, highRisk: null };
  }
})();
const HUMAN_OWNED = PATHS.humanOwned;
const HIGH_RISK = PATHS.highRisk;
const inList = (list, lower) => list === null || list.some((p) => (p.endsWith('/') ? lower.startsWith(p) : lower === p));
const ownedByHuman = (lower) => inList(HUMAN_OWNED, lower);
// The same paths inside shell commands.
// PROTECTED matches the paths themselves; WITH_PARENTS also the folders that contain them (rm -rf .claude, docs).
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SHELL_PATHS = HUMAN_OWNED ?? [];
const PARENTS = [...new Set(SHELL_PATHS.flatMap((p) => p.replace(/\/$/, '').split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))))];
const END = `(?=$|[\\s'";|&)])`;
const pathAlternatives = SHELL_PATHS.map((p) => (p.endsWith('/') ? `${esc(p.slice(0, -1))}(/|${END})` : `${esc(p)}${END}`)).join('|');
const PROTECTED = new RegExp(`(^|[\\s'"=:(/])(\\./)?(${pathAlternatives})`, 'i');
const WITH_PARENTS = new RegExp(`(^|[\\s'"=:(/])(\\./)?(${pathAlternatives})|(^|[\\s'"=:(])(\\./)?(${PARENTS.map((p) => `${esc(p)}/?${END}`).join('|')})`, 'i');

// Shell parsing for guard-bash. Known gaps are accepted and documented (docs/odd.md §7): a script file, cd into a
// protected folder plus a relative path, a quoted flag, a destination passed through a variable, a quoted command
// name, and interpreter code these patterns don't know.
// Quoted heredoc bodies are data: drop them, keeping the rest of the heredoc's first line (> file, | tee, && …).
const withoutHeredocs = (cmd) => cmd.replace(/(<<-?\s*(['"])(\w+)\2)([^\n]*)\n[\s\S]*?\n\s*\3(?=\s|$|\))/g, '$1$4');
// Splits on ; && || | and newlines that are outside quotes.
function splitSegments(cmd) {
  const out = [];
  let cur = '';
  let quote = '';
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) {
      cur += c;
      if (c === '\\' && quote === '"') { cur += cmd[++i] ?? ''; continue; }
      if (c === quote) quote = '';
      continue;
    }
    if (c === "'" || c === '"') { quote = c; cur += c; continue; }
    if (c === '\\' && cmd[i + 1] === '\n') { cur += ' '; i++; continue; } // a line continuation joins the lines
    if (c === ';' || c === '\n' || c === '|' || (c === '&' && cmd[i + 1] === '&')) {
      if (c === '|' && cmd[i + 1] === '|') i++;
      if (c === '&') i++;
      out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  out.push(cur.trim());
  // Command substitutions run too: check what's inside $(...) and backticks as segments of their own.
  const inner = out.flatMap((seg) => [...seg.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)].map((m) => (m[1] ?? m[2] ?? '').trim()));
  return [...out, ...inner].filter(Boolean);
}
// Quoted text removed: verbs and dangerous commands mentioned inside quotes (grep "rm -rf") aren't the act itself.
const unquoted = (s) => s.replace(/'[^']*'|"(?:[^"\\$`]|\\.)*"/g, '""');
// A segment without its leading env assignments and wrappers (sudo, env, command, xargs…).
const lead = (segment) => segment
  .replace(/^(?:\w+=\S*\s+)*/, '')
  .replace(/^(?:(?:sudo|command|exec|time|nice|nohup)\s+(?:-\S+\s+)*|env\s+(?:-\S+\s+)*(?:\w+=\S*\s+)*|xargs\s+(?:-\S+\s+)*|timeout\s+(?:-[ks]\s+\S+\s+|-\S+\s+)*\S+\s+)+/, '');
// Every word of a segment, for clients that may come later in it (timeout/watch, then/do, ( { !).
const words = (segment) => unquoted(segment).split(/\s+/).map((w) => basename(w.replace(/^[({!]+/, '')).replace(/(.)@[\w.^~-]*$/, '$1'));
// For git and gh, commit messages and PR/issue titles and bodies are data too. $(...) and backticks still run.
function withoutMessages(segment) {
  if (!/^(git|gh)\b/.test(lead(segment))) return segment;
  return segment.replace(/(\s(?:-\w*m|--message|--title|-t|--body|-b|--notes)(?:=|\s+|(?=["'])))('[^']*'|"(?:[^"\\$`]|\\.)*")/g, '$1""');
}
// The command a segment runs, after env assignments and wrappers.
function commandOf(segment) {
  const [name = '', sub = ''] = lead(segment).split(/\s+/);
  return { name: basename(name), sub };
}

// One shell segment that writes to a protected path.
function writesProtected(s) {
  const t = s.replace(/\d?>&\d|&?>\s*\/dev\/null|\d>\s*\/dev\/null/g, '');
  const bare = unquoted(t);
  const { name, sub } = commandOf(bare);
  if (!WITH_PARENTS.test(t)) return false;
  for (const m of t.matchAll(/(?:>>?|>\|)\s*(['"]?)([^\s'"]+)\1/g)) if (PROTECTED.test(` ${m[2]}`)) return true;
  if (name === 'tee') return PROTECTED.test(t);
  if (name === 'git') {
    if (sub === 'restore' && /\s--staged\b/.test(bare) && !/\s(--worktree|-W|--source|-s)\b/.test(bare)) return false; // only unstages
    if (['checkout', 'restore', 'apply', 'am', 'mv', 'rm', 'clean', 'stash'].includes(sub)) return WITH_PARENTS.test(t);
    return false;
  }
  if (['rm', 'rmdir', 'mv', 'unlink'].includes(name)) return true; // the protected path or a folder that contains it
  if (name === 'find') return /\s-(delete|exec(dir)?\s+(rm|mv|sed|perl|tee|truncate))\b/.test(bare) && WITH_PARENTS.test(t);
  if (!PROTECTED.test(t)) return false;
  if (['sed', 'perl', 'yq'].includes(name)) return /\s(-\w*i\w*|--in-place)\b/.test(bare);
  if (['truncate', 'touch', 'dd', 'chmod', 'chown'].includes(name)) return true;
  if (['node', 'nodejs', 'python', 'python3', 'ruby', 'deno', 'bun'].includes(name)) {
    return /(writeFile|appendFile|createWriteStream|copyFile|cpSync|rmSync|unlink|rename|write_text|write_bytes|open\([^)]*['"][wa+])/.test(t);
  }
  if (['cp', 'ln', 'install', 'rsync'].includes(name)) {
    const target = /(?:^|\s)(?:-t\s+|--target-directory=)(\S+)/.exec(t);
    const args = t.split(/\s+/).slice(1).filter((a) => a && !a.startsWith('-'));
    return PROTECTED.test(` ${target ? target[1] : (args[args.length - 1] ?? '')}`);
  }
  return false;
}

const checks = {
  'session-status'() {
    // Feature documents with unchecked tasks, so a new or compacted session knows what is in progress.
    const dir = join(ROOT, 'odd', 'tasks');
    const open = [];
    for (const name of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.md')).sort() : []) {
      const text = readFileSync(join(dir, name), 'utf8');
      const tasks = text.split(/^## /m).find((s) => s.startsWith('Tasks')) ?? '';
      const done = (tasks.match(/^- \[x\]/gim) ?? []).length;
      const pending = (tasks.match(/^- \[ \]/gm) ?? []).length;
      if (pending > 0) open.push(`odd/tasks/${name} (${done}/${done + pending} tasks done)`);
    }
    console.log('Interclubes, Organic Driven Development: protocol and high-risk items in CLAUDE.md, details in docs/odd.md.');
    console.log(open.length > 0 ? `Open feature documents: ${open.join(', ')}.` : 'No open feature documents in odd/tasks/.');
    allow();
  },

  'protect-paths'() {
    const r = rel(filePath(readInput()));
    if (!r || r.startsWith('../')) allow();
    const lower = r.toLowerCase(); // macOS and Windows file systems are case-insensitive
    if (HUMAN_OWNED === null) block('.claude/hooks/odd-paths.json is missing or invalid: the harness is broken, ask the human.');
    if (ownedByHuman(lower)) block(`${r} is human-owned (.claude/hooks/odd-paths.json): only the human changes it. Ask the human.`);
    if (/prisma\/migrations\/[^/]+\/migration\.sql$/.test(lower) && sh('git', ['cat-file', '-e', `HEAD:${r}`]).code === 0) {
      block('Applied migrations are immutable: create a new migration with prisma migrate dev.');
    }
    if (/(^|\/)\.env(\.[\w-]+)*$/.test(lower) && !lower.endsWith('.env.example')) block('Secret files are off limits.');
    allow();
  },

  'guard-bash'() {
    const raw = readInput().tool_input?.command ?? '';
    if (!raw) allow();
    const segments = splitSegments(withoutHeredocs(raw)).map(withoutMessages);
    const bareSegments = segments.map(unquoted);
    const cmd = segments.join(' ; ');
    const bare = bareSegments.join(' ; ');
    if (/prisma\s+migrate\s+reset/.test(bare)) block('Blocked: prisma migrate reset destroys data.');
    if (/prisma\s+db\s+push[^\n]*(--force-reset|--accept-data-loss)/.test(bare)) block('Blocked: destructive prisma db push.');
    for (const [i, x] of bareSegments.entries()) {
      const { name, sub } = commandOf(x);
      if (name === 'git' && sub === 'push') {
        if (/(\s--force\S*|\s-\w*f\w*|\s\+\S+)(\s|$)/.test(x)) block('Blocked: force push. Ask the human.');
        // Straight to the integration branches skips the PR and its checks.
        const branch = sh('git', ['branch', '--show-current']).out.trim();
        const refspecs = x.split(/\s+/).slice(2).filter((a) => !a.startsWith('-')).slice(1);
        const targets = (refspecs.length > 0 ? refspecs : [branch]).map((r) => {
          const dest = r.replace(/^\+/, '').split(':').pop()?.replace(/^refs\/heads\//, '') ?? '';
          return dest === 'HEAD' ? branch : dest;
        });
        if (targets.some((d) => ['develop', 'main', 'master'].includes(d))) block('Blocked: push to develop/main. Changes go through a PR.');
      }
      // Only the human merges: on GitHub Free with a private repo the checks can't block a merge (docs/odd.md §6).
      if (name === 'gh' && ((sub === 'pr' && /^gh\s+pr\s+merge\b/.test(lead(x))) || (sub === 'api' && /\/pulls\/[^/\s]+\/merge\b/.test(segments[i]) && /\s(-X|--method)[=\s]*PUT\b|\s(-f|-F|--field|--raw-field|--input)\b/i.test(x)))) block('Blocked: only the human merges PRs.');
      if (sub === 'api' && /\bmutation\b/.test(segments[i]) && /\b(mergePullRequest|enablePullRequestAutoMerge)\b/.test(segments[i])) block('Blocked: only the human merges PRs.');
      if (words(x).includes('curl') && /\/pulls\/[^/\s]+\/merge\b/.test(segments[i]) && /\s-[A-Za-z]*X\s*PUT\b|--request[=\s]+PUT\b/i.test(x)) block('Blocked: only the human merges PRs.');
    }
    // Production hosts come from ODD_PROD_HOSTS (comma-separated). There is no production yet: empty means no check.
    const hosts = (process.env.ODD_PROD_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean);
    const prodHost = hosts.length > 0 ? new RegExp(`(^|[^\\w.-])(${hosts.map(esc).join('|')})\\b`, 'i') : /(?!)/;
    // Only where a client connects: its URL or host arguments. Header and data values aren't a destination
    // (a local test may send a production Host header to localhost), and neither is a grep pattern.
    const NET = ['curl', 'wget', 'http', 'https', 'httpie', 'xh', 'psql', 'pg_dump', 'pg_restore', 'nc', 'ncat', 'ssh', 'scp', 'rsync', 'telnet'];
    // Value flags that aren't the destination: curl's headers, data, form, user agent, referer and cookies (also
    // grouped, -sH, or attached, -H'…'), and wget's --header. Other clients' -A/-b/-d/-F take no value: leave them.
    const VALUE_FLAGS = {
      curl: /(\s(?:-[A-Za-z]*[HdFAeb]|--header|--data(?:-[\w-]+)?|--json|--form(?:-string)?|--user-agent|--referer|--cookie)(?:=|\s+|(?=['"])))('[^']*'|"(?:[^"\\]|\\.)*"|\S+)/g,
      wget: /(\s--header(?:=|\s+))('[^']*'|"(?:[^"\\]|\\.)*"|\S+)/g,
    };
    const connectsToProd = (x) => {
      const w = words(x);
      const { name, sub } = commandOf(unquoted(x));
      const client = w.find((n) => NET.includes(n) && (!['http', 'https'].includes(n) || n === name));
      const gitRemote = name === 'git' && ['clone', 'fetch', 'pull', 'push', 'ls-remote', 'archive'].includes(sub);
      if (client || gitRemote) {
        // A URL's query string isn't where it connects either.
        const flagsOut = VALUE_FLAGS[client] ? x.replace(VALUE_FLAGS[client], '$1""') : x;
        const dest = ['curl', 'wget', 'http', 'https', 'httpie', 'xh'].includes(client) ? flagsOut.replace(/\?[^\s'"]*/g, '?') : flagsOut;
        return prodHost.test(dest);
      }
      if (w.some((n) => ['node', 'nodejs', 'python', 'python3', 'deno', 'bun', 'ruby', 'tsx', 'ts-node', 'vite-node', 'zx'].includes(n))) {
        return /fetch\(|requests\.|urllib\.request|urlopen|http\.get|axios/.test(x) && prodHost.test(x);
      }
      return false;
    };
    if (segments.some(connectsToProd)) block('Blocked: production host. Agents work against local or staging only.');
    const prodDb = process.env.ODD_PROD_DB_HOST;
    if (prodDb && cmd.includes(prodDb)) block('Blocked: production database.');
    // .env as a path (cat .env, cp backend/.env*); a quoted search pattern (grep ".env") isn't reading it.
    const envSegments = bareSegments.filter((x) => !/^git\s+check-ignore\b/.test(x));
    if (envSegments.some((x) => /(^|[\s/=])\.env(\.[\w*-]+)*\*?(\s|$)/i.test(x.replace(/\.env\.example\b/gi, '')))) block('Blocked: secret files are off limits.');
    // API writes: gh api sends a POST as soon as it has fields (GraphQL only writes with a mutation); curl and
    // wget write with a method or a body. An explicit GET is a read.
    const apiWrite = (c, gh) => !/\s(-[A-Za-z]*X|--method|--request)[=\s]*GET\b/i.test(c) && (gh
      ? (/^gh\s+api\s+graphql\b/.test(c) ? /\bmutation\b/.test(c) : /\s(-X|-f|-F)|\s(--method|--field|--raw-field|--input)\b/.test(c))
      : !/\s-[A-Za-z]*G\b|\s--get\b/.test(c) && /\s-[A-Za-z]*(?:X[A-Z]*|[dFT])\b|\s(--request|--method|--data[\w-]*|--json|--form|--upload-file|--post-data|--post-file|--body-data|--body-file)\b/.test(c));
    const labelChange = (x) => {
      const c = lead(x);
      const gh = /^gh\s+api\b/.test(c);
      const api = gh || words(c).some((n) => n === 'curl' || n === 'wget');
      // GraphQL sets labels by node id, so the name never appears: any label-setting mutation counts.
      if (api && /\bmutation\b/.test(c) && /Labels(To|From|For)Labelable\b|\blabelIds\b/.test(c)) return true;
      // gh matches label names ignoring case, and takes -lname attached.
      return /human-approved/i.test(c)
        && ((/^gh\s+(pr|issue)\s+(create|new|edit)\b/.test(c) && /\s(--add-label|--remove-label|--label\b|-l)/.test(c))
          || /^gh\s+label\s+(create|edit|delete|clone)\b/.test(c)
          || (api && apiWrite(c, gh) && /\/labels\b|labels(\[\]|\\?"\s*:|=)/.test(c)));
    };
    if (segments.some(labelChange)) block('Blocked: only the human adds, removes or edits the human-approved label.');
    if (HUMAN_OWNED === null) block('.claude/hooks/odd-paths.json is missing or invalid: the harness is broken, ask the human.');
    if (segments.some(writesProtected)) block('Blocked: shell write to a human-owned path (.claude/hooks/odd-paths.json). Ask the human.');
    allow();
  },

  'require-pre-pr-audit'() {
    const raw = readInput().tool_input?.command ?? '';
    const segments = splitSegments(withoutHeredocs(raw)).map(withoutMessages).map(unquoted);
    const opensOrEdits = segments.map(lead).some((x) => /^gh\s+pr\s+(create|new)\b/.test(x)
      || (/^gh\s+pr\s+ready\b/.test(x) && !/\s--undo\b/.test(x))
      || (/^gh\s+pr\s+edit\b/.test(x) && /(\s--body(-file)?\b|\s-[bF]\b)/.test(x)));
    if (!opensOrEdits) allow();
    const head = sh('git', ['rev-parse', 'HEAD']);
    if (head.code !== 0) allow();
    if (HIGH_RISK === null) block('.claude/hooks/odd-paths.json is missing or invalid: the harness is broken, ask the human.');
    // Only a PR whose diff touches a highRisk path needs the audit (docs/odd.md §6). The diff is the one a
    // feature PR shows: from the merge base with develop (CI judges PRs to other bases). If it can't be computed,
    // the PR counts as high-risk. -z: git prints every name verbatim, NUL-separated; without it, names with
    // non-ASCII characters, quotes, backslashes or tabs come out quoted and escaped and would match no list.
    const base = sh('git', ['merge-base', 'origin/develop', 'HEAD']);
    const diff = base.code === 0 ? sh('git', ['diff', '-z', '--name-only', '--no-renames', base.out.trim(), 'HEAD']) : null;
    const risky = diff !== null && diff.code === 0
      ? diff.out.split('\0').filter((f) => f && inList(HIGH_RISK, f.toLowerCase()))
      : null;
    if (risky !== null && risky.length === 0) allow();
    const gitDir = sh('git', ['rev-parse', '--git-common-dir']).out.trim();
    const marker = join(isAbsolute(gitDir) ? gitDir : join(ROOT, gitDir), 'pre-pr-audit', `${head.out.trim()}.ok`);
    if (existsSync(marker)) allow();
    const why = risky === null
      ? 'its diff against origin/develop could not be computed'
      : `it touches high-risk paths: ${risky.slice(0, 5).join(', ')}${risky.length > 5 ? `, and ${risky.length - 5} more` : ''}`;
    block(`No approved pre-PR audit for ${head.out.trim()}, and ${why}. Run /pre-pr-audit first.`);
  },

  'fast-feedback'() {
    // Un solo paquete en la raíz: código en src/, prisma/ y tests/. El cliente generado no se revisa.
    const r = rel(filePath(readInput()));
    if (!/\.(tsx?|mts)$/.test(r) || !/^(src|prisma|tests)\//.test(r) || r.startsWith('src/generated/')) allow();
    const abs = join(ROOT, r);
    if (!existsSync(abs)) allow();
    const problems = [];
    const anyHits = readFileSync(abs, 'utf8').split('\n')
      .map((line, i) => ({ line, n: i + 1 }))
      .filter(({ line }) => {
        if (/^\s*(\/\/|\*)/.test(line)) return false;
        const code = line.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""').replace(/\/\/.*$/, '');
        return /(:\s*any\b|\bas\s+any\b|\bany\[\]|[<,|&]\s*any\s*[>,|&\]])/.test(code);
      });
    if (anyHits.length > 0) problems.push(`Forbidden 'any' in ${r}:\n${anyHits.map((h) => `${h.n}: ${h.line.trim()}`).join('\n')}`);
    if (!existsSync(join(ROOT, 'node_modules'))) {
      if (problems.length > 0) block(problems.join('\n\n'));
      allow();
    }
    const bin = (name) => existsSync(join(ROOT, 'node_modules', '.bin', name));
    if (bin('eslint')) {
      const lint = sh('npx', ['--no-install', 'eslint', r], { timeout: 60_000 });
      if (!lint.skipped && lint.code !== 0 && !/No ESLint configuration|couldn't find|File ignored/i.test(lint.out)) problems.push(`ESLint ${r}:\n${tail(lint.out, 30)}`);
    }
    if (process.env.ODD_TSC_ON_EDIT !== '0' && bin('tsc') && existsSync(join(ROOT, 'tsconfig.json'))) {
      const tsc = sh('npx', ['--no-install', 'tsc', '--noEmit', '-p', 'tsconfig.json', '--incremental',
        '--tsBuildInfoFile', 'node_modules/.cache/odd-tsc.tsbuildinfo'], { timeout: 180_000 });
      const mine = tsc.out.split('\n').filter((l) => l.includes(r) && l.includes('error TS')).slice(0, 20);
      if (mine.length > 0) problems.push(`tsc errors in ${r}:\n${mine.join('\n')}`);
    }
    if (problems.length > 0) block(problems.join('\n\n'));
    allow();
  },
};

const fn = checks[check];
if (!fn) { process.stderr.write(`odd-hook: unknown check "${check}"\n`); process.exit(1); }
fn();
