"use client";

import { Skeleton } from "@/components/ui/skeleton";

const SKELETON_MESSAGES = [
  { role: "user" as const, lines: 1 },
  { role: "assistant" as const, lines: 4 },
  { role: "user" as const, lines: 1 },
  { role: "assistant" as const, lines: 3 },
];

function UserSkeleton({ index }: { index: number }) {
  const widths = ["w-48", "w-56", "w-40"];
  const w = widths[index % widths.length];

  return (
    <div
      className="mx-auto grid w-full max-w-[44rem] auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 py-3"
    >
      <div className="relative col-start-2 min-w-0">
        <div className={`rounded-3xl bg-primary/10 border border-primary/10 px-4 py-2.5 ${w}`}>
          <Skeleton className="h-5 w-full rounded-full bg-primary/[0.08] dark:bg-primary/[0.12]" />
        </div>
      </div>
    </div>
  );
}

function AssistantSkeleton({
  lines,
  index,
}: {
  lines: number;
  index: number;
}) {
  const lineWidths = [
    ["w-full", "w-[90%]", "w-[75%]", "w-[60%]", "w-[40%]"],
    ["w-[95%]", "w-full", "w-[80%]", "w-[55%]", "w-[70%]"],
    ["w-full", "w-[85%]", "w-[70%]", "w-[45%]", "w-[90%]"],
  ];
  const pattern = lineWidths[index % lineWidths.length];

  return (
    <div
      className="relative mx-auto w-full max-w-[44rem] py-3"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className="flex flex-col gap-2.5 px-2">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton
            key={i}
            className={`h-3.5 rounded-full ${pattern[i % pattern.length]}`}
            style={{ animationDelay: `${(index * 80) + (i * 60)}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <div className="flex flex-col animate-in fade-in duration-300">
      {SKELETON_MESSAGES.map((msg, i) =>
        msg.role === "user" ? (
          <UserSkeleton key={i} index={i} />
        ) : (
          <AssistantSkeleton key={i} lines={msg.lines} index={i} />
        ),
      )}
    </div>
  );
}
