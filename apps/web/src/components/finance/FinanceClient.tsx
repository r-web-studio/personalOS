"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Trash2,
} from "lucide-react";
import { formatMoney, parseAmount } from "@personal-os/core";
import {
  CATEGORY_COLORS,
  currentMonthKey,
  dayLabel,
  daysInMonth,
  monthLabel,
  recurrenceLabel,
  shiftMonth,
  type BudgetDto,
  type BudgetPeriod,
  type FinanceCategoryDto,
  type TransactionDto,
  type TxType,
} from "./shared";
import { TransactionDialog } from "./TransactionDialog";

type DialogState = {
  tx: TransactionDto | null;
  defaultType?: TxType;
};

type BudgetForm = {
  id: string | null;
  period: BudgetPeriod;
  categoryId: string;
  amountStr: string;
};

type CatForm = { kind: TxType; name: string };

export function FinanceClient() {
  const [month, setMonth] = useState(() => currentMonthKey());
  const [transactions, setTransactions] = useState<TransactionDto[]>([]);
  const [categories, setCategories] = useState<FinanceCategoryDto[]>([]);
  const [budgets, setBudgets] = useState<BudgetDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<"ALL" | TxType>("ALL");
  const [catFilter, setCatFilter] = useState("");
  const [q, setQ] = useState("");

  const [budgetForm, setBudgetForm] = useState<BudgetForm | null>(null);
  const [catForm, setCatForm] = useState<CatForm | null>(null);
  const [catEdit, setCatEdit] = useState<{ id: string; name: string; color: string } | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async (monthKey: string) => {
    setLoading(true);
    setError(null);
    try {
      const from = `${monthKey}-01`;
      const to = `${monthKey}-${String(daysInMonth(monthKey)).padStart(2, "0")}`;
      const [txRes, catRes, budRes] = await Promise.all([
        fetch(`/api/transactions?from=${from}&to=${to}&take=200`),
        fetch("/api/finance-categories"),
        fetch("/api/budgets"),
      ]);
      if (!txRes.ok || !catRes.ok || !budRes.ok) throw new Error("load failed");
      const [txBody, catBody, budBody] = await Promise.all([
        txRes.json(),
        catRes.json(),
        budRes.json(),
      ]);
      setTransactions(txBody.transactions ?? []);
      setCategories(catBody.categories ?? []);
      setBudgets(budBody.budgets ?? []);
    } catch {
      setError("Failed to load finance data. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(month);
  }, [month, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (t.type === "INCOME") income += t.amount;
      else expense += t.amount;
    }
    return { income, expense, balance: income - expense };
  }, [transactions]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== "ALL" && t.type !== typeFilter) return false;
      if (catFilter && t.categoryId !== catFilter) return false;
      if (needle) {
        const hay = `${t.merchant ?? ""} ${t.note ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, catFilter, q]);

  async function deleteTx(tx: TransactionDto) {
    if (!window.confirm("Delete this transaction? This cannot be undone.")) return;
    setBusyId(tx.id);
    try {
      const res = await fetch(`/api/transactions/${tx.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setToast("Transaction deleted");
      load(month);
    } catch {
      setToast("Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  async function saveBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!budgetForm) return;
    const amount = parseAmount(budgetForm.amountStr.trim());
    if (!amount) {
      setFormError("Enter a valid amount (greater than zero)");
      return;
    }
    setFormBusy(true);
    setFormError(null);
    try {
      const payload = {
        period: budgetForm.period,
        amount,
        currency: "UZS",
        categoryId: budgetForm.categoryId || null,
      };
      const res = await fetch(budgetForm.id ? `/api/budgets/${budgetForm.id}` : "/api/budgets", {
        method: budgetForm.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Save failed");
      }
      setToast(budgetForm.id ? "Budget updated" : "Budget added");
      setBudgetForm(null);
      const budRes = await fetch("/api/budgets");
      if (budRes.ok) setBudgets((await budRes.json()).budgets ?? []);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setFormBusy(false);
    }
  }

  async function deleteBudget(b: BudgetDto) {
    const label = b.category?.name ?? "overall";
    if (!window.confirm(`Delete the ${b.period.toLowerCase()} budget for “${label}”?`)) return;
    setBusyId(b.id);
    try {
      const res = await fetch(`/api/budgets/${b.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setToast("Budget deleted");
      const budRes = await fetch("/api/budgets");
      if (budRes.ok) setBudgets((await budRes.json()).budgets ?? []);
    } catch {
      setToast("Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catForm || !catForm.name.trim()) return;
    setFormBusy(true);
    setFormError(null);
    try {
      const color = CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length];
      const res = await fetch("/api/finance-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catForm.name.trim(), kind: catForm.kind, color }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Save failed");
      }
      setToast("Category added");
      setCatForm(null);
      const catRes = await fetch("/api/finance-categories");
      if (catRes.ok) setCategories((await catRes.json()).categories ?? []);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setFormBusy(false);
    }
  }

  async function saveCatEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!catEdit) return;
    setFormBusy(true);
    setFormError(null);
    try {
      const res = await fetch(`/api/finance-categories/${catEdit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catEdit.name.trim() || undefined, color: catEdit.color }),
      });
      if (!res.ok) throw new Error("Save failed");
      setToast("Category updated");
      setCatEdit(null);
      load(month);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setFormBusy(false);
    }
  }

  async function deleteCategory(c: FinanceCategoryDto) {
    const msg =
      `Delete category “${c.name}”? Its ${c.transactionCount} transaction(s) become uncategorized; ` +
      `budgets for this category are removed.`;
    if (!window.confirm(msg)) return;
    setBusyId(c.id);
    try {
      const res = await fetch(`/api/finance-categories/${c.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setToast("Category deleted");
      load(month);
    } catch {
      setToast("Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const expenseCategories = categories.filter((c) => c.kind === "EXPENSE");
  const incomeCategories = categories.filter((c) => c.kind === "INCOME");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-ghost px-2"
            aria-label="Previous month"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="w-24 text-center text-sm font-medium text-ink">{monthLabel(month)}</span>
          <button
            type="button"
            className="btn btn-ghost px-2"
            aria-label="Next month"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-ghost text-xs"
            onClick={() => setDialog({ tx: null, defaultType: "INCOME" })}
          >
            <Plus className="h-3.5 w-3.5" /> Income
          </button>
          <button
            type="button"
            className="btn btn-primary text-xs"
            onClick={() => setDialog({ tx: null, defaultType: "EXPENSE" })}
          >
            <Plus className="h-3.5 w-3.5" /> Expense
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs text-muted">Income · {monthLabel(month)}</p>
          <p className="mt-1 text-xl font-semibold text-success">{formatMoney(summary.income)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Expenses · {monthLabel(month)}</p>
          <p className="mt-1 text-xl font-semibold text-danger">{formatMoney(summary.expense)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Balance</p>
          <p className={`mt-1 text-xl font-semibold ${summary.balance < 0 ? "text-danger" : "text-ink"}`}>
            {formatMoney(summary.balance)}
          </p>
        </div>
      </div>

      <section className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">Transactions</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border p-1">
              {(["ALL", "EXPENSE", "INCOME"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    typeFilter === t ? "bg-surface-2 text-ink" : "text-dim hover:text-ink"
                  }`}
                >
                  {t === "ALL" ? "All" : t === "EXPENSE" ? "Expense" : "Income"}
                </button>
              ))}
            </div>
            <select
              className="input w-auto py-1 text-xs"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-dim" />
              <input
                className="input w-36 py-1 pl-7 text-xs"
                placeholder="Search…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-8 text-sm text-dim">
            <RotateCw className="h-4 w-4 animate-spin" /> Loading transactions…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-dim">
            {transactions.length === 0
              ? `No transactions in ${monthLabel(month)} yet. Add your first one.`
              : "No transactions match the current filters."}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-3 py-2 text-sm transition-colors hover:bg-surface-2/50"
              >
                <span className="w-14 shrink-0 text-xs text-dim">{dayLabel(t.occurredAt)}</span>
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: t.category?.color ?? "#8a93a6" }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-ink">
                    {t.merchant || t.category?.name || (t.type === "INCOME" ? "Income" : "Expense")}
                    {t.merchant && t.category && <span className="text-dim"> · {t.category.name}</span>}
                  </p>
                  {t.note && <p className="truncate text-xs text-dim">{t.note}</p>}
                </div>
                {t.recurrenceUnit !== "NONE" && (
                  <span
                    className="flex shrink-0 items-center gap-1 rounded-full border border-border px-1.5 py-0.5 text-[10px] text-muted"
                    title={
                      t.nextOccurrenceAt
                        ? `Next: ${dayLabel(t.nextOccurrenceAt)}`
                        : "Recurring"
                    }
                  >
                    <RotateCw className="h-2.5 w-2.5" />
                    {recurrenceLabel(t.recurrenceUnit, t.recurrenceInterval)}
                  </span>
                )}
                <span className="hidden shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] text-dim sm:inline">
                  {t.paymentMethod}
                </span>
                <span
                  className={`w-32 shrink-0 text-right font-medium ${t.type === "INCOME" ? "text-success" : "text-danger"}`}
                >
                  {t.type === "INCOME" ? "+" : "−"}
                  {formatMoney(t.amount, t.currency)}
                </span>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    className="rounded p-1 text-dim transition-colors hover:bg-surface-2 hover:text-ink"
                    aria-label="Edit transaction"
                    onClick={() => setDialog({ tx: t })}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="rounded p-1 text-dim transition-colors hover:bg-danger/15 hover:text-danger disabled:opacity-40"
                    aria-label="Delete transaction"
                    disabled={busyId === t.id}
                    onClick={() => deleteTx(t)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {transactions.length >= 200 && (
              <p className="pt-2 text-[11px] text-dim">Showing the first 200 transactions of the month.</p>
            )}
          </div>
        )}
      </section>

      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">Budgets</h2>
            <p className="text-[11px] text-dim">Spending is measured for the current period (Tashkent time).</p>
          </div>
          {!budgetForm && (
            <button
              type="button"
              className="btn btn-ghost text-xs"
              onClick={() => setBudgetForm({ id: null, period: "MONTHLY", categoryId: "", amountStr: "" })}
            >
              <Plus className="h-3.5 w-3.5" /> Add budget
            </button>
          )}
        </div>

        {budgetForm && (
          <form
            onSubmit={saveBudget}
            className="mb-3 flex flex-wrap items-end gap-2 rounded-lg border border-border p-3"
          >
            <div>
              <label className="mb-1 block text-[11px] text-muted">Period</label>
              <select
                className="input w-auto py-1 text-xs"
                value={budgetForm.period}
                onChange={(e) => setBudgetForm({ ...budgetForm, period: e.target.value as BudgetPeriod })}
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-muted">Category</label>
              <select
                className="input w-auto py-1 text-xs"
                value={budgetForm.categoryId}
                onChange={(e) => setBudgetForm({ ...budgetForm, categoryId: e.target.value })}
              >
                <option value="">Overall (all expenses)</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-muted">Limit (UZS)</label>
              <input
                className="input w-32 py-1 text-xs"
                inputMode="decimal"
                placeholder="0"
                value={budgetForm.amountStr}
                onChange={(e) => setBudgetForm({ ...budgetForm, amountStr: e.target.value })}
              />
            </div>
            {formError && <p className="w-full text-[11px] text-danger">{formError}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={formBusy} className="btn btn-primary text-xs disabled:opacity-60">
                {formBusy ? "Saving…" : budgetForm.id ? "Update" : "Save"}
              </button>
              <button
                type="button"
                className="btn btn-ghost text-xs"
                onClick={() => {
                  setBudgetForm(null);
                  setFormError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {budgets.length === 0 && !budgetForm ? (
          <p className="py-4 text-center text-sm text-dim">
            No budgets yet. Add one to track spending against a limit.
          </p>
        ) : (
          <div className="space-y-3">
            {budgets.map((b) => {
              const pct = b.amount > 0 ? Math.min(100, (b.spent / b.amount) * 100) : 0;
              const over = b.spent > b.amount;
              const near = !over && pct >= 80;
              return (
                <div key={b.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: b.category?.color ?? "#7c8cf8" }}
                      />
                      <span className="truncate text-ink">{b.category?.name ?? "Overall"}</span>
                      <span className="shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] uppercase text-dim">
                        {b.period}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`text-xs font-medium ${over ? "text-danger" : "text-muted"}`}>
                        {formatMoney(b.spent)} / {formatMoney(b.amount)}
                      </span>
                      <button
                        type="button"
                        className="rounded p-1 text-dim transition-colors hover:bg-surface-2 hover:text-ink"
                        aria-label="Edit budget"
                        onClick={() =>
                          setBudgetForm({
                            id: b.id,
                            period: b.period,
                            categoryId: b.categoryId ?? "",
                            amountStr: String(b.amount),
                          })
                        }
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="rounded p-1 text-dim transition-colors hover:bg-danger/15 hover:text-danger disabled:opacity-40"
                        aria-label="Delete budget"
                        disabled={busyId === b.id}
                        onClick={() => deleteBudget(b)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className={`h-full rounded-full ${over ? "bg-danger" : near ? "bg-warning" : "bg-success"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {over && (
                    <p className="mt-1 text-[11px] text-danger">
                      Over limit by {formatMoney(b.spent - b.amount)}.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card p-4">
        <h2 className="mb-1 text-sm font-semibold text-ink">Categories</h2>
        <p className="mb-3 text-[11px] text-dim">
          Used by transactions and budgets. Deleting a category keeps history (transactions become
          uncategorized).
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              ["EXPENSE", expenseCategories],
              ["INCOME", incomeCategories],
            ] as const
          ).map(([kind, list]) => (
            <div key={kind}>
              <p className="mb-2 text-[11px] font-medium uppercase text-muted">{kind}</p>
              <div className="space-y-1">
                {list.map((c) =>
                  catEdit && catEdit.id === c.id ? (
                    <form
                      key={c.id}
                      onSubmit={saveCatEdit}
                      className="flex items-center gap-2 rounded-lg border border-accent/50 px-2 py-1.5"
                    >
                      <input
                        type="color"
                        value={catEdit.color}
                        onChange={(e) => setCatEdit({ ...catEdit, color: e.target.value })}
                        className="h-6 w-6 cursor-pointer rounded border border-border bg-transparent"
                        aria-label="Category color"
                      />
                      <input
                        className="input flex-1 py-1 text-xs"
                        value={catEdit.name}
                        onChange={(e) => setCatEdit({ ...catEdit, name: e.target.value })}
                        autoFocus
                      />
                      <button type="submit" disabled={formBusy} className="btn btn-primary px-2 py-1 text-[11px]">
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost px-2 py-1 text-[11px]"
                        onClick={() => setCatEdit(null)}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-2/60">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color ?? "#8a93a6" }} />
                      <span className="flex-1 truncate text-sm text-ink">{c.name}</span>
                      <span className="text-[11px] text-dim">{c.transactionCount}</span>
                      <button
                        type="button"
                        className="rounded p-1 text-dim transition-colors hover:text-ink"
                        aria-label={`Edit ${c.name}`}
                        onClick={() => setCatEdit({ id: c.id, name: c.name, color: c.color ?? "#7c8cf8" })}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        className="rounded p-1 text-dim transition-colors hover:bg-danger/15 hover:text-danger disabled:opacity-40"
                        aria-label={`Delete ${c.name}`}
                        disabled={busyId === c.id}
                        onClick={() => deleteCategory(c)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ),
                )}
                {catForm?.kind === kind ? (
                  <form onSubmit={saveCategory} className="flex items-center gap-2 rounded-lg border border-accent/50 px-2 py-1.5">
                    <input
                      className="input flex-1 py-1 text-xs"
                      placeholder="Category name"
                      value={catForm.name}
                      onChange={(e) => setCatForm({ kind, name: e.target.value })}
                      autoFocus
                    />
                    <button type="submit" disabled={formBusy} className="btn btn-primary px-2 py-1 text-[11px]">
                      Add
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost px-2 py-1 text-[11px]"
                      onClick={() => {
                        setCatForm(null);
                        setFormError(null);
                      }}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    className="flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-border py-1.5 text-[11px] text-dim transition-colors hover:border-accent hover:text-accent"
                    onClick={() => setCatForm({ kind, name: "" })}
                  >
                    <Plus className="h-3 w-3" /> Add {kind.toLowerCase()} category
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {formError && <p className="mt-2 text-[11px] text-danger">{formError}</p>}
      </section>

      {dialog && (
        <TransactionDialog
          transaction={dialog.tx}
          defaultType={dialog.defaultType}
          categories={categories}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setToast("Transaction saved");
            load(month);
          }}
          onDeleted={() => {
            setDialog(null);
            setToast("Transaction deleted");
            load(month);
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-border bg-surface px-4 py-2 text-sm text-ink shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
