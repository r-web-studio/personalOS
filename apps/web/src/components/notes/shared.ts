export type NoteListItem = {
  id: string;
  title: string;
  content: string;
  preview: string;
  pinned: boolean;
  archived: boolean;
  updatedAt: string;
  folderId: string | null;
  folder: { id: string; name: string } | null;
  tagNames: string[];
  linkedTaskIds: string[];
};

export type NoteFull = {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  archived: boolean;
  folderId: string | null;
  folder: { id: string; name: string } | null;
  updatedAt: string;
  tags: { tag: { id?: string; name: string } }[];
  taskLinks: {
    task: { id: string; title: string; status: string; dueDate: string | null };
  }[];
};

export type FolderDto = {
  id: string;
  name: string;
  parentId: string | null;
  order: number;
  _count: { notes: number; children: number };
};

export type TagDto = { id: string; name: string; color: string | null; noteCount: number };

export type NoteFilter = {
  folder: "all" | "inbox" | string; // "all" | "inbox" | folder id
  tag: string | null;
  archived: boolean;
  q: string;
};

export type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

export function mapFull(raw: Record<string, unknown>): NoteFull {
  const tags = (raw.tags as { tag: { id?: string; name: string } }[] | undefined) ?? [];
  const taskLinks =
    (raw.taskLinks as NoteFull["taskLinks"] | undefined) ?? [];
  return {
    id: raw.id as string,
    title: (raw.title as string) ?? "",
    content: (raw.content as string) ?? "",
    pinned: Boolean(raw.pinned),
    archived: Boolean(raw.archived),
    folderId: (raw.folderId as string | null) ?? null,
    folder: (raw.folder as NoteFull["folder"]) ?? null,
    updatedAt: raw.updatedAt as string,
    tags,
    taskLinks,
  };
}

const updatedFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function updatedLabel(iso: string): string {
  return updatedFmt.format(new Date(iso));
}
