"use client";

import { useState, useMemo, useRef } from "react";
import { Plus, Search } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { NavUser } from "@/components/nav-user";
import { NavSecondary } from "@/components/nav-secondary";
import { ChatList } from "@/components/chat-list";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  SidebarRail,
  SidebarTrigger,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar";
import { useChats, groupChats } from "@/lib/chat-store";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const [search, setSearch] = useState("");
  const { chats, isLoading } = useChats();
  const params = useParams();
  const activeChatId = Array.isArray(params.chatId)
    ? params.chatId[0]
    : (params.chatId ?? null);
  const router = useRouter();
  const { state, setOpen } = useSidebar();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isCollapsed = state === "collapsed";

  const filtered = useMemo(() => {
    if (!search.trim()) return chats;
    const q = search.toLowerCase();
    return chats.filter((c) => c.name.toLowerCase().includes(q));
  }, [chats, search]);

  const groups = useMemo(() => groupChats(filtered), [filtered]);

  const handleSearchButtonClick = () => {
    if (isCollapsed) {
      setOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 220);
    }
  };

  const handleCreateChat = () => {
    router.push("/c");
  };

  const handleSelectChat = (id: string) => {
    router.push(`/c/${id}`);
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="p-0">
        <div className="flex items-center justify-between border-b px-3 py-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
          <span className="text-sm font-semibold leading-7 group-data-[collapsible=icon]:hidden">
            ZeusAI
          </span>
          <SidebarTrigger className="size-7" />
        </div>

        <div className="px-2 py-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={handleCreateChat}
                tooltip="Новый чат"
                className="bg-sidebar-accent text-sidebar-accent-foreground font-medium hover:opacity-80"
              >
                <Plus />
                <span>Создать</span>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Поиск"
                onClick={handleSearchButtonClick}
                className="hover:bg-sidebar-accent border border-input"
              >
                <Search />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск…"
                  className="h-full w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground group-data-[collapsible=icon]:hidden"
                />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <div className="group-data-[collapsible=icon]:hidden">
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
      </SidebarContent>

      <SidebarFooter>
        <NavSecondary />
        <NavUser />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
