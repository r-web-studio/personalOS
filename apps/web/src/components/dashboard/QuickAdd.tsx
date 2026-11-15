"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { tashkentDayStart } from "@personal-os/core";

export function QuickAdd({ defaultDueDate }: { defaultDueDate: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">(
    "MEDIUM",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          priority,
          dueDate: dueDate ? tashkentDayStart(dueDate).toISOString() : null,
          hasDueTime: false,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Failed to add task");
        return;
      }
      setTitle("");
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card p-5">
      <h2 className="mb-3 text-sm font-medium text-muted">Quick add task</h2>
      <form onSubmit={submit} className="space-y-2.5">
        <input
          className="input"
          placeholder="What needs to be done?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={500}
        />
        <div className="flex gap-2">
          <input
            type="date"
            className="input flex-1"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            aria-label="Due date"
          />
          <select
            className="input w-32"
            value={priority}
            onChange={(e) => setPriority(e.target.value as typeof priority)}
            aria-label="Priority"
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          <Plus size={15} />
          {loading ? "Adding…" : "Add task"}
        </button>
      </form>
    </section>
  );
}
