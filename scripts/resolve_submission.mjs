#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function resolveSubmissionTarget({
  issueBody = '',
  issueAuthor = '',
  submissionsDir = path.resolve('submissions'),
  reservedBranches = [],
  documentedConsent = false,
} = {}) {
  const m = String(issueBody).match(/GitHub Username[\r\n]+([^\r\n]+)/i);
  const rawRequested = (m ? m[1] : '').trim().replace(/^@/, '').replace(/`/g, '').trim();
  const author = String(issueAuthor || '').trim();
  const user = !rawRequested || rawRequested === '_No response_' ? author : rawRequested;

  if (!/^[a-zA-Z0-9-]+$/.test(user)) {
    throw new Error(`Invalid GitHub username: ${user}`);
  }

  // Aceitar somente a própria conta autora da Issue (ou consentimento documentado)
  if (author && user.toLowerCase() !== author.toLowerCase() && !documentedConsent) {
    throw new Error(`REJECTED_THIRD_PARTY_SUBMISSION: @${author} cannot submit for @${user} without documented consent`);
  }

  const dirs = fs.existsSync(submissionsDir)
    ? fs
        .readdirSync(submissionsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && /^\d{3}-/.test(d.name))
        .map((d) => d.name)
    : [];

  // Proteger inscrições já publicadas: nunca sobrescrever #001 ou qualquer inscrição já publicada
  const published = dirs.find((d) => d.slice(4).toLowerCase() === user.toLowerCase());
  if (published) {
    throw new Error(`PUBLISHED_SUBMISSION_PROTECTED: ${published} is already published and cannot be overwritten automatically`);
  }

  // Reservar números únicos considerando também PRs e branches abertos (submission/NNN-user)
  const reservedIds = reservedBranches
    .map((b) => String(b).replace(/^refs\/heads\//, '').replace(/^submission\//, ''))
    .filter((b) => /^\d{3}-[a-zA-Z0-9-]+$/.test(b));

  const existingOpen = reservedIds.find((id) => id.slice(4).toLowerCase() === user.toLowerCase());
  if (existingOpen) {
    return {
      targetUser: user,
      submissionId: existingOpen,
      outDir: `submissions/${existingOpen}`,
      isUpdate: true,
    };
  }

  const allNums = [...dirs, ...reservedIds].map((id) => parseInt(id.slice(0, 3), 10)).filter(Number.isFinite);
  const maxNum = allNums.reduce((acc, n) => Math.max(acc, n), 0);
  const nextNum = String(maxNum + 1).padStart(3, '0');
  const submissionId = `${nextNum}-${user}`;

  return {
    targetUser: user,
    submissionId,
    outDir: `submissions/${submissionId}`,
    isUpdate: false,
  };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const reserved = (process.env.RESERVED_BRANCHES || '')
    .split(/[\r\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const result = resolveSubmissionTarget({
    issueBody: process.env.ISSUE_BODY || '',
    issueAuthor: process.env.ISSUE_AUTHOR || '',
    reservedBranches: reserved,
  });

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `target_user=${result.targetUser}\nsubmission_id=${result.submissionId}\nout_dir=${result.outDir}\nis_update=${result.isUpdate}\n`,
    );
  } else {
    process.stdout.write(JSON.stringify(result) + '\n');
  }
}
