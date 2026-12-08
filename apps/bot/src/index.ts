import dotenv from "dotenv";
import path from "node:path";
import { Bot, type Context } from "grammy";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config();
import { prisma } from "@personal-os/db";
import {
  aladhanProvider,
  type PrayerProviderOptions,
  resolveLocation,
  nextDueAfter,
  recurrenceAnchor,
  addDaysKey,
  weekdayMon0,
  tashkentDayKey,
  tashkentDayStart,
  tashkentDayEnd,
  tashkentParts,
  tashkentInstant,
  hhmmToMinutes,
  minutesToHHMM,
  inQuietHours,
  formatMoney,
} from "@personal-os/core";
import cron from "node-cron";

// --- Configuration & Dry Mode Support ---

const rawToken = process.env.BOT_TOKEN?.trim();
const rawUserId = process.env.TELEGRAM_USER_ID?.trim();
const authorizedId = rawUserId && !isNaN(Number(rawUserId)) ? Number(rawUserId) : null;
const isConfigured = Boolean(rawToken && authorizedId);

if (!isConfigured) {
  console.log(
    "[bot] Notice: BOT_TOKEN and/or TELEGRAM_USER_ID not configured.\n" +
      "[bot] Personal OS Telegram bot is running in DRY MODE.\n" +
      "[bot] Schedulers and DB background routines are active. Polling is disabled until credentials are set in .env.",
  );
}

const bot = isConfigured ? new Bot(rawToken!) : null;

const HELP_TEXT =
  "✨ *Personal OS Telegram Bot*\n\n" +
  "Stay organized and synced with your Personal OS dashboard:\n\n" +
  "📅 *Daily & Tasks*\n" +
  "• `/today` — Today's agenda, tasks & prayer times\n" +
  "• `/tasks` — List pending & active tasks\n" +
  "• `/addtask <title> [priority] [due]` — Create a new task\n" +
  "• `/done <task_id>` — Mark a task complete\n" +
  "• `/note <text>` — Quick note capture\n\n" +
  "💰 *Finance (Private Chat Only)*\n" +
  "• `/expense <amount> <category> [method]` — Log an expense\n" +
  "• `/budget` — Check daily & monthly budget progress\n\n" +
  "🕋 *Prayer & Reviews*\n" +
  "• `/prayer` — Today's prayer times for your region\n" +
  "• `/week` — Weekly overview & task completions\n" +
  "• `/month` — Monthly productivity & finance summary\n\n" +
  "🔗 *Account*\n" +
  "• `/link <email>` — Link your Telegram to your web account\n" +
  "• `/help` — Show this guide";

// --- Middleware: Authorized User Only ---

if (bot && authorizedId) {
  bot.use(async (ctx, next) => {
    if (ctx.from?.id !== authorizedId) {
      return ctx.reply("⛔ You are not authorized to use this Personal OS bot instance.");
    }
    await next();
  });
}

// --- Helpers ---

async function requireUser(ctx: Context) {
  const telegramIdStr = String(ctx.from?.id);
  let user = await prisma.user.findFirst({
    where: {
      OR: [{ telegramChatId: telegramIdStr }, { telegramUserId: telegramIdStr }],
    },
  });

  // Auto-link if only 1 user exists in the database
  if (!user) {
    const totalUsers = await prisma.user.count();
    if (totalUsers === 1) {
      const soleUser = await prisma.user.findFirst();
      if (soleUser) {
        user = await prisma.user.update({
          where: { id: soleUser.id },
          data: {
            telegramChatId: telegramIdStr,
            telegramUserId: telegramIdStr,
          },
        });
      }
    }
  }

  if (!user) {
    await ctx.reply(
      "Your Telegram account is not connected to a Personal OS account.\n\n" +
        "To connect:\n" +
        "1. Send `/link <your_email>` in this chat\n" +
        "2. Or enter your Telegram ID in Settings on the web app.",
      { parse_mode: "Markdown" },
    );
    return null;
  }
  return user;
}

async function resolveUserLocation(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      preferences: {
        select: {
          regionCode: true,
          cityCode: true,
          prayerMethodId: true,
          asrMadhhab: true,
        },
      },
    },
  });
  const prefs = user?.preferences;
  const methodId = prefs?.prayerMethodId ?? 3;
  const school = prefs?.asrMadhhab === "HANAFI" ? 1 : 0;
  const options: PrayerProviderOptions = { methodId, school };

  let location: { lat: number; lng: number; locationKey: string } | null = null;
  if (prefs?.regionCode && prefs?.cityCode) {
    const resolved = resolveLocation(prefs.regionCode, prefs.cityCode);
    if (resolved) {
      location = { lat: resolved.lat, lng: resolved.lng, locationKey: resolved.locationKey };
    }
  }
  if (!location) {
    const fallback = resolveLocation("TASHKENT_CITY", "tashkent")!;
    location = { lat: fallback.lat, lng: fallback.lng, locationKey: fallback.locationKey };
  }
  return { location, options, prefs };
}

// --- Idempotent Notification Sender ---

async function sendNotification(
  userId: string,
  chatId: string,
  type: "DAILY_AGENDA" | "PRAYER" | "TASK_REMINDER" | "EVENING_REVIEW" | "BUDGET_ALERT",
  slot: Date,
  dedupeKey: string,
  text: string,
  quietCheck?: { start: string; end: string; nowMin: number },
) {
  try {
    const existing = await prisma.notificationDelivery.findUnique({
      where: { dedupeKey },
    });
    if (existing && (existing.status === "SENT" || existing.status === "SKIPPED_QUIET")) {
      return;
    }

    if (quietCheck && inQuietHours(quietCheck.nowMin, quietCheck.start, quietCheck.end)) {
      await prisma.notificationDelivery.upsert({
        where: { dedupeKey },
        create: {
          userId,
          type,
          slot,
          dedupeKey,
          status: "SKIPPED_QUIET",
        },
        update: {
          status: "SKIPPED_QUIET",
        },
      });
      return;
    }

    if (bot) {
      await bot.api.sendMessage(chatId, text, { parse_mode: "Markdown" });
    } else {
      console.log(`[bot dry-mode] Send [${type}] to chatId ${chatId}:\n${text}`);
    }

    await prisma.notificationDelivery.upsert({
      where: { dedupeKey },
      create: {
        userId,
        type,
        slot,
        dedupeKey,
        status: "SENT",
        sentAt: new Date(),
      },
      update: {
        status: "SENT",
        sentAt: new Date(),
        error: null,
      },
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error(`[bot] failed to send notification [${type}] to user ${userId}:`, errMsg);
    await prisma.notificationDelivery.upsert({
      where: { dedupeKey },
      create: {
        userId,
        type,
        slot,
        dedupeKey,
        status: "FAILED",
        error: errMsg,
      },
      update: {
        status: "FAILED",
        error: errMsg,
      },
    });
  }
}

// --- Command Handlers ---

if (bot) {
  bot.command("start", async (ctx) => {
    await ctx.reply(HELP_TEXT, { parse_mode: "Markdown" });
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(HELP_TEXT, { parse_mode: "Markdown" });
  });

  bot.command("link", async (ctx) => {
    const text = ctx.message?.text?.trim() ?? "";
    const parts = text.split(/\s+/).slice(1);
    if (parts.length === 0) {
      return ctx.reply("Usage: `/link <your_email>`\nExample: `/link user@example.com`", {
        parse_mode: "Markdown",
      });
    }

    const email = parts[0].toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return ctx.reply(`❌ No user found with email "${email}". Register on the web app first.`);
    }

    const telegramIdStr = String(ctx.from?.id);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        telegramChatId: telegramIdStr,
        telegramUserId: telegramIdStr,
      },
    });

    await ctx.reply(
      `✅ Connected Telegram to *${user.email}* (${user.name || "User"})!\n` +
        `Type /today to view your agenda or /help to see all commands.`,
      { parse_mode: "Markdown" },
    );
  });

  bot.command("today", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const todayKey = tashkentDayKey();
      const dayStart = tashkentDayStart(todayKey);
      const dayEnd = tashkentDayEnd(todayKey);

      const [tasks, userPrefs] = await Promise.all([
        prisma.task.findMany({
          where: {
            userId: user.id,
            dueDate: { gte: dayStart, lt: dayEnd },
            status: { not: "CANCELLED" },
          },
          orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
        }),
        prisma.preferences.findUnique({ where: { userId: user.id } }),
      ]);

      const { location, options } = await resolveUserLocation(user.id);
      const [y, m, d] = todayKey.split("-").map(Number);
      const targetDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      const prayerResult = await aladhanProvider.getDay(targetDate, location, options);

      let msg = `📅 *Today's Agenda (${todayKey})*\n\n`;

      msg += `📋 *Tasks (${tasks.length})*\n`;
      if (tasks.length === 0) {
        msg += `_No tasks scheduled for today._\n`;
      } else {
        for (const t of tasks) {
          const icon =
            t.status === "COMPLETED"
              ? "✅"
              : t.priority === "URGENT"
                ? "🚨"
                : t.priority === "HIGH"
                  ? "🔴"
                  : "•";
          const timeStr =
            t.hasDueTime && t.dueDate
              ? ` (${new Date(t.dueDate).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" })})`
              : "";
          msg += `${icon} ${t.title}${timeStr}\n`;
        }
      }

      msg += `\n🕋 *Prayer Times*\n`;
      msg += `Fajr: ${prayerResult.timings.fajr} · Dhuhr: ${prayerResult.timings.dhuhr} · Asr: ${prayerResult.timings.asr} · Maghrib: ${prayerResult.timings.maghrib} · Isha: ${prayerResult.timings.isha}\n`;

      if (userPrefs?.budgetInDailyMessage) {
        const todayExpense = await prisma.transaction.aggregate({
          where: { userId: user.id, type: "EXPENSE", occurredAt: { gte: dayStart, lt: dayEnd } },
          _sum: { amount: true },
        });
        const spent = Number(todayExpense._sum.amount ?? 0);
        msg += `\n💸 *Today's Total Spend:* ${formatMoney(spent)}\n`;
      }

      await ctx.reply(msg, { parse_mode: "Markdown" });
    } catch (e) {
      console.error("[bot] /today error:", e);
      await ctx.reply("Sorry, failed to load today's agenda. Please try again.");
    }
  });

  bot.command("tasks", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const tasks = await prisma.task.findMany({
        where: { userId: user.id, status: { not: "CANCELLED" } },
        orderBy: [{ status: "asc" }, { priority: "desc" }, { dueDate: "asc" }],
        take: 25,
      });

      if (tasks.length === 0) {
        return ctx.reply("You have no tasks yet. Add one with `/addtask <title>`", {
          parse_mode: "Markdown",
        });
      }

      let msg = `📋 *Your Tasks (${tasks.length}):*\n\n`;
      for (const t of tasks) {
        const icon = t.status === "COMPLETED" ? "✅" : t.status === "IN_PROGRESS" ? "🔄" : "⏳";
        const due = t.dueDate
          ? ` · _${new Date(t.dueDate).toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" })}_`
          : "";
        msg += `${icon} \`${t.id}\`: *${t.title}* [${t.priority}]${due}\n`;
      }
      msg += `\n_Mark any task done with \`/done <id>\`_`;

      await ctx.reply(msg, { parse_mode: "Markdown" });
    } catch (e) {
      console.error("[bot] /tasks error:", e);
      await ctx.reply("Sorry, failed to fetch tasks. Please try again.");
    }
  });

  bot.command("addtask", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const text = ctx.message?.text?.trim() ?? "";
      const raw = text.replace(/^\/addtask\s*/i, "").trim();
      if (!raw) {
        return ctx.reply(
          "Usage: `/addtask <title> [priority: LOW|MEDIUM|HIGH|URGENT] [due: YYYY-MM-DD or YYYY-MM-DD HH:MM]`\n\n" +
            "Examples:\n" +
            "• `/addtask Buy fresh groceries at market`\n" +
            "• `/addtask Submit quarterly report HIGH`\n" +
            "• `/addtask Doctor appointment URGENT 2026-11-10 15:30`",
          { parse_mode: "Markdown" },
        );
      }

      const tokens = raw.split(/\s+/);
      let priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT" = "MEDIUM";
      let dueDate: Date | undefined;
      let hasDueTime = false;

      const validPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
      let endIdx = tokens.length;

      const lastToken = tokens[endIdx - 1];
      const secondLastToken = tokens[endIdx - 2];

      if (
        secondLastToken &&
        /^\d{4}-\d{2}-\d{2}$/.test(secondLastToken) &&
        /^\d{1,2}:\d{2}$/.test(lastToken)
      ) {
        const [y, m, d] = secondLastToken.split("-").map(Number);
        const [hh, mm] = lastToken.split(":").map(Number);
        dueDate = tashkentInstant(y, m, d, hh, mm);
        hasDueTime = true;
        endIdx -= 2;
      } else if (lastToken && /^\d{4}-\d{2}-\d{2}$/.test(lastToken)) {
        const [y, m, d] = lastToken.split("-").map(Number);
        dueDate = tashkentInstant(y, m, d, 12, 0);
        hasDueTime = false;
        endIdx -= 1;
      }

      if (endIdx > 0 && validPriorities.includes(tokens[endIdx - 1].toUpperCase() as any)) {
        priority = tokens[endIdx - 1].toUpperCase() as any;
        endIdx -= 1;
      }

      const title = tokens.slice(0, endIdx).join(" ").trim();
      if (!title) {
        return ctx.reply("Please specify a task title.");
      }

      const task = await prisma.task.create({
        data: {
          userId: user.id,
          title,
          priority,
          status: "PENDING",
          dueDate: dueDate ?? null,
          hasDueTime,
        },
      });

      const dueStr = dueDate
        ? `\nDue: ${dueDate.toLocaleString("en-US", { timeZone: "Asia/Tashkent" })}`
        : "";
      await ctx.reply(
        `✅ Task added: "*${task.title}*" (Priority: ${task.priority})${dueStr}\nID: \`${task.id}\``,
        { parse_mode: "Markdown" },
      );
    } catch (e) {
      console.error("[bot] /addtask error:", e);
      await ctx.reply("Failed to add task. Please try again.");
    }
  });

  bot.command("done", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const text = ctx.message?.text?.trim() ?? "";
      const args = text.split(/\s+/).slice(1);
      if (args.length === 0) {
        const pending = await prisma.task.findMany({
          where: { userId: user.id, status: { not: "COMPLETED" } },
          orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
          take: 10,
        });
        if (pending.length === 0) {
          return ctx.reply("No pending tasks to complete!");
        }
        let msg = "Usage: `/done <task_id>`\n\nPending tasks:\n";
        for (const t of pending) {
          msg += `• \`${t.id}\`: ${t.title} (${t.priority})\n`;
        }
        return ctx.reply(msg, { parse_mode: "Markdown" });
      }

      const taskId = args[0].replace(/^#/, "");
      const task = await prisma.task.findFirst({
        where: { id: taskId, userId: user.id },
      });
      if (!task) {
        return ctx.reply(`Task "${taskId}" not found.`);
      }

      const now = new Date();
      await prisma.task.update({
        where: { id: task.id },
        data: { status: "COMPLETED", completedAt: now },
      });

      let spawnedMsg = "";
      if (task.recurrenceUnit !== "NONE" && task.dueDate) {
        const anchor = recurrenceAnchor(task.dueDate, now);
        const next = nextDueAfter(
          anchor,
          task.recurrenceUnit,
          task.recurrenceInterval,
          task.recurrenceDays ?? [],
        );
        if (next && (!task.recurrenceEndAt || next <= task.recurrenceEndAt)) {
          const nextTask = await prisma.task.create({
            data: {
              userId: user.id,
              title: task.title,
              description: task.description,
              priority: task.priority,
              categoryId: task.categoryId,
              color: task.color,
              dueDate: next,
              hasDueTime: task.hasDueTime,
              recurrenceUnit: task.recurrenceUnit,
              recurrenceInterval: task.recurrenceInterval,
              recurrenceDays: task.recurrenceDays ?? [],
              recurrenceEndAt: task.recurrenceEndAt,
              seriesId: task.seriesId ?? task.id,
              isRoutine: task.isRoutine,
            },
          });
          spawnedMsg = `\n🔄 Next occurrence spawned: "${nextTask.title}" due ${next.toLocaleDateString("en-US", { timeZone: "Asia/Tashkent" })}`;
        }
      }

      await ctx.reply(`✅ Marked as completed: "*${task.title}*"${spawnedMsg}`, {
        parse_mode: "Markdown",
      });
    } catch (e) {
      console.error("[bot] /done error:", e);
      await ctx.reply("Failed to complete task. Please try again.");
    }
  });

  bot.command("note", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const text = ctx.message?.text?.trim() ?? "";
      const content = text.replace(/^\/note\s*/i, "").trim();
      if (!content) {
        return ctx.reply(
          "Usage: `/note <content>`\nExample: `/note Remember to buy milk on the way home`",
          { parse_mode: "Markdown" },
        );
      }

      const lines = content.split("\n");
      const firstLine = lines[0].slice(0, 40);
      const title = firstLine.length < lines[0].length ? `${firstLine}…` : firstLine;

      const note = await prisma.note.create({
        data: {
          userId: user.id,
          title,
          content,
        },
      });

      await ctx.reply(`📝 Note saved: "*${note.title}*"`, { parse_mode: "Markdown" });
    } catch (e) {
      console.error("[bot] /note error:", e);
      await ctx.reply("Failed to save note. Please try again.");
    }
  });

  bot.command("expense", async (ctx) => {
    if (ctx.chat?.type !== "private") {
      return ctx.reply("🔒 Financial commands can only be used in private chat for security.");
    }
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const text = ctx.message?.text?.trim() ?? "";
      const args = text.split(/\s+/).slice(1);
      if (args.length < 2) {
        return ctx.reply(
          "Usage: `/expense <amount> <category> [method: CASH|CARD|TRANSFER|OTHER]`\n\n" +
            "Examples:\n" +
            "• `/expense 45000 Food CARD`\n" +
            "• `/expense 15000 Transport CASH`\n" +
            "• `/expense 120000 Shopping`",
          { parse_mode: "Markdown" },
        );
      }

      const rawAmount = args[0].replace(/,/g, "");
      const amount = Number(rawAmount);
      if (isNaN(amount) || amount <= 0) {
        return ctx.reply("Please provide a valid positive amount.");
      }

      const categoryName = args[1];
      const methodArg = args[2]?.toUpperCase();
      const paymentMethod = ["CASH", "CARD", "TRANSFER", "OTHER"].includes(methodArg ?? "")
        ? (methodArg as "CASH" | "CARD" | "TRANSFER" | "OTHER")
        : "CASH";

      let category = await prisma.category.findFirst({
        where: {
          userId: user.id,
          name: { equals: categoryName, mode: "insensitive" },
          kind: "EXPENSE",
        },
      });

      if (!category) {
        category = await prisma.category.create({
          data: {
            userId: user.id,
            name: categoryName,
            kind: "EXPENSE",
            color: "#E8A87C",
          },
        });
      }

      await prisma.transaction.create({
        data: {
          userId: user.id,
          type: "EXPENSE",
          amount,
          currency: "UZS",
          occurredAt: new Date(),
          categoryId: category.id,
          paymentMethod,
        },
      });

      await ctx.reply(
        `💸 Logged expense: *${formatMoney(amount)}* · ${category.name} (${paymentMethod})`,
        { parse_mode: "Markdown" },
      );
    } catch (e) {
      console.error("[bot] /expense error:", e);
      await ctx.reply("Failed to log expense. Please try again.");
    }
  });

  bot.command("budget", async (ctx) => {
    if (ctx.chat?.type !== "private") {
      return ctx.reply("🔒 Financial commands can only be used in private chat for security.");
    }
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const todayKey = tashkentDayKey();
      const dayStart = tashkentDayStart(todayKey);
      const dayEnd = tashkentDayEnd(todayKey);

      const { year, month } = tashkentParts();
      const monthStart = tashkentInstant(year, month, 1, 0, 0);
      const monthEnd = tashkentInstant(year, month + 1, 1, 0, 0);

      const [dailyBudgets, monthlyBudgets, todayExpense, monthExpense] = await Promise.all([
        prisma.budget.findMany({
          where: { userId: user.id, period: "DAILY" },
          include: { category: true },
        }),
        prisma.budget.findMany({
          where: { userId: user.id, period: "MONTHLY" },
          include: { category: true },
        }),
        prisma.transaction.aggregate({
          where: { userId: user.id, type: "EXPENSE", occurredAt: { gte: dayStart, lt: dayEnd } },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: { userId: user.id, type: "EXPENSE", occurredAt: { gte: monthStart, lt: monthEnd } },
          _sum: { amount: true },
        }),
      ]);

      const todaySpent = Number(todayExpense._sum.amount ?? 0);
      const monthSpent = Number(monthExpense._sum.amount ?? 0);

      let msg = `💰 *Budget Status*\n\n`;
      msg += `📅 *Today's Total Spend:* ${formatMoney(todaySpent)}\n`;
      if (dailyBudgets.length > 0) {
        for (const b of dailyBudgets) {
          const bAmt = Number(b.amount);
          const pct = bAmt > 0 ? (todaySpent / bAmt) * 100 : 0;
          const badge = pct > 100 ? "🔴" : pct > 80 ? "🟡" : "🟢";
          msg += `  ${badge} ${b.category?.name ?? "Overall"}: ${formatMoney(todaySpent)} / ${formatMoney(bAmt)} (${pct.toFixed(0)}%)\n`;
        }
      }

      msg += `\n🗓️ *Month Total Spend:* ${formatMoney(monthSpent)}\n`;
      if (monthlyBudgets.length > 0) {
        for (const b of monthlyBudgets) {
          const bAmt = Number(b.amount);
          const pct = bAmt > 0 ? (monthSpent / bAmt) * 100 : 0;
          const badge = pct > 100 ? "🔴" : pct > 80 ? "🟡" : "🟢";
          msg += `  ${badge} ${b.category?.name ?? "Overall"}: ${formatMoney(monthSpent)} / ${formatMoney(bAmt)} (${pct.toFixed(0)}%)\n`;
        }
      }

      if (dailyBudgets.length === 0 && monthlyBudgets.length === 0) {
        msg += "\n_No budgets configured yet. Configure daily or monthly budgets on the Finance web page._";
      }

      await ctx.reply(msg, { parse_mode: "Markdown" });
    } catch (e) {
      console.error("[bot] /budget error:", e);
      await ctx.reply("Failed to load budget status. Please try again.");
    }
  });

  bot.command("prayer", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const { location, options } = await resolveUserLocation(user.id);
      const dayKey = tashkentDayKey();
      const [y, m, d] = dayKey.split("-").map(Number);
      const targetDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

      const result = await aladhanProvider.getDay(targetDate, location, options);

      const overrides = await prisma.prayerTimeOverride.findMany({
        where: { userId: user.id },
      });
      const overrideMap = new Map(overrides.map((o) => [o.prayer.toUpperCase(), o.offsetMin]));

      const applyOffset = (key: string, hhmm: string) => {
        const offset = overrideMap.get(key.toUpperCase()) ?? 0;
        if (!offset) return hhmm;
        const mins = hhmmToMinutes(hhmm) + offset;
        return `${minutesToHHMM(mins)} (${offset > 0 ? `+${offset}` : offset}m)`;
      };

      let msg = `🕋 *Prayer Times — ${dayKey}*\n`;
      msg += `📍 _${location.locationKey}_\n\n`;
      msg += `• *Fajr:* ${applyOffset("FAJR", result.timings.fajr)}\n`;
      msg += `• *Sunrise:* ${applyOffset("SUNRISE", result.timings.sunrise)}\n`;
      msg += `• *Dhuhr:* ${applyOffset("DHUHR", result.timings.dhuhr)}\n`;
      msg += `• *Asr:* ${applyOffset("ASR", result.timings.asr)}\n`;
      msg += `• *Maghrib:* ${applyOffset("MAGHRIB", result.timings.maghrib)}\n`;
      msg += `• *Isha:* ${applyOffset("ISHA", result.timings.isha)}\n\n`;
      msg += `ℹ️ _Source: ${result.source}_`;

      await ctx.reply(msg, { parse_mode: "Markdown" });
    } catch (e) {
      console.error("[bot] /prayer error:", e);
      await ctx.reply("Failed to load prayer times. Please try again.");
    }
  });

  bot.command("week", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const todayKey = tashkentDayKey();
      // Current ISO week (Mon–Sun) in Asia/Tashkent.
      const weekStartKey = addDaysKey(todayKey, -weekdayMon0(todayKey));
      const weekEndKey = addDaysKey(weekStartKey, 7);
      const weekStart = tashkentDayStart(weekStartKey);
      const weekEnd = tashkentDayStart(weekEndKey);

      const tasks = await prisma.task.findMany({
        where: {
          userId: user.id,
          dueDate: { gte: weekStart, lt: weekEnd },
          status: { not: "CANCELLED" },
        },
        orderBy: { dueDate: "asc" },
      });

      const completed = tasks.filter((t) => t.status === "COMPLETED").length;
      const total = tasks.length;
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

      let msg = `📊 *Week Overview (${weekStartKey} – ${addDaysKey(weekStartKey, 6)})*\n`;
      msg += `Progress: ${completed}/${total} completed (${rate}%)\n\n`;

      if (tasks.length === 0) {
        msg += `_No tasks scheduled for this period._\n`;
      } else {
        for (const t of tasks) {
          const icon = t.status === "COMPLETED" ? "✅" : "⏳";
          const dateStr = t.dueDate
            ? new Date(t.dueDate).toLocaleDateString("en-GB", {
                weekday: "short",
                day: "numeric",
                month: "short",
                timeZone: "Asia/Tashkent",
              })
            : "No date";
          msg += `${icon} *${dateStr}*: ${t.title}\n`;
        }
      }

      await ctx.reply(msg, { parse_mode: "Markdown" });
    } catch (e) {
      console.error("[bot] /week error:", e);
      await ctx.reply("Failed to load week overview. Please try again.");
    }
  });

  bot.command("month", async (ctx) => {
    try {
      const user = await requireUser(ctx);
      if (!user) return;

      const { year, month } = tashkentParts();
      const monthStart = tashkentInstant(year, month, 1, 0, 0);
      const monthEnd = tashkentInstant(year, month + 1, 1, 0, 0);

      const [tasksCreated, tasksCompleted, incomeAgg, expenseAgg] = await Promise.all([
        prisma.task.count({
          where: { userId: user.id, createdAt: { gte: monthStart, lt: monthEnd } },
        }),
        prisma.task.count({
          where: {
            userId: user.id,
            status: "COMPLETED",
            completedAt: { gte: monthStart, lt: monthEnd },
          },
        }),
        prisma.transaction.aggregate({
          where: { userId: user.id, type: "INCOME", occurredAt: { gte: monthStart, lt: monthEnd } },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: { userId: user.id, type: "EXPENSE", occurredAt: { gte: monthStart, lt: monthEnd } },
          _sum: { amount: true },
        }),
      ]);

      const totalIncome = Number(incomeAgg._sum.amount ?? 0);
      const totalExpense = Number(expenseAgg._sum.amount ?? 0);
      const netSavings = totalIncome - totalExpense;
      const rate = tasksCreated > 0 ? Math.round((tasksCompleted / tasksCreated) * 100) : 0;

      let msg = `📈 *Month Overview (${year}-${String(month).padStart(2, "0")})*\n\n`;
      msg += `📋 *Tasks:*\n`;
      msg += `• Created: ${tasksCreated}\n`;
      msg += `• Completed: ${tasksCompleted} (${rate}%)\n\n`;
      msg += `💰 *Finance:*\n`;
      msg += `• Income: ${formatMoney(totalIncome)}\n`;
      msg += `• Expense: ${formatMoney(totalExpense)}\n`;
      msg += `• Net: ${formatMoney(netSavings)}\n`;

      await ctx.reply(msg, { parse_mode: "Markdown" });
    } catch (e) {
      console.error("[bot] /month error:", e);
      await ctx.reply("Failed to load month overview. Please try again.");
    }
  });

  bot.catch((err) => {
    console.error("[bot] Error:", err.error instanceof Error ? err.error.message : String(err.error));
  });
}

// --- Scheduler: Idempotent Asia/Tashkent Jobs ---

cron.schedule("* * * * *", async () => {
  try {
    const now = new Date();
    const parts = tashkentParts(now);
    const nowHHMM = `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
    const nowMin = parts.hour * 60 + parts.minute;
    const todayKey = tashkentDayKey(now);

    const users = await prisma.user.findMany({
      where: {
        telegramChatId: { not: null },
        preferences: { isNot: null },
      },
      include: {
        preferences: true,
      },
    });

    for (const user of users) {
      const p = user.preferences!;
      const chatId = user.telegramChatId!;
      const quietCheck = {
        start: p.quietHoursStart,
        end: p.quietHoursEnd,
        nowMin,
      };

      // 1. Daily Agenda
      if (p.dailyAgendaEnabled && p.dailyAgendaTime === nowHHMM) {
        const dedupeKey = `${user.id}:DAILY_AGENDA:${todayKey}`;
        const dayStart = tashkentDayStart(todayKey);
        const dayEnd = tashkentDayEnd(todayKey);

        const tasks = await prisma.task.findMany({
          where: {
            userId: user.id,
            dueDate: { gte: dayStart, lt: dayEnd },
            status: { not: "COMPLETED" },
          },
          take: 10,
        });

        const { location, options } = await resolveUserLocation(user.id);
        const [y, m, d] = todayKey.split("-").map(Number);
        const targetDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
        let prayerStr = "";
        try {
          const prayer = await aladhanProvider.getDay(targetDate, location, options);
          prayerStr = `\n🕋 Fajr: ${prayer.timings.fajr} · Dhuhr: ${prayer.timings.dhuhr} · Asr: ${prayer.timings.asr} · Maghrib: ${prayer.timings.maghrib} · Isha: ${prayer.timings.isha}\n`;
        } catch {
          // Keep agenda even if prayer provider is unreachable
        }

        let agendaText = `📅 *Good morning! Daily Agenda (${todayKey})*\n\n`;
        if (tasks.length === 0) {
          agendaText += "_No tasks scheduled for today._\n";
        } else {
          agendaText += "📋 *Tasks today:*\n";
          for (const t of tasks) {
            agendaText += `• ${t.title}\n`;
          }
        }
        agendaText += prayerStr;

        await sendNotification(
          user.id,
          chatId,
          "DAILY_AGENDA",
          now,
          dedupeKey,
          agendaText,
          quietCheck,
        );
      }

      // 2. Evening Review
      if (p.eveningReviewEnabled && p.eveningReviewTime === nowHHMM) {
        const dedupeKey = `${user.id}:EVENING_REVIEW:${todayKey}`;
        const reviewText =
          `🌙 *Evening Review*\n\n` +
          `How did today go? Reflect on your accomplishments and lessons learned.\n` +
          `Log your thoughts in the web app under Reviews.`;
        await sendNotification(
          user.id,
          chatId,
          "EVENING_REVIEW",
          now,
          dedupeKey,
          reviewText,
          quietCheck,
        );
      }

      // 3. Prayer Reminders
      if (p.prayerNotifications) {
        const { location, options } = await resolveUserLocation(user.id);
        const [y, m, d] = todayKey.split("-").map(Number);
        const targetDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

        try {
          const prayer = await aladhanProvider.getDay(targetDate, location, options);
          const prayersToCheck: Array<{
            name: "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
            enabled: boolean;
            time: string;
          }> = [
            { name: "Fajr", enabled: p.prayerNotifyFajr, time: prayer.timings.fajr },
            { name: "Dhuhr", enabled: p.prayerNotifyDhuhr, time: prayer.timings.dhuhr },
            { name: "Asr", enabled: p.prayerNotifyAsr, time: prayer.timings.asr },
            { name: "Maghrib", enabled: p.prayerNotifyMaghrib, time: prayer.timings.maghrib },
            { name: "Isha", enabled: p.prayerNotifyIsha, time: prayer.timings.isha },
          ];

          for (const item of prayersToCheck) {
            if (!item.enabled) continue;
            const targetMin = hhmmToMinutes(item.time) - (p.prayerLeadMinutes ?? 0);
            const normalizedTarget = ((targetMin % 1440) + 1440) % 1440;

            if (nowMin === normalizedTarget) {
              const dedupeKey = `${user.id}:PRAYER:${todayKey}:${item.name.toUpperCase()}`;
              const leadText =
                (p.prayerLeadMinutes ?? 0) > 0
                  ? `in ${p.prayerLeadMinutes} minutes`
                  : "now";
              const text = `🕌 *Prayer Reminder*\n*${item.name}* time is ${leadText} (${item.time} Asia/Tashkent).`;

              await sendNotification(
                user.id,
                chatId,
                "PRAYER",
                now,
                dedupeKey,
                text,
                quietCheck,
              );
            }
          }
        } catch {
          // Prayer provider network issue — skip silently
        }
      }

      // 4. Task Reminders
      if (p.taskRemindersEnabled) {
        const windowEnd = new Date(now.getTime() + 10 * 60_000);
        const dueTasks = await prisma.task.findMany({
          where: {
            userId: user.id,
            status: "PENDING",
            hasDueTime: true,
            dueDate: { gte: now, lte: windowEnd },
          },
        });

        for (const t of dueTasks) {
          const dedupeKey = `${user.id}:TASK_REMINDER:${t.id}:${t.dueDate!.toISOString()}`;
          const timeStr = new Date(t.dueDate!).toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Asia/Tashkent",
          });
          const text = `⏰ *Task Reminder*\n"${t.title}" is due at ${timeStr}.`;

          await sendNotification(
            user.id,
            chatId,
            "TASK_REMINDER",
            now,
            dedupeKey,
            text,
            quietCheck,
          );
        }
      }
    }
  } catch (err) {
    console.error("[scheduler] error in minute cron:", err);
  }
});

// --- Start Bot (if credentials provided) ---

if (bot) {
  console.log(`[bot] Initializing Telegram bot for authorized user ${authorizedId}...`);
  bot.start();
  console.log("[bot] Bot polling started successfully.");
} else {
  console.log("[bot] Background services initialized in dry mode.");
}
