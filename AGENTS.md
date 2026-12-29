# GradStudio — project rules (PA#5)

## Scope and sources
- Read this file, the assignment brief and relevant `docs/api/` contracts before changing behavior. `docs/api/README.md` is the API source of truth; FRONTEND.md and BACKEND.md hold detailed setup and verification; HARNESS.md records PA#5 evidence.
- Work within the user's requested scope. Preserve existing unrelated changes. Report missing sources and genuine requirement ambiguities instead of inventing answers.
- Inspect `git status` and the relevant diff first. Do not stage, commit, tag, push or rewrite history unless authorized. An explicit request to leave work uncommitted overrides the earlier PA#4 checkpoint workflow.

## Stack and commands
- Client: React, Vite, React Router BrowserRouter and bundled Tailwind in `client/`. Server: Node.js 22, Express, JavaScript ES modules and PostgreSQL 17 through `pg` in `server/`. Preserve the built-in-Node mock separately.
- Use existing dependencies; discuss extra packages before adding them. Keep lockfiles. Server installation must work without install scripts.
- Run these commands from the repository root (use `npm.cmd` on PowerShell if needed):

| Purpose | Command |
| --- | --- |
| Install root formatter | `npm ci --ignore-scripts` |
| Formatter check / fix | `npm run format:check` / `npm run format` |
| Install client / server | `npm --prefix client ci --ignore-scripts` / `npm --prefix server ci --ignore-scripts` |
| Frontend lint | `npm --prefix client run lint` |
| Frontend tests | `node --test client/test/*.test.mjs` |
| Backend tests | `npm --prefix server test` |
| Frontend build | `npm --prefix client run build` |
| Client dev / production preview | `npm --prefix client run dev` / `npm --prefix client run preview` |
| Backend startup | `npm --prefix server start` |
| Seed / reminders (read boundaries below) | `npm --prefix server run seed` / `npm --prefix server run reminders` |

- Configure `server/.env` from `.env.example`; see BACKEND.md and HARNESS.md for database setup. Backend tests need an explicitly selected disposable database in `DATABASE_URL`; never use data that must be preserved. Do not run concurrent suites against the same DB.
- Prettier 3.6.2 is pinned in the root dev dependencies/lockfile; `.prettierrc.json` and `.prettierignore` apply to client/server source, tests and configuration plus the Node mock. Keep root tooling separate from application installs. Exclude generated output, dependencies, uploads/secrets, static/fixture data and Markdown/history/evidence; do not exclude source to make checks pass. SQL migrations are outside Prettier's supported parsers. Review source diffs as formatting only; preserve contracts, seed data and test expectations.

## Implementation and review
- Contract first: document necessary API changes, examples and dated reasons before implementation. Preserve R1–R9, S1–S5 and fixture details in the contracts. Do not silently change schemas, seed or behavior to satisfy a check.
- For behavior changes, add a meaningful regression, observe its intended failure, then implement and rerun relevant checks. Commit contract, red test and implementation separately only when authorized; never fabricate that sequence afterwards.
- Inspect test and gate diffs after each implementation. Never weaken, delete, skip or mark tests todo, disable lint or suppress a CI failure merely to go green. Explain legitimate exceptions in the commit or HARNESS.md.
- Keep configuration centralized, app creation separate from listening, migrations versioned and startup non-destructive. Validate inputs and return the contract error envelope without secrets or stack traces.
- Use relative `/api` client requests, shared authentication and server-enforced roles/ownership. Preserve loading, error/retry, empty states, retained input and duplicate-submit protection.
- After login, return to the intended route only if the role permits it (PA#3 fix `536a5ed`; HARNESS.md section 5.1). Validate password limits in UTF-8 bytes where required by contract 09, including bcrypt's 72-byte boundary (fix `78f5791`; section 5.3).

## Product and human boundaries
- Parameterize SQL. Never trust client roles, prices, payment outcomes or filenames; keep private uploads authorized. No wildcard CORS or hard-coded secret fallback.
- Store money as integer VND. Studio scheduling uses `Asia/Ho_Chi_Minh`; only business rules use `APP_NOW`. JWTs and payment deadlines use real time.
- Use VNPay sandbox only, following contract 06's exact signed-query, ownership, amount, expiry and replay rules. Preserve the original return query. Local signatures do not prove provider acceptance; see BACKEND.md section 8 for recorded human acceptance and remaining limitations.
- Ask the maintainer before resetting/seeding preserved data, destructive migrations, real-recipient notifications or external financial actions. Tests use disposable databases and controlled SMTP/payment fixtures. Record the actual operator and decision; do not claim a technical approval gate exists without evidence.

## Evidence and never list
- Append dated AI-LOG.md entries with tool, request, Kept, Changed, Rejected and actual checks. Correct old entries through a new dated clarification; preserve earlier prompts and logs.
- Record new rules, reasons and actual commit IDs in HARNESS.md; label uncommitted changes as pending. Distinguish historical reports, checks run now and checks still needed.
- Never commit `.env`, `marking.env`, credentials or credential-bearing URLs. Keep variable names/placeholders in `.env.example`; report and rotate exposed credentials without printing them.
- Never invent incidents, Product Owner decisions, test results, provider evidence or Git history. Never substitute mocks for real integration evidence. Check the final build and ZIP against the rubric before claiming completion.
