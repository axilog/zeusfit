"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface WelcomeOverlayProps {
  userName: string;
  ctaHref?: string;
  ctaLabel?: string;
}

const WELCOME_KEY = "welcome_shown";

export function WelcomeOverlay({
  userName,
  ctaHref = "/membership/plans",
  ctaLabel = "Перейти к абонементам",
}: WelcomeOverlayProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!localStorage.getItem(WELCOME_KEY)) {
      setOpen(true);
    }
  }, []);

  const handleDismiss = () => {
    localStorage.setItem(WELCOME_KEY, "1");
    setOpen(false);
  };

  const handleCta = () => {
    handleDismiss();
    router.push(ctaHref);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleDismiss()}>
      <DialogContent className="max-w-[400px]">
        <DialogHeader>
          <DialogTitle className="text-xl">
            Добро пожаловать, {userName}!
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Пополните баланс на рецепции для покупки абонемента
          </DialogDescription>
        </DialogHeader>
        <Button onClick={handleCta} className="mt-2">
          {ctaLabel}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
