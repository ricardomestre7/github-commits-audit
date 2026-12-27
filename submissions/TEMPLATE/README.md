# Submission Template (`submissions/TEMPLATE`)

Use this structure when submitting an audit manually via Pull Request:

```text
submissions/002-your-username/
  ├── manifest.json
  ├── summary.csv
  ├── SHA256SUMS.txt
  ├── certificate.svg
  └── certificate.json
```

Generate everything automatically with:
```bash
node scripts/audit_commits.mjs --user YOUR_USERNAME --since 2008-04-10T00:00:00Z --public-only --out-dir submissions/002-YOUR_USERNAME
node scripts/validate_manifest.mjs
node scripts/generate_certificate.mjs
node scripts/build_registry.mjs
```
