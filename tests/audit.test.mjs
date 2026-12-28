import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveSubmissionTarget } from '../scripts/resolve_submission.mjs';
import { validateSubmissions } from '../scripts/validate_manifest.mjs';

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, '..');

function startSyntheticGraphqlServer({ randomDelay = false } = {}) {
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const { query, variables } = JSON.parse(Buffer.concat(chunks).toString('utf8'));

    if (randomDelay) {
      await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 25)));
    }

    if (query.includes('user(login:') && query.includes('repositories(')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          data: {
            user: {
              repositories: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [
                  {
                    nameWithOwner: 'synthetic-dev/alpha',
                    isPrivate: false,
                    isFork: false,
                    isArchived: false,
                    isEmpty: false,
                    createdAt: '2026-01-10T10:00:00Z',
                    pushedAt: '2026-12-20T10:00:00Z',
                    defaultBranchRef: { name: 'main' },
                  },
                  {
                    nameWithOwner: 'synthetic-dev/beta',
                    isPrivate: false,
                    isFork: false,
                    isArchived: false,
                    isEmpty: false,
                    createdAt: '2026-02-10T10:00:00Z',
                    pushedAt: '2026-12-21T10:00:00Z',
                    defaultBranchRef: { name: 'main' },
                  },
                  {
                    nameWithOwner: 'synthetic-dev/ignored-fork',
                    isPrivate: false,
                    isFork: true,
                    isArchived: false,
                    isEmpty: false,
                    createdAt: '2026-03-01T10:00:00Z',
                    pushedAt: '2026-12-01T10:00:00Z',
                    defaultBranchRef: { name: 'main' },
                  },
                ],
              },
            },
          },
        }),
      );
      return;
    }

    if (query.includes('defaultBranchRef') && query.includes('history(')) {
      const repo = variables.name;
      const alphaCommits = [
        {
          oid: 'sha_shared_001',
          committedDate: '2026-05-01T12:00:00Z',
          message: 'feat: shared base\n\nCo-authored-by: Claude <noreply@anthropic.com>',
          parents: { totalCount: 1 },
          author: { email: 'dev@example.com', user: { login: 'synthetic-dev' } },
        },
        {
          oid: 'sha_merge_002',
          committedDate: '2026-05-02T12:00:00Z',
          message: 'Merge pull request #1',
          parents: { totalCount: 2 },
          author: { email: 'dev@example.com', user: { login: 'synthetic-dev' } },
        },
        {
          oid: 'sha_bot_003',
          committedDate: '2026-05-03T12:00:00Z',
          message: 'chore: automated build',
          parents: { totalCount: 1 },
          author: { email: 'bot@example.com', user: { login: 'github-actions[bot]' } },
        },
      ];
      const betaCommits = [
        // Duplicate SHA across repos -> must be deduplicated!
        {
          oid: 'sha_shared_001',
          committedDate: '2026-05-01T12:00:00Z',
          message: 'feat: shared base\n\nCo-authored-by: Claude <noreply@anthropic.com>',
          parents: { totalCount: 1 },
          author: { email: 'dev@example.com', user: { login: 'synthetic-dev' } },
        },
        {
          oid: 'sha_cursor_004',
          committedDate: '2026-06-01T09:00:00Z',
          message: 'fix: ui\n\nCo-authored-by: Cursor <cursoragent@cursor.com>',
          parents: { totalCount: 1 },
          author: { email: 'collab@example.com', user: { login: 'collaborator' } },
        },
      ];

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          data: {
            repository: {
              defaultBranchRef: {
                target: {
                  history: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: repo === 'alpha' ? alphaCommits : betaCommits,
                  },
                },
              },
            },
          },
        }),
      );
      return;
    }

    if (query.includes('pullRequests(')) {
      const repo = variables.name;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          data: {
            repository: {
              pullRequests: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: repo === 'alpha' ? [{ createdAt: '2026-05-02T10:00:00Z', merged: true }] : [],
              },
            },
          },
        }),
      );
      return;
    }

    res.writeHead(400);
    res.end(JSON.stringify({ errors: [{ message: 'Unhandled mock query' }] }));
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/graphql` });
    });
  });
}

test('1. Existing Submission #001 (ricardomestre7) passes validation untouched', () => {
  const res = validateSubmissions(path.join(ROOT, 'submissions'));
  assert.equal(res.errors, 0);
  assert.equal(res.validated[0].id, '001-ricardomestre7');
});

test('2. Full synthetic Issue -> audit -> manifest -> SVG/JSON certificate -> registry flow', async () => {
  const { server, url } = await startSyntheticGraphqlServer();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghca-e2e-'));

  try {
    // Copy scripts to isolated temp workspace
    fs.mkdirSync(path.join(tmpDir, 'submissions', '001-ricardomestre7'), { recursive: true });
    fs.copyFileSync(
      path.join(ROOT, 'submissions', '001-ricardomestre7', 'manifest.json'),
      path.join(tmpDir, 'submissions', '001-ricardomestre7', 'manifest.json'),
    );
    fs.copyFileSync(
      path.join(ROOT, 'submissions', '001-ricardomestre7', 'summary.csv'),
      path.join(tmpDir, 'submissions', '001-ricardomestre7', 'summary.csv'),
    );
    fs.copyFileSync(
      path.join(ROOT, 'submissions', '001-ricardomestre7', 'SHA256SUMS.txt'),
      path.join(tmpDir, 'submissions', '001-ricardomestre7', 'SHA256SUMS.txt'),
    );

    const slot = resolveSubmissionTarget({
      issueBody: '### GitHub Username\n\n@synthetic-dev\n',
      issueAuthor: 'synthetic-dev',
      submissionsDir: path.join(tmpDir, 'submissions'),
    });
    assert.equal(slot.submissionId, '002-synthetic-dev');
    assert.equal(slot.isUpdate, false);

    const outDir = path.join(tmpDir, slot.outDir);
    await execFileAsync(
      'node',
      [
        path.join(ROOT, 'scripts', 'audit_commits.mjs'),
        '--user',
        slot.targetUser,
        '--since',
        '2008-04-10T00:00:00Z',
        '--until',
        '2026-12-28T00:00:00Z',
        '--public-only',
        '--out-dir',
        outDir,
      ],
      {
        cwd: tmpDir,
        env: { ...process.env, GITHUB_TOKEN: 'mock_token', GITHUB_GRAPHQL_URL: url },
      },
    );

    const manifest = JSON.parse(fs.readFileSync(path.join(outDir, 'manifest.json'), 'utf8'));
    assert.equal(manifest.tier, 'VERIFIED_PUBLIC');
    assert.equal(manifest.repositories.forks_excluded, 1);
    assert.equal(manifest.commits.total_unique_including_merges, 4);
    assert.equal(manifest.commits.total_unique_excluding_merges, 3);
    assert.equal(manifest.commits.merges, 1);
    assert.equal(manifest.commits.authored_by_owner, 2);
    assert.equal(manifest.commits.bots_and_automation, 1);
    assert.equal(manifest.commits.other_authors, 1);
    assert.equal(manifest.commits.ai_coauthored_explicit, 2);
    assert.equal(manifest.pull_requests.merged_in_period, 1);

    // Generate certificate & registry in tmpDir
    await execFileAsync('node', [path.join(ROOT, 'scripts', 'generate_certificate.mjs')], { cwd: tmpDir });
    await execFileAsync('node', [path.join(ROOT, 'scripts', 'build_registry.mjs')], { cwd: tmpDir });

    const svg = fs.readFileSync(path.join(outDir, 'certificate.svg'), 'utf8');
    const certJson = JSON.parse(fs.readFileSync(path.join(outDir, 'certificate.json'), 'utf8'));
    assert.match(svg, /GHCA-002-SYNTHETIC-DEV/);
    assert.match(svg, /@synthetic-dev/);
    assert.equal(certJson.metrics.non_merge_commits, 3);

    const val = validateSubmissions(path.join(tmpDir, 'submissions'));
    assert.equal(val.errors, 0);
    assert.equal(val.validated.length, 2);

    // Re-execution for same user must reuse 002-synthetic-dev, never create 003-synthetic-dev
    const replaySlot = resolveSubmissionTarget({
      issueBody: '### GitHub Username\n\nsynthetic-dev\n',
      issueAuthor: 'other-requester',
      submissionsDir: path.join(tmpDir, 'submissions'),
    });
    assert.equal(replaySlot.submissionId, '002-synthetic-dev');
    assert.equal(replaySlot.isUpdate, true);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('3. Concurrent audit runs produce identical Merkle root and counts', async () => {
  const { server, url } = await startSyntheticGraphqlServer({ randomDelay: true });
  try {
    const runOnce = () =>
      execFileAsync(
        'node',
        [
          path.join(ROOT, 'scripts', 'audit_commits.mjs'),
          '--user',
          'synthetic-dev',
          '--since',
          '2008-04-10T00:00:00Z',
          '--until',
          '2026-12-28T00:00:00Z',
          '--public-only',
        ],
        { env: { ...process.env, GITHUB_TOKEN: 'mock_token', GITHUB_GRAPHQL_URL: url } },
      );

    const [a, b] = await Promise.all([runOnce(), runOnce()]);
    const ma = JSON.parse(a.stdout);
    const mb = JSON.parse(b.stdout);
    assert.equal(ma.integrity.commit_sha_merkle_root, mb.integrity.commit_sha_merkle_root);
    assert.deepEqual(ma.commits, mb.commits);
    assert.deepEqual(ma.top_repositories, mb.top_repositories);
  } finally {
    server.close();
  }
});

test('4. validateSubmissions rejects duplicate username across different folders', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghca-dup-'));
  try {
    for (const dirName of ['001-ricardomestre7', '002-ricardomestre7']) {
      const d = path.join(tmpDir, dirName);
      fs.mkdirSync(d, { recursive: true });
      fs.copyFileSync(path.join(ROOT, 'submissions', '001-ricardomestre7', 'manifest.json'), path.join(d, 'manifest.json'));
      fs.copyFileSync(path.join(ROOT, 'submissions', '001-ricardomestre7', 'summary.csv'), path.join(d, 'summary.csv'));
      fs.copyFileSync(path.join(ROOT, 'submissions', '001-ricardomestre7', 'SHA256SUMS.txt'), path.join(d, 'SHA256SUMS.txt'));
    }
    const res = validateSubmissions(tmpDir);
    assert.ok(res.errors >= 1, 'Expected duplicate username error');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
