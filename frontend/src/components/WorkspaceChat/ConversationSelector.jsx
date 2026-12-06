import React, { useEffect, useMemo, useRef, useState } from "react";
import { CaretDown, Check, MagnifyingGlass, X } from "@phosphor-icons/react";

export default function ConversationSelector({
  threads = [],
  value = null,
  onChange,
  ariaLabel = "Select conversation",
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const selectedThread = useMemo(
    () => threads.find((t) => t.slug === value) || null,
    [threads, value]
  );

  const selectedLabel = value
    ? selectedThread?.name || "Untitled"
    : "Default Thread";

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = [{ slug: null, name: "Default Thread", isDefault: true }];
    const mappedThreads = threads.map((t) => ({
      slug: t.slug,
      name: t.name || "Untitled",
      isDefault: false,
    }));
    const all = [...base, ...mappedThreads];
    if (!q) return all;
    return all.filter((item) => item.name.toLowerCase().includes(q));
  }, [threads, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setHighlightIndex(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (highlightIndex >= options.length) {
      setHighlightIndex(0);
    }
  }, [options.length, highlightIndex]);

  function handleSelect(slug) {
    setOpen(false);
    setQuery("");
    onChange?.(slug);
  }

  function handleKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (options.length > 0) {
        setHighlightIndex((prev) => (prev + 1) % options.length);
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (options.length > 0) {
        setHighlightIndex(
          (prev) => (prev - 1 + options.length) % options.length
        );
      }
      return;
    }
    if (e.key === "Enter" && options.length > 0) {
      e.preventDefault();
      const target = options[highlightIndex] || options[0];
      if (target) handleSelect(target.slug);
    }
  }

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="flex items-center gap-1.5 bg-zinc-800 light:bg-slate-100 hover:bg-zinc-700/80 light:hover:bg-slate-200 text-zinc-200 light:text-slate-700 text-xs rounded-md px-2 py-0.5 border border-zinc-700 light:border-slate-300 focus:outline-none max-w-[190px] transition-colors"
      >
        <span className="truncate">{selectedLabel}</span>
        <CaretDown
          size={12}
          className={`flex-shrink-0 text-zinc-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 w-64 rounded-lg bg-zinc-900 light:bg-white border border-zinc-700 light:border-slate-300 shadow-xl z-50 overflow-hidden">
          <div className="flex items-center gap-1.5 px-2.5 py-2 border-b border-zinc-800 light:border-slate-200">
            <MagnifyingGlass
              size={13}
              className="text-zinc-400 flex-shrink-0"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search conversations..."
              className="w-full bg-transparent text-xs text-white light:text-slate-800 placeholder:text-zinc-500 light:placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                className="text-zinc-400 hover:text-white light:hover:text-slate-700"
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto py-1">
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-zinc-400 light:text-slate-500 text-center">
                No conversations found
              </div>
            ) : (
              options.map((item, idx) => {
                const isSelected = (value || null) === (item.slug || null);
                const isHighlighted = idx === highlightIndex;
                return (
                  <button
                    key={item.slug ?? "__default__"}
                    type="button"
                    onClick={() => handleSelect(item.slug)}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                      isHighlighted
                        ? "bg-zinc-800 light:bg-slate-100 text-white light:text-slate-900"
                        : "text-zinc-300 light:text-slate-700 hover:bg-zinc-800/70 light:hover:bg-slate-100"
                    }`}
                  >
                    <span className="truncate">{item.name}</span>
                    {isSelected && (
                      <Check
                        size={13}
                        className="text-sky-400 light:text-sky-600 flex-shrink-0"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
