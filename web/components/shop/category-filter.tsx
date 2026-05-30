"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface CategoryFilterProps {
  search: string;
  onSearchChange: (value: string) => void;
  categories: string[];
  activeCategory: string | null;
  onCategoryChange: (category: string | null) => void;
  placeholder?: string;
}

export function CategoryFilter({
  search,
  onSearchChange,
  categories,
  activeCategory,
  onCategoryChange,
  placeholder = "Поиск...",
}: CategoryFilterProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder={placeholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => onCategoryChange(null)}
            className={cn(
              "px-3 py-1 text-xs rounded-full border transition-colors",
              !activeCategory
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:border-primary/50",
            )}
          >
            Все
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() =>
                onCategoryChange(cat === activeCategory ? null : cat)
              }
              className={cn(
                "px-3 py-1 text-xs rounded-full border transition-colors",
                activeCategory === cat
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:border-primary/50",
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}