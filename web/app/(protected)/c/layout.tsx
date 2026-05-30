"use client";

import { useParams, useSearchParams } from "next/navigation";
import { MyRuntimeProvider } from "@/lib/assistant-runtime";
import { ChatListPanel } from "@/components/chat-list-panel";
import { useChats } from "@/lib/chat-store";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const searchParams = useSearchParams();
  const chatId = typeof params.chatId === "string" ? params.chatId : null;
  const { chats, isLoading } = useChats();

  // Mobile: show chat view when a chat is open, "new" is requested, or no chats exist
  const isNewChat = searchParams.has("new");
  const hasNoChats = !isLoading && chats.length === 0;
  const showChatOnMobile = !!chatId || isNewChat || hasNoChats;

  return (
    <MyRuntimeProvider chatId={chatId}>
      <div className="flex h-full overflow-hidden">
        {/* Desktop: always visible. Mobile: hidden when showing chat */}
        <div className={`${showChatOnMobile ? "hidden sm:flex" : "flex"} flex-col w-full sm:w-[280px] shrink-0 border-r border-border bg-card h-full overflow-hidden`}>
          <ChatListPanel />
        </div>
        {/* Desktop: always visible. Mobile: shown when chat is active */}
        <div className={`${showChatOnMobile ? "flex" : "hidden sm:flex"} flex-1 min-w-0 overflow-hidden flex-col`}>
          {children}
        </div>
      </div>
    </MyRuntimeProvider>
  );
}
