"use client";

import { useMemo, useState } from "react";
import { FolderPlus, Inbox, Archive, Trash2, Pencil, Folder as FolderIcon, Tag as TagIcon } from "lucide-react";
import type { FolderDto, NoteFilter, TagDto } from "./shared";

type Props = {
  folders: FolderDto[];
  tags: TagDto[];
  filter: NoteFilter;
  onFilter: (patch: Partial<NoteFilter>) => void;
  onFoldersChanged: () => void;
};

export function FolderSidebar({ folders, tags, filter, onFilter, onFoldersChanged }: Props) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  const tree = useMemo(() => {
    const childrenOf = new Map<string | null, FolderDto[]>();
    for (const f of folders) {
      const list = childrenOf.get(f.parentId) ?? [];
      list.push(f);
      childrenOf.set(f.parentId, list);
    }
    for (const list of childrenOf.values()) list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    const rows: { folder: FolderDto; depth: number }[] = [];
    const walk = (parentId: string | null, depth: number) => {
      for (const f of childrenOf.get(parentId) ?? []) {
        rows.push({ folder: f, depth });
        walk(f.id, depth + 1);
      }
    };
    walk(null, 0);
    return rows;
  }, [folders]);

  async function createFolder() {
    const name = newName.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setNewName("");
        setAdding(false);
        onFoldersChanged();
      } else {
        window.alert(body.error ?? "Failed to create folder");
      }
    } finally {
      setBusy(false);
    }
  }

  async function renameFolder(f: FolderDto) {
    const name = window.prompt("Rename folder", f.name);
    if (!name?.trim() || name.trim() === f.name) return;
    const res = await fetch(`/api/folders/${f.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error ?? "Failed to rename folder");
      return;
    }
    onFoldersChanged();
  }

  async function deleteFolder(f: FolderDto) {
    const okToDelete = window.confirm(
      `Delete folder "${f.name}"? Subfolders are removed too. Notes inside move back to Inbox.`,
    );
    if (!okToDelete) return;
    const res = await fetch(`/api/folders/${f.id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error ?? "Failed to delete folder");
      return;
    }
    if (filter.folder === f.id) onFilter({ folder: "inbox" });
    onFoldersChanged();
  }

  function rowClass(active: boolean): string {
    return `group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
      active ? "bg-accent/10 text-accent" : "text-muted hover:bg-surface-2 hover:text-ink"
    }`;
  }

  return (
    <aside className="flex flex-col gap-4 text-sm">
      <nav className="space-y-0.5">
        <button
          className={rowClass(filter.folder === "all" && !filter.archived)}
          onClick={() => onFilter({ folder: "all", archived: false })}
        >
          <FolderIcon size={14} />
          <span className="flex-1">All notes</span>
        </button>
        <button
          className={rowClass(filter.folder === "inbox" && !filter.archived)}
          onClick={() => onFilter({ folder: "inbox", archived: false })}
        >
          <Inbox size={14} />
          <span className="flex-1">Inbox</span>
        </button>

        {tree.map(({ folder, depth }) => (
          <div key={folder.id} className="group/f flex items-center" style={{ paddingLeft: depth * 12 }}>
            <button
              className={rowClass(filter.folder === folder.id && !filter.archived)}
              onClick={() => onFilter({ folder: folder.id, archived: false })}
            >
              <FolderIcon size={14} className="shrink-0" />
              <span className="flex-1 truncate">{folder.name}</span>
              <span className="text-[10px] text-dim">{folder._count.notes}</span>
            </button>
            <span className="hidden shrink-0 items-center gap-0.5 pl-1 group-hover/f:flex">
              <button
                onClick={() => void renameFolder(folder)}
                aria-label={`Rename ${folder.name}`}
                className="text-dim hover:text-ink"
              >
                <Pencil size={12} />
              </button>
              <button
                onClick={() => void deleteFolder(folder)}
                aria-label={`Delete ${folder.name}`}
                className="text-dim hover:text-danger"
              >
                <Trash2 size={12} />
              </button>
            </span>
          </div>
        ))}

        {adding ? (
          <div className="flex gap-1.5 pt-1">
            <input
              className="input py-1 text-xs"
              placeholder="Folder name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void createFolder();
                if (e.key === "Escape") {
                  setAdding(false);
                  setNewName("");
                }
              }}
              autoFocus
              maxLength={60}
            />
            <button className="btn btn-primary px-2 py-1 text-xs" onClick={() => void createFolder()} disabled={busy}>
              Add
            </button>
          </div>
        ) : (
          <button
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-dim transition-colors hover:text-ink"
            onClick={() => setAdding(true)}
          >
            <FolderPlus size={13} />
            New folder
          </button>
        )}

        <button
          className={`${rowClass(filter.archived)} mt-1`}
          onClick={() => onFilter({ archived: !filter.archived })}
        >
          <Archive size={14} />
          <span className="flex-1">Archived</span>
        </button>
      </nav>

      <div>
        <h3 className="mb-1.5 flex items-center gap-1.5 px-2 text-xs font-medium text-dim">
          <TagIcon size={12} />
          Tags
        </h3>
        {tags.length === 0 ? (
          <p className="px-2 text-xs text-dim">No tags yet. Add one in the editor.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5 px-2">
            {tags.map((t) => {
              const active = filter.tag === t.name;
              return (
                <button
                  key={t.id}
                  onClick={() => onFilter({ tag: active ? null : t.name })}
                  className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                    active
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-border text-muted hover:border-border-strong hover:text-ink"
                  }`}
                  title={`${t.noteCount} note${t.noteCount === 1 ? "" : "s"}`}
                >
                  {t.name}
                  <span className="ml-1 text-dim">{t.noteCount}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
