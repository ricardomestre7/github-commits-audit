#!/usr/bin/env node
/**
 * Open GitHub Commits Audit — Reproducible CLI (Zero external dependencies, Node 20+)
 * Usage:
 *   node scripts/audit_commits.mjs --user ricardomestre7 --since 2008-04-10T00:00:00Z --anonymize-private --out-dir submissions/ricardomestre7
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const args = {
    user: '',
    since: '2008-04-10T00:00:00Z',
    until: new Date().toISOString(),
    anonymizePrivate: false,
    publicOnly: false,
    outDir: '',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--user' && argv[i + 1]) args.user = argv[++i];
    else if (a === '--since' && argv[i + 1]) args.since = argv[++i];
    else if (a === '--until' && argv[i + 1]) args.until = argv[++i];
    else if (a === '--out-dir' && argv[i + 1]) args.outDir = argv[++i];
    else if (a === '--anonymize-private') args.anonymizePrivate = true;
    else if (a === '--public-only') args.publicOnly = true;
  }
  return args;
}

async function resolveToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN.trim();
  const { stdout } = await execFileAsync('gh', ['auth', 'token']);
  return stdout.trim();
}

async function graphql(token, query, variables = {}, retries = 3) {
  const endpoint = process.env.GITHUB_GRAPHQL_URL || 'https://api.github.com/graphql';
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'Open-GitHub-Commits-Audit/1.0',
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30000),
    });
    if ((res.status === 403 || res.status === 429 || res.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      continue;
    }
    const json = await res.json();
    if (!res.ok || json.errors) {
      if (attempt < retries && !res.ok) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      throw new Error(`GraphQL error (${res.status}): ${JSON.stringify(json.errors || json).slice(0, 300)}`);
    }
    return json.data;
  }
}

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function computeMerkleRoot(hashes) {
  if (hashes.length === 0) return sha256('EMPTY');
  let level = [...hashes].sort();
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] || left;
      next.push(sha256(`${left}:${right}`));
    }
    level = next;
  }
  return level[0];
}

function detectAiCoAuthor(message) {
  const lines = String(message || '').split(/\r?\n/);
  const found = [];
  for (const line of lines) {
    const m = line.match(/^Co-authored-by:\s*(.+)$/i);
    if (!m) continue;
    const s = m[1].toLowerCase();
    if (s.includes('claude') || s.includes('anthropic')) found.push('Claude / Anthropic');
    else if (s.includes('cursor')) found.push('Cursor');
    else if (s.includes('copilot')) found.push('GitHub Copilot');
    else if (s.includes('gemini') || s.includes('antigravity')) found.push('Gemini / Antigravity');
    else if (s.includes('openai') || s.includes('codex') || s.includes('chatgpt')) found.push('OpenAI / Codex');
  }
  return [...new Set(found)];
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (idx < items.length) {
        const current = items[idx++];
        await worker(current);
      }
    }),
  );
}

async function fetchViewerLogin(token) {
  const data = await graphql(token, `query { viewer { login } }`);
  return data.viewer.login;
}

async function fetchOwnedRepos(token, login, publicOnly) {
  const repos = [];
  let cursor = null;
  let hasNextPage = true;
  const query = `
    query($login: String!, $cursor: String) {
      user(login: $login) {
        repositories(first: 25, ownerAffiliations: OWNER, after: $cursor, orderBy: { field: PUSHED_AT, direction: DESC }) {
          pageInfo { hasNextPage endCursor }
          nodes {
            nameWithOwner
            isPrivate
            isFork
            isArchived
            isEmpty
            createdAt
            pushedAt
            defaultBranchRef { name }
          }
        }
      }
    }
  `;
  while (hasNextPage) {
    const data = await graphql(token, query, { login, cursor });
    const conn = data.user.repositories;
    for (const r of conn.nodes) {
      if (publicOnly && r.isPrivate) continue;
      repos.push(r);
    }
    hasNextPage = conn.pageInfo.hasNextPage;
    cursor = conn.pageInfo.endCursor;
  }
  return repos;
}

async function fetchRepoCommitsAndPrs(token, repo, since, until) {
  const [owner, name] = repo.nameWithOwner.split('/');
  const commits = [];
  let cursor = null;
  let hasNextPage = true;
  const commitQuery = `
    query($owner: String!, $name: String!, $since: GitTimestamp!, $until: GitTimestamp!, $cursor: String) {
      repository(owner: $owner, name: $name) {
        defaultBranchRef {
          target {
            ... on Commit {
              history(first: 100, since: $since, until: $until, after: $cursor) {
                pageInfo { hasNextPage endCursor }
                nodes {
                  oid
                  committedDate
                  message
                  parents(first: 1) { totalCount }
                  author {
                    email
                    user { login }
                  }
                }
              }
            }
          }
        }
      }
    }
  `;

  while (hasNextPage) {
    const data = await graphql(token, commitQuery, { owner, name, since, until, cursor });
    const hist = data.repository?.defaultBranchRef?.target?.history;
    if (!hist) break;
    commits.push(...hist.nodes);
    hasNextPage = hist.pageInfo.hasNextPage;
    cursor = hist.pageInfo.endCursor;
  }

  let prsOpened = 0;
  let prsMerged = 0;
  let prCursor = null;
  let prHasNext = true;
  const prQuery = `
    query($owner: String!, $name: String!, $cursor: String) {
      repository(owner: $owner, name: $name) {
        pullRequests(first: 50, after: $cursor, orderBy: { field: CREATED_AT, direction: DESC }) {
          pageInfo { hasNextPage endCursor }
          nodes {
            createdAt
            merged
          }
        }
      }
    }
  `;
  while (prHasNext) {
    const data = await graphql(token, prQuery, { owner, name, cursor: prCursor });
    const prs = data.repository?.pullRequests;
    if (!prs || prs.nodes.length === 0) break;
    let reachedBeforeSince = false;
    for (const pr of prs.nodes) {
      if (pr.createdAt < since) {
        reachedBeforeSince = true;
        break;
      }
      if (pr.createdAt <= until) {
        prsOpened++;
        if (pr.merged) prsMerged++;
      }
    }
    if (reachedBeforeSince || !prs.pageInfo.hasNextPage) break;
    prCursor = prs.pageInfo.endCursor;
  }

  return { commits, prsOpened, prsMerged };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const token = await resolveToken();
  const targetUser = args.user || (await fetchViewerLogin(token));

  console.error(`[audit] Fetching repositories for ${targetUser} (since ${args.since})...`);
  const allRepos = await fetchOwnedRepos(token, targetUser, args.publicOnly);

  const originalRepos = allRepos.filter((r) => !r.isFork);
  const activeRepos = originalRepos.filter((r) => !r.isEmpty && r.defaultBranchRef?.name);

  const seenOids = new Map();
  const repoStats = [];
  let totalPrsOpened = 0;
  let totalPrsMerged = 0;
  let privateIndex = 0;

  const perRepoResults = new Map();
  await runPool(activeRepos, 6, async (repo) => {
    const result = await fetchRepoCommitsAndPrs(token, repo, args.since, args.until);
    perRepoResults.set(repo.nameWithOwner, result);
  });

  // Aggregate in deterministic order so concurrent fetches yield identical results
  const orderedRepos = [...activeRepos].sort((a, b) => a.nameWithOwner.localeCompare(b.nameWithOwner));
  for (const repo of orderedRepos) {
    const { commits, prsOpened, prsMerged } = perRepoResults.get(repo.nameWithOwner) || {
      commits: [],
      prsOpened: 0,
      prsMerged: 0,
    };
    totalPrsOpened += prsOpened;
    totalPrsMerged += prsMerged;

    let repoUnique = 0;
    let repoNonMerge = 0;
    for (const c of commits) {
      if (!seenOids.has(c.oid)) {
        seenOids.set(c.oid, c);
        repoUnique++;
        if ((c.parents?.totalCount || 0) <= 1) repoNonMerge++;
      }
    }

    if (repoUnique > 0) {
      const displayName =
        repo.isPrivate && args.anonymizePrivate
          ? `private-repo-${String(++privateIndex).padStart(3, '0')}`
          : repo.nameWithOwner;
      repoStats.push({
        repository: displayName,
        visibility: repo.isPrivate ? 'private' : 'public',
        unique_commits: repoUnique,
        non_merge_commits: repoNonMerge,
      });
    }
  }

  let merges = 0;
  let authoredByOwner = 0;
  let botsAndAutomation = 0;
  let otherAuthors = 0;
  let aiCoauthoredExplicit = 0;
  const aiBreakdown = {};
  const activeDays = new Set();
  const yearly = new Map();

  for (const c of seenOids.values()) {
    const isMerge = (c.parents?.totalCount || 0) > 1;
    const year = c.committedDate.slice(0, 4);
    const day = c.committedDate.slice(0, 10);
    if (!yearly.has(year)) {
      yearly.set(year, { year, unique_including_merges: 0, unique_excluding_merges: 0, authored_by_owner: 0 });
    }
    const yObj = yearly.get(year);
    yObj.unique_including_merges++;

    if (isMerge) {
      merges++;
    } else {
      yObj.unique_excluding_merges++;
      activeDays.add(day);
    }

    const login = c.author?.user?.login || '';
    if (login.toLowerCase() === targetUser.toLowerCase()) {
      authoredByOwner++;
      yObj.authored_by_owner++;
    } else if (login.endsWith('[bot]') || login.toLowerCase().includes('bot')) {
      botsAndAutomation++;
    } else {
      otherAuthors++;
    }

    const aiTags = detectAiCoAuthor(c.message);
    if (aiTags.length > 0) {
      aiCoauthoredExplicit++;
      for (const tag of aiTags) {
        aiBreakdown[tag] = (aiBreakdown[tag] || 0) + 1;
      }
    }
  }

  repoStats.sort((a, b) => b.unique_commits - a.unique_commits);
  const publicCount = originalRepos.filter((r) => !r.isPrivate).length;
  const privateCount = originalRepos.filter((r) => r.isPrivate).length;

  const manifest = {
    schema_version: '1.0.0',
    username: targetUser,
    tier: privateCount === 0 || args.publicOnly ? 'VERIFIED_PUBLIC' : 'ATTESTED_HYBRID',
    generated_at: new Date().toISOString(),
    timezone: 'UTC',
    period: {
      since: args.since,
      until: args.until,
      reference_note: 'Since GitHub public launch (2008-04-10) with annual UTC breakdown',
    },
    repositories: {
      total_accessible: allRepos.length,
      public_count: publicCount,
      private_count: args.publicOnly ? 0 : privateCount,
      original_non_fork: originalRepos.length,
      forks_excluded: allRepos.filter((r) => r.isFork).length,
      empty_excluded: originalRepos.filter((r) => r.isEmpty).length,
    },
    commits: {
      total_unique_including_merges: seenOids.size,
      total_unique_excluding_merges: seenOids.size - merges,
      merges,
      authored_by_owner: authoredByOwner,
      bots_and_automation: botsAndAutomation,
      other_authors: otherAuthors,
      ai_coauthored_explicit: aiCoauthoredExplicit,
      ai_coauthored_breakdown: aiBreakdown,
      active_utc_days: activeDays.size,
    },
    pull_requests: {
      opened_in_period: totalPrsOpened,
      merged_in_period: totalPrsMerged,
    },
    yearly_breakdown: Array.from(yearly.values()).sort((a, b) => a.year.localeCompare(b.year)),
    top_repositories: repoStats.slice(0, 15),
    integrity: {
      commit_sha_merkle_root: computeMerkleRoot(Array.from(seenOids.keys())),
      anonymized_private_repos: args.anonymizePrivate,
    },
  };

  if (args.outDir) {
    fs.mkdirSync(args.outDir, { recursive: true });
    const manifestPath = path.join(args.outDir, 'manifest.json');
    const csvPath = path.join(args.outDir, 'summary.csv');
    const shaPath = path.join(args.outDir, 'SHA256SUMS.txt');

    const manifestJson = JSON.stringify(manifest, null, 2) + '\n';
    fs.writeFileSync(manifestPath, manifestJson, 'utf8');

    const csvLines = [
      'year,unique_including_merges,unique_excluding_merges,authored_by_owner',
      ...manifest.yearly_breakdown.map(
        (y) => `${y.year},${y.unique_including_merges},${y.unique_excluding_merges},${y.authored_by_owner}`,
      ),
    ];
    const csvText = csvLines.join('\n') + '\n';
    fs.writeFileSync(csvPath, csvText, 'utf8');

    const sums = `${sha256(manifestJson)}  manifest.json\n${sha256(csvText)}  summary.csv\n`;
    fs.writeFileSync(shaPath, sums, 'utf8');
    console.error(`[audit] Written ${manifestPath}, ${csvPath}, and ${shaPath}`);
  } else {
    process.stdout.write(JSON.stringify(manifest, null, 2) + '\n');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
