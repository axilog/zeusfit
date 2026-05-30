import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center bg-background">
      <h1 className="text-6xl font-bold text-foreground mb-2">404</h1>
      <p className="text-lg text-muted-foreground mb-6">
        Страница не найдена
      </p>
      <p className="text-sm text-muted-foreground mb-8 max-w-md">
        Возможно, страница была перемещена или удалена. Проверьте адрес или вернитесь на главную.
      </p>
      <Link
        href="/dashboard"
        className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
      >
        На главную
      </Link>
    </div>
  );
}
