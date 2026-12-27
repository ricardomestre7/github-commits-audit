#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const submissionsDir = path.resolve('submissions');
const outPath = path.resolve('docs/registry.json');

const entries = fs
  .readdirSync(submissionsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'TEMPLATE')
  .sort((a, b) => a.name.localeCompare(b.name));

const items = [];
for (const entry of entries) {
  const manifestPath = path.join(submissionsDir, entry.name, 'manifest.json');
  if (!fs.existsSync(manifestPath)) continue;
  const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  items.push({
    id: entry.name,
    username: data.username,
    tier: data.tier,
    generated_at: data.generated_at,
    since: data.period?.since,
    until: data.period?.until,
    repositories: data.repositories,
    commits: data.commits,
    pull_requests: data.pull_requests,
    yearly_breakdown: data.yearly_breakdown,
    integrity: data.integrity,
  });
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(
  outPath,
  JSON.stringify(
    {
      schema_version: '1.0.0',
      reference_epoch: '2008-04-10T00:00:00Z',
      updated_at: new Date().toISOString(),
      submissions: items,
    },
    null,
    2,
  ) + '\n',
  'utf8',
);

console.log(`Built docs/registry.json with ${items.length} submission(s).`);
