import { FinanceClient } from "@/components/finance/FinanceClient";

export const dynamic = "force-dynamic";

export default function FinancePage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4">
        <h1 className="text-lg font-semibold text-ink">Finance</h1>
        <p className="text-sm text-muted">Transactions, budgets, and categories.</p>
      </div>
      <FinanceClient />
    </div>
  );
}
