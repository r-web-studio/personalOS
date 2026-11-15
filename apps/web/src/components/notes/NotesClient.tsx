"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  mapFull,
  type FolderDto,
  type NoteFilter,
  type NoteFull,
  type NoteListItem,
  type SaveState,
  type TagDto,
} from "./shared";
import { FolderSidebar } from "./FolderSidebar";
import { NoteList } from "./NoteList";
import { NoteEditor } from "./NoteEditor";

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

function filterQs(f: NoteFilter): string {
  const qs = new URLSearchParams({ take: "100" });
  if (f.folder === "inbox") qs.set("folderId", "none");
  else if (f.folder !== "all") qs.set("folderId", f.folder);
  if (f.archived) qs.set("archived", "1");
  if (f.tag) qs.set("tag", f.tag);
  if (f.q.trim()) qs.set("q", f.q.trim());
  return qs.toString();
}

export function NotesClient() {
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [folders, setFolders] = useState<FolderDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [filter, setFilter] = useState<NoteFilter>({
    folder: "all",
    tag: null,
    archived: false,
    q: "",
  });
  const [note, setNote] = useState<NoteFull | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const noteRef = useRef<NoteFull | null>(null);
  noteRef.current = note;
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const timerRef = useRef<number>(0);

  const loadNotes = useCallback(async (f: NoteFilter) => {
    try {
      const res = await fetch(`/api/notes?${filterQs(f)}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      setNotes(body.notes ?? []);
      setError(null);
    } catch {
      setError("Failed to load notes.");
    } finally {
      setListLoading(false);
    }
  }, []);

  const loadFolders = useCallback(async () => {
    try {
      const res = await fetch("/api/folders");
      const body = await res.json().catch(() => ({}));
      if (res.ok) setFolders(body.folders ?? []);
    } catch {
      /* list keeps previous state */
    }
  }, []);

  const loadTags = useCallback(async () => {
    try {
      const res = await fetch("/api/tags");
      const body = await res.json().catch(() => ({}));
      if (res.ok) setTags(body.tags ?? []);
    } catch {
      /* list keeps previous state */
    }
  }, []);

  // Initial load + refetch on filter change (debounced so search keystrokes coalesce).
  useEffect(() => {
    const t = window.setTimeout(() => void loadNotes(filter), 250);
    return () => window.clearTimeout(t);
  }, [filter, loadNotes]);

  useEffect(() => {
    void loadFolders();
    void loadTags();
  }, [loadFolders, loadTags]);

  async function runSave(): Promise<void> {
    if (savingRef.current || !dirtyRef.current) return;
    const n0 = noteRef.current;
    if (!n0) return;
    const id = n0.id;
    savingRef.current = true;
    setSaveState("saving");
    try {
      let ok = false;
      let lastBody: Record<string, unknown> = {};
      do {
        dirtyRef.current = false;
        const n = noteRef.current;
        if (!n || n.id !== id) break;
        const res = await fetch(`/api/notes/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: n.title,
            content: n.content,
            pinned: n.pinned,
            archived: n.archived,
            folderId: n.folderId,
            tagNames: n.tags.map((t) => t.tag.name),
            linkedTaskIds: n.taskLinks.map((l) => l.task.id),
          }),
        });
        lastBody = await res.json().catch(() => ({}));
        ok = res.ok;
        if (!res.ok) break;
      } while (dirtyRef.current && noteRef.current?.id === id);

      if (noteRef.current?.id === id) {
        setSaveState(ok ? "saved" : "error");
      }
      if (ok) {
        void loadNotes(filter);
        void loadTags();
        if (noteRef.current?.id === id && lastBody.note) {
          // Refresh server-generated fields (updatedAt) without clobbering local edits.
          const fresh = lastBody.note as { updatedAt?: string };
          if (fresh.updatedAt) {
            setNote((prev) => (prev && prev.id === id ? { ...prev, updatedAt: fresh.updatedAt! } : prev));
          }
        }
      }
    } catch {
      if (noteRef.current?.id === id) setSaveState("error");
    } finally {
      savingRef.current = false;
      // A change may have landed after the loop's last re-check — reschedule.
      if (dirtyRef.current && noteRef.current?.id === id) scheduleSave();
    }
  }

  function scheduleSave() {
    dirtyRef.current = true;
    setSaveState("dirty");
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => void runSave(), 900);
  }

  /** Cancel pending work or wait for it to finish — used before selection changes. */
  async function settle() {
    window.clearTimeout(timerRef.current);
    if (dirtyRef.current) await runSave();
    while (savingRef.current) await sleep(40);
  }

  function updateNote(patch: Partial<NoteFull>) {
    setNote((prev) => (prev ? { ...prev, ...patch } : prev));
    scheduleSave();
  }

  async function select(id: string) {
    if (noteRef.current?.id === id) return;
    await settle();
    try {
      const res = await fetch(`/api/notes/${id}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Failed to open note.");
        return;
      }
      dirtyRef.current = false;
      setSaveState("idle");
      setNote(mapFull(body.note));
    } catch {
      setError("Network error");
    }
  }

  async function createNote() {
    await settle();
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Failed to create note.");
        return;
      }
      dirtyRef.current = false;
      setSaveState("idle");
      setNote(mapFull(body.note));
      void loadNotes(filter);
    } catch {
      setError("Network error");
    }
  }

  async function deleteNote() {
    const n = noteRef.current;
    if (!n) return;
    const label = n.title || "Untitled";
    if (!window.confirm(`Delete note "${label}"? This cannot be undone.`)) return;
    window.clearTimeout(timerRef.current);
    dirtyRef.current = false;
    try {
      const res = await fetch(`/api/notes/${n.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Failed to delete note.");
        return;
      }
      setNote(null);
      setSaveState("idle");
      void loadNotes(filter);
      void loadTags();
    } catch {
      setError("Network error");
    }
  }

  function onImported(full: NoteFull) {
    dirtyRef.current = false;
    setSaveState("idle");
    setNote(full);
    void loadNotes(filter);
    void loadTags();
  }

  function onFilter(patch: Partial<NoteFilter>) {
    setFilter((prev) => ({ ...prev, ...patch }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notes</h1>
          <p className="mt-1 text-sm text-muted">
            Markdown notes with folders, tags and task links — autosaved.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => void createNote()}>
          New note
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          <span>{error}</span>
          <button onClick={() => void loadNotes(filter)} aria-label="Retry" className="hover:opacity-70">
            <RefreshCw size={14} />
          </button>
        </div>
      )}

      <div className="grid gap-3 lg:h-[calc(100vh-13rem)] lg:grid-cols-[200px_290px_1fr]">
        <div className={`${note ? "hidden lg:block" : "block"} lg:overflow-y-auto`}>
          <FolderSidebar
            folders={folders}
            tags={tags}
            filter={filter}
            onFilter={onFilter}
            onFoldersChanged={() => {
              void loadFolders();
              void loadNotes(filter);
            }}
          />
        </div>

        <div className={`${note ? "hidden lg:flex" : "flex"} min-h-0 flex-col`}>
          {listLoading ? (
            <div className="card flex h-full min-h-[320px] items-center justify-center gap-2 text-sm text-dim">
              <RefreshCw size={14} className="animate-spin" />
              Loading…
            </div>
          ) : (
            <NoteList
              notes={notes}
              selectedId={note?.id ?? null}
              query={filter.q}
              onQuery={(q) => onFilter({ q })}
              onSelect={(id) => void select(id)}
              onCreate={() => void createNote()}
            />
          )}
        </div>

        <div className={`${note ? "block" : "hidden lg:block"} min-h-0`}>
          {note ? (
            <NoteEditor
              note={note}
              folders={folders}
              saveState={saveState}
              onChange={updateNote}
              onDelete={() => void deleteNote()}
              onBack={() => {
                void settle().then(() => setNote(null));
              }}
              onImported={onImported}
            />
          ) : (
            <div className="card hidden h-full min-h-[420px] items-center justify-center p-8 text-center lg:flex">
              <div>
                <p className="text-sm text-muted">Select a note or create a new one.</p>
                <p className="mt-1 text-xs text-dim">
                  Notes support Markdown, folders, tags and links to tasks.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
