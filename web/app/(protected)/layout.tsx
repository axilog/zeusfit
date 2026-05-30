"use client";

import { useAuth } from "@/components/auth-guard";
import { NavSidebar } from "@/components/nav-sidebar";
import { AppHeader } from "@/components/app-header";
import { BottomTabBar } from "@/components/bottom-tab-bar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { usePathname, useParams } from "next/navigation";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, loading, role } = useAuth();
  const pathname = usePathname();
  const params = useParams();
  // Hide header & bottom tab on mobile when inside a specific chat
  const isInChat = pathname.startsWith("/c/") && typeof params.chatId === "string";

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background">
        <div className="flex items-center gap-1">
          <span className="size-2 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
          <span className="size-2 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
          <span className="size-2 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
        </div>
        <span className="text-xs text-muted-foreground">ZeusFit</span>
      </div>
    );
  }

  if (!isAuthenticated || !role) {
    return null; // useAuth redirects to /login
  }

  return (
    <TooltipProvider delayDuration={120}>
      <SidebarProvider className="h-svh overflow-hidden">
        <NavSidebar role={role} />

        <SidebarInset>
          <AppHeader />

          <main id="main-content" className={`flex-1 overflow-y-auto ${isInChat ? "pb-0" : "pb-14"} md:pb-0`}>
            {children}
          </main>
        </SidebarInset>

        {/* Bottom Tab Bar — mobile, hidden when in a chat */}
        {!isInChat && <BottomTabBar role={role} />}
      </SidebarProvider>
    </TooltipProvider>
  );
}
