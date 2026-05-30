"use client";

import { useState, useMemo, useRef } from "react";
import { Plus, Search } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { ChatList } from "@/components/chat-list";
import { cn } from "@/lib/utils";
import { useChats, groupChats } from "@/lib/chat-store";

/* Sidebar menu button styles — extracted from SidebarMenuButton variants */
const menuBtnBase =
  "flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm outline-hidden transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 h-8";

export function ChatListPanel() {
  const [search, setSearch] = useState("");
  const { chats, isLoading } = useChats();
  const params = useParams();
  const activeChatId = Array.isArray(params.chatId)
    ? params.chatId[0]
    : (params.chatId ?? null);
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const filtered = useMemo(() => {
    if (!search.trim()) return chats;
    const q = search.toLowerCase();
    return chats.filter((c) => c.name.toLowerCase().includes(q));
  }, [chats, search]);

  const groups = useMemo(() => groupChats(filtered), [filtered]);

  const handleCreateChat = () => {
    router.push("/c?new");
  };

  const handleSelectChat = (id: string) => {
    router.push(`/c/${id}`);
  };

  return (
    <div className="flex flex-col w-full h-full overflow-hidden">

      {/* Actions — new chat + search, mirroring AppSidebar SidebarMenu */}
      <div className="px-2 py-2 flex flex-col gap-1">
        <button
          onClick={handleCreateChat}
          className={cn(
            menuBtnBase,
            "bg-sidebar-accent text-sidebar-accent-foreground font-medium hover:opacity-80"
          )}
        >
          <Plus />
          <span>Создать</span>
        </button>

        <div
          className={cn(
            menuBtnBase,
            "border border-input hover:bg-sidebar-accent cursor-text"
          )}
          onClick={() => searchInputRef.current?.focus()}
        >
          <Search />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск…"
            className="h-full w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto">
        <ChatList chats={groups.pinned} isPinned label="Закреплённые" activeChatId={activeChatId} onSelectChat={handleSelectChat} />
        <ChatList chats={groups.today} label="Сегодня" activeChatId={activeChatId} onSelectChat={handleSelectChat} />
        <ChatList chats={groups.yesterday} label="Вчера" activeChatId={activeChatId} onSelectChat={handleSelectChat} />
        <ChatList chats={groups.thisWeek} label="На этой неделе" activeChatId={activeChatId} onSelectChat={handleSelectChat} />
        <ChatList chats={groups.older} label="Ранее" activeChatId={activeChatId} onSelectChat={handleSelectChat} />

        {isLoading && chats.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            <p>Загрузка…</p>
          </div>
        )}

        {!isLoading && chats.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            <p>Нет чатов</p>
            <p className="mt-1">Нажмите + чтобы начать</p>
          </div>
        )}

        {search && filtered.length === 0 && chats.length > 0 && (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            Ничего не найдено
          </div>
        )}
      </div>
    </div>
  );
}
