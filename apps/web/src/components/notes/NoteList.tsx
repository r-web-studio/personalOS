"use client";

import { Plus, Pin, Search } from "lucide-react";
import { updatedLabel, type NoteListItem } from "./shared";

type Props = {
  notes: NoteListItem[];
  selectedId: string | null;
  query: string;
  onQuery: (q: string) => void;
  onSelect: (id: string) => void;
  onCreate: () => void;
};

export function NoteList({ notes, selectedId, query, onQuery, onSelect, onCreate }: Props) {
  return (
    <div className="card flex h-full min-h-[320px] flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border p-2.5">
        <div className="relative flex-1">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-dim"
          />
          <input
            className="input py-1.5 pl-7 text-xs"
            placeholder="Search notes…"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            aria-label="Search notes"
          />
        </div>
        <button
          className="btn btn-primary shrink-0 px-2 py-1.5"
          onClick={onCreate}
          aria-label="New note"
        >
          <Plus size={14} />
        </button>
      </div>
      <ul className="flex-1 divide-y divide-border overflow-y-auto">
        {notes.length === 0 ? (
          <li className="px-3 py-6 text-center text-xs text-dim">
            {query ? `No notes match “${query}”.` : "No notes yet. Create one."}
          </li>
        ) : (
          notes.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => onSelect(n.id)}
                className={`w-full px-3 py-2.5 text-left transition-colors ${
                  selectedId === n.id ? "bg-accent/10" : "hover:bg-surface-2"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {n.pinned && <Pin size={11} className="shrink-0 text-accent" />}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                    {n.title || "Untitled"}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-dim">
                  {n.preview || "Empty note"}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[10px] text-dim">{updatedLabel(n.updatedAt)}</span>
                  {n.tagNames.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      className="rounded-full border border-border px-1.5 py-px text-[10px] text-muted"
                    >
                      {t}
                    </span>
                  ))}
                  {n.tagNames.length > 3 && (
                    <span className="text-[10px] text-dim">+{n.tagNames.length - 3}</span>
                  )}
                </div>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
