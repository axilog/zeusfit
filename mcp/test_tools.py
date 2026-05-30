#!/usr/bin/env python3
"""
Скрипт для тестирования MCP инструментов напрямую.
Использует httpx для вызова API и проверки работы инструментов.
"""
import asyncio
import os
import sys
from src.client import api_get, api_post, handle_error

async def test_user_info():
    """Тест: получение информации о текущем пользователе"""
    print("\n🧪 Тест: user_get_me")
    try:
        result = await api_get("/users/me")
        print(f"✅ Успех: {result.get('full_name')} ({result.get('role')})")
        return result
    except Exception as e:
        print(f"❌ Ошибка: {handle_error(e)}")
        return None

async def test_membership():
    """Тест: получение текущего абонемента"""
    print("\n🧪 Тест: membership_get_my")
    try:
        result = await api_get("/memberships/my")
        if result:
            print(f"✅ Абонемент: {result.get('level')} до {result.get('end_date')}")
        else:
            print("ℹ️  Нет активного абонемента")
        return result
    except Exception as e:
        print(f"❌ Ошибка: {handle_error(e)}")
        return None

async def test_classes_list():
    """Тест: список занятий"""
    print("\n🧪 Тест: classes_list")
    try:
        result = await api_get("/classes", {"page": 1, "per_page": 5})
        items = result.get('items', [])
        print(f"✅ Найдено занятий: {len(items)}")
        for cls in items[:3]:
            print(f"  - {cls.get('class_type_name')} в {cls.get('start_time')}")
        return result
    except Exception as e:
        print(f"❌ Ошибка: {handle_error(e)}")
        return None

async def test_balance():
    """Тест: баланс и бонусы"""
    print("\n🧪 Тест: balance_my")
    try:
        result = await api_get("/balance/my")
        print(f"✅ Баланс: {result.get('balance')} руб, Бонусы: {result.get('bonus_balance')}")
        return result
    except Exception as e:
        print(f"❌ Ошибка: {handle_error(e)}")
        return None

async def test_pt_packages():
    """Тест: пакеты персональных тренировок"""
    print("\n🧪 Тест: pt_packages_my")
    try:
        result = await api_get("/personal-training/packages/my")
        if result:
            print(f"✅ Пакетов ПТ: {len(result)}")
            for pkg in result:
                print(f"  - Осталось: {pkg.get('remaining_sessions')}/{pkg.get('total_sessions')}")
        else:
            print("ℹ️  Нет пакетов ПТ")
        return result
    except Exception as e:
        print(f"❌ Ошибка: {handle_error(e)}")
        return None

async def main():
    print("=" * 60)
    print("🚀 Тестирование Zeus Fitness MCP инструментов")
    print("=" * 60)
    
    # Проверка токена
    token = os.getenv("ZEUS_ACCESS_TOKEN")
    if not token:
        print("❌ ZEUS_ACCESS_TOKEN не установлен")
        print("\nПолучи токен:")
        print("  curl -X POST http://localhost:8000/api/auth/login \\")
        print("    -H 'Content-Type: application/json' \\")
        print("    -d '{\"phone\": \"+79000000001\", \"password\": \"admin123\"}'")
        sys.exit(1)
    
    print(f"✅ Токен: {token[:20]}...")
    print(f"✅ API URL: {os.getenv('API_URL', 'http://localhost:8000/api')}")
    
    # Запуск тестов
    user = await test_user_info()
    if not user:
        print("\n❌ Не удалось получить информацию о пользователе. Проверь токен.")
        sys.exit(1)
    
    await test_membership()
    await test_classes_list()
    await test_balance()
    await test_pt_packages()
    
    print("\n" + "=" * 60)
    print("✅ Тестирование завершено")
    print("=" * 60)

if __name__ == "__main__":
    asyncio.run(main())
