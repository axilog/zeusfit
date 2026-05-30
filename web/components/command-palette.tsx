"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

interface CommandPaletteItem {
  id: string;
  label: string;
  description?: string;
  href?: string;
  icon?: React.ReactNode;
  group: string;
  onSelect?: () => void;
}

interface CommandPaletteProps {
  items: CommandPaletteItem[];
  onSearch?: (query: string) => void;
  searchResults?: CommandPaletteItem[];
  placeholder?: string;
}

export function CommandPalette({
  items,
  onSearch,
  searchResults,
  placeholder = "Поиск клиента, команды...",
}: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    if (onSearch && query.length >= 2) {
      const timer = setTimeout(() => onSearch(query), 300);
      return () => clearTimeout(timer);
    }
  }, [query, onSearch]);

  const handleSelect = useCallback(
    (item: CommandPaletteItem) => {
      setOpen(false);
      setQuery("");
      if (item.onSelect) {
        item.onSelect();
      } else if (item.href) {
        router.push(item.href);
      }
    },
    [router]
  );

  const allItems = searchResults && query.length >= 2
    ? [...searchResults, ...items]
    : items;

  const groups = allItems.reduce<Record<string, CommandPaletteItem[]>>((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {});

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent transition-colors"
      >
        <Search className="size-3.5" />
        <span>Поиск...</span>
        <kbd className="hidden sm:inline-flex ml-auto text-xs bg-muted px-1.5 py-0.5 rounded font-mono">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder={placeholder}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>Ничего не найдено</CommandEmpty>
          {Object.entries(groups).map(([group, groupItems]) => (
            <CommandGroup key={group} heading={group}>
              {groupItems.map((item) => (
                <CommandItem
                  key={item.id}
                  value={item.label}
                  onSelect={() => handleSelect(item)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.description && (
                    <span className="ml-auto text-xs text-muted-foreground">
                      {item.description}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
