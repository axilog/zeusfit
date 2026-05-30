"""
Нагрузочное тестирование запущенного API ZeusFit.

Требования:
    - API запущен (./start.sh) на http://localhost:8000
    - В базе есть тестовые пользователи

Запуск из каталога api/:
    venv/bin/python tests/benchmark.py

Параметры (необязательно, по умолчанию указаны ниже):
    --base-url http://localhost:8000
    --admin-phone  +79003333333  --admin-pass  admin123
    --client-phone +79001234567  --client-pass password123
    --batches 10    (сколько пакетов запросов)
    --concurrency 50 (параллельных запросов в пакете)
"""
import asyncio
import argparse
import time
import statistics

import httpx

BASE_URL = "http://localhost:8000"
BATCHES = 10
CONCURRENCY = 50

# Дефолтные креды — админ + суперадмин (он может всё что клиент)
ADMIN_PHONE = "+79092532222"
ADMIN_PASS = "ParsAik2005"
SUPERADMIN_PHONE = "+79092534248"
SUPERADMIN_PASS = "ParsAik2005#"

results = {}


async def login(client: httpx.AsyncClient, phone: str, password: str) -> str:
    r = await client.post("/api/auth/login",
                          json={"phone": phone, "password": password})
    r.raise_for_status()
    return r.json()["access_token"]


async def measure(label, client, method, url, headers=None, params=None,
                  batches=BATCHES, concurrency=CONCURRENCY):
    latencies = []

    async def single():
        t0 = time.monotonic()
        if method == "GET":
            r = await client.get(url, headers=headers, params=params)
        else:
            r = await client.post(url, headers=headers)
        return (time.monotonic() - t0) * 1000

    for _ in range(batches):
        tasks = [single() for _ in range(concurrency)]
        done = await asyncio.gather(*tasks)
        latencies.extend(done)

    latencies.sort()
    n = len(latencies)
    avg = statistics.mean(latencies)
    p50 = latencies[n // 2]
    p95 = latencies[int(n * 0.95)]
    p99 = latencies[int(n * 0.99)]

    results[label] = {"avg": avg, "p50": p50, "p95": p95, "p99": p99}
    print(f"\n  {label}")
    print(f"    Запросов: {n}  |  Среднее: {avg:.0f} мс")
    print(f"    p50: {p50:.0f} мс  |  p95: {p95:.0f} мс  |  p99: {p99:.0f} мс")


async def main(args):
    base = args.base_url
    batches = args.batches
    concurrency = args.concurrency

    print("=" * 65)
    print("  НАГРУЗОЧНОЕ ТЕСТИРОВАНИЕ ZEUSFIT API")
    print(f"  Сервер: {base}  |  Пакетов: {batches}  |  Параллельных: {concurrency}")
    print("=" * 65)

    async with httpx.AsyncClient(base_url=base, timeout=30.0) as c:
        print("\n[1] Авторизация...")
        try:
            admin_token = await login(c, args.admin_phone, args.admin_pass)
            sa_token = await login(c, args.superadmin_phone, args.superadmin_pass)
        except Exception as e:
            print(f"  Ошибка: {e}")
            print("  Проверь что API запущен и креды верные.")
            return

        admin_h = {"Authorization": f"Bearer {admin_token}"}
        sa_h = {"Authorization": f"Bearer {sa_token}"}
        print("  Админ и суперадмин авторизованы.")

        print("\n[2] Измерение производительности...")

        await measure("GET /api/classes (расписание)", c, "GET", "/api/classes",
                      headers=admin_h, params={"page": 1, "per_page": 20},
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/users (пользователи, админ)", c, "GET", "/api/users",
                      headers=admin_h, params={"page": 1, "per_page": 20},
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/settings (настройки)", c, "GET", "/api/settings",
                      headers=sa_h,
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/membership-options (опции абонементов)", c, "GET",
                      "/api/membership-options", headers=sa_h,
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/trainers (тренеры)", c, "GET", "/api/trainers",
                      headers=admin_h,
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/services (услуги)", c, "GET", "/api/services",
                      headers=admin_h,
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/notifications (уведомления)", c, "GET",
                      "/api/notifications", headers=admin_h,
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/memberships (абонементы, админ)", c, "GET",
                      "/api/memberships", headers=admin_h,
                      params={"page": 1, "per_page": 20},
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/check-in/today (check-in сегодня)", c, "GET",
                      "/api/check-in/today", headers=admin_h,
                      batches=batches, concurrency=concurrency)

        await measure("GET /api/finance/revenue (выручка)", c, "GET",
                      "/api/finance/revenue", headers=sa_h,
                      batches=batches, concurrency=concurrency)

    # Итоговая таблица
    print("\n" + "=" * 65)
    print("  СВОДНАЯ ТАБЛИЦА")
    print("=" * 65)
    print(f"\n  {'Эндпоинт':<45} {'Среднее':>8} {'p50':>8} {'p95':>8} {'p99':>8}")
    print(f"  {'─' * 45} {'─' * 8} {'─' * 8} {'─' * 8} {'─' * 8}")
    for name, r in results.items():
        short = name.split("(")[0].strip()
        print(f"  {short:<45} {r['avg']:>7.0f} {r['p50']:>7.0f} {r['p95']:>7.0f} {r['p99']:>7.0f}")

    all_p95 = [r["p95"] for r in results.values()]
    avg_p95 = statistics.mean(all_p95)
    print(f"\n  Средний p95 по всем эндпоинтам: {avg_p95:.0f} мс")

    print(f"\n  Скопируй эти числа в §2.4 диплома.")
    print("=" * 65)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description="Нагрузочное тестирование ZeusFit API")
    p.add_argument("--base-url", default=BASE_URL)
    p.add_argument("--admin-phone", default=ADMIN_PHONE)
    p.add_argument("--admin-pass", default=ADMIN_PASS)
    p.add_argument("--superadmin-phone", default=SUPERADMIN_PHONE)
    p.add_argument("--superadmin-pass", default=SUPERADMIN_PASS)
    p.add_argument("--batches", type=int, default=BATCHES)
    p.add_argument("--concurrency", type=int, default=CONCURRENCY)
    args = p.parse_args()
    asyncio.run(main(args))
