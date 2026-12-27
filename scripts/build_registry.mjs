#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const submissionsDir = path.resolve('submissions');
const outPath = path.resolve('docs/registry.json');
const certDir = path.resolve('docs/certificates');

fs.mkdirSync(certDir, { recursive: true });

const entries = fs
  .readdirSync(submissionsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'TEMPLATE')
  .sort((a, b) => a.name.localeCompare(b.name));

const items = [];
for (const entry of entries) {
  const dir = path.join(submissionsDir, entry.name);
  const manifestPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) continue;
  const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const certSvg = path.join(dir, 'certificate.svg');
  let certificateUrl = null;
  if (fs.existsSync(certSvg)) {
    const destName = `${entry.name}.svg`;
    fs.copyFileSync(certSvg, path.join(certDir, destName));
    certificateUrl = `./certificates/${destName}`;
  }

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
    certificate_url: certificateUrl,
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
