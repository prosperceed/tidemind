"use client";

import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { SortOrder } from "@tidemind/schemas";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";

type SortableHeaderProps<K extends string> = {
  column: K;
  label: string;
  sort: K;
  order: SortOrder;
  onSort: (column: K) => void;
  align?: "left" | "right";
};

/** Table header that sorts on click and exposes the sort state through aria-sort. */
export function SortableHeader<K extends string>({ column, label, sort, order, onSort, align = "right" }: SortableHeaderProps<K>) {
  const active = sort === column;
  const Icon = !active ? ArrowUpDown : order === "asc" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (order === "asc" ? "ascending" : "descending") : "none"} className={cn("px-4 py-2.5 font-medium", align === "right" && "text-right")}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn("inline-flex items-center gap-1 rounded-xs hover:text-fg", active ? "text-fg" : "text-fg-faint")}
        aria-label={t("venues.sortBy", { column: label })}
      >
        {label}
        <Icon aria-hidden className={cn("size-3", !active && "opacity-50")} />
      </button>
    </th>
  );
}
