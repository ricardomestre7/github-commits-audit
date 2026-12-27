# Metodologia de Auditoria / Audit Methodology (v1.0.0)

## 1. Janela Temporal / Time Window
- **Referência histórica (All-Time):** `2008-04-10T00:00:00Z` (data do lançamento público oficial do GitHub, 10 de abril de 2008) até ao instante de fecho (`until`).
- **Fatiamento anual:** todos os manifestos incluem igualmente a decomposição por ano civil (ex.: `2026`, de `01/01/2026 00:00:00Z` a `31/12/2026 23:59:59Z`) em UTC.

## 2. Regras Anti-Inflação / Anti-Vanity Rules
1. **Exclusão de forks:** apenas repositórios próprios (`OWNER`, `isFork == false`).
2. **Apenas branch padrão (`defaultBranchRef`):** evita contar o mesmo commit múltiplas vezes em branches de trabalho ou tags.
3. **Deduplicação por SHA:** cada commit `oid` é contado uma única vez em todo o inventário.
4. **Separação obrigatória de merges:** `total_unique_excluding_merges` exclui commits com `parents.totalCount > 1`.
5. **Separação de autoria e IA:**
   - `authored_by_owner`: commits cujo `author.user.login` corresponde ao titular do manifesto.
   - `bots_and_automation`: contas `[bot]` ou CI/CD (`github-actions[bot]`, `dependabot[bot]`, etc.).
   - `other_authors`: outros utilizadores GitHub ou emails não associados ao titular.
   - `ai_coauthored_explicit`: contagem transparente de commits com trailers `Co-authored-by:` identificando assistentes de IA (ex.: Claude/Anthropic, Cursor, Copilot, Gemini).

## 3. Selos de Verificação / Verification Tiers
- **`VERIFIED_PUBLIC`**: 100% dos repositórios auditados são públicos; qualquer terceiro ou GitHub Action pode reproduzir a contagem integralmente.
- **`ATTESTED_HYBRID`**: inclui repositórios privados. Para proteger código proprietário e clientes, nomes de repositórios privados e emails internos são anonimizados (`private-repo-NNN` + hash), mantendo um **Merkle Root SHA-256** de todos os SHAs deduplicados como prova criptográfica de integridade.
