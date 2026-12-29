#!/usr/bin/env node
// 来源异常 Issue 同步。
//
// 读取 data/maintenance.json（由 npm run update 写出），按 (source, type) 复用
// 已有的 GitHub Issue：异常持续时更新同一 Issue，恢复后评论并关闭；再次出现时
// 重新打开原 Issue。默认只做本地预览，传 --publish 才调用 GitHub API。
//
// 用法：node scripts/issues.mjs [--dry-run|--publish] [--maintenance <file>]
//                               [--repo owner/repo] [--help]
//
// 环境变量：GITHUB_TOKEN（--publish 必需）、GITHUB_REPOSITORY（--repo 可覆盖）。

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const DEFAULT_MAINTENANCE_FILE = 'data/maintenance.json';
export const GITHUB_API_ORIGIN = 'https://api.github.com';
export const ISSUE_TITLE_PREFIX = '[数据异常]';
const USER_AGENT = 'ustc-teacher-profile-navigation-maintenance/1.0';
const API_VERSION = '2022-11-28';
const MAX_ISSUE_PAGES = 50;
const REQUEST_TIMEOUT_MS = 30_000;

const KEY_MARKER_RE = /<!--\s*ustc-teacher-maintenance:([A-Za-z0-9_-]+)\s*-->/;
const MSG_MARKER_RE = /<!--\s*ustc-teacher-maintenance-msg:([0-9a-f]{16})\s*-->/;

const USAGE = `
用法：node scripts/issues.mjs [选项]

  --dry-run            读取 maintenance.json 并预览将同步的条目（默认，不访问网络）
  --publish            调用 GitHub API 创建/更新/恢复 Issue（需要 GITHUB_TOKEN）
  --maintenance <file> 指定维护报告路径（默认 ${DEFAULT_MAINTENANCE_FILE}）
  --repo <owner/repo>  指定目标仓库（默认取 GITHUB_REPOSITORY）
  --help               显示本帮助

环境变量：
  GITHUB_TOKEN         --publish 必需，需要 issues: write 权限
  GITHUB_REPOSITORY    目标仓库 owner/repo（也可用 --repo）
  GITHUB_API_URL       可选，GitHub REST API 根地址（Actions 默认自动提供）
`.trim();

export class MaintenanceFormatError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MaintenanceFormatError';
    this.code = 'MAINTENANCE_FORMAT';
  }
}

export class GitHubApiError extends Error {
  constructor(message, { status = null, code = 'api_error', method = null, path: apiPath = null } = {}) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.code = code;
    this.method = method;
    this.path = apiPath;
  }
}

function keyOf(source, type) {
  return `${source}\u0000${type}`;
}

export function issueToken(source, type) {
  return Buffer.from(keyOf(source, type), 'utf8').toString('base64url');
}

export function issueMarker(source, type) {
  return `<!-- ustc-teacher-maintenance:${issueToken(source, type)} -->`;
}

export function messageHash(message) {
  return crypto.createHash('sha256').update(String(message ?? '')).digest('hex').slice(0, 16);
}

function normalizeEntries(list, field) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) {
    throw new MaintenanceFormatError(`${field} 必须是数组`);
  }
  const out = [];
  const seen = new Set();
  for (let index = 0; index < list.length; index += 1) {
    const entry = list[index];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new MaintenanceFormatError(`${field}[${index}] 必须是对象`);
    }
    const source = typeof entry.source === 'string' ? entry.source.trim() : '';
    const type = typeof entry.type === 'string' ? entry.type.trim() : '';
    if (!source || !type) {
      throw new MaintenanceFormatError(`${field}[${index}] 缺少 source 或 type`);
    }
    const message = typeof entry.message === 'string' ? entry.message.trim() : '';
    const key = keyOf(source, type);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ source, type, message });
  }
  return out;
}

export function normalizeMaintenance(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new MaintenanceFormatError('maintenance.json 必须是对象');
  }
  return {
    generated_at: typeof raw.generated_at === 'string' && raw.generated_at.trim()
      ? raw.generated_at.trim()
      : null,
    issues: normalizeEntries(raw.issues, 'issues'),
    recovered: normalizeEntries(raw.recovered, 'recovered'),
  };
}

export function readMaintenance(root, file = DEFAULT_MAINTENANCE_FILE) {
  const full = path.resolve(root ?? process.cwd(), file);
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch (err) {
    if (err?.code === 'ENOENT') {
      throw new MaintenanceFormatError(`找不到维护报告：${full}`);
    }
    throw new MaintenanceFormatError(`无法解析 ${full}：${err.message}`);
  }
  return normalizeMaintenance(raw);
}

function inlineCode(value) {
  const text = String(value).replace(/\r?\n/g, ' ');
  const runs = text.match(/`+/g) ?? [];
  const size = (runs.reduce((max, run) => Math.max(max, run.length), 0) || 0) + 1;
  const fence = '`'.repeat(Math.min(Math.max(size, 1), 12));
  const padded = text.startsWith('`') || text.endsWith('`') ? ` ${text} ` : text;
  return `${fence}${padded}${fence}`;
}

function fencedBlock(text) {
  const value = String(text ?? '');
  const runs = value.match(/`+/g) ?? [];
  const size = Math.max(3, ...runs.map((run) => run.length + 1));
  const fence = '`'.repeat(Math.min(size, 64));
  return `${fence}text\n${value}\n${fence}`;
}

export function issueTitle(entry) {
  const sourceText = entry.source.replace(/\s+/g, ' ');
  const typeText = entry.type.replace(/\s+/g, ' ');
  const source = sourceText.length > 180 ? `${sourceText.slice(0, 177)}...` : sourceText;
  return `${ISSUE_TITLE_PREFIX} ${source} · ${typeText}`;
}

export function renderIssueBody(entry, { generatedAt = null, now = new Date().toISOString() } = {}) {
  const detected = generatedAt || now;
  const details = entry.message ? fencedBlock(entry.message) : '（未提供详情）';
  return [
    issueMarker(entry.source, entry.type),
    `<!-- ustc-teacher-maintenance-msg:${messageHash(entry.message)} -->`,
    '',
    '## 来源异常',
    '',
    `- 来源：${inlineCode(entry.source)}`,
    `- 类型：${inlineCode(entry.type)}`,
    `- 最近检测：${inlineCode(detected)}`,
    '',
    '### 异常详情',
    '',
    details,
    '',
    '---',
    '',
    '本 Issue 由定期数据同步自动维护：同一来源与类型会复用本 Issue；异常恢复后会自动评论并关闭。',
    '若需补充官方来源或纠错，请直接在本 Issue 回复。请勿附照片、账号凭据或受限资料。',
    '',
  ].join('\n');
}

export function renderRecoveryComment(entry, { now = new Date().toISOString() } = {}) {
  return [
    '## 异常已恢复',
    '',
    `- 来源：${inlineCode(entry.source)}`,
    `- 类型：${inlineCode(entry.type)}`,
    `- 恢复时间：${inlineCode(now)}`,
    '',
    '本次数据同步未再检测到该来源异常，自动关闭本 Issue。',
    '如果同一来源与类型再次异常，将复用本 Issue 重新打开。',
    '',
  ].join('\n');
}

export function parseIssueBody(body) {
  if (typeof body !== 'string') return null;
  const key = KEY_MARKER_RE.exec(body);
  if (!key) return null;
  const msg = MSG_MARKER_RE.exec(body);
  return { token: key[1], msgHash: msg ? msg[1] : null };
}

export function resolveRepo(explicit, env = process.env) {
  const value = String(explicit || env.GITHUB_REPOSITORY || '').trim();
  const match = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(value);
  if (!match) {
    throw new Error('缺少目标仓库：请设置 GITHUB_REPOSITORY 或传入 --repo owner/repo');
  }
  return { owner: match[1], repo: match[2] };
}

function isLoopbackHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]';
}

export function createGitHubApi({
  repo,
  token = null,
  apiBase = process.env.GITHUB_API_URL || GITHUB_API_ORIGIN,
  fetchImpl = globalThis.fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  if (!repo || !repo.owner || !repo.repo) {
    throw new Error('createGitHubApi 需要 { owner, repo }');
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('当前环境缺少 fetch 实现');
  }
  const baseUrl = new URL(String(apiBase || GITHUB_API_ORIGIN));
  if (baseUrl.protocol !== 'https:' && baseUrl.protocol !== 'http:') {
    throw new Error('GitHub API 地址必须是 http(s) URL');
  }
  const isLoopback = isLoopbackHost(baseUrl.hostname);
  if (token && baseUrl.origin !== GITHUB_API_ORIGIN && !isLoopback) {
    throw new Error('拒绝把 GitHub token 发送到非 api.github.com 地址');
  }
  if (
    baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash ||
    (baseUrl.pathname !== '/' && baseUrl.pathname !== '')
  ) {
    throw new Error('GitHub API 地址必须是纯 origin');
  }
  const origin = baseUrl.origin;
  const owner = encodeURIComponent(repo.owner);
  const name = encodeURIComponent(repo.repo);
  const repoPath = `/repos/${owner}/${name}`;

  async function request(apiPath, { method = 'GET', body, allowStatus = [] } = {}) {
    if (typeof apiPath !== 'string' || !apiPath.startsWith('/') || apiPath.startsWith('//')) {
      throw new TypeError(`非法 GitHub API 路径：${apiPath}`);
    }
    const url = new URL(`${origin}${apiPath}`);
    if (url.origin !== origin) {
      throw new GitHubApiError('GitHub API 路径改变了请求来源', {
        code: 'cross_origin',
        method,
        path: apiPath,
      });
    }
    const headers = {
      accept: 'application/vnd.github+json',
      'user-agent': USER_AGENT,
      'x-github-api-version': API_VERSION,
    };
    if (token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers['content-type'] = 'application/json; charset=utf-8';

    let response;
    try {
      response = await fetchImpl(url.href, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const code = err?.name === 'TimeoutError' || err?.name === 'AbortError' ? 'timeout' : 'network_error';
      throw new GitHubApiError(`GitHub API 请求失败（${method} ${apiPath}）：${err?.message ?? err}`, {
        code,
        method,
        path: apiPath,
      });
    }

    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }
    if (response.status >= 200 && response.status < 300) return data;
    if (allowStatus.includes(response.status)) return data;
    let code = 'api_error';
    if (response.status === 401) code = 'unauthorized';
    else if (response.status === 403) code = 'forbidden';
    else if (response.status === 404) code = 'not_found';
    else if (response.status === 409) code = 'conflict';
    else if (response.status === 422) code = 'unprocessable';
    else if (response.status === 429) code = 'rate_limited';
    else if (response.status >= 500) code = 'server_error';
    throw new GitHubApiError(
      `GitHub API ${response.status}（${method} ${apiPath}）：${text.slice(0, 300)}`,
      { status: response.status, code, method, path: apiPath },
    );
  }

  async function listIssues() {
    const all = [];
    for (let page = 1; page <= MAX_ISSUE_PAGES; page += 1) {
      const data = await request(`${repoPath}/issues?state=all&per_page=100&page=${page}`);
      if (!Array.isArray(data)) {
        throw new GitHubApiError('Issue 列表响应格式异常', { code: 'invalid_response' });
      }
      all.push(...data.filter((issue) => issue && !issue.pull_request));
      if (data.length < 100) return all;
    }
    throw new GitHubApiError(`Issue 列表超过 ${MAX_ISSUE_PAGES} 页上限`, {
      code: 'pagination_limit',
    });
  }

  async function createIssue({ title, body }) {
    const data = await request(`${repoPath}/issues`, { method: 'POST', body: { title, body } });
    if (!data || typeof data.number !== 'number') {
      throw new GitHubApiError('创建 Issue 的响应缺少编号', { code: 'invalid_response' });
    }
    return data;
  }

  async function updateIssue(number, fields) {
    const data = await request(`${repoPath}/issues/${number}`, { method: 'PATCH', body: fields });
    if (!data || typeof data.number !== 'number') {
      throw new GitHubApiError('更新 Issue 的响应缺少编号', { code: 'invalid_response' });
    }
    return data;
  }

  async function commentIssue(number, body) {
    const data = await request(`${repoPath}/issues/${number}/comments`, {
      method: 'POST',
      body: { body },
    });
    if (!data || typeof data.id !== 'number') {
      throw new GitHubApiError('评论 Issue 的响应缺少编号', { code: 'invalid_response' });
    }
    return data;
  }

  return { listIssues, createIssue, updateIssue, commentIssue, repoPath };
}

function indexIssues(issues) {
  const byToken = new Map();
  for (const issue of issues) {
    if (!issue || typeof issue.number !== 'number') continue;
    const parsed = parseIssueBody(issue.body);
    if (!parsed) continue;
    const previous = byToken.get(parsed.token);
    if (!previous) {
      byToken.set(parsed.token, { issue, ...parsed });
      continue;
    }
    // 同一 key 有多个 Issue 时优先复用仍处于 open 状态的那个。
    if (previous.issue.state !== 'open' && issue.state === 'open') {
      byToken.set(parsed.token, { issue, ...parsed });
    }
  }
  return byToken;
}

/**
 * 纯同步逻辑：通过传入的 api（listIssues/createIssue/updateIssue/commentIssue）
 * 完成创建、更新、重开与恢复关闭。返回逐项动作，便于日志与测试。
 */
export async function syncIssues({
  maintenance,
  api,
  now = new Date().toISOString(),
  log = () => {},
} = {}) {
  if (!api) throw new Error('syncIssues 需要 GitHub API 实例');
  const report = normalizeMaintenance(maintenance);
  const results = [];
  const currentTokens = new Set(report.issues.map((entry) => issueToken(entry.source, entry.type)));

  if (report.issues.length === 0 && report.recovered.length === 0) {
    log('维护报告中没有异常或恢复条目，跳过 GitHub Issue 同步。');
    return results;
  }

  const byToken = indexIssues(await api.listIssues());

  for (const entry of report.issues) {
    const token = issueToken(entry.source, entry.type);
    const hash = messageHash(entry.message);
    const existing = byToken.get(token);
    if (!existing) {
      const created = await api.createIssue({
        title: issueTitle(entry),
        body: renderIssueBody(entry, { generatedAt: report.generated_at, now }),
      });
      const result = { action: 'created', issue: created.number, source: entry.source, type: entry.type };
      results.push(result);
      log(`新建 #${created.number}：${entry.source} · ${entry.type}`);
      continue;
    }
    const number = existing.issue.number;
    if (existing.issue.state !== 'open') {
      await api.updateIssue(number, {
        state: 'open',
        title: issueTitle(entry),
        body: renderIssueBody(entry, { generatedAt: report.generated_at, now }),
      });
      results.push({ action: 'reopened', issue: number, source: entry.source, type: entry.type });
      log(`重新打开 #${number}：${entry.source} · ${entry.type}`);
      continue;
    }
    if (existing.msgHash === hash) {
      results.push({ action: 'unchanged', issue: number, source: entry.source, type: entry.type });
      log(`未变化 #${number}：${entry.source} · ${entry.type}`);
      continue;
    }
    await api.updateIssue(number, {
      title: issueTitle(entry),
      body: renderIssueBody(entry, { generatedAt: report.generated_at, now }),
    });
    results.push({ action: 'updated', issue: number, source: entry.source, type: entry.type });
    log(`更新 #${number}：${entry.source} · ${entry.type}`);
  }

  for (const entry of report.recovered) {
    const token = issueToken(entry.source, entry.type);
    if (currentTokens.has(token)) {
      results.push({ action: 'still-failing', source: entry.source, type: entry.type });
      log(`仍异常，暂不关闭：${entry.source} · ${entry.type}`);
      continue;
    }
    const existing = byToken.get(token);
    if (!existing) {
      results.push({ action: 'no-issue', source: entry.source, type: entry.type });
      log(`已恢复但未找到对应 Issue：${entry.source} · ${entry.type}`);
      continue;
    }
    const number = existing.issue.number;
    if (existing.issue.state !== 'open') {
      results.push({ action: 'already-closed', issue: number, source: entry.source, type: entry.type });
      log(`已恢复且 Issue 已关闭 #${number}：${entry.source} · ${entry.type}`);
      continue;
    }
    await api.commentIssue(number, renderRecoveryComment(entry, { now }));
    await api.updateIssue(number, { state: 'closed', state_reason: 'completed' });
    results.push({ action: 'closed', issue: number, source: entry.source, type: entry.type });
    log(`已恢复并关闭 #${number}：${entry.source} · ${entry.type}`);
  }

  return results;
}

export function parseArgs(argv) {
  const options = {
    mode: 'dry-run',
    maintenance: DEFAULT_MAINTENANCE_FILE,
    repo: null,
    apiBase: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--dry-run') {
      options.mode = 'dry-run';
    } else if (arg === '--publish' || arg === '--apply') {
      options.mode = 'publish';
    } else if (arg === '--maintenance') {
      const value = argv[++i];
      if (!value) throw new Error('--maintenance 需要文件路径');
      options.maintenance = value;
    } else if (arg === '--repo') {
      const value = argv[++i];
      if (!value) throw new Error('--repo 需要 owner/repo');
      options.repo = value;
    } else if (arg === '--api-base') {
      const value = argv[++i];
      if (!value) throw new Error('--api-base 需要 URL');
      options.apiBase = value;
    } else {
      throw new Error(`未知参数：${arg}（使用 --help 查看用法）`);
    }
  }
  return options;
}

function summarizeDryRun(maintenance) {
  const lines = [];
  lines.push(
    `维护报告：${maintenance.issues.length} 项异常，${maintenance.recovered.length} 项恢复` +
      (maintenance.generated_at ? `（生成于 ${maintenance.generated_at}）` : ''),
  );
  for (const entry of maintenance.issues) {
    lines.push(
      `  异常  ${entry.source} · ${entry.type}` +
        (entry.message ? `：${entry.message.split(/\r?\n/)[0].slice(0, 120)}` : ''),
    );
  }
  for (const entry of maintenance.recovered) {
    lines.push(`  恢复  ${entry.source} · ${entry.type}`);
  }
  lines.push('dry-run：未调用 GitHub API；使用 --publish 实际同步 Issue。');
  return lines.join('\n');
}

export async function main(argv = process.argv.slice(2), options = {}) {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  const root = options.root ?? process.cwd();
  const maintenance = readMaintenance(root, args.maintenance);
  if (args.mode === 'dry-run') {
    console.log(summarizeDryRun(maintenance));
    return 0;
  }
  const env = { ...process.env, ...(options.env ?? {}) };
  const token = options.token ?? env.GITHUB_TOKEN;
  if (!token) {
    throw new Error('--publish 需要 GITHUB_TOKEN 环境变量（issues: write 权限）');
  }
  const repo = resolveRepo(args.repo, env);
  const api = options.api ?? createGitHubApi({
    repo,
    token,
    apiBase: options.apiBase ?? (env.GITHUB_API_URL || GITHUB_API_ORIGIN),
    fetchImpl: options.fetchImpl,
  });
  const results = await syncIssues({
    maintenance,
    api,
    now: options.now ?? new Date().toISOString(),
    log: (line) => console.log(line),
  });
  const counts = {};
  for (const item of results) counts[item.action] = (counts[item.action] ?? 0) + 1;
  const summary = Object.entries(counts).map(([action, count]) => `${action}=${count}`).join(' ');
  console.log(`Issue 同步完成${summary ? `：${summary}` : '（无操作）'}`);
  return 0;
}

const invokedDirectly =
  import.meta.main === true ||
  (typeof process.argv[1] === 'string' &&
    import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href);

if (invokedDirectly) {
  main().then(
    (code) => {
      if (typeof code === 'number' && code !== 0) process.exitCode = code;
    },
    (err) => {
      console.error(`[issues] ${err?.message ?? err}`);
      process.exitCode = 1;
    },
  );
}
