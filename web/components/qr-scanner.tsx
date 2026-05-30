"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { Camera, CameraOff, Volume2, VolumeX, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const Scanner = dynamic(
  () => import("@yudiel/react-qr-scanner").then((mod) => mod.Scanner),
  { ssr: false, loading: () => <div className="aspect-square bg-muted rounded-lg animate-pulse" /> },
);

type ScanStatus = "idle" | "success" | "error";

interface QrScannerProps {
  /** Called with the decoded QR value (userId UUID) */
  onScan: (value: string) => void;
  /** Whether to show the scanner */
  active?: boolean;
  /** Compact mode for sidebar placement */
  compact?: boolean;
  /** Class name */
  className?: string;
  /** Status message to display */
  statusMessage?: string;
  /** Status type */
  status?: ScanStatus;
}

export function QrScanner({
  onScan,
  active = true,
  compact = false,
  className,
  statusMessage,
  status = "idle",
}: QrScannerProps) {
  const [cameraOn, setCameraOn] = useState(active);
  const [soundOn, setSoundOn] = useState(true);
  const lastScannedRef = useRef<string>("");
  const lastScanTimeRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const playBeep = useCallback((success: boolean) => {
    if (!soundOn || typeof window === "undefined") return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContext();
      }
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = success ? 800 : 300;
      gain.gain.value = 0.15;
      osc.start();
      osc.stop(ctx.currentTime + (success ? 0.15 : 0.3));
    } catch {
      // Audio not available
    }
  }, [soundOn]);

  const handleScan = useCallback(
    (result: Array<{ rawValue: string }>) => {
      if (!result.length) return;
      const value = result[0].rawValue;
      if (!value) return;

      const now = Date.now();
      // Debounce: ignore same QR within 3 seconds
      if (value === lastScannedRef.current && now - lastScanTimeRef.current < 3000) {
        return;
      }

      lastScannedRef.current = value;
      lastScanTimeRef.current = now;
      playBeep(true);
      onScan(value);
    },
    [onScan, playBeep],
  );

  const statusColor =
    status === "success"
      ? "border-green-500 bg-green-500/10"
      : status === "error"
        ? "border-red-500 bg-red-500/10"
        : "border-border bg-card";

  const StatusIcon =
    status === "success"
      ? CheckCircle2
      : status === "error"
        ? XCircle
        : null;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {/* Scanner viewport */}
      <div
        className={cn(
          "relative rounded-lg overflow-hidden border-2 transition-colors w-full",
          statusColor,
          compact ? "aspect-square" : "aspect-square",
        )}
        style={{ transform: "scaleX(-1)" }}
      >
        {cameraOn ? (
          <Scanner
            onScan={handleScan}
            formats={["qr_code"]}
            scanDelay={500}
            components={{
              finder: true,
            }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-muted">
            <CameraOff className="size-8 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Status message */}
      {(statusMessage || !cameraOn) && (
        <div
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-md text-sm",
            !cameraOn && status === "idle" && "bg-muted text-muted-foreground",
            cameraOn && status === "success" && "bg-green-50 text-green-800 dark:bg-green-950/30 dark:text-green-300",
            cameraOn && status === "error" && "bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-300",
            cameraOn && status === "idle" && "bg-muted text-muted-foreground",
          )}
        >
          {!cameraOn ? (
            <>
              <CameraOff className="size-4 shrink-0" />
              <span className="truncate">Камера выключена</span>
            </>
          ) : (
            <>
              {StatusIcon && <StatusIcon className="size-4 shrink-0" />}
              {status === "idle" && <Camera className="size-4 shrink-0" />}
              <span className="truncate">{statusMessage}</span>
            </>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs gap-1"
          onClick={() => setCameraOn(!cameraOn)}
        >
          {cameraOn ? <CameraOff className="size-3.5" /> : <Camera className="size-3.5" />}
          {cameraOn ? "Выкл" : "Вкл"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs gap-1"
          onClick={() => setSoundOn(!soundOn)}
        >
          {soundOn ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
        </Button>
      </div>
    </div>
  );
}
