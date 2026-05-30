# 📂 Листинг: `/Users/sanaxis/Desktop/zeusfit/web/hooks`

> Сгенерировано: 2026-03-30 11:50:38

## 🗂 Структура

```
hooks/
└── use-mobile.tsx  (565.0 B)
```

---

## 📄 Содержимое файлов

### `use-mobile.tsx`

```tsx
import * as React from "react"

const MOBILE_BREAKPOINT = 768

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    mql.addEventListener("change", onChange)
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return !!isMobile
}
```

---

> **Итого:** 1 файлов | ✅ 1 прочитано | ⏭ 0 бинарных | ⏭ 0 слишком больших | ❌ 0 ошибок
