import { cn } from "@/lib/utils";
import { getErrorMessage, getApiErrorMessage } from "@/lib/error-messages";

interface ErrorMessageProps {
  error?: string | unknown;
  errorCode?: string;
  variant?: "inline" | "toast" | "dialog";
  className?: string;
}

export function ErrorMessage({
  error,
  errorCode,
  variant = "inline",
  className,
}: ErrorMessageProps) {
  const message = errorCode
    ? getErrorMessage(errorCode)
    : error
      ? getApiErrorMessage(error)
      : null;

  if (!message) return null;

  if (variant === "inline") {
    return (
      <p className={cn("text-xs text-destructive-subtle-foreground", className)}>
        {message}
      </p>
    );
  }

  if (variant === "toast") {
    return (
      <div
        className={cn(
          "rounded-md bg-destructive-subtle px-3 py-2 text-sm text-destructive-subtle-foreground",
          className
        )}
      >
        {message}
      </div>
    );
  }

  // variant === "dialog"
  return (
    <div
      className={cn(
        "rounded-lg border border-destructive/20 bg-destructive-subtle p-4 text-sm text-destructive-subtle-foreground",
        className
      )}
    >
      {message}
    </div>
  );
}
