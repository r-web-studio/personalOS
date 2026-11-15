# PROJECT_STATUS — Personal OS

> Updated after each phase. Resume development by reading this file + `task_plan.md`.

## Current Phase
**All phases complete (Phases 1–7).** Telegram live delivery requires user-provided `BOT_TOKEN` + `TELEGRAM_USER_ID` in `.env` (bot runs in dry mode without them).

## What Works
- Phase 1: repository inspected, architecture decided, prayer provider research verified against live API, planning files created.
- Phase 2: complete auth (register/login/logout/me, JWT HttpOnly cookie, middleware guard with `?next=`, rate limiting), full Prisma schema on local PostgreSQL 18, app shell (sidebar/layout), dashboard with greeting/today's tasks/quick-add/progress, settings page, tasks/preferences/profile APIs.
- Phase 3: **Planner** — day/week/month views, month calendar grid, task editor (priority, categories w/ inline create, due date/time, recurrence unit/interval/weekdays/end date, routine flag, subtasks), spawn-next-occurrence on completion (+ cycle guards, recurrenceEndAt), filters (range/status/search/routine/recurring/undated), Overdue/Scheduled/Unscheduled/Routines sections. **Notes** — folder tree (create/rename/delete, notes move to Inbox on delete), tags with counts + filtering, search, pin/archive, markdown write/preview (safe escape-first renderer), debounced autosave that flushes on note switch, note↔task linking, export .md + import .md/.txt.
- Phase 4: **Finance** — transactions CRUD with filters (type/range/category/search/method), recurring transactions (lazy materialization on read), budgets (daily/weekly/monthly, overall or per-category, spent vs limit progress, app-level upsert), finance categories (seeded at register), month summary cards. **Analytics** — Recharts charts (income vs expense, spending donut, budget vs actual, 8-week task completion, task status) with honest empty states.
- Phase 5: **Uzbekistan regions + Prayer** — 14 regions/cities data in `packages/core`, location selection persisted in preferences/settings, `PrayerProvider` + `AlAdhanProvider` behind adapter, DB-cached schedules (`PrayerSchedule`) with stale fallback, method/Asr madhhab config, per-prayer manual minute overrides, prayer logs, `/prayers` UI with timings/logging/corrections and source attribution.
- Phase 6: **Telegram bot** (`apps/bot`, grammy + node-cron, Asia/Tashkent) — authorized-user middleware, `/link`, `/start|help|today|tasks|addtask|done|note|expense|budget|prayer|week|month`; shared Prisma DB writes; idempotent `NotificationDelivery` for daily agenda, prayer reminders (lead times, quiet hours), task reminders, evening review; financial commands private-chat only; **dry mode** when `BOT_TOKEN`/`TELEGRAM_USER_ID` missing (schedulers/DB logic run, no polling/send).
- Phase 7: **Reviews/Export/Polish** — monthly review generation from real DB data + manual reflections (`/reviews`, `/api/reviews`), JSON export/import (`/api/export`, `/api/import`, settings UI), Vitest coverage in `packages/core`, rate limiting, centralized API error handling/logging.

## What Is Missing / Blocked (user action)
- **Live Telegram delivery**: set `BOT_TOKEN` (from @BotFather) and `TELEGRAM_USER_ID` in `.env`. Bot code is complete and safe in dry mode without them.
- No other external API keys required (AlAdhan is keyless; PostgreSQL is local).

## Maintenance Notes
- `next@15.5.29` is pnpm-patched (`patches/next@15.5.29.patch`, build-trace/home-dir fix). Re-verify after Next.js upgrades.
- PATCH routes must use `parsePatch()` + `has(key)` (`apps/web/src/lib/api.ts`) — Zod 4 `.partial()` keeps `.default()` values.
- `recharts` is used in analytics/finance views.

## How to Run
```powershell
# install
pnpm install
# database (ensure PostgreSQL is running; create DB personal_os if needed)
pnpm db:generate ; pnpm db:push
# dev web
pnpm --filter web dev
# dev bot (dry mode without credentials; live with BOT_TOKEN + TELEGRAM_USER_ID in .env)
pnpm --filter bot dev
# verification
pnpm typecheck ; pnpm test ; pnpm build
# production
pnpm build ; pnpm start
```

## Architecture Snapshot
- pnpm monorepo: `apps/web` (Next.js 15 + Tailwind), `apps/bot` (grammy + node-cron), `packages/db` (Prisma), `packages/core` (prayer adapter, zod, constants, date/recurrence/finance/markdown helpers, Uzbekistan data).
- Auth: custom JWT HttpOnly cookie (bcryptjs + jose). Middleware guards app routes incl. `/reviews`.
- Prayer: AlAdhan API behind `PrayerProvider`, DB cache + stale fallback, manual corrections, source attribution.
- Timezone: Asia/Tashkent everywhere. Currency: UZS.
- Tests: Vitest in `packages/core` (86 tests).

## Phase Log
| Phase | Status | Date |
|-------|--------|------|
| 1 — Inspect/Architecture/Plan | complete | 2026-11-06 |
| 2 — Shell/Auth/Schema/Dashboard | complete | 2026-11-06 |
| 3 — Planner/Notes | complete | 2026-11-06 |
| 4 — Finance/Analytics | complete | 2026-11-06 |
| 5 — Regions/Prayer provider | complete | 2026-11-08 |
| 6 — Telegram bot | complete (dry mode; live needs credentials) | 2026-11-08 |
| 7 — Reviews/Export/Testing/Polish | complete | 2026-11-08 |
