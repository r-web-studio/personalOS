import { prisma } from "@personal-os/db";
import { requireUser, ok, fail, handleRouteError, ApiError } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const userSession = await requireUser();
    const userId = userSession.sub;

    let backup: any;
    try {
      backup = await req.json();
    } catch {
      throw new ApiError(400, "Invalid JSON backup file");
    }

    if (!backup || typeof backup !== "object") {
      throw new ApiError(400, "Backup file must be a valid JSON object");
    }

    const counts = {
      taskCategories: 0,
      tasks: 0,
      folders: 0,
      tags: 0,
      notes: 0,
      financeCategories: 0,
      transactions: 0,
      budgets: 0,
      prayerOverrides: 0,
      prayerLogs: 0,
      monthlyReviews: 0,
    };

    // 1. Restore Preferences
    if (backup.user?.preferences) {
      const p = backup.user.preferences;
      await prisma.preferences.upsert({
        where: { userId },
        create: {
          userId,
          regionCode: p.regionCode ?? null,
          cityCode: p.cityCode ?? null,
          prayerMethodId: p.prayerMethodId ?? 3,
          asrMadhhab: p.asrMadhhab ?? "SHAFI",
          prayerNotifications: p.prayerNotifications ?? true,
          prayerLeadMinutes: p.prayerLeadMinutes ?? 0,
          dailyAgendaEnabled: p.dailyAgendaEnabled ?? true,
          dailyAgendaTime: p.dailyAgendaTime ?? "07:00",
          taskRemindersEnabled: p.taskRemindersEnabled ?? true,
          eveningReviewEnabled: p.eveningReviewEnabled ?? true,
          eveningReviewTime: p.eveningReviewTime ?? "21:00",
          budgetInDailyMessage: p.budgetInDailyMessage ?? true,
          quietHoursStart: p.quietHoursStart ?? "22:00",
          quietHoursEnd: p.quietHoursEnd ?? "06:00",
        },
        update: {
          regionCode: p.regionCode ?? undefined,
          cityCode: p.cityCode ?? undefined,
          prayerMethodId: p.prayerMethodId ?? undefined,
          asrMadhhab: p.asrMadhhab ?? undefined,
          prayerNotifications: p.prayerNotifications ?? undefined,
          prayerLeadMinutes: p.prayerLeadMinutes ?? undefined,
          dailyAgendaEnabled: p.dailyAgendaEnabled ?? undefined,
          dailyAgendaTime: p.dailyAgendaTime ?? undefined,
          taskRemindersEnabled: p.taskRemindersEnabled ?? undefined,
          eveningReviewEnabled: p.eveningReviewEnabled ?? undefined,
          eveningReviewTime: p.eveningReviewTime ?? undefined,
          budgetInDailyMessage: p.budgetInDailyMessage ?? undefined,
          quietHoursStart: p.quietHoursStart ?? undefined,
          quietHoursEnd: p.quietHoursEnd ?? undefined,
        },
      });
    }

    // 2. Task categories
    const oldCatIdToNewId = new Map<string, string>();
    if (Array.isArray(backup.taskCategories)) {
      for (const tc of backup.taskCategories) {
        if (!tc.name) continue;
        const upserted = await prisma.taskCategory.upsert({
          where: { userId_name: { userId, name: tc.name } },
          create: { userId, name: tc.name, color: tc.color ?? null, order: tc.order ?? 0 },
          update: { color: tc.color ?? undefined, order: tc.order ?? undefined },
        });
        if (tc.id) oldCatIdToNewId.set(tc.id, upserted.id);
        counts.taskCategories++;
      }
    }

    // 3. Tasks
    const oldTaskIdToNewId = new Map<string, string>();
    if (Array.isArray(backup.tasks)) {
      for (const t of backup.tasks) {
        if (!t.title) continue;
        const newCatId = t.categoryId ? (oldCatIdToNewId.get(t.categoryId) ?? null) : null;
        const created = await prisma.task.create({
          data: {
            userId,
            title: t.title,
            description: t.description ?? null,
            status: t.status ?? "PENDING",
            priority: t.priority ?? "MEDIUM",
            dueDate: t.dueDate ? new Date(t.dueDate) : null,
            hasDueTime: t.hasDueTime ?? false,
            recurrenceUnit: t.recurrenceUnit ?? "NONE",
            recurrenceInterval: t.recurrenceInterval ?? 1,
            recurrenceDays: Array.isArray(t.recurrenceDays) ? t.recurrenceDays : [],
            recurrenceEndAt: t.recurrenceEndAt ? new Date(t.recurrenceEndAt) : null,
            isRoutine: t.isRoutine ?? false,
            categoryId: newCatId,
            completedAt: t.completedAt ? new Date(t.completedAt) : null,
          },
        });
        if (t.id) oldTaskIdToNewId.set(t.id, created.id);
        counts.tasks++;
      }
    }

    // 4. Folders
    const oldFolderIdToNewId = new Map<string, string>();
    if (Array.isArray(backup.folders)) {
      for (const f of backup.folders) {
        if (!f.name) continue;
        const existing = await prisma.folder.findFirst({
          where: { userId, name: f.name },
        });
        const folder =
          existing ??
          (await prisma.folder.create({
            data: { userId, name: f.name },
          }));
        if (f.id) oldFolderIdToNewId.set(f.id, folder.id);
        counts.folders++;
      }
    }

    // 5. Tags
    const tagNameToId = new Map<string, string>();
    if (Array.isArray(backup.tags)) {
      for (const tag of backup.tags) {
        if (!tag.name) continue;
        const upserted = await prisma.tag.upsert({
          where: { userId_name: { userId, name: tag.name } },
          create: { userId, name: tag.name, color: tag.color ?? null },
          update: { color: tag.color ?? undefined },
        });
        tagNameToId.set(tag.name, upserted.id);
        counts.tags++;
      }
    }

    // 6. Notes
    if (Array.isArray(backup.notes)) {
      for (const n of backup.notes) {
        const folderId = n.folderId ? (oldFolderIdToNewId.get(n.folderId) ?? null) : null;
        const createdNote = await prisma.note.create({
          data: {
            userId,
            title: n.title ?? "",
            content: n.content ?? "",
            folderId,
            pinned: n.pinned ?? false,
            archived: n.archived ?? false,
          },
        });

        // Tags
        if (Array.isArray(n.tags)) {
          for (const tagName of n.tags) {
            let tagId = tagNameToId.get(tagName);
            if (!tagId) {
              const tag = await prisma.tag.upsert({
                where: { userId_name: { userId, name: tagName } },
                create: { userId, name: tagName },
                update: {},
              });
              tagId = tag.id;
              tagNameToId.set(tagName, tagId);
            }
            await prisma.noteTag.upsert({
              where: { noteId_tagId: { noteId: createdNote.id, tagId } },
              create: { noteId: createdNote.id, tagId },
              update: {},
            });
          }
        }

        // Linked tasks
        if (Array.isArray(n.linkedTaskIds)) {
          for (const oldTaskId of n.linkedTaskIds) {
            const newTaskId = oldTaskIdToNewId.get(oldTaskId);
            if (newTaskId) {
              await prisma.noteTaskLink.upsert({
                where: { noteId_taskId: { noteId: createdNote.id, taskId: newTaskId } },
                create: { noteId: createdNote.id, taskId: newTaskId },
                update: {},
              });
            }
          }
        }

        counts.notes++;
      }
    }

    // 7. Finance Categories
    const oldFinanceCatIdToNewId = new Map<string, string>();
    if (Array.isArray(backup.financeCategories)) {
      for (const c of backup.financeCategories) {
        if (!c.name || !c.kind) continue;
        const upserted = await prisma.category.upsert({
          where: { userId_name_kind: { userId, name: c.name, kind: c.kind } },
          create: {
            userId,
            name: c.name,
            kind: c.kind,
            color: c.color ?? null,
            isSystem: c.isSystem ?? false,
            order: c.order ?? 0,
          },
          update: { color: c.color ?? undefined, order: c.order ?? undefined },
        });
        if (c.id) oldFinanceCatIdToNewId.set(c.id, upserted.id);
        counts.financeCategories++;
      }
    }

    // 8. Transactions
    if (Array.isArray(backup.transactions)) {
      for (const t of backup.transactions) {
        if (!t.amount || !t.type) continue;
        const newCatId = t.categoryId ? (oldFinanceCatIdToNewId.get(t.categoryId) ?? null) : null;
        await prisma.transaction.create({
          data: {
            userId,
            type: t.type,
            amount: t.amount,
            currency: t.currency ?? "UZS",
            occurredAt: t.occurredAt ? new Date(t.occurredAt) : new Date(),
            categoryId: newCatId,
            merchant: t.merchant ?? null,
            paymentMethod: t.paymentMethod ?? "CASH",
            note: t.note ?? null,
            recurrenceUnit: t.recurrenceUnit ?? "NONE",
            recurrenceInterval: t.recurrenceInterval ?? 1,
            nextOccurrenceAt: t.nextOccurrenceAt ? new Date(t.nextOccurrenceAt) : null,
          },
        });
        counts.transactions++;
      }
    }

    // 9. Budgets
    if (Array.isArray(backup.budgets)) {
      for (const b of backup.budgets) {
        if (!b.amount || !b.period) continue;
        const newCatId = b.categoryId ? (oldFinanceCatIdToNewId.get(b.categoryId) ?? null) : null;
        const existing = await prisma.budget.findFirst({
          where: { userId, period: b.period, categoryId: newCatId },
        });
        if (existing) {
          await prisma.budget.update({
            where: { id: existing.id },
            data: { amount: b.amount, currency: b.currency ?? "UZS" },
          });
        } else {
          await prisma.budget.create({
            data: {
              userId,
              period: b.period,
              categoryId: newCatId,
              amount: b.amount,
              currency: b.currency ?? "UZS",
            },
          });
        }
        counts.budgets++;
      }
    }

    // 10. Prayer Overrides
    if (Array.isArray(backup.prayerOverrides)) {
      for (const po of backup.prayerOverrides) {
        if (!po.prayer || po.offsetMin === undefined) continue;
        await prisma.prayerTimeOverride.upsert({
          where: { userId_prayer: { userId, prayer: po.prayer } },
          create: { userId, prayer: po.prayer, offsetMin: po.offsetMin },
          update: { offsetMin: po.offsetMin },
        });
        counts.prayerOverrides++;
      }
    }

    // 11. Prayer Logs
    if (Array.isArray(backup.prayerLogs)) {
      for (const pl of backup.prayerLogs) {
        if (!pl.date || !pl.prayer || !pl.status) continue;
        const date = new Date(pl.date);
        await prisma.prayerLog.upsert({
          where: { userId_date_prayer: { userId, date, prayer: pl.prayer } },
          create: { userId, date, prayer: pl.prayer, status: pl.status },
          update: { status: pl.status },
        });
        counts.prayerLogs++;
      }
    }

    // 12. Monthly Reviews
    if (Array.isArray(backup.monthlyReviews)) {
      for (const mr of backup.monthlyReviews) {
        if (!mr.year || !mr.month) continue;
        await prisma.monthlyReview.upsert({
          where: { userId_year_month: { userId, year: mr.year, month: mr.month } },
          create: {
            userId,
            year: mr.year,
            month: mr.month,
            status: mr.status ?? "DRAFT",
            autoData: mr.autoData ?? null,
            achievements: mr.achievements ?? null,
            unfinishedGoals: mr.unfinishedGoals ?? null,
            habitsSummary: mr.habitsSummary ?? null,
            reflection: mr.reflection ?? null,
            nextMonthGoals: mr.nextMonthGoals ?? null,
          },
          update: {
            status: mr.status ?? undefined,
            autoData: mr.autoData ?? undefined,
            achievements: mr.achievements ?? undefined,
            unfinishedGoals: mr.unfinishedGoals ?? undefined,
            habitsSummary: mr.habitsSummary ?? undefined,
            reflection: mr.reflection ?? undefined,
            nextMonthGoals: mr.nextMonthGoals ?? undefined,
          },
        });
        counts.monthlyReviews++;
      }
    }

    return ok({ success: true, counts });
  } catch (e) {
    return handleRouteError(e);
  }
}
