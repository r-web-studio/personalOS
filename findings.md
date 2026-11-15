# Findings & Decisions — Personal OS

## Requirements (summary of user spec)
- Dark minimalist Personal OS: Dashboard, Prayer times (14 UZ regions), Planner, Notes, Finance, Analytics, Telegram bot, Settings.
- Shared DB between web and bot; Asia/Tashkent timezone; UZS currency; English first (uz/ru ready).
- No fake data, no fake integrations, no secrets in frontend; disclose prayer provider; manual corrections supported.
- Small testable phases; PROJECT_STATUS.md maintained; exact terminal commands for install/run/migrate/test/deploy.

## Research Findings

### Prayer time providers (2026-11-06)
- **No official Uzbekistan government/muftiyat public API found.** All major sites (TimesPrayer, MuslimPro, IslamicFinder, Tawkit, Salahtimes) compute times via calculation methods; regional convention defaults to **Muslim World League (MWL)** with Shafi Asr; some use Karachi.
- **AlAdhan API (api.aladhan.com)** — LIVE-TESTED and verified:
  - `GET /v1/timings/06-11-2026?latitude=41.2995&longitude=69.2401&method=3&school=0` → Fajr 05:26, Sunrise 07:00, Dhuhr 12:07, Asr 14:51, Maghrib 17:13, Isha 18:42; `meta.timezone = Asia/Tashkent`.
  - `GET /v1/calendar/2026/11?latitude=39.6542&longitude=66.9758&method=3&school=0` → 30 days with `(+05)` offsets. Works.
  - No API key required. Supports `method` (3=MWL, 1=Karachi, 2=ISNA, 5=Egyptian...), `school` (0=Shafi, 1=Hanafi), `tune` (per-prayer minute offsets), `method=99` custom.
- UmmahAPI (ummahapi.com) — free, no key, secondary candidate.
- Cross-check: MWL Tashkent Fajr ~05:24–05:26 across providers for early Nov 2026 — consistent.

### Environment
- Windows PowerShell 5.1: no `head`/`grep`/`echo`; use `Invoke-RestMethod`, `Select-Object -First`, etc.
- Node 22.22.3, pnpm 11.5.3, PostgreSQL 18.4 local (`psql`), Docker available, Python 3.11.
- Repo `D:\codes and etc\newey-todo-listet`: git master branch, zero commits, full Phase 1–4 working tree (generated Prisma client + .env gitignored).

## Technical Decisions
| Decision | Rationale |
|----------|-----------|
| AlAdhan as primary prayer provider behind `PrayerProvider` interface | Verified live; free; method/school/tune; replaceable; must display source attribution |
| Store region/city coordinates as curated constants (14 regions + major cities) | Deterministic, no geocoding dependency; district-level list curated |
| Cache prayer times in DB per (location, date, method, school) | Offline resilience; serve stale-with-flag if provider down; never invent |
| Manual corrections = per-user per-prayer minute offsets applied over provider times | Spec requirement; shown in UI as "adjusted" |
| Custom JWT cookie auth (jose + bcryptjs) | Control, testability, avoids NextAuth beta churn |
| Long polling for bot (not webhook) for MVP | No public HTTPS endpoint needed locally; secure enough with TLS-optional local dev; webhook can be added later |
| Notification idempotency: unique (userId, type, date, slot) in NotificationDelivery | Prevent duplicate scheduled notifications |
| Recurring transactions = template row + lazy materialization on read (clone due occurrences, advance `nextOccurrenceAt` past now, bounded) | Balances/aggregates never miss scheduled payments; no cron needed for correctness (bot scheduler can call the same helper later) |
| Budget uniqueness enforced at app level (`findFirst` + update/create) for (userId, period, categoryId) | Postgres treats NULL `categoryId` as distinct in unique indexes → DB unique would NOT prevent duplicate "overall" budgets |

## Issues Encountered
| Issue | Resolution |
|-------|------------|
| PowerShell missing unix tools | Use PowerShell-native cmdlets |
| `next build` EPERM: @vercel/nft static-evaluates `os.homedir()` inside Prisma's generated client (dotenv `~` expansion helper) and globs the whole user home dir; fails on Windows junctions (`Application Data`) | `pnpm patch next@15.5.29`: TraceEntryPointsPlugin ignoreFn now ignores absolute paths outside `outputFileTracingRoot` (mirrors Next's own `collect-build-traces` logic). Re-verify patch on Next upgrades |
| `tashkentDayEnd` returned +1 month instead of +1 day (`Date.UTC(y, m, d)` with 1-based month) | Fixed to `Date.UTC(y, m - 1, d + 1)`; caught by new unit test |
| PS `WebRequestSession` won't store `Secure` cookies over `http://` → false 401s in smoke tests | Use `curl.exe -c jar / -b jar` |
| Quoting JSON for curl from PowerShell (`-d "{...}"`) mangles quotes → 400 Invalid JSON | Write body to file, pass `--data-binary @file` |
| **Zod 4 `.partial()` keeps `.default()`** — `taskCreateSchema.partial().parse({})` returned `{priority:"MEDIUM", recurrenceUnit:"NONE", …}`; PATCH routes using `data.x !== undefined` overwrote DB with defaults (toggling status wiped a task's recurrence → spawn-on-complete silently skipped). Same trap on `noteSchema.partial()` (title/content/tags reset) | Added `parsePatch()` in `apps/web/src/lib/api.ts` returning raw-body key `has()`; PATCH routes must check `has("field")`. Unit-proven: `z.object({a:z.string().default("x")}).partial().parse({})` → `{a:"x"}` on zod 4.6.7 |
| `z.iso.datetime()` (Zod 4) rejects `+05:00` offsets, accepts only `Z` | Send `toISOString()` UTC strings everywhere (app already did; smoke script fixed) |
| PowerShell `@($null).Count -eq 1` is `$true` → false PASS in smoke assertions | Count via `@($x \| Where-Object { $_ }).Count` |
| Zod `.optional()` rejects explicit `null` — a form that sends `merchant: null` to CLEAR a field gets 400; `.optional()` only means "key may be absent" | Use `.nullish()` for clearable (nullable in DB) fields; PATCH routes already pair `has("field")` with `data.field ?? null` |
| Postgres unique index treats NULLs as distinct → `unique(userId, period, categoryId)` allows unlimited duplicate overall budgets (`categoryId = NULL`) | Enforce that uniqueness at app level (findFirst → update-or-create) |
| PS 5.1 drops empty-string args to native exes (`curl -w ""` → URL eaten → "no URL specified"), and `NativeCommandError` aborts scripts under `$ErrorActionPreference = "Stop"` | Avoid empty native args; parse redirects from `-D header.txt`; never `2>$null` on curl under Stop |
| `Set-Content -Encoding utf8NoBOM` does not exist in PS 5.1 (binding error, command never runs) | Use `node` scripts or `[IO.File]::WriteAllText` for UTF8-without-BOM writes |

## Resources
- AlAdhan docs: https://api.aladhan.com/v1/documentation , https://aladhan.com/calculation-methods
- Prisma + Next.js patterns (known)
- grammy.org (Telegram bot framework)
