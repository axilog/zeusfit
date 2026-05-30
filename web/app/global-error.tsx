"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ru">
      <body className="min-h-screen flex flex-col items-center justify-center px-4 text-center bg-white dark:bg-neutral-950">
        <h1 className="text-4xl font-bold text-neutral-900 dark:text-neutral-100 mb-2">
          Что-то пошло не так
        </h1>
        <p className="text-neutral-500 dark:text-neutral-400 mb-6 max-w-md">
          Произошла непредвиденная ошибка. Попробуйте обновить страницу.
        </p>
        <button
          onClick={reset}
          className="inline-flex h-10 items-center justify-center rounded-md bg-neutral-900 dark:bg-neutral-100 px-6 text-sm font-medium text-white dark:text-neutral-900 hover:opacity-90 transition-opacity"
        >
          Попробовать снова
        </button>
      </body>
    </html>
  );
}
