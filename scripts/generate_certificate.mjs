#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const submissionsDir = path.resolve('submissions');
const entries = fs
  .readdirSync(submissionsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'TEMPLATE')
  .sort((a, b) => a.name.localeCompare(b.name));

for (const entry of entries) {
  const dir = path.join(submissionsDir, entry.name);
  const manifestPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) continue;

  const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const num = entry.name.split('-')[0] || '001';
  const certId = `GHCA-${num}-${data.username.toUpperCase()}`;
  const fingerprint = sha256(
    `${certId}|${data.username}|${data.tier}|${data.commits.total_unique_excluding_merges}|${data.integrity.commit_sha_merkle_root}`,
  );

  const tierColor = data.tier === 'VERIFIED_PUBLIC' ? '#3fb950' : '#bc8cff';
  const nonMerge = Number(data.commits.total_unique_excluding_merges).toLocaleString('en-US');
  const uniqueTotal = Number(data.commits.total_unique_including_merges).toLocaleString('en-US');
  const authored = Number(data.commits.authored_by_owner).toLocaleString('en-US');
  const prsMerged = Number(data.pull_requests.merged_in_period).toLocaleString('en-US');
  const activeDays = Number(data.commits.active_utc_days).toLocaleString('en-US');
  const merkleShort = (data.integrity.commit_sha_merkle_root || '').slice(0, 24);
  const untilDate = (data.period?.until || data.generated_at || '').slice(0, 10);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="560" viewBox="0 0 960 560" role="img" aria-label="Certificate ${escapeXml(certId)}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0d1117"/>
      <stop offset="100%" stop-color="#161b22"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#58a6ff"/>
      <stop offset="100%" stop-color="${tierColor}"/>
    </linearGradient>
  </defs>

  <rect width="960" height="560" rx="18" fill="url(#bgGrad)"/>
  <rect x="18" y="18" width="924" height="524" rx="14" fill="none" stroke="url(#accentGrad)" stroke-width="2"/>
  <rect x="30" y="30" width="900" height="500" rx="10" fill="none" stroke="#30363d" stroke-width="1"/>

  <text x="60" y="82" fill="#8b949e" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="600" letter-spacing="2">OPEN GITHUB COMMITS AUDIT REGISTRY · SINCE 2008-04-10</text>
  <text x="60" y="128" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="32" font-weight="700">Certificate of Verified Audit</text>

  <rect x="690" y="64" width="210" height="34" rx="17" fill="#0d1117" stroke="${tierColor}" stroke-width="1.5"/>
  <text x="795" y="86" text-anchor="middle" fill="${tierColor}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700">${escapeXml(data.tier)}</text>

  <text x="60" y="176" fill="#8b949e" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="15">Issued to GitHub Developer</text>
  <text x="60" y="216" fill="#58a6ff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="34" font-weight="700">@${escapeXml(data.username)}</text>
  <text x="60" y="248" fill="#8b949e" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14">Submission #${escapeXml(num)} · Audit Window: 2008-04-10 to ${escapeXml(untilDate)} (UTC)</text>

  <line x1="60" y1="274" x2="900" y2="274" stroke="#30363d" stroke-width="1"/>

  <rect x="60" y="298" width="195" height="96" rx="10" fill="#0d1117" stroke="#30363d"/>
  <text x="78" y="328" fill="#8b949e" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="600">NON-MERGE COMMITS</text>
  <text x="78" y="368" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="28" font-weight="700">${escapeXml(nonMerge)}</text>

  <rect x="275" y="298" width="195" height="96" rx="10" fill="#0d1117" stroke="#30363d"/>
  <text x="293" y="328" fill="#8b949e" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="600">TOTAL UNIQUE (W/ MERGES)</text>
  <text x="293" y="368" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="28" font-weight="700">${escapeXml(uniqueTotal)}</text>

  <rect x="490" y="298" width="195" height="96" rx="10" fill="#0d1117" stroke="#30363d"/>
  <text x="508" y="328" fill="#8b949e" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="600">AUTHORED BY OWNER</text>
  <text x="508" y="368" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="28" font-weight="700">${escapeXml(authored)}</text>

  <rect x="705" y="298" width="195" height="96" rx="10" fill="#0d1117" stroke="#30363d"/>
  <text x="723" y="328" fill="#8b949e" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="600">PRS MERGED / DAYS</text>
  <text x="723" y="368" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="26" font-weight="700">${escapeXml(prsMerged)} / ${escapeXml(activeDays)}d</text>

  <text x="60" y="438" fill="#8b949e" font-family="Consolas, monospace" font-size="12">Certificate ID : ${escapeXml(certId)}</text>
  <text x="60" y="460" fill="#8b949e" font-family="Consolas, monospace" font-size="12">Merkle Root    : ${escapeXml(merkleShort)}…</text>
  <text x="60" y="482" fill="#8b949e" font-family="Consolas, monospace" font-size="12">SHA-256 Proof  : ${escapeXml(fingerprint.slice(0, 32))}…</text>

  <text x="900" y="482" text-anchor="end" fill="#58a6ff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="600">github.com/ricardomestre7/github-commits-audit</text>
</svg>
`;

  const certJson = {
    certificate_id: certId,
    submission_id: entry.name,
    username: data.username,
    tier: data.tier,
    issued_at: new Date().toISOString(),
    period: data.period,
    metrics: {
      non_merge_commits: data.commits.total_unique_excluding_merges,
      total_unique_including_merges: data.commits.total_unique_including_merges,
      authored_by_owner: data.commits.authored_by_owner,
      ai_coauthored_explicit: data.commits.ai_coauthored_explicit,
      prs_merged: data.pull_requests.merged_in_period,
      active_utc_days: data.commits.active_utc_days,
    },
    merkle_root: data.integrity.commit_sha_merkle_root,
    sha256_fingerprint: fingerprint,
  };

  fs.writeFileSync(path.join(dir, 'certificate.svg'), svg, 'utf8');
  fs.writeFileSync(path.join(dir, 'certificate.json'), JSON.stringify(certJson, null, 2) + '\n', 'utf8');
  console.log(`[CERT] Generated ${entry.name}/certificate.svg (${certId})`);
}
