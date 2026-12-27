## Registry Submission Checklist

- [ ] Submission folder added under `submissions/NNN-USERNAME/` (`manifest.json`, `summary.csv`, `SHA256SUMS.txt`, `certificate.svg`, `certificate.json`)
- [ ] Generated using `node scripts/audit_commits.mjs --since 2008-04-10T00:00:00Z ...`
- [ ] Private repositories anonymized (`--anonymize-private`) if `tier` is `ATTESTED_HYBRID`
- [ ] Verified locally with `node scripts/validate_manifest.mjs` and `node scripts/build_registry.mjs`

### Verification Tier
- [ ] `VERIFIED_PUBLIC`
- [ ] `ATTESTED_HYBRID`
