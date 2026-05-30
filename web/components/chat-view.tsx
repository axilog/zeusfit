"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Thread } from "@/components/assistant-ui/thread";

interface ChatViewProps {
  chatId: string | null;
}

export function ChatView({ chatId }: ChatViewProps) {
  return (
    <div className="flex flex-col h-full">
      {chatId && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border sm:hidden">
          <Link href="/c" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Чаты
          </Link>
        </div>
      )}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Thread chatId={chatId} />
      </div>
    </div>
  );
}
