"use client";

import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface ChatEntryButtonProps {
  context?: string;
  label?: string;
  className?: string;
  variant?: "fab" | "inline";
}

/**
 * Contextual entry point to AI chat — FAB (bottom-right) or inline button.
 */
export function ChatEntryButton({
  context,
  label = "Спросить AI",
  className,
  variant = "fab",
}: ChatEntryButtonProps) {
  const router = useRouter();

  const handleClick = () => {
    router.push("/c");
  };

  if (variant === "inline") {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={handleClick}
        className={cn("gap-1.5", className)}
      >
        <MessageCircle className="size-4" />
        {label}
      </Button>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={handleClick}
          className={cn(
            "fixed bottom-20 right-4 z-40 md:bottom-6",
            "size-12 rounded-full bg-primary text-primary-foreground shadow-lg",
            "flex items-center justify-center",
            "hover:bg-primary/90 active:scale-95 transition-all",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            className
          )}
          aria-label={label}
        >
          <MessageCircle className="size-5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}
