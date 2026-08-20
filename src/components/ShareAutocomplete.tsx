"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface ShareSuggestion {
  type: "EMAIL" | "DOMAIN";
  value: string;
  label: string;
  hint?: string;
}

interface ShareAutocompleteProps {
  onSelect: (item: ShareSuggestion) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ShareAutocomplete({
  onSelect,
  disabled,
  placeholder = "Tìm email hoặc domain…",
}: ShareAutocompleteProps) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ShareSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const search = useCallback(async (q: string) => {
    if (q.trim().length < 1) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/share-suggest?q=${encodeURIComponent(q)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { items: ShareSuggestion[] };
      setItems(data.items ?? []);
      setOpen(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => search(query), 200);
    return () => window.clearTimeout(timer);
  }, [query, search]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function pick(item: ShareSuggestion) {
    onSelect(item);
    setQuery("");
    setItems([]);
    setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative">
      <input
        className="vb-input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => query && setOpen(true)}
        placeholder={placeholder}
        disabled={disabled}
        aria-autocomplete="list"
        aria-expanded={open}
      />
      {loading && (
        <p className="mt-1 text-xs text-slate-500">Đang tìm…</p>
      )}
      {open && items.length > 0 && (
        <ul
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
          role="listbox"
        >
          {items.map((item) => (
            <li key={`${item.type}:${item.value}`}>
              <button
                type="button"
                className="flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                onClick={() => pick(item)}
              >
                <span className="font-medium text-slate-900 dark:text-white">
                  {item.label}
                </span>
                {item.hint && (
                  <span className="text-xs text-slate-500">{item.hint}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
