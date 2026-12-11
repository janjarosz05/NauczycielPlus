"use client";

import Link from "next/link";
import { useState } from "react";

export interface DocListItem {
  id: string;
  href: string;
  title: string;
  details: string;
  updatedAt: number;
}

/** Lista zapisanych dokumentów (klasówek albo prezentacji) z usuwaniem po potwierdzeniu. */
export function DocList({ items, onDelete }: { items: DocListItem[]; onDelete: (id: string) => void }) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  return (
    <ul className="space-y-3">
      {items.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
          <Link href={d.href} className="min-w-0 flex-1 hover:text-accent">
            <div className="truncate font-medium">{d.title || "Bez tytułu"}</div>
            <div className="text-sm text-muted">{d.details}</div>
            <div className="text-xs text-muted">Zmieniono: {new Date(d.updatedAt).toLocaleString("pl-PL")}</div>
          </Link>
          {confirmId === d.id ? (
            <div className="flex items-center gap-2 text-sm">
              Usunąć na zawsze?
              <button className="btn" onClick={() => onDelete(d.id)}>
                Tak, usuń
              </button>
              <button className="btn" onClick={() => setConfirmId(null)}>
                Nie
              </button>
            </div>
          ) : (
            <button className="btn" onClick={() => setConfirmId(d.id)}>
              Usuń
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
