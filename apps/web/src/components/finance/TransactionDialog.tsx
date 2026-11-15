"use client";

import { useEffect, useState } from "react";
import { X, Trash2 } from "lucide-react";
import { parseAmount, formatMoney } from "@personal-os/core";
import {
  UNIT_LABELS,
  dateToIso,
  dayInputValue,
  type FinanceCategoryDto,
  type PaymentMethod,
  type RecurrenceUnit,
  type TransactionDto,
  type TxType,
} from "./shared";

type Props = {
  transaction: TransactionDto | null;
  categories: FinanceCategoryDto[];
  defaultType?: TxType;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
};

const METHODS: PaymentMethod[] = ["CASH", "CARD", "TRANSFER", "OTHER"];
const UNITS: RecurrenceUnit[] = ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"];

export function TransactionDialog({
  transaction,
  categories: categoriesProp,
  defaultType,
  onClose,
  onSaved,
  onDeleted,
}: Props) {
  const editing = Boolean(transaction);
  const [type, setType] = useState<TxType>(transaction?.type ?? defaultType ?? "EXPENSE");
  const [amountStr, setAmountStr] = useState(transaction ? String(transaction.amount) : "");
  const [currency, setCurrency] = useState(transaction?.currency ?? "UZS");
  const [date, setDate] = useState(() =>
    transaction ? dayInputValue(transaction.occurredAt) : dayInputValue(new Date().toISOString()),
  );
  const [categoryId, setCategoryId] = useState<string>(transaction?.categoryId ?? "");
  const [merchant, setMerchant] = useState(transaction?.merchant ?? "");
  const [method, setMethod] = useState<PaymentMethod>(transaction?.paymentMethod ?? "CASH");
  const [note, setNote] = useState(transaction?.note ?? "");
  const [unit, setUnit] = useState<RecurrenceUnit>(transaction?.recurrenceUnit ?? "NONE");
  const [interval, setInterval] = useState(transaction?.recurrenceInterval ?? 1);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseAmount(amountStr.trim());
    if (!amount) {
      setError("Enter a valid amount (greater than zero)");
      return;
    }
    if (!date) {
      setError("Date is required");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        type,
        amount,
        currency,
        occurredAt: dateToIso(date),
        categoryId: categoryId || null,
        merchant: merchant.trim() || null,
        paymentMethod: method,
        note: note.trim() || null,
        recurrenceUnit: unit,
        recurrenceInterval: unit === "NONE" ? 1 : interval,
      };
      const res = await fetch(editing ? `/api/transactions/${transaction!.id}` : "/api/transactions", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Save failed");
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!transaction) return;
    if (!window.confirm("Delete this transaction? This cannot be undone.")) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/transactions/${transaction.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      setSaving(false);
    }
  }

  const kindCategories = categoriesProp.filter((c) => c.kind === type);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-8">
      <div className="card w-full max-w-lg p-5" role="dialog" aria-modal="true" aria-label={editing ? "Edit transaction" : "New transaction"}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">{editing ? "Edit transaction" : "New transaction"}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-dim transition-colors hover:bg-surface-2 hover:text-ink"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={save} className="space-y-3">
          <div className="flex items-center gap-1 rounded-lg border border-border p-1">
            {(["EXPENSE", "INCOME"] as TxType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  type === t
                    ? t === "INCOME"
                      ? "bg-success/15 text-success"
                      : "bg-danger/15 text-danger"
                    : "text-dim hover:text-ink"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-xs text-muted">Amount</label>
              <input
                className="input"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0"
                inputMode="decimal"
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Currency</label>
              <select className="input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {["UZS", "USD", "RUB", "EUR"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-muted">Date</label>
              <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Category</label>
              <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Uncategorized</option>
                {kindCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-muted">Merchant</label>
              <input
                className="input"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="e.g. Makro"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-muted">Payment method</label>
              <select className="input" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted">Note</label>
            <textarea
              className="input min-h-[60px] resize-y"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional"
            />
          </div>

          <div className="rounded-lg border border-border p-3">
            <label className="mb-2 block text-xs text-muted">Repeat</label>
            <div className="flex gap-2">
              <select className="input" value={unit} onChange={(e) => setUnit(e.target.value as RecurrenceUnit)}>
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
              {unit !== "NONE" && (
                <input
                  type="number"
                  min={1}
                  max={99}
                  className="input w-20"
                  value={interval}
                  onChange={(e) => setInterval(Math.max(1, Number(e.target.value) || 1))}
                  aria-label="Repeat every N"
                />
              )}
            </div>
            {unit !== "NONE" && (
              <p className="mt-2 text-[11px] text-dim">
                Occurrences are created automatically when due; the next one is{" "}
                {transaction?.nextOccurrenceAt
                  ? `on ${dayInputValue(transaction.nextOccurrenceAt)}`
                  : "computed on save"}
                .
              </p>
            )}
            {editing && transaction && (
              <p className="mt-1 text-[11px] text-dim">
                Currently {formatMoney(transaction.amount, transaction.currency)}.
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <div>
              {editing && (
                <button
                  type="button"
                  onClick={remove}
                  disabled={saving}
                  className="btn btn-ghost flex items-center gap-1.5 text-xs text-danger disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn btn-ghost text-xs">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary text-xs disabled:opacity-60">
                {saving ? "Saving…" : editing ? "Save" : "Add"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
