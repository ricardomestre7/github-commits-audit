# Open GitHub Commits Audit Registry (`2008-04-10` → Present)

[![Validate Audit Submissions](https://github.com/ricardomestre7/github-commits-audit/actions/workflows/validate-submission.yml/badge.svg)](https://github.com/ricardomestre7/github-commits-audit/actions/workflows/validate-submission.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**PT:** Registo aberto, reproduzível e auditável de produção de engenharia no GitHub desde o lançamento público da plataforma (**10 de abril de 2008**), com separação rigorosa entre commits autorais, *merges*, automação/bots e co-autoria de IA.  
**EN:** Open, reproducible, and auditable GitHub engineering throughput registry covering the full window since GitHub's public launch (**April 10, 2008**), separating authored commits, merges, bots/CI, and explicit AI co-authorship.

- **Explorer (GitHub Pages):** https://ricardomestre7.github.io/github-commits-audit/
- **Methodology:** [METHODOLOGY.md](METHODOLOGY.md)
- **Registry Rules & PR Guide:** [REGISTRY_RULES.md](REGISTRY_RULES.md)

---

## Registry / Registo de Submissões

> **Estado atual / Current state:** este registo contém **uma única submissão**, a do próprio mantenedor, em tier `ATTESTED_HYBRID`. Não é um ranking oficial, não é uma auditoria externa e não é verificável por terceiros a partir dos dados publicados (repos privados anonimizados; a Merkle root sem a lista de folhas não permite recontagem). / This registry currently contains **a single submission**, by the maintainer, in the `ATTESTED_HYBRID` tier. It is not an official leaderboard, not an external audit, and not third-party verifiable from the published data.

| # | Developer | Tier | Non-Merge Commits | Total Unique (w/ Merges) | Authored (incl. merges) | AI Co-Authored | PRs Merged | Active UTC Days | Merkle Root (SHA-256) |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **001** | [`@ricardomestre7`](https://github.com/ricardomestre7) | `ATTESTED_HYBRID` | **10,522** | 11,395 | 10,274 | 1,510 | 762 | 401 | [`7a61eb53b432…`](submissions/001-ricardomestre7/manifest.json) |

---

## Submission #001 — `@ricardomestre7` (Baseline Audit: `2008-04-10` → `2026-12-27T15:55:32Z`)

- **Repositories:** 510 owned (`0` forks, `117` empty excluded; `2` public, `508` private anonymized as `private-repo-NNN`)
- **Commits (default branch, deduplicated by SHA):**
  - **11,395** total unique commits (`873` merges)
  - **10,522** unique **non-merge** commits
  - **10,274** authored directly by `@ricardomestre7` (**including merges**)
  - **66** bots/automation · **1,055** other authors (also including merges; 10,274 + 66 + 1,055 = 11,395 total, **not** the 10,522 non-merge figure — authored non-merge is not published in this baseline)
  - **1,510** explicit `Co-authored-by:` AI trailers (`Claude / Anthropic`: 979 · `Cursor`: 529 · `GitHub Copilot`: 2)
- **Pull Requests:** **1,018** opened · **762** merged
- **Active UTC Days (`>= 1` non-merge commit):** **401**
- **SHA-256 Checksums:** [SHA256SUMS.txt](submissions/001-ricardomestre7/SHA256SUMS.txt)
- **Merkle Root:** `7a61eb53b432121e015679f276f9ea75a3c5167aac48df4f985d77865313ee24`

### Yearly Breakdown (UTC)
| Year | Unique (incl. merges) | Unique (non-merge) | Authored by Owner |
| :---: | :---: | :---: | :---: |
| 2020 | 238 | 147 | 0 |
| 2021 | 1 | 1 | 0 |
| 2022 | 1 | 0 | 0 |
| 2025 | 1,591 | 1,569 | 1,543 |
| 2026 | 9,564 | 8,805 | 8,731 |

*(Nota: para fechar o ano civil de 2026 após `2026-12-31T23:59:59Z`, basta voltar a correr `scripts/audit_commits.mjs` com `--until 2026-12-31T23:59:59Z`.)*

---

## Reproduce or Submit Your Audit (Open Call)

1. Run the zero-dependency Node.js 20+ CLI locally:
   ```bash
   # Public-only verifiable audit:
   node scripts/audit_commits.mjs --user YOUR_USERNAME --since 2008-04-10T00:00:00Z --public-only --out-dir submissions/NNN-YOUR_USERNAME

   # Hybrid audit (anonymizes private repo names & internal emails):
   node scripts/audit_commits.mjs --user YOUR_USERNAME --since 2008-04-10T00:00:00Z --anonymize-private --out-dir submissions/NNN-YOUR_USERNAME
   ```
2. Validate locally:
   ```bash
   node scripts/validate_manifest.mjs
   ```
3. Open a Pull Request adding `submissions/NNN-YOUR_USERNAME/`. GitHub Actions automatically verifies the schema, merge arithmetic, and SHA-256 checksums.
