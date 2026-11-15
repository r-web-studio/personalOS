import { AnalyticsClient } from "@/components/analytics/AnalyticsClient";

export const dynamic = "force-dynamic";

export default function AnalyticsPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4">
        <h1 className="text-lg font-semibold text-ink">Analytics</h1>
        <p className="text-sm text-muted">Money flow, budgets, and productivity at a glance.</p>
      </div>
      <AnalyticsClient />
    </div>
  );
}
