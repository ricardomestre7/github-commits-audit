# Regras e Critérios do Cadastro Aberto / Open Registry Rules & Criteria

Este documento define as regras técnicas obrigatórias para qualquer submissão no **Open GitHub Commits Audit Registry** (`github-commits-audit`), cobrindo o histórico desde **10 de abril de 2008** (lançamento público oficial do GitHub) até à data de auditoria, com decomposição anual em UTC.

---

## 1. Critérios de Elegibilidade / Eligibility Criteria

1. **Conta verificável:** o titular deve indicar o `username` exato no GitHub.
2. **Reprodutibilidade obrigatória:** o manifesto (`manifest.json`) e o resumo (`summary.csv`) devem ser gerados pelo script oficial `scripts/audit_commits.mjs` (ou implementação equivalente auditável) e acompanhados de `SHA256SUMS.txt`.
3. **Sem inflação artificial (Anti-Vanity):**
   - **Forks excluídos:** apenas repositórios próprios (`OWNER`, `isFork == false`).
   - **Apenas branch padrão (`defaultBranchRef`):** commits em branches paralelas não integradas não são somados em duplicado.
   - **Deduplicação por SHA (`oid`):** cada commit único é contado uma única vez.
   - **Separação de merges:** o indicador principal é `total_unique_excluding_merges`.

---

## 2. Selos de Verificação / Verification Tiers

| Selo / Tier | Âmbito | O que é verificado |
| :--- | :--- | :--- |
| **`VERIFIED_PUBLIC`** | 100% repositórios públicos | Qualquer terceiro ou GitHub Action reconta integralmente via API pública do GitHub. |
| **`ATTESTED_HYBRID`** | Inclui repositórios privados | Nomes de repos privados e e-mails internos são anonimizados (`private-repo-NNN`). O autor publica o **Merkle Root SHA-256** de todos os SHAs deduplicados + métricas de entrega (PRs, dias ativos). |

---

## 3. Transparência de IA e Automação / AI & Automation Transparency

Nenhuma submissão deve ocultar automação ou assistência de IA. Todas as submissões devem declarar separadamente:
- **`authored_by_owner`**: commits atribuídos diretamente ao login GitHub do titular.
- **`bots_and_automation`**: contas `[bot]` e pipelines CI/CD.
- **`other_authors`**: colaboradores ou contas secundárias.
- **`ai_coauthored_explicit`**: commits com trailers `Co-authored-by:` identificando assistentes de IA (ex.: Claude/Anthropic, Cursor, GitHub Copilot, Gemini).

---

## 4. Como Submeter uma Inscrição / How to Submit (Pull Request)

1. Faça *fork* deste repositório.
2. Execute o script oficial localmente (com `gh auth login` ou `GITHUB_TOKEN`):
   ```bash
   # Modo público verificável:
   node scripts/audit_commits.mjs --user SEU_USER --since 2008-04-10T00:00:00Z --public-only --out-dir submissions/NNN-SEU_USER

   # Modo híbrido (com repositórios privados anonimizados):
   node scripts/audit_commits.mjs --user SEU_USER --since 2008-04-10T00:00:00Z --anonymize-private --out-dir submissions/NNN-SEU_USER
   ```
3. Valide localmente antes de abrir o PR:
   ```bash
   node scripts/validate_manifest.mjs
   ```
4. Abra um Pull Request adicionando a sua pasta `submissions/NNN-SEU_USER/` (`manifest.json`, `summary.csv`, `SHA256SUMS.txt`). A GitHub Action `Validate Audit Submissions` verificará automaticamente o schema, a aritmética de merges e os hashes SHA-256.
