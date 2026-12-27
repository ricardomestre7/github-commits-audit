#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

const submissionsDir = path.resolve('submissions');
if (!fs.existsSync(submissionsDir)) {
  console.error('Missing submissions/ directory');
  process.exit(1);
}

const entries = fs.readdirSync(submissionsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'TEMPLATE');
let errors = 0;

for (const entry of entries) {
  const dir = path.join(submissionsDir, entry.name);
  const manifestPath = path.join(dir, 'manifest.json');
  const shaPath = path.join(dir, 'SHA256SUMS.txt');

  if (!fs.existsSync(manifestPath)) {
    console.error(`[FAIL] ${entry.name}: missing manifest.json`);
    errors++;
    continue;
  }

  const raw = fs.readFileSync(manifestPath, 'utf8');
  const data = JSON.parse(raw);

  const requiredTop = ['schema_version', 'username', 'tier', 'generated_at', 'period', 'repositories', 'commits', 'pull_requests', 'yearly_breakdown', 'integrity'];
  for (const key of requiredTop) {
    if (!(key in data)) {
      console.error(`[FAIL] ${entry.name}: missing field ${key}`);
      errors++;
    }
  }

  if (data.commits.total_unique_excluding_merges + data.commits.merges !== data.commits.total_unique_including_merges) {
    console.error(`[FAIL] ${entry.name}: merge math mismatch`);
    errors++;
  }

  if (fs.existsSync(shaPath)) {
    const sums = fs.readFileSync(shaPath, 'utf8').trim().split(/\r?\n/);
    for (const line of sums) {
      const [expectedHash, fileName] = line.trim().split(/\s+/);
      const target = path.join(dir, fileName);
      if (!fs.existsSync(target)) {
        console.error(`[FAIL] ${entry.name}: missing hashed file ${fileName}`);
        errors++;
      } else {
        const actualHash = sha256(fs.readFileSync(target, 'utf8'));
        if (actualHash !== expectedHash) {
          console.error(`[FAIL] ${entry.name}: SHA-256 mismatch for ${fileName}`);
          errors++;
        }
      }
    }
  }
  console.log(`[OK] ${entry.name} (${data.tier}) — unique=${data.commits.total_unique_including_merges}, non_merge=${data.commits.total_unique_excluding_merges}`);
}

if (errors > 0) process.exit(1);
