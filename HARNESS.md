# GradStudio — PA#5 Harness and AI dossier

## 1. Team

| Full name | Student ID | Parts worked on |
| --- | --- | --- |
| Nguyễn Hoàng Nam | 24120097 | PA#2 static prototype; PA#3 API contracts, Node mock and React frontend; PA#4 Express/PostgreSQL backend, frontend integration, tests and documentation; PA#5 harness review, CI/formatter setup and dossier with assistant support. |

Nguyễn Hoàng Nam is the sole team member and confirmed on 2026-12-30 that he identified the reported incidents. The project used assistant support; automated detecting checks are identified separately in section 5.

## 2. The gates

Commands run from the repository root. Use `npm.cmd` in PowerShell, or `npm` on other platforms.

| Gate | What it checks | Tool | Command | Where it runs | Commit added | Red evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Formatter | Source, tests and supported configuration formatting | Prettier 3.6.2 | `npm.cmd run format:check` | Local; CI `formatter` | `f7c64f1` | [Red CI run](https://github.com/eldye24/GradStudio/actions/runs/52513107050) at `79abe2a`; formatting fix `ad0ef7d` produced the [green run](https://github.com/eldye24/GradStudio/actions/runs/52514605751). |
| Frontend lint | JavaScript/JSX and React rules | ESLint | `npm.cmd --prefix client run lint` | Local; CI `frontend-lint` | `e91c40a` | AI-LOG reports a regex escape error during G8 work, but no failing commit/run is established. Preparation-time lint rechecks at `b7cdd9c` and `ced79dc` both passed; neither is claimed as a lint-red commit. |
| Frontend tests | Auth recovery, payments, private previews and delivery | Node test runner | `node --test client/test/*.test.mjs` | Local; CI `frontend-tests-build` | `523c527` | AI-LOG records failing preview regressions at `b7cdd9c`, fixed by `ced79dc`; auth recovery regression `83fcac7`, fix `7180ab6`. |
| Backend tests | HTTP contracts, persistence, transactions, permissions, uploads and reminders | Node test runner, Supertest, PostgreSQL | `npm.cmd --prefix server test` | Local disposable DB; CI `backend-tests` | `402b1be` | Regressions `be030de` → fix `3e557a6` and `f748e15` → fix `78f5791`; see sections 5.2–5.3. |
| Production build (extra) | Frontend compilation and bundling | Vite | `npm.cmd --prefix client run build` | Local; CI `frontend-tests-build` | `e91c40a` | No historical red build supplied. |

[CI configuration](.github/workflows/ci.yml), added in `79abe2a`, runs these commands on push and pull request, with manual dispatch available, Node 22 and disposable PostgreSQL 17. No pre-commit hook, backend lint or type checker is configured. CI history and [Actions screenshot](checks/ci-runs.png) cover PA#5 only, not multiple milestones.

**Gate exceptions:** `b01b8e0` added two reasoned ESLint suppressions in `AuthContext.jsx`: restoring browser session state on mount (`react-hooks/set-state-in-effect`) and exporting the auth hook beside its provider (`react-refresh/only-export-components`). Commit `a0ae895` relaxed the test database-name suffix guard to accept an explicitly supplied grading URL; disposable database selection is therefore a human responsibility. These exceptions can be inspected in the named commits. Formatter scope is defined by `.prettierignore` and `.prettierrc.json`; `ad0ef7d` applies Prettier formatting. SQL has no configured Prettier parser.

## 3. How to run them

Requires Node.js 22 and PostgreSQL 17. Repository: <https://github.com/eldye24/GradStudio>. Actions: <https://github.com/eldye24/GradStudio/actions>.

From a fresh copy, run these PowerShell commands at the repository root:

```powershell
node --version
npm.cmd ci --ignore-scripts
npm.cmd --prefix client ci --ignore-scripts
npm.cmd --prefix server ci --ignore-scripts
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
```

Create an empty disposable PostgreSQL database, for example `gradstudio_pa5_test`, and a role permitted to create schema/application objects in it. Fill local credentials and a nonempty random `JWT_SECRET` in `server/.env`, using [server/.env.example](server/.env.example). Explicitly select the disposable database in the test shell:

```powershell
# Replace placeholders locally; never commit credentials.
$env:DATABASE_URL = 'postgresql://TEST_USER:TEST_PASSWORD@127.0.0.1:5432/gradstudio_pa5_test'
```

| Variables | Configuration for verification |
| --- | --- |
| `DATABASE_URL`, `JWT_SECRET` | Local PostgreSQL connection and random JWT secret. The external test URL overrides `.env`; without it, tests append `_test` to the local database name. |
| `PORT`, `UPLOAD_DIR`, `APP_NOW` | Keep example values `3001`, `./uploads`, `2026-10-23T14:00:00+07:00`. APP_NOW affects business rules, not JWT/payment expiry. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Keep local mail-catcher/example values. Automated SMTP tests use controlled fixtures; real recipients are unnecessary. |
| `VNP_TMN_CODE`, `VNP_HASH_SECRET` | Automated payment tests use controlled fixtures; real sandbox credentials are only needed for manual provider acceptance. |
| `VNP_URL`, `VNP_RETURN_URL` | Keep `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html` and `http://localhost:4173/payment/vnpay-return`. |

Run every gate:

```powershell
npm.cmd run format:check
npm.cmd --prefix client run lint
node --test client/test/*.test.mjs
npm.cmd --prefix server test
npm.cmd --prefix client run build
```

Each command must exit 0. Tests prepare schema/fixtures; no manual seed or running application is required. Some tests reset data: use only the selected disposable database and run no concurrent backend suites against it. Manual setup and application verification are in [BACKEND.md](BACKEND.md) and [FRONTEND.md](FRONTEND.md).

**Preparation check:** a clean-copy run at `a1348bf`, Node 22.24.0 / npm 10.9.9, reported all five commands exiting 0; frontend 20/20 and backend 230/230, no failures/skips/todos. This summarizes the preparation run, whose separate log is not included in the submission. It does not replace the required final-tag output in `checks/gates-final.txt`.

**Final evidence still needed:** no tag `final` or `checks/gates-final.txt` exists at this review. After committing the submission and tagging it, run the commands from a fresh checkout of `final` and retain the commit, versions, command output and exit codes in `checks/gates-final.txt`.

## 4. Rules file timeline

The rules moved from `CLAUDE.md` to `AGENT.md` and then [AGENTS.md](AGENTS.md). Inspect all three paths: the delete/add transition in `a261e58` is not fully followed by a single-path Git log. Dates below are commit dates; excerpts summarize each change.

| Date | Commit / file | Lines added, changed or removed | Reason / trace |
| --- | --- | --- | --- |
| 2026-11-11 | `f2dcff6`, create `CLAUDE.md` | Static Tailwind build, relative navigation, responsive/semantic checks; “NEVER use the Tailwind CDN `<script>` tag”. | PA#2 stack and assignment constraints; AI-LOG setup entry is dated 2026-11-04, before this commit. The date difference remains unexplained. |
| 2026-12-02 | `8d530a5`, `CLAUDE.md` | React/Vite/Router and Node mock; “`docs/api/` is the single source of truth”; contract-first and relative API requests. | PA#3 stack transition and corresponding AI-LOG entries. |
| 2026-12-10 | `a261e58`, `CLAUDE.md` → `AGENT.md` | Express/PostgreSQL, test-first, secrets and never-weaken-tests rules; role-compatible return after login; independent fresh-seed checks. | PA#4 transition. Login wording matches section 5.1, but a direct incident-triggered change is not established. Related rules-review log entries are dated 12/12; the difference remains unexplained. |
| 2026-12-12 | `6e6da1c`, `AGENT.md` | VNPay sandbox URLs, original signed query, amount/reference binding, expiry/replay checks; real-time versus business-time rules. | Payment-provider selection, contract 06 and PA#4 rules-sync AI-LOG entry. |
| 2026-12-23 | `ae81348`, `AGENT.md` | Replaced pending payment acceptance with the implementer's confirmation that both sandbox payment phases completed on 2026-12-23. | BACKEND.md section 8; local signatures remain distinct from provider acceptance. |
| 2026-12-29 | `c8573b2`, `AGENT.md` → `AGENTS.md` | Shortened rules, standardized discovery filename, updated commands; explicitly linked role-aware login to `536a5ed` and UTF-8 password limits to `78f5791`. | PA#5 rules review; retrospective links to sections 5.1 and 5.3, not rules claimed to have been added on the incident dates. A dedicated rules-standardization AI-LOG entry is still missing. |
| 2026-12-29 | `6200748`, `AGENTS.md` | Root formatter install/check/fix commands, scope/exclusions and formatting-only review. | Formatter setup `f7c64f1` and PA#5 formatter AI-LOG entry. |

### AI-log integrity work still required

`85a3715` rewrote the existing G11 entry, including its Tool and Rejected fields. The appended clarification dated 2026-12-30 in `a1348bf` states that both Codex and Claude were used and that the revision happened before PA#4 submission. The submitted PA#2–PA#4 ZIPs have not been independently compared. This clarification does not erase the rewrite. Several Changed/Rejected fields remain `N/A`; missing human-gate/rules-work entries and unexplained dates remain limitations of the log.

## 5. Self-review

The three incidents span PA#3 and PA#4; sections 5.2–5.3 were caught by automated tests. Historical failure observations below are recorded in AI-LOG and regression commits; these backend historical failures were not rerun during dossier preparation.

### 5.1 PA#3 — Login returned an Admin to a Customer-only route

- **Assistant output / failure:** after opening `/my-bookings` while signed out, logging in as Admin could return to that Customer route and show an access-denied result instead of the Admin home.
- **Check that exposed it / observer:** Nguyễn Hoàng Nam, the sole team member, identified the wrong-role redirect during manual navigation checking: open `/my-bookings` while signed out, then sign in as Admin and observe the access-denied destination. The matching AI-LOG entry dated 2026-12-02 and fix `536a5ed` record the behavior and correction; the appended clarification dated 2026-12-30 records his confirmation of the observer. No saved browser screenshot or automated red test is supplied for this incident.
- **Fix:** `536a5ed` adds shared route-permission helpers and checks the stored destination against the signed-in role; incompatible destinations fall back to the role home. Inspect `client/src/protectedRoutes.js`, `Login.jsx`, and the matching AI-LOG entry in that commit.
- **Rule afterwards:** `a261e58` later includes “Return to the intended route only if the role allows it.” This matches the correction, but the recorded reason for that rules commit is broader PA#4 maintenance; a direct incident-to-rule causal claim is pending confirmation. Later, `c8573b2` explicitly linked this rule to fix `536a5ed` and section 5.1. This is a retrospective PA#5 improvement, not a December 2 rule change.

### 5.2 PA#4 — Slow reminder SMTP made booking changes return 500

- **Assistant output / failure:** reminder delivery held booking-related database locks during a 4.2-second SMTP send. A concurrent cancellation or reschedule exceeded a database deadline and returned HTTP 500 rather than a retryable refusal.
- **Check that caught it:** the R9 entry in AI-LOG records responses at about 3021/3026 ms. Red regression `be030de`, `server/test/reminder-lock-contention.test.js`, expects 503 `RESOURCE_BUSY`, `Retry-After: 2`, unchanged database snapshots and a successful retry after delivery finishes. AI-LOG records the initial 500-versus-503 failure.
- **Fix:** contract `76c088e` → regression `be030de` → fix `3e557a6`. The fix adds a 2000 ms lock timeout in the pool and maps PostgreSQL lock-timeout SQLSTATE `55P03` to the retryable API error. AI-LOG reports 219/219 backend tests afterwards, with contention responses around 2013/2024 ms.
- **Rule afterwards / why no new rule:** no matching general rule was added to AGENT.md after this fix. The specific retry/rollback behavior was documented in contracts 05/07/README and covered by the regression test. Existing contract-first and never-weaken-tests rules remained applicable. Keeping this precise behavior in contract/tests avoids duplicating it in the assistant rules file; this is the dossier's rationale, not a claim of an earlier recorded team discussion.

### 5.3 PA#4 — Unicode Admin passwords were silently truncated by bcrypt

- **Assistant output / failure:** Admin creation accepted passwords longer than bcrypt's 72-byte input boundary; counting characters did not reject multibyte strings. A 73-byte value returned 201 instead of the required validation error.
- **Check that caught it:** `f748e15` adds a regression in `server/test/admin-accounts.test.js`: 73/96 UTF-8 bytes must return 400, exactly 72 bytes must create an account and permit login, and an altered final character must fail login. AI-LOG's G11 entry records the 201-versus-400 failure.
- **Fix:** contract `16fa500` → red regression `f748e15` → fix `78f5791`. Backend validation checks bcrypt truncation, frontend validation counts UTF-8 bytes, and the form no longer relies on a character `maxlength` for this rule. AI-LOG reports 224/224 backend tests afterwards.
- **Rule afterwards / why no new rule:** no contemporaneous AGENT.md change is established. The byte limit was documented in contract 09 and regression tests. Later, `c8573b2` explicitly added the UTF-8/bcrypt boundary rule with fix `78f5791` and section 5.3 as references. This is a retrospective PA#5 improvement, not a rule claimed to have been added on December 23.

## 6. Human gates

| Action / retained work | Operator / decision | Where recorded / limit |
| --- | --- | --- |
| Reset/seed preserved data or apply destructive migrations | Maintainer approval required; individual historical operators are not fully recorded | AGENTS.md and BACKEND.md section 2. No technical approval hook is claimed. |
| Select disposable test data | Earlier dossier notes record Nguyễn Hoàng Nam selecting `gradstudio_dev_test`; Codex ran the earlier suite | Historical operator report only; its separate transcript is not included. AGENTS.md defines the disposable-database boundary. Matching AI-log entry is still missing. |
| Push shared CI commits | Earlier dossier notes identify Nguyễn Hoàng Nam as the operator for `79abe2a` and `ad0ef7d` | [Actions screenshot](checks/ci-runs.png). It identifies the account; human operation is based on the recorded maintainer confirmation. Branch protection and other historical pushes are unverified. |
| Perform both VNPay sandbox payment phases | Earlier dossier notes identify Nguyễn Hoàng Nam as the direct operator; AI provided instructions | BACKEND.md section 8 and rules update `ae81348`. AI-guided work, not `Tool: none`; matching AI-log clarification and reason for retaining the operation remain missing. |
| Real-recipient notifications or payments outside sandbox | No such action is established; maintainer decision required before any future action | AGENTS.md; controlled SMTP/payment fixtures do not establish real-recipient delivery or production payments. |

**Non-delegation evidence gap:** human-operated payments and pushes are reported above, but no matching `Tool: none`/Rejected entry and documented reason establish work retained because the team did not yet understand it. The dossier does not claim that rubric requirement is complete.

**Secrets:** `.gitignore` excludes local environment files and `marking.env`; `.env.example` contains placeholders. A preparation-time text-history scan at `12b3d93` reported no confirmed real-service credentials; the separate audit report is not included. This is a historical summary, not a claim of an independently reproducible scan supplied with the submission. Ignored files, binary content and the final ZIP were outside its scope. Any exposed credential must be rotated and recorded in AI-LOG without its value.

## 7. What we would change

We would set up CI first, before feature work, running the same formatter, lint and test commands used locally with a disposable PostgreSQL service. GradStudio has useful regression commits, but its CI history starts only in PA#5. Starting earlier would catch failures at every milestone and preserve red runs together with their fixing commits.

## 8. UI completion — 2027-01-02

Maintainer requested all five UI improvements and small commits in the current chat. No new general rules, dependencies or API contracts are required. Existing contract 02/05 fields suffice; server remains authoritative for prerequisites and payments. Original rubric/assignment documents and final submission ZIP are not present in this workspace, so no new whole-submission acceptance is claimed.

Initial audit: 43ba05a/a611308 already implement responsive booking table/cards, week navigation and filter tests; the detail sidebar draft was initially uncommitted. d68f4f2 separates the seven table columns and places quick filters in the toolbar. Remaining work and current verification are pending; the existing untracked checks/gates-final.txt is historical and is preserved outside these commits.

UI implementation commits: d68f4f2 + 4588c7d (seven-column table/compact filters); a30ba30 → 83a286c (red journey tests → customer implementation); f84510e (completed initial Admin detail draft); c40537b → 72d6af9 (red chat layout → three regions/tabs); 3d45108 → f3c8c37 (red home checks → catalog/FAQ); 02aa376 + f6d2a92 → 43fdeaa (text-only package fallback and paid held-deposit milestone); bea26a5 → f3529a6 (browser navigation regression → functional section anchors). b25f59f excludes generated .playwright-mcp snapshots only after format:check identified generated YAML; source/test formatting remains enforced.

Browser regression source now lives in client/test/browser/ and is covered by the root formatter; it is additional opt-in browser evidence, not part of the default Node/CI test command. Fixture scripts pass on production preview at desktop 1440x1000 and mobile 390x844, including retained input, keyboard tabs, correct per-package inquiries, weekly filtering/navigation, held deposits and actual section scrolling. live-readonly.mjs passed against the existing running Express API using only auth and read requests: four bookings, text-only conversation package fallback and customer selection guidance. Two existing GS-1023 preview files returned 404; error/retry displayed. No preserved database reset, real-recipient SMTP or payment operation was performed.

Current frontend gate output will be committed in checks/ui-gates-2027-01-02.txt; backend suite not rerun for this UI-only change. Earlier whole-submission/ZIP and genuine-photo-permission limitations still apply. Build assets and final evidence are pending the final commit; no push or tag is authorized by the current request.

Completion clarification — 2027-01-02: source through f3529a6 is implemented and verified; production assets are committed in f703958. Current frontend output in checks/ui-gates-2027-01-02.txt records five successful local commands and the four scoped browser checks. The earlier pending notes in this section describe intermediate states. All requested UI code is complete; genuine licensed photography remains conditional on supplied assets, and the two missing existing preview files remain a live-data limitation. Documentation/evidence are retained in the following docs commit. No new general AGENTS rules or contract changes were made.

### Căn hàng thẻ gói chụp — 2027-01-02

Theo ảnh phản hồi của maintainer, 59c7d71 thêm regression xác nhận nút tư vấn bị lệch khi số quyền lợi khác nhau; test đỏ tại 1920px trước khi sửa. 2b35d82 sửa cấu trúc co giãn để ghim CTA cuối thẻ, trình bày thời lượng/số ảnh bằng ô thông số, quyền lợi bằng checklist và CTA toàn chiều ngang. Bỏ dịch chuyển thẻ khi hover để không tạo lệch hàng mới. Không đổi dữ liệu/API/quy tắc chung hay thêm thư viện.

Kiểm tra hiện tại trên Node 22.24.0: formatter, lint, 29/29 frontend tests, production build, git diff --check đạt. package-card-layout.mjs đạt tại 1920/1440/1024/768/390/320px và khi hover; home-catalog.mjs cũ vẫn đạt trên production preview 4187. Ảnh kiểm tra với catalog thật xác nhận cả ba CTA có cùng top 1021.600px và chiều cao 51.600px tại viewport 1440x1100. Đây là xác minh bố cục, không phải nghiệm thu lại backend/payment/ZIP. Build đã nằm trong 2b35d82; checks/gates-final.txt cũ giữ ngoài commit.

### Camera favicon — 2027-01-02 (pending, uncommitted)

User requested a new website icon. Replaced the default template favicon with a native camera SVG using the existing #354b34 / #f7f5ef palette. The versioned favicon link refreshes browser caches; tracked production output was rebuilt. No new general rules, API contract changes, dependencies or commits. The original assignment/rubric documents remain unavailable; brief.md and docs/api/README.md were consulted for scope.

Current checks on Node 24.15.0: formatter, production build and git diff --check passed. Headless installed Chrome rendered 16/32/64/128px previews; a temporary loopback HTTP check confirmed the production icon link, HTTP 200, SVG media type and identical source/build bytes. Existing test/CI files are unchanged. Built-in image generation was denied by group permissions, so no generated bitmap or CLI fallback was used. This is static favicon verification only; no Node 22/backend/provider/ZIP acceptance is claimed. The initial untracked checks/gates-final.txt is preserved.

Commit authorization clarification — 2027-01-02: maintainer subsequently requested committing the favicon work. The pending notes above describe its earlier state; the source, build and evidence are included together in the authorized favicon commit. No new rules or API changes.
