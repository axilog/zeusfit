"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  MoreHorizontal,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  Check,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import type { Chat } from "@/lib/chat-store";
import { renameChat, deleteChat, togglePinChat } from "@/lib/chat-store";

interface ChatListProps {
  chats: Chat[];
  label?: string;
  isPinned?: boolean;
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
}

export function ChatList({
  chats,
  label,
  isPinned = false,
  activeChatId,
  onSelectChat,
}: ChatListProps) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleStartRename = useCallback((chat: Chat) => {
    setEditingId(chat.id);
    setEditName(chat.name);
  }, []);

  const handleConfirmRename = useCallback(() => {
    if (editingId && editName.trim()) {
      renameChat(editingId, editName.trim());
    }
    setEditingId(null);
    setEditName("");
  }, [editingId, editName]);

  const handleCancelRename = useCallback(() => {
    setEditingId(null);
    setEditName("");
  }, []);

  const handleDelete = useCallback(() => {
    if (deleteId) {
      const wasActive = deleteId === activeChatId;
      deleteChat(deleteId);
      setDeleteId(null);
      if (wasActive) {
        router.push("/c");
      }
    }
  }, [deleteId, activeChatId, router]);

  const handleTogglePin = useCallback((chat: Chat) => {
    togglePinChat(chat.id, chat.isPinned);
  }, []);

  if (chats.length === 0) return null;

  return (
    <>
      <div className="px-2 py-1">
        {label && (
          <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
            {label}
          </p>
        )}
        <ul className="flex flex-col gap-px">
          {chats.map((chat) => (
            <li key={chat.id} className="group relative">
              {editingId === chat.id ? (
                <div className="flex items-center gap-1 px-2 py-1">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleConfirmRename();
                      if (e.key === "Escape") handleCancelRename();
                    }}
                    className="flex-1 min-w-0 h-7 rounded border border-input bg-background px-2 text-sm outline-none focus:ring-1 focus:ring-ring"
                    autoFocus
                  />
                  <button
                    onClick={handleConfirmRename}
                    className="p-1 rounded hover:bg-accent"
                  >
                    <Check className="size-3.5" />
                  </button>
                  <button
                    onClick={handleCancelRename}
                    className="p-1 rounded hover:bg-accent"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    onClick={() => onSelectChat(chat.id)}
                    className={cn(
                      "w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-left transition-colors",
                      "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      chat.id === activeChatId &&
                        "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    )}
                  >
                    <span className="truncate">{chat.name}</span>
                  </button>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-accent transition-opacity"
                      >
                        <MoreHorizontal className="size-4" />
                        <span className="sr-only">Ещё</span>
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      className="w-48 rounded-lg"
                      side="right"
                      align="start"
                    >
                      <DropdownMenuItem onClick={() => handleTogglePin(chat)}>
                        {isPinned ? (
                          <>
                            <PinOff className="text-muted-foreground" />
                            <span>Открепить</span>
                          </>
                        ) : (
                          <>
                            <Pin className="text-muted-foreground" />
                            <span>Закрепить</span>
                          </>
                        )}
                      </DropdownMenuItem>

                      <DropdownMenuItem onClick={() => handleStartRename(chat)}>
                        <Pencil className="text-muted-foreground" />
                        <span>Переименовать</span>
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />

                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => setDeleteId(chat.id)}
                      >
                        <Trash2 />
                        <span>Удалить</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Диалог подтверждения удаления */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить чат?</AlertDialogTitle>
            <AlertDialogDescription>
              Это действие нельзя отменить. Чат и вся история сообщений будут
              удалены.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
