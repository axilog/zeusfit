"use client";

import { useParams } from "next/navigation";
import { ChatView } from "@/components/chat-view";

export default function ChatPage() {
  const params = useParams();
  const chatId = typeof params.chatId === "string" ? params.chatId : "";
  return <ChatView chatId={chatId} />;
}
