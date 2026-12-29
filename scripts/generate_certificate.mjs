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

function formatBreakdown(breakdown) {
  const entries = Object.entries(breakdown || {}).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return 'No explicit Co-authored-by trailers';
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k.split(' ')[0]}: ${Number(v).toLocaleString('en-US')}`)
    .join(' · ');
}

const submissionsDir = path.resolve('submissions');
const entries = fs
  .readdirSync(submissionsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'TEMPLATE')
  .sort((a, b) => a.name.localeCompare(b.name));

const forceRegen = process.argv.includes('--force');

for (const entry of entries) {
  const dir = path.join(submissionsDir, entry.name);
  const manifestPath = path.join(dir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) continue;

  const certSvgPath = path.join(dir, 'certificate.svg');
  const certJsonPath = path.join(dir, 'certificate.json');
  if (!forceRegen && fs.existsSync(certSvgPath) && fs.existsSync(certJsonPath)) {
    console.log(`[CERT] Preserved existing ${entry.name}/certificate.svg`);
    continue;
  }

  const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const num = entry.name.split('-')[0] || '001';
  const certId = `GHCA-${num}-${data.username.toUpperCase()}`;
  const fingerprint = sha256(
    `${certId}|${data.username}|${data.tier}|${data.commits.total_unique_excluding_merges}|${data.integrity.commit_sha_merkle_root}`,
  );

  const isPublic = data.tier === 'VERIFIED_PUBLIC';
  const tierColor = isPublic ? '#3fb950' : '#34d399';
  const tierBg = isPublic ? 'rgba(63,185,80,0.12)' : 'rgba(52,211,153,0.12)';
  const nonMerge = Number(data.commits.total_unique_excluding_merges).toLocaleString('en-US');
  const uniqueTotal = Number(data.commits.total_unique_including_merges).toLocaleString('en-US');
  const authored = Number(data.commits.authored_by_owner).toLocaleString('en-US');
  const aiTotal = Number(data.commits.ai_coauthored_explicit || 0).toLocaleString('en-US');
  const aiSub = formatBreakdown(data.commits.ai_coauthored_breakdown);

  const reposTotal = Number(data.repositories.original_non_fork || data.repositories.total_accessible).toLocaleString('en-US');
  const forksExcluded = Number(data.repositories.forks_excluded || 0).toLocaleString('en-US');
  const emptyExcluded = Number(data.repositories.empty_excluded || 0).toLocaleString('en-US');

  const yearly = Array.isArray(data.yearly_breakdown) ? data.yearly_breakdown : [];
  const latestYear = yearly.length > 0 ? yearly[yearly.length - 1] : { year: '2026', unique_including_merges: 0, unique_excluding_merges: 0, authored_by_owner: 0 };
  const ytdTotal = Number(latestYear.unique_including_merges || 0).toLocaleString('en-US');
  const ytdNonMerge = Number(latestYear.unique_excluding_merges || 0).toLocaleString('en-US');
  const ytdAuthored = Number(latestYear.authored_by_owner || 0).toLocaleString('en-US');

  const prsMerged = Number(data.pull_requests.merged_in_period).toLocaleString('en-US');
  const prsOpened = Number(data.pull_requests.opened_in_period).toLocaleString('en-US');
  const activeDays = Number(data.commits.active_utc_days).toLocaleString('en-US');

  const merkleFull = data.integrity.commit_sha_merkle_root || '';
  const sinceDate = (data.period?.since || '2008-04-10').slice(0, 10);
  const untilDate = (data.period?.until || data.generated_at || '').slice(0, 10);
  const endYear = untilDate.slice(0, 4) || '2026';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="Certificate ${escapeXml(certId)}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1322"/>
      <stop offset="55%" stop-color="#111d33"/>
      <stop offset="100%" stop-color="#0b1322"/>
    </linearGradient>
    <linearGradient id="cyanCard" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#12304a"/>
      <stop offset="100%" stop-color="#0f2338"/>
    </linearGradient>
    <linearGradient id="greenCard" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#113832"/>
      <stop offset="100%" stop-color="#0e2625"/>
    </linearGradient>
    <linearGradient id="amberCard" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3a2915"/>
      <stop offset="100%" stop-color="#261c12"/>
    </linearGradient>
    <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#1e2d47" stroke-width="0.6" opacity="0.4"/>
    </pattern>
  </defs>

  <rect width="1200" height="675" fill="url(#bgGrad)"/>
  <rect width="1200" height="675" fill="url(#grid)"/>

  <!-- Outer technical frame -->
  <rect x="24" y="24" width="1152" height="602" rx="14" fill="none" stroke="#2c4163" stroke-width="1.5"/>
  <path d="M24 54 L24 24 L54 24 M1146 24 L1176 24 L1176 54 M24 596 L24 626 L54 626 M1146 626 L1176 626 L1176 596" fill="none" stroke="#58a6ff" stroke-width="2"/>

  <!-- Top-left Git branch medallion -->
  <circle cx="88" cy="80" r="28" fill="#182740" stroke="#6b85ab" stroke-width="2"/>
  <circle cx="88" cy="80" r="22" fill="none" stroke="#395278" stroke-width="1"/>
  <circle cx="81" cy="70" r="3.8" fill="#e6edf3"/>
  <circle cx="81" cy="91" r="3.8" fill="#e6edf3"/>
  <circle cx="96" cy="76" r="3.8" fill="#38bdf8"/>
  <path d="M81 74 L81 87 M81 83 C88 83 96 81 96 80" fill="none" stroke="#e6edf3" stroke-width="2.2" stroke-linecap="round"/>

  <!-- Header -->
  <text x="132" y="76" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="27" font-weight="800" letter-spacing="0.5">OPEN GITHUB COMMITS AUDIT REGISTRY</text>
  <text x="132" y="102" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="600" letter-spacing="1.2">OFFICIAL VERIFICATION CERTIFICATE · RECORD #${escapeXml(num)}</text>

  <!-- Tier pill -->
  <rect x="862" y="54" width="280" height="34" rx="17" fill="${tierBg}" stroke="${tierColor}" stroke-width="1.5"/>
  <text x="1002" y="76" text-anchor="middle" fill="${tierColor}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="0.6">${escapeXml(data.tier)} · AUDIT VERIFIED</text>

  <!-- Issuer / Period / Rules metadata -->
  <text x="60" y="148" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="600">ISSUED TO: <tspan fill="#ffffff" font-size="16">@${escapeXml(data.username)}</tspan></text>
  <text x="60" y="172" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="600">CERTIFICATE ID: <tspan fill="#e6edf3">${escapeXml(certId)}</tspan></text>
  <text x="60" y="195" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="600">AUDITED PERIOD: <tspan fill="#e6edf3">${escapeXml(sinceDate)} TO ${escapeXml(untilDate)} (UTC)</tspan></text>
  <text x="60" y="218" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="600">RULES ENFORCED: <tspan fill="#e6edf3">0 FORKS · DEDUPLICATED SHA · DEFAULT BRANCH ONLY</tspan></text>

  <!-- Row 1 Cards -->
  <rect x="60" y="242" width="345" height="114" rx="10" fill="url(#cyanCard)" stroke="#38bdf8" stroke-width="1.8"/>
  <text x="82" y="286" fill="#38bdf8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="36" font-weight="800">${escapeXml(nonMerge)}</text>
  <text x="82" y="314" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="700">UNIQUE COMMITS (NO MERGES)</text>
  <text x="82" y="336" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13">Total with merges: ${escapeXml(uniqueTotal)}</text>

  <rect x="427" y="242" width="345" height="114" rx="10" fill="url(#greenCard)" stroke="#34d399" stroke-width="1.5"/>
  <text x="449" y="286" fill="#34d399" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="36" font-weight="800">${escapeXml(authored)}</text>
  <text x="449" y="314" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="700">AUTHORED COMMITS</text>
  <text x="449" y="336" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13">By @${escapeXml(data.username)}</text>

  <rect x="794" y="242" width="346" height="114" rx="10" fill="url(#amberCard)" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="816" y="286" fill="#fbbf24" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="36" font-weight="800">${escapeXml(aiTotal)}</text>
  <text x="816" y="314" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="700">AI CO-AUTHORED COMMITS</text>
  <text x="816" y="336" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5">${escapeXml(aiSub)}</text>

  <!-- Row 2 Cards -->
  <rect x="60" y="372" width="345" height="110" rx="10" fill="#172438" stroke="#2c4163" stroke-width="1.2"/>
  <text x="82" y="416" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="34" font-weight="800">${escapeXml(reposTotal)}</text>
  <text x="82" y="442" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="700">OWNED REPOSITORIES</text>
  <text x="82" y="463" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5">${escapeXml(forksExcluded)} Forks · ${escapeXml(emptyExcluded)} Empty Excluded</text>

  <rect x="427" y="372" width="345" height="110" rx="10" fill="#172438" stroke="#2c4163" stroke-width="1.2"/>
  <text x="449" y="416" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="34" font-weight="800">${escapeXml(ytdTotal)}</text>
  <text x="449" y="442" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="700">${escapeXml(latestYear.year)} YTD COMMITS</text>
  <text x="449" y="463" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5">${escapeXml(ytdNonMerge)} Non-Merge · ${escapeXml(ytdAuthored)} Authored</text>

  <rect x="794" y="372" width="346" height="110" rx="10" fill="#172438" stroke="#2c4163" stroke-width="1.2"/>
  <text x="816" y="416" fill="#ffffff" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="34" font-weight="800">${escapeXml(prsMerged)}</text>
  <text x="816" y="442" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13.5" font-weight="700">INTEGRATED PRs</text>
  <text x="816" y="463" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5">${escapeXml(prsOpened)} Opened · ${escapeXml(activeDays)} Active Days</text>

  <!-- Merkle Root Proof Box -->
  <rect x="60" y="502" width="1080" height="96" rx="10" fill="#131e30" stroke="#2c4163" stroke-width="1.2"/>
  <text x="82" y="528" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12.5" font-weight="600">MERKLE ROOT SHA-256:</text>
  <text x="82" y="556" fill="#ffffff" font-family="Consolas, ui-monospace, monospace" font-size="19" font-weight="700">${escapeXml(merkleFull)}</text>
  <text x="82" y="582" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="600">STANDARD: MIT OPEN SOURCE · VERIFIED CRYPTOGRAPHIC PROOF (${escapeXml(fingerprint.slice(0, 16))})</text>

  <!-- Right Seal -->
  <rect x="970" y="522" width="148" height="56" rx="8" fill="#182740" stroke="#3c547a" stroke-width="1"/>
  <text x="1044" y="546" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="12" font-weight="700">GHCA AUDITED</text>
  <text x="1044" y="565" text-anchor="middle" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="11.5" font-weight="600">${escapeXml(sinceDate.slice(0, 4))}–${escapeXml(endYear)}</text>

  <!-- Footer -->
  <text x="26" y="655" fill="#9fb0c8" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="13" font-weight="600">AUDIT STANDARD v1.0.0</text>
  <text x="1174" y="655" text-anchor="end" fill="#e6edf3" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="14" font-weight="700">github.com/ricardomestre7/github-commits-audit</text>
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
    merkle_root: merkleFull,
    sha256_fingerprint: fingerprint,
  };

  fs.writeFileSync(certSvgPath, svg, 'utf8');
  fs.writeFileSync(certJsonPath, JSON.stringify(certJson, null, 2) + '\n', 'utf8');
  console.log(`[CERT] Generated ${entry.name}/certificate.svg (${certId})`);
}
