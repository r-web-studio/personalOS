// Money helpers shared by web UI and Telegram bot.

/** Locale-grouped amount without currency code: 1234567.5 → "1,234,567.5". */
export function formatAmount(amount: number | string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(n)) return "0";
  return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Amount with currency code: formatMoney(12000, "UZS") → "12,000 UZS". */
export function formatMoney(amount: number | string, currency = "UZS"): string {
  return `${formatAmount(amount)} ${currency}`;
}

/** Parse a user-supplied amount string ("12 500,50" / "12,500.50" / "12000"). */
export function parseAmount(input: string): number | null {
  const cleaned = input.trim().replace(/\s/g, "");
  if (!cleaned) return null;
  // Normalize comma decimal separator ("12,50") when it looks like decimals.
  const normalized = /^\d{1,3}(,\d{3})*(\.\d+)?$/.test(cleaned)
    ? cleaned.replace(/,/g, "") // thousands separators
    : cleaned.replace(/\./g, "").replace(",", "."); // 1.500,75 or 12,50 style
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : null;
}
