// PreToolUse hook (Bash / PowerShell): the GitHub CLI may act only on this
// project's own repo, rreisluiz/canto. A gh call is denied when it names
// another repo (-R, --repo, a github.com URL, an api path, a repo argument),
// when it runs outside this folder without naming a repo (gh would use that
// folder's repo), or when its command is not about one repo (gist, org,
// search, extension…). Anything else gets no decision here: the normal
// permission rules decide.
//
// A guard against mistakes, not a sandbox: gh run from inside a script file
// or another program is not seen.
//
// Input: the hook JSON on stdin. Output: a "deny" decision, or nothing.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "rreisluiz/canto";
const REPO_NAME = "canto";
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Top-level gh commands that act on one repo (the current one, or -R).
const REPO_COMMANDS = new Set([
  "pr", "issue", "run", "workflow", "release", "label", "secret",
  "variable", "cache", "ruleset", "browse", "repo", "api",
]);
// Commands that touch no repo, with their allowed subcommands (null = all).
const NO_REPO_COMMANDS = { auth: ["status"], config: ["get", "list"], help: null, version: null };
// `gh repo <verb>`: the verbs allowed, and those whose first argument is a repo.
const REPO_VERBS = new Set([
  "view", "clone", "edit", "delete", "archive", "unarchive", "sync",
  "rename", "set-default", "deploy-key", "autolink", "create", "gitignore", "license",
]);
const VERBS_WITH_REPO_ARG = new Set(["view", "clone", "edit", "delete", "archive", "unarchive", "sync", "set-default"]);
// Flags of `gh repo <verb>` that take a value (so the value is not the repo).
const REPO_VALUE_FLAGS = new Set([
  "--json", "-q", "--jq", "-t", "--template", "-b", "--branch", "-u", "--upstream-remote-name",
  "-d", "--description", "-h", "--homepage", "--add-topic", "--remove-topic",
  "--default-branch", "--visibility", "--source", "--remote", "-c", "--clone",
]);
// Flags of `gh api` that take a value (so the value is not the endpoint).
const API_VALUE_FLAGS = new Set([
  "-X", "--method", "-H", "--header", "-f", "--raw-field", "-F", "--field",
  "-q", "--jq", "-t", "--template", "--input", "--hostname", "--cache", "-p", "--preview",
]);
const SHELLS = new Set(["bash", "sh", "zsh", "dash", "pwsh", "powershell", "cmd"]);
// Words before the command name (VAR=value is handled apart).
const LEADING = new Set(["{", "}", "!", "if", "then", "elif", "else", "do", "while", "until"]);
// Programs that run the command that follows them.
const WRAPPERS = new Set(["env", "command", "exec", "time", "nohup", "sudo", "xargs"]);
const GH_WORD = /(^|[^\w.-])gh(\.exe)?([^\w.-]|$)/i;

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason:
        `gh guard: ${reason}. gh may only act on ${REPO}, from this project folder ` +
        `(.claude/hooks/gh-guard.mjs). If it is really needed, the developer runs it.`,
    },
  }));
  process.exit(0);
}

const baseName = (t) => t.split(/[\\/]/).pop().toLowerCase();
const isGh = (t) => ["gh", "gh.exe"].includes(baseName(t));

// Index of the ")" that closes the "$(" at i.
function closeParen(text, i) {
  let depth = 0;
  for (let j = i + 1; j < text.length; j++) {
    if (text[j] === "(") depth++;
    else if (text[j] === ")" && --depth === 0) return j;
  }
  return text.length - 1;
}

// Splits a command line into segments (one simple command each) of tokens.
// Quotes are removed; `$(…)` and backticks stay inside the token text so they
// can be checked on their own. Here-document bodies are data (a commit
// message), so they are skipped.
function segments(text) {
  const out = [];
  let tokens = [];
  let cur = "";
  let has = false;
  let heredoc = null;
  const endToken = () => { if (has) tokens.push(cur); cur = ""; has = false; };
  const endSegment = () => { endToken(); if (tokens.length) out.push(tokens); tokens = []; };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n" && heredoc !== null) {
      endSegment();
      let skip = 0;
      for (const line of text.slice(i + 1).split("\n")) {
        skip += line.length + 1;
        if (line.replace(/^\t+/, "").trim() === heredoc) break;
      }
      i += skip;
      heredoc = null;
    } else if (c === "<" && text[i + 1] === "<" && text[i + 2] !== "<") {
      const m = text.slice(i + 2).match(/^-?\s*(?:'([^']*)'|"([^"]*)"|([^\s;&|()<>]+))/);
      endToken();
      if (m) {
        heredoc = m[1] ?? m[2] ?? m[3];
        i += 1 + m[0].length;
      } else {
        i++;
      }
    } else if (c === ">" || c === "<") {
      // A redirection (2>&1, > file, < file, <<< word) is not an argument.
      if (/^\d*$/.test(cur)) { cur = ""; has = false; } else endToken();
      let j = i + 1;
      while (text[j] === ">" || text[j] === "<" || text[j] === "|") j++;
      if (text[j] === "&") {
        j++;
        while (/[\d-]/.test(text[j] ?? "")) j++;
        i = j - 1;
      } else {
        while (text[j] === " " || text[j] === "\t") j++;
        const m = text.slice(j).match(/^(?:'[^']*'|"(?:\\.|[^"\\])*"|[^\s;&|()<>]+)/);
        i = j + (m ? m[0].length : 0) - 1;
      }
    } else if (c === "'") {
      const j = text.indexOf("'", i + 1);
      const end = j < 0 ? text.length : j;
      cur += text.slice(i + 1, end); has = true; i = end;
    } else if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') {
        if (text[j] === "\\") j++;
        else if (text[j] === "$" && text[j + 1] === "(") j = closeParen(text, j);
        j++;
      }
      cur += text.slice(i + 1, j).replace(/\\(["\\$`])/g, "$1"); has = true; i = j;
    } else if (c === "\\" && i + 1 < text.length && text[i + 1] !== "\n") {
      cur += text[i + 1]; has = true; i++;
    } else if (c === "$" && text[i + 1] === "(") {
      const j = closeParen(text, i);
      cur += text.slice(i, j + 1); has = true; i = j;
    } else if (c === "`") {
      const j = text.indexOf("`", i + 1);
      const end = j < 0 ? text.length - 1 : j;
      cur += text.slice(i, end + 1); has = true; i = end;
    } else if (c === " " || c === "\t" || c === "\r") {
      endToken();
    } else if (";&|\n()".includes(c)) {
      endSegment();
    } else {
      cur += c; has = true;
    }
  }
  endSegment();
  return out;
}

// "owner/repo", "github.com/owner/repo", a URL… → "owner/repo"; null for
// another host.
function normalizeRepo(value) {
  let v = value.trim().toLowerCase();
  v = v.replace(/^(https?|ssh|git):\/\//, "").replace(/^git@/, "").replace(/^www\./, "");
  v = v.replace(/\.git$/, "").replace(/\/+$/, "");
  let parts = v.split(/[/:]/).filter(Boolean);
  if (parts.length >= 3) {
    if (parts[0] !== "github.com") return null;
    parts = parts.slice(1);
  }
  return parts.slice(0, 2).join("/");
}
const isThisRepo = (value) => normalizeRepo(value) === REPO;

// A cd target (Git Bash /c/dev/…, ~, relative) → an absolute path; null when
// it can't be known (variables, globs, "cd -").
function resolveDir(from, target) {
  if (from === null || /[$%`*?]/.test(target) || target === "-") return null;
  let t = target.replace(/^~(?=$|[\\/])/, process.env.USERPROFILE || process.env.HOME || "~");
  t = t.replace(/^\/([a-zA-Z])(?=\/|$)/, "$1:");
  return path.resolve(from, t);
}
function insideProject(dir) {
  if (dir === null) return false;
  const rel = path.relative(PROJECT_ROOT, dir);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function checkGh(args, dir) {
  // Every repo the call names must be this one.
  let namesRepo = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    let value = null;
    if (a === "-R" || a === "--repo") value = args[++i] ?? "";
    else if (a.startsWith("--repo=")) value = a.slice("--repo=".length);
    else if (/^-R./.test(a)) value = a.slice(2).replace(/^=/, "");
    if (value !== null) {
      if (!isThisRepo(value)) deny(`it names the repo "${value}"`);
      namesRepo = true;
      continue;
    }
    if (a === "--hostname" && (args[i + 1] ?? "").toLowerCase() !== "github.com") deny("it uses another GitHub host");
    for (const m of a.matchAll(/github\.com[/:]([\w.-]+)\/([\w.-]+)(?:\/([\w.-]+))?/gi)) {
      const ref = m[1].toLowerCase() === "repos" ? `${m[2]}/${m[3] ?? ""}` : `${m[1]}/${m[2]}`;
      if (!isThisRepo(ref)) deny(`it names the repo "${ref}"`);
    }
  }

  const top = args.find((a) => !a.startsWith("-"));
  if (top === undefined) return; // gh, gh --version, gh --help
  const rest = args.slice(args.indexOf(top) + 1);
  const sub = rest.find((a) => !a.startsWith("-"));

  if (Object.hasOwn(NO_REPO_COMMANDS, top)) {
    const allowed = NO_REPO_COMMANDS[top];
    if (allowed && !allowed.includes(sub)) deny(`"gh ${top} ${sub ?? ""}" is not allowed`);
    return;
  }
  if (!REPO_COMMANDS.has(top)) deny(`"gh ${top}" is not about this repo`);

  if ((top === "secret" || top === "variable") && rest.some((a) => /^(-o|--org|-u|--user)(=|$)/.test(a))) {
    deny(`"gh ${top}" for an organization or a user is not about this repo`);
  }

  if (top === "repo") {
    if (!REPO_VERBS.has(sub)) deny(`"gh repo ${sub ?? ""}" is not allowed`);
    if (sub === "gitignore" || sub === "license") return; // templates, no repo
    const after = rest.slice(rest.indexOf(sub) + 1);
    let first;
    for (let i = 0; i < after.length; i++) {
      if (REPO_VALUE_FLAGS.has(after[i])) { i++; continue; }
      if (!after[i].startsWith("-")) { first = after[i]; break; }
    }
    if (sub === "create") {
      if (first === undefined || !(first.toLowerCase() === REPO_NAME || isThisRepo(first))) {
        deny(`"gh repo create" may only create ${REPO}`);
      }
      for (let i = 0; i < after.length; i++) {
        if (after[i] === "--template" || after[i].startsWith("--template=")) deny("it copies another repo as a template");
        const source = after[i] === "--source" ? after[i + 1] ?? "" : after[i].startsWith("--source=") ? after[i].slice(9) : null;
        if (source !== null && !insideProject(resolveDir(dir, source))) deny("--source is outside this project");
      }
      namesRepo = true;
    } else if (VERBS_WITH_REPO_ARG.has(sub) && first !== undefined) {
      if (!isThisRepo(first)) deny(`it names the repo "${first}"`);
      namesRepo = true;
    }
  }

  if (top === "api") {
    let endpoint = "";
    for (let i = 0; i < rest.length; i++) {
      if (API_VALUE_FLAGS.has(rest[i])) { i++; continue; }
      if (!rest[i].startsWith("-")) { endpoint = rest[i]; break; }
    }
    const ep = endpoint.replace(/^https?:\/\/api\.github\.com/i, "").replace(/^\//, "");
    const m = ep.match(/^repos\/([^/?#]+)\/([^/?#]+)(?:[/?#]|$)/i);
    if (!m) deny(`"gh api ${endpoint}" is not a ${REPO} endpoint`);
    if (m[1] !== "{owner}" || m[2] !== "{repo}") {
      if (!isThisRepo(`${m[1]}/${m[2]}`)) deny(`"gh api ${endpoint}" is not a ${REPO} endpoint`);
      namesRepo = true;
    } // {owner}/{repo} comes from the current folder: checked below.
  }

  // No repo named: gh uses the folder's git remote, so it must be this project.
  if (!namesRepo && !insideProject(dir)) deny("it runs outside this project folder, so gh would use another repo");
}

function check(text, startDir) {
  if (/\bGIT_(DIR|WORK_TREE)\b/.test(text)) deny("it changes GIT_DIR / GIT_WORK_TREE");
  for (const m of text.matchAll(/\bGH_REPO\b\s*=\s*["']?([^"'\s;&|]+)/g)) {
    if (!isThisRepo(m[1])) deny(`it sets GH_REPO to "${m[1]}"`);
  }
  const host = text.match(/\b(GH_HOST|GH_ENTERPRISE_TOKEN|GITHUB_ENTERPRISE_TOKEN)\b/);
  if (host) deny(`it sets ${host[1]}`);

  let dir = startDir;
  for (const tokens of segments(text)) {
    // $(…) and backticks inside any token are commands too.
    for (const t of tokens) {
      for (const m of t.matchAll(/\$\(([\s\S]*)\)|`([^`]*)`/g)) check(m[1] ?? m[2], dir);
    }

    let i = 0;
    while (i < tokens.length && (/^[A-Za-z_]\w*=/.test(tokens[i]) || LEADING.has(tokens[i]))) i++;
    if (i >= tokens.length) continue;
    const name = baseName(tokens[i]).replace(/\.exe$/, "");

    if (["cd", "pushd", "set-location", "sl", "chdir"].includes(name)) {
      dir = resolveDir(dir, tokens.slice(i + 1).find((t) => !t.startsWith("-")) ?? "~");
      continue;
    }
    if (SHELLS.has(name) || name === "eval") {
      const flag = tokens.findIndex((t, k) => k > i && /^(-c|-command|\/c|\/k)$/i.test(t));
      const code = name === "eval" ? tokens.slice(i + 1).join(" ") : flag > 0 ? tokens[flag + 1] : null;
      if (code != null) check(code, dir);
      else if (!tokens.slice(i + 1).some((t) => !t.startsWith("-")) && GH_WORD.test(text)) {
        deny("it pipes text with gh into a shell");
      }
      continue;
    }

    // gh itself, or behind a wrapper (env, xargs…) and the wrapper's flags.
    let k = i;
    while (k < tokens.length && !isGh(tokens[k])) {
      const t = tokens[k];
      const wrapperPart = WRAPPERS.has(baseName(t)) || (k > i && (t.startsWith("-") || /^\w+=/.test(t) || t === "{}"));
      if (!wrapperPart) break;
      k++;
    }
    if (k < tokens.length && isGh(tokens[k])) checkGh(tokens.slice(k + 1), dir);
  }
}

const raw = readFileSync(0, "utf8");
if (!GH_WORD.test(raw)) process.exit(0); // no gh anywhere: no decision
try {
  const input = JSON.parse(raw);
  const command = input?.tool_input?.command;
  if (typeof command !== "string" || !GH_WORD.test(command)) process.exit(0);
  check(command, input.cwd ? path.resolve(input.cwd) : process.cwd());
} catch (error) {
  // Fail closed for gh: a command the guard could not read does not go through.
  deny(`the guard could not check the command (${error.message})`);
}
