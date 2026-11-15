"use client";

import { useRef, useState } from "react";
import { renderMarkdownToHtml } from "@personal-os/core";
import {
  Archive,
  ArrowLeft,
  Download,
  Link2,
  Pin,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { FolderDto, NoteFull, SaveState } from "./shared";
import { mapFull, updatedLabel } from "./shared";

type Props = {
  note: NoteFull;
  folders: FolderDto[];
  saveState: SaveState;
  onChange: (patch: Partial<NoteFull>) => void;
  onDelete: () => void;
  onBack: () => void;
  onImported: (note: NoteFull) => void;
};

function exportNote(note: NoteFull) {
  const blob = new Blob([note.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(note.title || "note").replace(/[\\/:*?"<>|]/g, "-")}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function NoteEditor({
  note,
  folders,
  saveState,
  onChange,
  onDelete,
  onBack,
  onImported,
}: Props) {
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [tagDraft, setTagDraft] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkQuery, setLinkQuery] = useState("");
  const [linkResults, setLinkResults] = useState<
    { id: string; title: string; status: string }[]
  >([]);
  const [linkBusy, setLinkBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const tagNames = note.tags.map((t) => t.tag.name);
  const linkedIds = new Set(note.taskLinks.map((l) => l.task.id));

  function addTag() {
    const name = tagDraft.trim();
    if (!name || tagNames.some((t) => t.toLowerCase() === name.toLowerCase())) {
      setTagDraft("");
      return;
    }
    onChange({ tags: [...note.tags, { tag: { name } }] });
    setTagDraft("");
  }

  function removeTag(name: string) {
    onChange({ tags: note.tags.filter((t) => t.tag.name !== name) });
  }

  async function searchTasks(q: string) {
    setLinkQuery(q);
    if (!q.trim()) {
      setLinkResults([]);
      return;
    }
    setLinkBusy(true);
    try {
      const res = await fetch(`/api/tasks?q=${encodeURIComponent(q)}&take=8`);
      const body = await res.json().catch(() => ({}));
      setLinkResults(res.ok ? (body.tasks ?? []) : []);
    } catch {
      setLinkResults([]);
    } finally {
      setLinkBusy(false);
    }
  }

  function linkTask(id: string, title: string) {
    if (linkedIds.has(id)) return;
    onChange({
      taskLinks: [...note.taskLinks, { task: { id, title, status: "PENDING", dueDate: null } }],
    });
    setLinkOpen(false);
    setLinkQuery("");
    setLinkResults([]);
  }

  function unlinkTask(id: string) {
    onChange({ taskLinks: note.taskLinks.filter((l) => l.task.id !== id) });
  }

  async function importFile(file: File) {
    const text = await file.text();
    const title = file.name.replace(/\.(md|markdown|txt)$/i, "");
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content: text }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      window.alert(body.error ?? "Failed to import note");
      return;
    }
    onImported(mapFull(body.note));
  }

  const saveLabel: Record<SaveState, string> = {
    idle: "",
    dirty: "Unsaved changes…",
    saving: "Saving…",
    saved: "Saved",
    error: "Save failed — will retry",
  };

  return (
    <div className="card flex h-full min-h-[420px] flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <button
          onClick={onBack}
          className="text-muted hover:text-ink lg:hidden"
          aria-label="Back to list"
        >
          <ArrowLeft size={16} />
        </button>
        <input
          className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink outline-none placeholder:text-dim"
          placeholder="Note title"
          value={note.title}
          onChange={(e) => onChange({ title: e.target.value })}
          maxLength={300}
          aria-label="Note title"
        />
        <span className="hidden text-[10px] text-dim sm:inline">
          {saveLabel[saveState]}
        </span>
        <div className="flex items-center gap-1">
          <button
            className={`rounded-md p-1.5 transition-colors ${note.pinned ? "text-accent" : "text-dim hover:text-ink"}`}
            onClick={() => onChange({ pinned: !note.pinned })}
            aria-label={note.pinned ? "Unpin note" : "Pin note"}
            title={note.pinned ? "Unpin" : "Pin"}
          >
            <Pin size={15} />
          </button>
          <button
            className={`rounded-md p-1.5 transition-colors ${note.archived ? "text-warning" : "text-dim hover:text-ink"}`}
            onClick={() => onChange({ archived: !note.archived })}
            aria-label={note.archived ? "Unarchive note" : "Archive note"}
            title={note.archived ? "Unarchive" : "Archive"}
          >
            <Archive size={15} />
          </button>
          <button
            className="rounded-md p-1.5 text-dim transition-colors hover:text-ink"
            onClick={() => fileRef.current?.click()}
            aria-label="Import Markdown file"
            title="Import .md / .txt"
          >
            <Upload size={15} />
          </button>
          <button
            className="rounded-md p-1.5 text-dim transition-colors hover:text-ink"
            onClick={() => exportNote(note)}
            aria-label="Export as Markdown"
            title="Export as .md"
          >
            <Download size={15} />
          </button>
          <button
            className="rounded-md p-1.5 text-dim transition-colors hover:text-danger"
            onClick={onDelete}
            aria-label="Delete note"
            title="Delete note"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Meta row: folder + tags */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <select
          className="input w-auto max-w-[160px] py-1 text-xs"
          value={note.folderId ?? ""}
          onChange={(e) => {
            const id = e.target.value || null;
            const folder = folders.find((f) => f.id === id) ?? null;
            onChange({ folderId: id, folder });
          }}
          aria-label="Folder"
        >
          <option value="">Inbox</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>

        {tagNames.map((t) => (
          <span
            key={t}
            className="group inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted"
          >
            {t}
            <button
              onClick={() => removeTag(t)}
              aria-label={`Remove tag ${t}`}
              className="text-dim hover:text-danger"
            >
              <X size={10} />
            </button>
          </span>
        ))}
        <input
          className="input w-24 py-0.5 text-[11px]"
          placeholder="+ tag"
          value={tagDraft}
          onChange={(e) => setTagDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTag();
            }
          }}
          onBlur={addTag}
          maxLength={50}
          aria-label="Add tag"
        />
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
          <div className="flex gap-1">
            {(["write", "preview"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-md px-2.5 py-1 text-xs capitalize transition-colors ${
                  mode === m ? "bg-surface-2 text-ink" : "text-dim hover:text-ink"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <span className="text-[10px] text-dim">
            {note.content.length.toLocaleString("en-US")} chars
          </span>
        </div>

        {mode === "write" ? (
          <textarea
            className="flex-1 resize-none bg-transparent p-3 text-sm leading-relaxed text-ink outline-none placeholder:text-dim"
            placeholder="Write in Markdown… (# heading, - list, - [ ] task, **bold**)"
            value={note.content}
            onChange={(e) => onChange({ content: e.target.value })}
            aria-label="Note content"
          />
        ) : (
          <div className="flex-1 overflow-y-auto p-3">
            {note.content.trim() ? (
              <div
                className="md"
                dangerouslySetInnerHTML={{ __html: renderMarkdownToHtml(note.content) }}
              />
            ) : (
              <p className="text-sm text-dim">This note is empty.</p>
            )}
          </div>
        )}
      </div>

      {/* Task links */}
      <div className="border-t border-border px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link2 size={12} className="text-dim" />
          {note.taskLinks.map((l) => (
            <span
              key={l.task.id}
              className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted"
              title={`Task: ${l.task.title}`}
            >
              <span className="max-w-[140px] truncate">{l.task.title}</span>
              <button
                onClick={() => unlinkTask(l.task.id)}
                aria-label={`Unlink ${l.task.title}`}
                className="text-dim hover:text-danger"
              >
                <X size={10} />
              </button>
            </span>
          ))}
          {linkOpen ? (
            <span className="inline-flex items-center gap-1">
              <input
                className="input w-36 py-0.5 text-[11px]"
                placeholder="Search tasks…"
                value={linkQuery}
                onChange={(e) => void searchTasks(e.target.value)}
                autoFocus
                aria-label="Search tasks to link"
              />
              <button
                onClick={() => setLinkOpen(false)}
                aria-label="Cancel link"
                className="text-dim hover:text-ink"
              >
                <X size={12} />
              </button>
            </span>
          ) : (
            <button
              className="text-[11px] text-accent hover:underline"
              onClick={() => setLinkOpen(true)}
            >
              + Link task
            </button>
          )}
        </div>
        {linkOpen && (
          <ul className="mt-1.5 max-h-32 overflow-y-auto rounded-md border border-border">
            {linkBusy && <li className="px-2 py-1.5 text-[11px] text-dim">Searching…</li>}
            {!linkBusy && linkQuery && linkResults.length === 0 && (
              <li className="px-2 py-1.5 text-[11px] text-dim">No matching tasks.</li>
            )}
            {linkResults.map((t) => (
              <li key={t.id}>
                <button
                  className="w-full px-2 py-1.5 text-left text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                  onClick={() => linkTask(t.id, t.title)}
                >
                  {t.title}
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-[10px] text-dim">Updated {updatedLabel(note.updatedAt)}</p>
        <input
          ref={fileRef}
          type="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
