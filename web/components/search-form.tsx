"use client";

import { forwardRef } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchFormProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export const SearchForm = forwardRef<HTMLInputElement, SearchFormProps>(
  function SearchForm({ value, onChange, className }, ref) {
    return (
      <form
        className={cn("relative", className)}
        onSubmit={(e) => e.preventDefault()}
      >
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          ref={ref}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Поиск чатов..."
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 pl-9 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </form>
    );
  }
);
