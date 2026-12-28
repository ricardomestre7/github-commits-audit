#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function validateSubmissions(submissionsDir = path.resolve('submissions')) {
  if (!fs.existsSync(submissionsDir)) {
    throw new Error('Missing submissions/ directory');
  }

  const entries = fs
    .readdirSync(submissionsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'TEMPLATE')
    .sort((a, b) => a.name.localeCompare(b.name));

  let errors = 0;
  const seenUsers = new Map();
  const seenNumbers = new Map();
  const validated = [];

  for (const entry of entries) {
    const numMatch = entry.name.match(/^(\d{3})-/);
    if (numMatch) {
      const num = numMatch[1];
      if (seenNumbers.has(num)) {
        console.error(`[FAIL] ${entry.name}: duplicate submission number #${num} (already in ${seenNumbers.get(num)})`);
        errors++;
      } else {
        seenNumbers.set(num, entry.name);
      }
    }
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

    const normUser = String(data.username || '').toLowerCase();
    if (seenUsers.has(normUser)) {
      console.error(`[FAIL] ${entry.name}: duplicate username ${data.username} (already in ${seenUsers.get(normUser)})`);
      errors++;
    } else {
      seenUsers.set(normUser, entry.name);
    }

    if (data.commits.total_unique_excluding_merges + data.commits.merges !== data.commits.total_unique_including_merges) {
      console.error(`[FAIL] ${entry.name}: merge math mismatch`);
      errors++;
    }

    const authorSum = data.commits.authored_by_owner + data.commits.bots_and_automation + data.commits.other_authors;
    if (authorSum !== data.commits.total_unique_including_merges) {
      console.error(`[FAIL] ${entry.name}: authorship sum mismatch (${authorSum} !== ${data.commits.total_unique_including_merges})`);
      errors++;
    }

    if (data.tier === 'VERIFIED_PUBLIC' && data.repositories.private_count !== 0) {
      console.error(`[FAIL] ${entry.name}: VERIFIED_PUBLIC cannot include private repositories`);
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
    validated.push({ id: entry.name, username: data.username, tier: data.tier });
  }

  return { errors, validated };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const { errors } = validateSubmissions();
  if (errors > 0) process.exit(1);
}
