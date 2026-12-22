"use client";

import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { selectClass } from "./ui";

export type SearchSelectTone =
  | "neutral"
  | "brass"
  | "emerald"
  | "ocean"
  | "sky"
  | "amber"
  | "plum"
  | "terracotta"
  | "danger";

export interface SearchSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: { label: string; tone?: SearchSelectTone };
  keywords?: string;
}

const BADGE_CLASSES: Record<SearchSelectTone, string> = {
  neutral: "border-navy-900/20 bg-cream-50 text-ink-600",
  brass: "border-brass-700/40 bg-brass-300 text-navy-950",
  emerald: "border-emerald-700/35 bg-emerald-50 text-emerald-700",
  ocean: "border-ocean-700/40 bg-ocean-100 text-ocean-700",
  sky: "border-sky-700/35 bg-sky-100 text-sky-700",
  amber: "border-amber-700/40 bg-amber-100 text-amber-700",
  plum: "border-plum-700/35 bg-plum-100 text-plum-700",
  terracotta: "border-terracotta-700/40 bg-terracotta-100 text-terracotta-700",
  danger: "border-danger-700/30 bg-danger-700/10 text-danger-700",
};

function Badge({ badge }: { badge: NonNullable<SearchSelectOption["badge"]> }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[0.65rem] font-bold tracking-[0.04em] whitespace-nowrap uppercase ${BADGE_CLASSES[badge.tone ?? "neutral"]}`}
    >
      {badge.label}
    </span>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="mt-0.5 size-4 shrink-0 text-brass-700"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchSelect({
  id,
  name,
  options,
  defaultValue,
  value,
  onChange,
  required,
  disabled,
  placeholder = "Select an option",
  searchPlaceholder = "Search options",
  emptyMessage = "No matches found",
  className = "w-full",
}: {
  id: string;
  name: string;
  options: SearchSelectOption[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
}) {
  const [internalValue, setInternalValue] = useState(() => defaultValue ?? options[0]?.value ?? "");
  const selectedValue = value ?? internalValue;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const baseId = useId().replace(/:/g, "");
  const listboxId = `${baseId}-listbox`;
  const searchId = `${baseId}-search`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const selected = options.find((option) => option.value === selectedValue);
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? options.filter((option) =>
        [option.label, option.description ?? "", option.badge?.label ?? "", option.keywords ?? ""].some((text) =>
          text.toLowerCase().includes(normalizedQuery),
        ),
      )
    : options;
  const isDisabled = disabled || options.length === 0;

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => searchRef.current?.focus({ preventScroll: true }));
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  function openMenu() {
    if (isDisabled) return;
    setQuery("");
    const selectedIndex = options.findIndex((option) => option.value === selectedValue);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  function closeMenu(refocusTrigger = false) {
    setOpen(false);
    setQuery("");
    if (refocusTrigger) triggerRef.current?.focus();
  }

  function choose(option: SearchSelectOption) {
    if (value === undefined) setInternalValue(option.value);
    onChange?.(option.value);
    closeMenu(true);
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) openMenu();
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMenu(true);
    }
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (filtered.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + filtered.length) % filtered.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(filtered.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const option = filtered[activeIndex] ?? filtered[0];
      if (option) choose(option);
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
      setQuery("");
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`} onBlur={handleBlur}>
      <input type="hidden" name={name} value={selectedValue} required={required} readOnly />
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={isDisabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => (open ? closeMenu(true) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`${selectClass} flex cursor-pointer items-center gap-2 text-left disabled:cursor-not-allowed`}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? "" : "text-ink-600/70"}`}>
          {selected?.label ?? placeholder}
        </span>
        {selected?.badge ? <Badge badge={selected.badge} /> : null}
      </button>

      {open ? (
        <div className="absolute top-full right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-navy-900/15 bg-cream-50 shadow-[0_10px_30px_-12px_rgba(11,29,58,0.35)]">
          <div className="border-b border-navy-900/10 p-2">
            <label htmlFor={searchId} className="sr-only">
              Search options
            </label>
            <input
              ref={searchRef}
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder={searchPlaceholder}
              autoComplete="off"
              role="searchbox"
              aria-controls={listboxId}
              aria-activedescendant={filtered[activeIndex] ? optionId(activeIndex) : undefined}
              className="h-10 w-full rounded-lg border-[1.5px] border-navy-900/25 bg-white px-3 text-sm text-ink-900 outline-none placeholder:text-ink-600/60 focus:border-brass-700 focus:ring-2 focus:ring-brass-400/40"
            />
          </div>

          {filtered.length > 0 ? (
            <ul ref={listRef} id={listboxId} role="listbox" className="max-h-64 overflow-y-auto p-1.5">
              {filtered.map((option, index) => {
                const isSelected = option.value === selectedValue;
                const isActive = index === activeIndex;
                return (
                  <li key={option.value} role="presentation">
                    <button
                      type="button"
                      id={optionId(index)}
                      role="option"
                      aria-selected={isSelected}
                      tabIndex={-1}
                      data-index={index}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(option)}
                      className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-100 ${
                        isActive ? "bg-brass-200/35" : "bg-transparent"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink-900">{option.label}</span>
                        {option.description ? (
                          <span className="mt-0.5 block truncate text-xs text-ink-600">{option.description}</span>
                        ) : null}
                      </span>
                      {option.badge ? <Badge badge={option.badge} /> : null}
                      {isSelected ? <CheckIcon /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-4 text-center text-sm text-ink-600">{emptyMessage}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
