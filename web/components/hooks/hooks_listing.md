# 📂 Листинг: `/Users/sanaxis/Desktop/zeusfit/web/components/hooks`

> Сгенерировано: 2026-03-30 11:51:17

## 🗂 Структура

```
hooks/
├── use-api-data.ts  (802.0 B)
└── use-mobile.tsx  (539.0 B)
```

---

## 📄 Содержимое файлов

### `use-api-data.ts`

```typescript
"use client";

import { useEffect, useState, useCallback } from "react";
import { ApiError } from "@/lib/api-client";

export function useApiData<T>(fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(() => {
    setLoading(true);
    setError(null);
    fetcher()
      .then(setData)
      .catch((e) => {
        if (e instanceof ApiError) setError(e.errorCode);
        else setError("NETWORK_ERROR");
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, loading, error, refetch, setData };
}
```

### `use-mobile.tsx`

```tsx
"use client";

import { useState, useEffect } from "react";

const MOBILE_BREAKPOINT = 768;

export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
      setIsMobile(e.matches);
    };

    onChange(mql);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}
```

---

> **Итого:** 2 файлов | ✅ 2 прочитано | ⏭ 0 бинарных | ⏭ 0 слишком больших | ❌ 0 ошибок
