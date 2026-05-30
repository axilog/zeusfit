#!/bin/bash
# Скрипт для быстрого тестирования MCP инструментов

cd "$(dirname "$0")"

# Проверка что бэкенд запущен
if ! curl -s http://localhost:8000/api/health > /dev/null 2>&1; then
    echo "❌ Бэкенд не запущен. Запусти: cd ../api && uvicorn main:app --reload"
    exit 1
fi

# Проверка токена
if [ -z "$ZEUS_ACCESS_TOKEN" ]; then
    echo "❌ ZEUS_ACCESS_TOKEN не установлен"
    echo "Получи токен:"
    echo "  curl -X POST http://localhost:8000/api/auth/login \\"
    echo "    -H 'Content-Type: application/json' \\"
    echo "    -d '{\"phone\": \"+79000000001\", \"password\": \"admin123\"}'"
    exit 1
fi

echo "✅ Запуск MCP сервера в stdio режиме..."
echo "✅ Токен: ${ZEUS_ACCESS_TOKEN:0:20}..."
echo ""
echo "Доступные инструменты (70+):"
echo "  - auth_login, auth_register"
echo "  - user_get_me, user_update_me"
echo "  - membership_get_my, membership_purchase"
echo "  - classes_list, booking_create"
echo "  - pt_packages_my, pt_session_create"
echo "  - checkin_create, balance_topup"
echo "  - и многие другие..."
echo ""

TRANSPORT=stdio python -m src.main
