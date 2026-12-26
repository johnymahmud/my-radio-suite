# Agent Rules & Non-Destructive Workflow Guidelines

## Core Philosophy
We are building **My Radio Suite** (default pilot station: **Radio Friday**) as a white-label, resilient, production-grade 24/7 Hybrid Self-Hosted Online Radio Kit. To preserve stability, maintain memory across sessions, and prevent regressions, all AI interactions and developer actions MUST adhere to the following rules.

---

### Rule 1: Memory-First Execution
- **Always inspect `docs/CURRENT_STATE.md`** before planning or writing any code.
- Ensure full alignment with `docs/MASTER_BLUEPRINT.md` architecture and conventions.
- Never make arbitrary assumptions regarding ports, container names, or streaming endpoints.

### Rule 2: Non-Destructive Safety & Secret Protection
- **Never execute destructive Git commands** (e.g., `git reset --hard`, `git clean -fdx`, force pushes) without explicit confirmation.
- **Never commit or expose secrets**: Icecast source/admin passwords, Cloudflare tunnel tokens/credentials, and Firebase service account keys must reside solely in `.env` files or secure secret stores.
- Request explicit user approval prior to modifying network configurations, firewall rules, or production `.env` parameters.

### Rule 3: Phase-by-Phase Isolation & Modularity
- Develop features strictly within their designated phase boundaries.
- Validate each modular layer (e.g., Icecast engine -> Tunnel -> Web player -> Admin interface) independently with reproducible smoke tests before proceeding to downstream features.
- Keep components decoupled:
  - `server/icecast/` handles raw audio streaming and status metadata.
  - `server/tunnel/` bridges network connectivity securely without opening router ports.
  - `web/` focuses on listener playback, telemetry, and visualizer aesthetics.
  - `admin/` provides dedicated RJ control and shoutbox moderation.
  - `shared/` manages cross-boundary schemas and utilities.

### Rule 4: Human-in-the-Loop Verification Gate (MANDATORY — No Auto Docs Sync, Commit, or Push)
- **NEVER automatically sync Markdown docs (`CURRENT_STATE.md`, `PROJECT_LOG.md`, `NEXT_STEPS.md`), run `git commit`, or run `git push` right after finishing a coding task.**
- **Required Workflow for Every Change:**
  1. Implement the requested code/configuration change and run local build/smoke verification.
  2. Report clearly to the user **what was changed** and **how to test it**.
  3. **STOP and WAIT** for the user to test, review, and give **explicit permission** before updating the Memory Kit Markdown docs, committing, or pushing to GitHub.
- Only when the user explicitly approves (e.g., *"সব ঠিক আছে, এখন ডকস সিংক করে কমিট পুশ করো"*), update:
  1. `docs/CURRENT_STATE.md` (active status, working endpoints, completed items).
  2. `docs/PROJECT_LOG.md` (chronological entries with timestamps and rationale).
  3. `docs/NEXT_STEPS.md` (next actionable tasks and milestones).
  4. Then commit and push to the active branch.

---
*Enforced for all human-in-the-loop and autonomous agent sessions in Antigravity IDE.*
