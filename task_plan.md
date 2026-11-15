# Task Plan: Personal OS (Web + Telegram Bot)

## Goal
Deliver a working minimalist dark-mode personal productivity system for Uzbekistan where the Next.js web dashboard and a Telegram bot share one PostgreSQL database and stay synchronized.

## Current Phase
All phases complete (code + verification green; Telegram delivery requires user BOT_TOKEN/TELEGRAM_USER_ID in .env)

## Repository State
- Working tree with Phases 1–4 code complete; git initialized, zero commits (awaiting explicit commit instruction)
- Environment: Node 22.22.3, npm 10.9.8, pnpm 11.5.3, PostgreSQL 18.4 (local), Docker 29.5.3, Python 3.11, Git 2.54
- Windows / PowerShell 5.1 (no `head`/`grep`/`echo` — use PowerShell cmdlets)
- Verification green (2026-11-06): `pnpm typecheck` (4/4), `pnpm test` (82 tests, 8 files), `pnpm build` (32 route entries: 22 API + 10 pages), Phase 4 API smoke 36/36 PASS
- `next@15.5.29` is pnpm-patched (`patches/next@15.5.29.patch`, build-trace fix) — re-apply/verify after Next.js upgrades
- Zod 4.6.7: `.partial()` keeps `.default()` values — PATCH routes must use `parsePatch()` + `has(key)` from `apps/web/src/lib/api.ts` (never `data.x !== undefined`)
- `recharts` installed in apps/web (Phase 4 charts)
- Bot runs in DRY MODE without credentials (schedulers/DB logic active, no polling/send)

## Architecture (decided Phase 1)

```
personal-os/
├── apps/
│   ├── web/                 # Next.js 15 (App Router) + TS + Tailwind
│   │   ├── src/app/         # routes: dashboard, planner, notes, finance, analytics, prayers, settings, auth
│   │   ├── src/components/  # custom components (lucide-react icons, no Radix/shadcn deps)
│   │   ├── src/server/      # services (business logic), auth, api route handlers
│   │   └── src/lib/         # client helpers, i18n dictionaries, uz regions data
│   └── bot/                 # separate deployable Telegram bot + scheduler (grammy + node-cron)
├── packages/
│   ├── db/                  # Prisma schema, client, migrations, seed
│   └── core/                # shared: prayer provider adapter, zod schemas, constants, types
├── pnpm-workspace.yaml
├── .env.example
├── PROJECT_STATUS.md
├── task_plan.md / findings.md / progress.md
```

- **DB**: PostgreSQL 18 local, Prisma ORM. DB name `personal_os`.
- **Auth**: custom credentials auth — bcryptjs hashing, jose JWT in HttpOnly cookie, middleware guard, Zod-validated register/login. Multi-user capable, single deployment.
- **Prayer**: `PrayerProvider` interface in `packages/core`; `AladhanProvider` primary (verified live, no API key); DB cache; per-user manual minute corrections; source attribution in UI. No official Uzbekistan API exists (researched).
- **Bot**: grammy (long polling), authorized user ID allowlist, node-cron with Asia/Tashkent tz, idempotent `NotificationDelivery` unique keys.
- **i18n**: lightweight dictionary layer (en first; uz/ru ready).
- **Charts**: Recharts. **Validation**: Zod (shared). **Tests**: Vitest.

## Phases

### Phase 1: Inspect, Architecture, Credentials, Plan
- [x] Inspect repo (empty), tooling check
- [x] Research prayer providers; live-test AlAdhan API for UZ coordinates
- [x] Decide architecture + data model outline
- [x] Identify missing credentials
- [x] Write task_plan.md, findings.md, progress.md, PROJECT_STATUS.md
- **Status:** complete

### Phase 2: Shell, Auth, Schema, Dashboard
- [x] Scaffold pnpm workspace, Next.js app, Tailwind, base dark theme tokens
- [x] Prisma schema (all entities) + migration + local DB
- [x] Auth: register/login/logout, middleware, session
- [x] App shell: responsive sidebar, layout, settings stub
- [x] Dashboard: date, greeting, city, progress, upcoming tasks, quick-add, today summary (real data, honest empty states)
- [x] Verify: build + manual smoke test (production server: register/login/me/tasks 200/201, middleware 307)
- **Status:** complete (2026-11-06)

### Phase 3: Planner + Notes
- [x] Planner: tasks CRUD, subtasks, priorities, categories, due dates, recurrence (spawn-on-complete + cycle guards), day/week/month calendar views, routines, rescheduling, task filters (range/status/q/routine/recurring/undated)
- [x] Notes: folders (tree, rename/delete), tags, pin, search, markdown (safe escape-first renderer + preview), archive, autosave (debounced + flush-safe), note↔task links, export/import .md
- [x] Verify: typecheck/tests/build green + 44-check production API smoke (recurrence spawn, endAt guard, cycle 400s, notes/folders/tags CRUD, page + middleware redirects); data cleanup done
- **Status:** complete (2026-11-06)

### Phase 4: Finance + Analytics
- [x] Transactions CRUD + filters (type/range/category/q/method), recurring transactions with lazy materialization on read, budgets (daily/weekly/monthly, overall + per-category, app-level upsert), finance categories (CRUD, seeded system set on register)
- [x] Analytics: real Recharts (income vs expense bars, spending donut, budget vs actual, 8-week task completion, task status bars) + finance summary; empty states honest
- [x] Verify: typecheck/tests/build green + 36-check production API smoke (materialization spawn, budget upsert, null merchant/note, analytics shape, pages + middleware); data cleanup done
- **Status:** complete (2026-11-06)

### Phase 5: Uzbekistan Regions + Prayer Provider
- [x] 14 regions + cities data, selection UI, persist preference
- [x] PrayerProvider adapter + AladhanProvider + DB cache + attribution UI
- [x] Calculation method, Asr madhhab, manual corrections config
- [x] Prayer logs
- [x] Live API + cached/stale fallback
- **Status:** complete

### Phase 6: Telegram Bot
- [x] Bot service: auth via TELEGRAM_USER_ID, commands (/start /today /tasks /addtask /done /note /expense /budget /prayer /week /month /help, /link)
- [x] Shared DB writes; add flows with validation + confirmation
- [x] Scheduler: daily agenda, prayer notifications (lead times, quiet hours), task reminders, evening review; idempotent NotificationDelivery keys
- [x] Security: no secrets in client, private-chat only for financial data; dry mode without BOT_TOKEN
- [x] Verify: interface ready; live Telegram delivery requires user BOT_TOKEN + TELEGRAM_USER_ID
- **Status:** complete (dry mode)

### Phase 7: Reviews, Export, Testing, Polish
- [x] Monthly review generation from real data + manual reflections
- [x] Data export/backup (JSON), import
- [x] Unit tests (core), rate limiting, error handling, logging
- [x] PROJECT_STATUS.md + run commands
- **Status:** complete

## Key Questions
1. Official Uzbekistan prayer API? → Answered: none found; AlAdhan used + disclosed + manually adjustable.
2. Bot credentials? → BOT_TOKEN + TELEGRAM_USER_ID missing (Phase 6); bot code will support them via env.
3. Auth approach? → Answered: custom JWT cookie auth (no NextAuth beta churn).

## Decisions Made
| Decision | Rationale |
|----------|-----------|
| pnpm monorepo: apps/web, apps/bot, packages/db, packages/core | Separate deployable bot sharing DB + logic; clear module boundaries |
| Next.js 15 App Router + Tailwind + shadcn-style components | Spec-aligned, custom dark minimalist design, no heavyweight lib |
| Custom auth (bcryptjs + jose cookie JWT) | Full control, testable, no beta dependency risk |
| Prisma + local PostgreSQL 18 | Spec-suggested ORM; local DB needs no external credential |
| AlAdhan API behind PrayerProvider interface | Live-verified, free, no key, method/school/tune support; replaceable |
| grammy + node-cron (Asia/Tashkent) in apps/bot | Reliable polling; tz-aware scheduling; idempotent delivery records |
| Zod schemas in packages/core | Server-side validation shared web+bot |
| Recharts | Reliable React charts |
| Lightweight dictionary i18n | en now, uz/ru ready without heavy lib |

## Errors Encountered
| Error | Attempt | Resolution |
|-------|---------|------------|
| PowerShell lacks head/echo | 1 | Use Invoke-RestMethod / Select-Object |
| `next build` EPERM: `scandir 'C:\Users\computerland\Application Data'` | 4 | Root-caused: @vercel/nft statically evaluates `os.homedir()` inside Prisma's generated client and globs the home dir; fixed with `pnpm patch next@15.5.29` adding outside-tracing-root ignore in TraceEntryPointsPlugin |
| Unit tests found `tashkentDayEnd` off by one month (`Date.UTC(y, m, d)`) | 1 | Fixed to `Date.UTC(y, m - 1, d + 1)` in packages/core/src/dates.ts |
| PS WebRequestSession drops `Secure` cookies over http:// | 1 | Smoke tests with `curl.exe -c/-b` cookie jar |
| PS→curl `-d "{...}"` quoting mangles JSON | 1 | Write body to file, pass `--data-binary @file` |
| Zod 4 `.partial()` keeps `.default()` — partial PATCH overwrote DB with create-defaults (recurrenceUnit→NONE, title→""); blocked spawn-on-complete | 1 | Added `parsePatch()` returning raw-key `has()` in `apps/web/src/lib/api.ts`; tasks + notes PATCH routes use it. Pattern: always use `has("field")`, never `data.field !== undefined` |
| Smoke sent `+05:00` offsets; `z.iso.datetime()` (v4) rejects non-`Z` | 1 | Send UTC `...Z` strings (matches `toISOString()`); script-only issue — app already sends Z |
| `@($null).Count -eq 1` is true in PowerShell (false PASS in smoke) | 1 | Count with `@($x \| Where-Object { $_ }).Count` helper |
| `transactionSchema.merchant/note` were `.optional()` but the finance dialog sends `null` to clear → 400 on save | 1 | Changed to `.nullish()` in packages/core/schemas.ts (allows explicit clear; PATCH routes already use `?? null` with `has()`) |
| PS 5.1 drops empty-string native args (`-w ""`) → curl "no URL specified" + `NativeCommandError` aborted smoke under `$ErrorActionPreference = "Stop"` | 1 | Parse redirect `Location` from a `-D header.txt` file instead of empty `-w`; do not redirect curl stderr with `2>$null` under Stop |
| `Set-Content -Encoding utf8NoBOM` unsupported in PS 5.1 (binding error) | 1 | Use a tiny node script (or `[IO.File]::WriteAllText`) for UTF8-no-BOM file rewrites |
| finance tests: formatAmount expected "12.5" vs impl "12.50"; Tashkent wall-clock read-back double-subtracted 5h | 1 | Dropped `minimumFractionDigits` (max 2 only); read wall time with +5h from stored instant |

## Notes
- Update phase status as you progress; re-read this plan before major decisions; log all errors.
- Never fake data/integrations. Empty states must be honest. Prayer times always show source.
