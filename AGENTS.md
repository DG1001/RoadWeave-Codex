# Repository Guidelines

This repository is a lightweight, language‑agnostic starter. Conventions below align with the existing `.gitignore` and `.vscode` settings to keep contributions consistent and easy to review.

## Project Structure & Module Organization
- `src/`: application/library code organized by feature or domain.
- `tests/`: unit/integration tests mirroring `src/` paths.
- `scripts/`: development and CI helper scripts.
- `docs/`: architecture notes, ADRs, and onboarding docs.
- `assets/`: static files (images, fixtures, samples).
- `.vscode/`: editor configuration; see `settings.json` for defaults.

## Build, Test, and Development Commands
This repo does not enforce a single stack. Use the stack‑appropriate commands and, when possible, add a `Makefile` wrapper for consistency.
- Node: `npm ci`, `npm run dev`, `npm test`.
- Python: `python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt`, `pytest -q`.
- Rust: `cargo build`, `cargo test`.
- Optional: `make setup`, `make lint`, `make test` that call the above.

## Coding Style & Naming Conventions
- Indentation: 2 spaces (per `.vscode/settings.json`).
- Formatting: prefer language formatters (Node: Prettier/ESLint; Python: Black/isort; Rust: rustfmt/clippy).
- Naming: directories `kebab-case`; Python files `snake_case.py`; JS/TS files `kebab-case.ts`; types `PascalCase`; variables/functions `camelCase`.
- Keep functions small and purposeful; document public APIs (docstrings/JSDoc).

## Testing Guidelines
- Location: place tests in `tests/` with structure mirroring `src/`.
- Naming: `test_*.py`, `*.spec.ts`, `*_test.rs` as applicable.
- Coverage: aim for ≥80% on changed lines; include regression tests for fixes.
- Run: see stack examples above or provide `make test` for a unified entry point.

## Commit & Pull Request Guidelines
- Commits: adopt Conventional Commits (e.g., `feat(ui): add theme toggle`, `fix(api): null check`).
- PRs: clear title/summary, linked issues (`Closes #123`), test plan, screenshots for UI changes, and docs/CHANGELOG updates when user‑facing.
- Scope: keep PRs focused; prefer smaller, iterative changes.

## Security & Configuration Tips
- Secrets: never commit `.env*`; use local environment files (already gitignored).
- Dependencies: pin versions; run audits where available (`npm audit`, `pip-audit`, `cargo audit`).

