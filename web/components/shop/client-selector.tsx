"use client";

import { useEffect, useState } from "react";
import { Search, UserSearch, X, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import type { UserOut, PaginatedResponse } from "@/lib/types";

interface ClientSelectorProps {
  selectedClient: UserOut | null;
  onSelect: (client: UserOut | null) => void;
}

export function ClientSelector({ selectedClient, onSelect }: ClientSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<UserOut[] | null>(null);

  useEffect(() => {
    if (!search.trim()) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<PaginatedResponse<UserOut>>(
          `/users?search=${encodeURIComponent(search)}&per_page=10`,
        );
        setResults(res.items);
      } catch {
        setResults(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  function openDialog() {
    setOpen(true);
    setSearch("");
    setResults(null);
  }

  return (
    <>
      {/* Banner — fully clickable */}
      <div className="sticky top-0 z-30">
        {!selectedClient ? (
          <button
            onClick={openDialog}
            className="w-full bg-background/95 backdrop-blur border border-dashed border-muted-foreground/30 rounded-lg p-3 flex items-center gap-3 shadow-sm hover:border-primary/50 hover:bg-accent/50 transition-colors cursor-pointer text-left"
          >
            <div className="size-8 rounded-full bg-muted flex items-center justify-center shrink-0">
              <UserSearch className="size-4 text-muted-foreground" />
            </div>
            <span className="text-sm text-muted-foreground flex-1">
              Нажмите, чтобы выбрать клиента для продажи
            </span>
            <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          </button>
        ) : (
          <div className="bg-background/95 backdrop-blur border rounded-lg p-3 flex items-center gap-3 shadow-sm">
            <button
              onClick={openDialog}
              className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity cursor-pointer text-left"
            >
              <Avatar className="size-8 shrink-0">
                <AvatarFallback className="text-xs">
                  {selectedClient.first_name[0]}
                  {selectedClient.last_name[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium truncate">
                  {selectedClient.first_name} {selectedClient.last_name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {selectedClient.phone}
                </span>
              </div>
            </button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(null);
              }}
              aria-label="Сбросить выбор клиента"
            >
              <X className="size-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Search dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Поиск клиента</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Имя, телефон..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              autoFocus
            />
          </div>
          {results && results.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              Ничего не найдено
            </p>
          )}
          {results && results.length > 0 && (
            <div className="max-h-64 overflow-y-auto -mx-1 space-y-1">
              {results.map((u) => (
                <button
                  key={u.id}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-accent text-left"
                  onClick={() => {
                    onSelect(u);
                    setOpen(false);
                  }}
                >
                  <Avatar className="size-8 shrink-0">
                    <AvatarFallback className="text-xs">
                      {u.first_name[0]}
                      {u.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium truncate">
                      {u.first_name} {u.last_name}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {u.phone}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}