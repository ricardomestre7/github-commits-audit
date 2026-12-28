#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function resolveSubmissionTarget({ issueBody = '', issueAuthor = '', submissionsDir = path.resolve('submissions') } = {}) {
  const m = String(issueBody).match(/GitHub Username[\r\n]+([^\r\n]+)/i);
  let user = (m ? m[1] : '').trim().replace(/^@/, '').replace(/`/g, '').trim();
  if (!user || user === '_No response_') user = String(issueAuthor || '').trim();
  if (!/^[a-zA-Z0-9-]+$/.test(user)) {
    throw new Error(`Invalid GitHub username: ${user}`);
  }

  const dirs = fs.existsSync(submissionsDir)
    ? fs.readdirSync(submissionsDir, { withFileTypes: true }).filter((d) => d.isDirectory() && /^\d{3}-/.test(d.name)).map((d) => d.name)
    : [];

  // Reutilizar pasta existente do mesmo utilizador para evitar inscrições duplicadas na reexecução
  const existing = dirs.find((d) => d.slice(4).toLowerCase() === user.toLowerCase());
  if (existing) {
    return {
      targetUser: user,
      submissionId: existing,
      outDir: `submissions/${existing}`,
      isUpdate: true,
    };
  }

  const maxNum = dirs.reduce((acc, d) => Math.max(acc, parseInt(d.slice(0, 3), 10)), 0);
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
  const result = resolveSubmissionTarget({
    issueBody: process.env.ISSUE_BODY || '',
    issueAuthor: process.env.ISSUE_AUTHOR || '',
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
